// [EN] Руки (60 s) — the one-minute cut for TikTok: energetic ElevenLabs voice "Lev Lavrin", 19 shots, the hook word at 0.9 s.
// Built on the same sets as stories/ruki (the 2:48 version).
// Story (true): Vienna 1847. In the doctors' ward of the maternity hospital mothers died of childbed fever far more often
// than in the midwives' ward. Ignaz Semmelweis found why: doctors came from the autopsy room to the births without washing.
// He made everyone wash in chlorinated lime; deaths fell to the midwives' level; colleagues mocked him and drove him out.
// Sets (far apart in x; frame() shows only the one the camera is in):
//   WARD1  x = 0    the doctors' ward: tall windows (low sun = key, warm) against blue-grey walls; beds; the basin at the door
//   WARD2  x = 100  the midwives' ward: the same room, warmer, flowers
//   STREET x = 200  Vienna by night: the hospital facade with two doors (I, II), a street lamp (key), the moon
//   STUDY  x = 300  Semmelweis's room: a candle (key) against a moonlit window; the chart on the wall
//   ANAT   x = 400  the anatomy room: a skylight (cool key), white tiles, the covered table
//   KITCH  x = 500  the analogy: a kitchen table, knife, raw chicken, bread; sun through a window
//   LECT   x = 600  the lecture hall: a chandelier of candles (key), tiers of professors
//   CELL   x = 700  the asylum: moonlight through a barred window
//   LAB    x = 800  Pasteur's lab: an oil lamp; MICRO x = 850: the view through the microscope
// Every cue is pinned to a word of voice/words.json: W('word', n) = start of the n-th match.
import * as THREE from 'three';
import { woodTex, stoneTex, painted, flat, rng, D, shade } from '/engine/src/paint.js';
import { Toon, Arm3D, flap, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, beam, glow, addBlend } from '/engine/src/fx.js';

export const NAME = 'ruki60en';
export const FPS = 30;
export let DUR = 168.3;
export const CUES = [];
export const CAPTION = { family: 'CapFont', url: '/engine/fonts/Montserrat-Black.ttf' };

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerpN = (a, b, k) => a + (b - a) * k;
const V = (...a) => new THREE.Vector3(...a);
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const X = { ward1: 0, ward2: 100, street: 200, study: 300, anat: 400, kitch: 500, lect: 600, cell: 700, lab: 800, micro: 850 };
let C, W, T = {};
const cast = {}, sets = {}, dyn = {}, smokes = {};

function wordTimes(words) {
  const norm = s => s.toLocaleLowerCase('ru-RU').replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w + ' ' + n); };
}
function shadows(g) {
  g.traverse(o => {
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m.isMeshLambertMaterial) o.receiveShadow = true;
    if (/Box|Cylinder|Extrude|Lathe|Torus|Tube|Cone|Sphere|Capsule/.test(o.geometry.type) && !o.userData.noShadow) o.castShadow = true;
  });
}
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  t.userData = { c, g: c.getContext('2d') }; return t;
}
let _soft;
const softTex = () => _soft ||= canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
function orb(scene, pos, color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, depthWrite: false, fog: false }));
  s.position.copy(pos); s.scale.setScalar(size); s.layers.set(1); scene.add(s); return s;
}
function dirLight(color, k, target, dir, half, { far = 60, size = 2048 } = {}) {
  const l = new THREE.DirectionalLight(color, k); l.position.copy(target).addScaledVector(dir, -30); l.target.position.copy(target);
  l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far });
  l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3; return l;
}
function spotKey(color, k, pos, target, angle, { map, near = .5, far = 30, penumbra = .3, size = 2048 } = {}) {
  const l = new THREE.SpotLight(color, k, 0, angle, penumbra, 0); l.position.copy(pos); l.target.position.copy(target); l.castShadow = true;
  l.shadow.mapSize.set(size, size); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3;
  if (map) l.map = map; return l;
}
function gobo(draw, s = 512) { const t = canvasTex(s, s, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); draw(g, s); }); return t; }
function pointKey(color, k, pos, range = 8, decay = 1.3) {
  const p = new THREE.PointLight(color, k, range, decay); p.position.copy(pos); p.castShadow = true; p.shadow.mapSize.set(1024, 1024);
  p.shadow.camera.near = .08; p.shadow.camera.far = range + 2; p.shadow.bias = -.003; p.shadow.normalBias = .04; p.shadow.radius = 4; return p;
}
const B = (g, sx, sy, sz, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
const P = (g, w, h, x, y, z, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p; };
const Cy = (g, r0, r1, h, x, y, z, m, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); g.add(c); return c; };
const flame = (g, x, y, z, s = 1) => { const f = new THREE.Mesh(new THREE.SphereGeometry(.022 * s, 10, 8), new THREE.MeshBasicMaterial({ color: HDR(3.4, 2.2, .7) })); f.scale.set(1, 1.9, 1); f.position.set(x, y, z); f.userData.noShadow = true; g.add(f); return f; };
// a painted plate with text (signs, readable props)
function signMat(w, h, lines, { bg = '#f4ead2', ink = '#2a1a2c', frame = '#8a5a2a', size = .5 } = {}) {
  return new THREE.MeshLambertMaterial({ map: canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = frame; g.lineWidth = h * .08; g.strokeRect(0, 0, w, h);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = `900 ${h * size / lines.length}px "CapFont", sans-serif`; g.fillText(l, w / 2, h * (i + .5) / lines.length + h * .02); });
  }) });
}
// tiles: light glazed squares with thin darker joints and a painted motif every other tile
function tileTex({ a = '#e8eef6', b = '#c4d4ec', joint = '#8a9ab8', motif = '#4a6ab0', rep = [4, 4] } = {}) {
  return canvasTex(512, 512, (g, w) => {
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s);
      if ((i + j) % 2 === 0) { g.strokeStyle = motif; g.lineWidth = 5; g.beginPath(); for (let k = 0; k < 4; k++) { const an = k * Math.PI / 2 + Math.PI / 4; g.moveTo(i * s + s / 2, j * s + s / 2); g.quadraticCurveTo(i * s + s / 2 + Math.cos(an - .5) * s * .3, j * s + s / 2 + Math.sin(an - .5) * s * .3, i * s + s / 2 + Math.cos(an) * s * .36, j * s + s / 2 + Math.sin(an) * s * .36); } g.stroke(); g.fillStyle = motif; g.beginPath(); g.arc(i * s + s / 2, j * s + s / 2, 7, 0, 6.29); g.fill(); }
    }
    g.fillStyle = joint; for (let k = 0; k <= n; k++) { g.fillRect(k * s - 2, 0, 4, w); g.fillRect(0, k * s - 2, w, 4); }
  }, rep);
}
function wallpaper({ base = '#3f6a6a', stripe = '#356060', dot = '#d8b25a', rep = [3, 1] } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = stripe; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 26, h);
    g.fillStyle = dot; for (let x = 45; x < w; x += 64) for (let y = 20; y < h; y += 64) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.closePath(); g.fill(); }
  }, rep);
}
// the night sky (scene.background, equirect)
function nightSky({ stars = 1500, roofs = true } = {}) {
  const t = canvasTex(4096, 2048, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, D('#0d1034')); gr.addColorStop(.7, D('#2a2a6a')); gr.addColorStop(1, D('#55489a'));
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = D('#1a1838'); g.fillRect(0, h / 2, w, h / 2);
    const R = rng(3); for (let i = 0; i < stars; i++) { g.fillStyle = D('#ffffff', .4 + R() * .55); g.beginPath(); g.arc(R() * w, R() * h * .46, R() < .07 ? 2.4 : 1.2, 0, 6.29); g.fill(); }
    if (roofs) {                                         // the roofs and spires of the city on the horizon
      g.fillStyle = D('#1c1a40'); g.beginPath(); g.moveTo(0, h / 2);
      for (let x = 0; x <= w; x += 40) { const k = Math.floor(x / 40); const y = h / 2 - 30 - (k * 37 % 50) - (k % 23 === 0 ? 140 : 0); g.lineTo(x, y); g.lineTo(x + 40, y); }
      g.lineTo(w, h / 2); g.closePath(); g.fill();
      g.fillStyle = D('#ffcf7a', .8); for (let i = 0; i < 160; i++) g.fillRect(R() * w, h / 2 - 10 - R() * 60, 5, 7);
    }
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
function daySky() {
  const t = canvasTex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, D('#4a7ed8')); gr.addColorStop(1, D('#dfe8f4')); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const R = rng(9); for (let i = 0; i < 22; i++) { const x = R() * w, y = h * (.25 + R() * .2), s = 30 + R() * 60; g.fillStyle = D('#c8c4e8'); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * s * .5, y + 6 - Math.sin(k) * s * .3, s * .5, s * .3, 0, 0, 6.29); g.fill(); } g.fillStyle = D('#ffffff'); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * s * .5, y - Math.sin(k) * s * .3, s * .5, s * .3, 0, 0, 6.29); g.fill(); } }
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

// ---------------------------------------------------------------- WARD (two of them)
function buildWard(scene, x0, warm) {
  const g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const floorM = painted(canvasTex(512, 512, (c, w) => { const s = w / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? (warm ? '#e8c89a' : '#c8cce0') : (warm ? '#b8643a' : '#5a6a98'); c.fillRect(i * s, j * s, s, s); } c.fillStyle = warm ? '#7a4a2a' : '#3a4468'; for (let k = 0; k <= 4; k++) { c.fillRect(k * s - 2, 0, 4, w); c.fillRect(0, k * s - 2, w, 4); } }, [8, 16]));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 16), floorM); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wallM = painted(stoneTex({ base: warm ? '#f2dcc0' : '#a8bcd8', bw: 256, bh: 128, rep: [2, 1] }));
  const dadoM = painted(tileTex(warm ? { a: '#f6ead6', b: '#e8b884', joint: '#a86a3a', motif: '#c8463a', rep: [16, 1] } : { rep: [16, 1] }));
  const bandM = painted(canvasTex(1024, 128, (c, w, h) => { c.fillStyle = warm ? '#e8b84a' : '#e0d2a8'; c.fillRect(0, 0, w, h); c.fillStyle = warm ? '#b8463a' : '#3a5aa0'; for (let x = 0; x < w; x += 128) { c.beginPath(); c.moveTo(x + 20, h / 2); c.quadraticCurveTo(x + 64, 0, x + 108, h / 2); c.quadraticCurveTo(x + 64, h, x + 20, h / 2); c.fill(); } c.fillStyle = '#4a3a3a'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); }, [8, 1]));
  // the window wall (x = -4): piers between three tall windows, the sky behind them is brighter than white (it blooms)
  const WZ = [-5, 0, 5], WW = 1.7, Y0 = 1.1, Y1 = 3.5, H = 4.2;
  B(g, .3, Y0, 16, -4.15, Y0 / 2, 0, wallM); B(g, .3, H - Y1, 16, -4.15, (H + Y1) / 2, 0, wallM);
  const edges = [-8, ...WZ.flatMap(z => [z - WW / 2, z + WW / 2]), 8];
  for (let k = 0; k < edges.length; k += 2) { const a = edges[k], b = edges[k + 1]; B(g, .3, Y1 - Y0, b - a, -4.15, (Y0 + Y1) / 2, (a + b) / 2, wallM); }
  const skyM = new THREE.MeshBasicMaterial({ color: warm ? HDR(1.6, 1.4, 1.05) : HDR(1.2, 1.3, 1.6) });
  for (const z of WZ) {
    P(g, WW, Y1 - Y0, -4.32, (Y0 + Y1) / 2, z, Math.PI / 2, skyM);
    const fr = flat('#f0ead8'); for (const dz of [-WW / 2, 0, WW / 2]) B(g, .08, Y1 - Y0, .07, -4.02, (Y0 + Y1) / 2, z + dz, fr); for (const y of [Y0, (Y0 + Y1) / 2, Y1]) B(g, .08, .07, WW, -4.02, y, z, fr);
    B(g, .35, .08, WW + .2, -3.93, Y0 - .02, z, fr);
  }
  // the other three walls with a tile dado and a painted band, proud of the wall
  P(g, 16, H, 4, H / 2, 0, -Math.PI / 2, wallM); P(g, 8, H, 0, H / 2, -8, 0, wallM); P(g, 8, H, 0, H / 2, 8, Math.PI, wallM);
  const pr = (w, h, x, y, z, ry, m) => { const p = P(g, w, h, x, y, z, ry, m); p.translateZ(.05); return p; };
  pr(16, 1.1, 4, .55, 0, -Math.PI / 2, dadoM); pr(8, 1.1, 0, .55, -8, 0, dadoM); pr(8, 1.1, 0, .55, 8, Math.PI, dadoM);
  pr(16, .36, 4, 3.0, 0, -Math.PI / 2, bandM); pr(8, .36, 0, 3.0, -8, 0, bandM); pr(8, .36, 0, 3.0, 8, Math.PI, bandM);
  const cm = flat('#6a4a3a'); for (const [w, x, z, ry] of [[16, 3.93, 0, Math.PI / 2], [8, 0, -7.93, 0], [8, 0, 7.93, 0]]) { const b = B(g, w, .06, .1, x, 1.13, z, cm); b.rotation.y = ry; }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, 16), flat(warm ? '#f4e8d4' : '#c8d0e4')); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  for (let z = -7; z <= 7; z += 2.33) B(g, 8, .22, .24, 0, H - .11, z, painted(woodTex({ base: '#7a5034', rep: [2, .3] })));
  // the door (x = +4) with its number, and the basin of chlorinated water beside it
  const doorM = painted(woodTex({ base: '#6a3a24', vertical: true, rep: [1.5, 1.5] }));
  B(g, .1, 2.4, 1.3, 3.92, 1.2, -6.6, doorM); for (const dz of [-.7, .7]) B(g, .14, 2.5, .1, 3.9, 1.25, -6.6 + dz, flat('#4a2a1a')); B(g, .14, .1, 1.5, 3.9, 2.5, -6.6, flat('#4a2a1a'));
  const num = B(g, .04, .5, .7, 3.9, 2.95, -6.6, signMat(256, 180, [warm ? 'II' : 'I'], { size: .8 })); num.rotation.y = 0;
  num.material = [flat('#8a5a2a'), signMat(256, 180, [warm ? 'II' : 'I'], { size: .8 }), flat('#8a5a2a'), flat('#8a5a2a'), flat('#8a5a2a'), flat('#8a5a2a')];
  if (!warm) {
    const stand = painted(woodTex({ base: '#8a5a34', vertical: true, rep: [.5, .5] }));
    for (const [dx, dz] of [[-.2, -.25], [.2, -.25], [-.2, .25], [.2, .25]]) B(g, .05, .85, .05, 3.3 + dx, .425, -5 + dz, stand);
    B(g, .5, .05, .6, 3.3, .86, -5, stand);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(.27, .18, .14, 28, 1, true), flat('#f2f2f6', { side: THREE.DoubleSide })); basin.position.set(3.3, .95, -5); g.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(.25, 28), new THREE.MeshLambertMaterial({ color: '#9ad0e8', transparent: true, opacity: .85 })); water.rotation.x = -Math.PI / 2; water.position.set(3.3, .985, -5); g.add(water);
    const jug = Cy(g, .07, .09, .26, 3.55, .99, -4.75, flat('#e8e2f0')); jug.userData.noShadow = false;
    o.basin = V(x0 + 3.3, 1.0, -5);
    o.sign = B(g, .04, .5, 1.5, 3.92, 2.15, -5, flat('#8a5a2a'));
    o.sign.material = [flat('#8a5a2a'), signMat(600, 200, ['WASH YOUR HANDS!'], { size: .6, bg: '#fff4d8', ink: '#a8202a' }), flat('#8a5a2a'), flat('#8a5a2a'), flat('#8a5a2a'), flat('#8a5a2a')];
  }
  // the beds along the window wall
  const ironM = flat(warm ? '#e8e0d0' : '#4a5a80'), sheet = flat('#f6f4f0');
  const blanket = painted(canvasTex(256, 256, (c, w) => { c.fillStyle = warm ? '#d86a4a' : '#7a8ab0'; c.fillRect(0, 0, w, w); c.strokeStyle = warm ? '#f2c870' : '#4a5a88'; c.lineWidth = 14; for (let k = 0; k < w; k += 64) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, w); c.moveTo(0, k); c.lineTo(w, k); c.stroke(); } }, [2, 2]));
  o.beds = [];
  for (const z of [-6.0, -3.4, -.8, 1.8, 4.4, 6.8]) {
    for (const [dx, dz, h] of [[-3.85, -.45, 1.1], [-3.85, .45, 1.1], [-1.75, -.45, .75], [-1.75, .45, .75]]) Cy(g, .03, .03, h, dx, h / 2, z + dz, ironM, 8);
    B(g, .04, .06, .9, -3.85, 1.02, z, ironM); B(g, .04, .06, .9, -1.75, .7, z, ironM);
    for (const s of [-1, 1]) B(g, 2.1, .06, .05, -2.8, .44, z + s * .45, ironM);
    B(g, 2.0, .16, .86, -2.8, .54, z, sheet);
    const pil = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .45, 4, 10), sheet); pil.rotation.x = Math.PI / 2; pil.position.set(-3.55, .7, z); g.add(pil);
    B(g, 1.55, .34, .94, -2.5, .74, z, blanket);
    o.beds.push(z);
  }
  if (warm) for (const z of [-2.1, 3.1]) { const vase = Cy(g, .1, .07, .3, -3.85, Y0 + .17, z, flat('#3f7fd6')); for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), flat(['#e8384a', '#f2c84a', '#ffffff'][k % 3])); f.position.set(-3.85 + Math.sin(k) * .08, Y0 + .42 + (k % 2) * .06, z + Math.cos(k * 2) * .08); g.add(f); } }
  // light: the low sun through the windows is the key (warm), the room's walls and the shade are cool
  const Lg = new THREE.Group(); scene.add(Lg);
  const hemi = new THREE.HemisphereLight(warm ? '#dcd8ff' : '#a8b8f0', warm ? '#9a7a90' : '#5a5080', warm ? 1.9 : 1.6); Lg.add(hemi);
  const sunDir = V(.78, -.5, .36).normalize();
  const sun = dirLight(warm ? '#ffd090' : '#ffd8a0', warm ? 3.6 : 3.0, V(x0 - 1, 0, 0), sunDir, 10); Lg.add(sun); Lg.add(sun.target);
  o.sun = sun; o.hemi = hemi; o.sunDir = sunDir;
  const beams = WZ.map(z => beam(scene, [x0 - 4.05, 2.4, z], [x0 - 4.05 + sunDir.x * 4.6, 2.4 + sunDir.y * 4.6, z + sunDir.z * 4.6], { r0: .85, r1: 1.2, color: '#ffe2b0', strength: warm ? .15 : .11 }));
  shadows(g);
  Object.assign(o, { L: Lg, extra: beams, bg: daySky(), fog: null });
  return o;
}

// ---------------------------------------------------------------- STREET (x = 200), night
function buildStreet(scene) {
  const x0 = X.street, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const cob = painted(stoneTex({ base: '#6a6a8a', bw: 48, bh: 32, rep: [14, 9] }));
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), cob); gr.rotation.x = -Math.PI / 2; gr.position.z = 6; g.add(gr);
  const facM = painted(stoneTex({ base: '#c8b89a', bw: 192, bh: 96, rep: [6, 2] }));
  B(g, 30, 10, .6, 0, 5, -6.3, facM);
  const pl = flat('#b8a080'); B(g, 30, .25, .3, 0, 3.6, -5.9, pl); B(g, 30, .3, .4, 0, 9.85, -5.95, pl);
  // windows: some lit (warm, they bloom), some dark blue
  const lit = new THREE.MeshBasicMaterial({ color: HDR(1.7, 1.15, .5) }), dark = flat('#2a3460'), frm = flat('#f0e6cc');
  const R = rng(4);
  for (let i = -6; i <= 6; i++) for (const y of [2.1, 5.2, 7.9]) {
    if (y < 3 && Math.abs(i * 2.2 - 4) < 1.6) continue; if (y < 3 && Math.abs(i * 2.2 + 4) < 1.6) continue;
    const x = i * 2.2; B(g, .9, 1.5, .05, x, y, -5.98, R() < .45 ? lit : dark);
    B(g, 1.1, .1, .1, x, y + .8, -5.95, frm); B(g, 1.1, .12, .2, x, y - .8, -5.92, frm); B(g, .06, 1.5, .08, x, y, -5.94, frm); B(g, .9, .06, .08, x, y + .2, -5.94, frm);
  }
  // two doors with steps, a lantern on each side, a sign above: I and II
  const doorM = painted(woodTex({ base: '#5a3020', vertical: true, rep: [1.2, 1.2] }));
  o.doors = [];
  for (const [dx, txt] of [[-4, ['WARD I', 'DOCTORS']], [4, ['WARD II', 'MIDWIVES']]]) {
    B(g, 2.2, 3.2, .4, dx, 1.6 + .45, -6.05, flat('#3a2440'));
    const pv = new THREE.Group(); pv.position.set(dx - 1.0, .45, -5.88); g.add(pv);
    const leaf = B(pv, 1.0, 3.0, .1, .5, 1.5, 0, doorM); o.doors.push(pv);
    const pv2 = new THREE.Group(); pv2.position.set(dx + 1.0, .45, -5.88); g.add(pv2); B(pv2, 1.0, 3.0, .1, -.5, 1.5, 0, doorM);
    for (const s of [-1, 1]) B(g, .3, 3.4, .3, dx + s * 1.25, 1.7 + .45, -5.85, pl);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.25, .16, 8, 24, Math.PI), pl); arch.position.set(dx, 3.85, -5.85); g.add(arch);
    for (let k = 0; k < 3; k++) B(g, 3.4 - k * .3, .15, 1.4 - k * .4, dx, .075 + k * .15, -5.1 - k * .2 + .2, flat('#8a8098'));
    const sg = B(g, 2.6, .7, .06, dx, 4.6, -5.95, flat('#2a2a4a')); sg.material = [flat('#2a2a4a'), flat('#2a2a4a'), flat('#2a2a4a'), flat('#2a2a4a'), signMat(520, 140, txt, { bg: '#1e3a6a', ink: '#f2e2b0', frame: '#e8b84a', size: .7 }), flat('#2a2a4a')];
    for (const s of [-1, 1]) { const lx = dx + s * 1.75; B(g, .26, .36, .26, lx, 3.0, -5.7, new THREE.MeshBasicMaterial({ color: HDR(2.6, 1.8, .7) })); B(g, .34, .06, .34, lx, 3.21, -5.7, flat('#2a2630')); B(g, .06, .3, .06, lx, 3.35, -5.85, flat('#2a2630')); }
  }
  // the street lamp (key) and a bench under it
  const iron = flat('#2a2838');
  Cy(g, .06, .09, 3.4, .8, 1.7, -2.2, iron); B(g, .5, .06, .06, .95, 3.4, -2.2, iron);
  const lampG = B(g, .3, .42, .3, 1.15, 3.15, -2.2, new THREE.MeshBasicMaterial({ color: HDR(2.9, 2.0, .8) })); lampG.userData.noShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(.28, .2, 4), iron); roof.position.set(1.15, 3.46, -2.2); roof.rotation.y = Math.PI / 4; roof.userData.noShadow = true; g.add(roof);
  const bm = painted(woodTex({ base: '#7a5034', rep: [1, .3] }));
  B(g, 1.6, .08, .45, 2.1, .48, -2.7, bm); B(g, 1.6, .4, .06, 2.1, .78, -2.92, bm); for (const dx of [-.7, .7]) B(g, .08, .48, .4, 2.1 + dx, .24, -2.7, iron);
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#5a6ad8', '#2a2050', 1.3));
  const lamp = pointKey('#ffb466', 9, V(x0 + 1.15, 3.0, -2.2), 12, 1.2); Lg.add(lamp);
  for (const dx of [-4, 4]) { const p = new THREE.PointLight('#ffa858', 4, 6, 1.4); p.position.set(x0 + dx, 3.0, -5.3); Lg.add(p); }
  const moonDir = V(.3, -.55, .78).normalize();
  const moon = dirLight('#9fb4ff', 1.1, V(x0, 0, -3), moonDir, 14); Lg.add(moon); Lg.add(moon.target);
  const mp = V(x0, 0, 0).addScaledVector(moonDir, -300);
  const md = orb(scene, mp, HDR(2.4, 2.4, 2.8), 22), mh = orb(scene, mp, HDR(.4, .5, .9), 80); mh.material.opacity = .4; addBlend(mh.material);
  const lglow = glow(scene, [x0 + 1.15, 3.15, -2.2], '#ffb25c', 1.6, .6);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [md, mh, lglow], bg: nightSky(), fog: new THREE.Fog(D('#2a2a5a'), 25, 120), lampPos: V(x0 + 1.15, 3.0, -2.2) });
  return o;
}

// ---------------------------------------------------------------- STUDY (x = 300): candle, chart
function drawChart(T2, st) {
  const key = JSON.stringify(st); if (T2.userData.key === key) return; T2.userData.key = key;
  const g = T2.userData.g, w = 1024, h = 640;
  g.fillStyle = D('#f4ead2'); g.fillRect(0, 0, w, h); g.strokeStyle = D('#8a5a2a'); g.lineWidth = 16; g.strokeRect(0, 0, w, h);
  g.fillStyle = D('#2a1a2c'); g.font = '900 46px "CapFont", sans-serif'; g.textAlign = 'center'; g.fillText('MOTHERS WHO DIED', w / 2, 66);
  const x0 = 110, x1 = 960, y0 = 560, y1 = 120, N = 12;
  g.strokeStyle = D('#6a5a7a'); g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0); g.lineTo(x1, y0); g.stroke();
  g.lineWidth = 2; g.setLineDash([10, 10]); for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x0, y0 - k * 105); g.lineTo(x1, y0 - k * 105); g.stroke(); } g.setLineDash([]);
  const I = k => { const base = 380 + Math.sin(k * 1.7) * 30; const drop = st.drop || 0, cut = 7; return k < cut ? base : lerpN(base, 92 + Math.sin(k) * 10, Math.min(1, drop * (1 + (k - cut) * .4))); };
  const II = k => 92 + Math.sin(k * 2.3) * 14;
  const line = (f, col, n) => { g.strokeStyle = D(col); g.lineWidth = 12; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / N, y = y0 - f(k); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
  const n = Math.max(1, Math.round(N * (st.grow ?? 1)));
  line(II, '#2f6ad8', n); line(I, '#d8323a', n);
  g.font = '900 40px "CapFont", sans-serif'; g.textAlign = 'left';
  g.fillStyle = D('#d8323a'); g.fillText('I DOCTORS', x0 + 20, y0 - I(0) - 26); g.fillStyle = D('#2f6ad8'); g.fillText('II MIDWIVES', x0 + 20, y0 - II(0) - 26);
  if (st.icons) {                                       // the guesses he crossed out: air, crowding, how they lie, the priest's bell
    g.fillStyle = D('#f4ead2', .92); g.fillRect(14, 90, w - 28, h - 104);
    const items = ['AIR?', 'CROWDING?', 'POSTURE?', 'BELL?'];
    items.forEach((s, i) => {
      const cx = 140 + i * 248, cy = 330;
      g.fillStyle = D(['#7ab8e8', '#e8a86a', '#9ad08a', '#e8c84a'][i]); g.beginPath(); g.arc(cx, cy - 40, 92, 0, 6.29); g.fill(); g.strokeStyle = D('#2a1a2c'); g.lineWidth = 8; g.stroke();
      g.fillStyle = D('#2a1a2c'); g.font = '900 38px "CapFont", sans-serif'; g.textAlign = 'center'; g.fillText(s, cx, cy + 110);
      g.lineWidth = 10; g.beginPath();
      if (i === 0) { for (let k = 0; k < 3; k++) { g.moveTo(cx - 60, cy - 80 + k * 32); g.bezierCurveTo(cx - 20, cy - 110 + k * 32, cx + 10, cy - 50 + k * 32, cx + 60, cy - 80 + k * 32); } }
      if (i === 1) { for (let k = 0; k < 3; k++) { g.rect(cx - 66 + k * 46, cy - 70, 38, 60); } }
      if (i === 2) { g.rect(cx - 62, cy - 40, 124, 30); g.moveTo(cx - 62, cy - 10); g.lineTo(cx - 62, cy + 10); g.moveTo(cx + 62, cy - 10); g.lineTo(cx + 62, cy + 10); g.arc(cx - 40, cy - 60, 18, 0, 6.29); }
      if (i === 3) { g.moveTo(cx - 40, cy - 10); g.quadraticCurveTo(cx - 40, cy - 100, cx, cy - 100); g.quadraticCurveTo(cx + 40, cy - 100, cx + 40, cy - 10); g.closePath(); g.moveTo(cx, cy - 100); g.lineTo(cx, cy - 120); }
      g.stroke();
      const x = (st.icons[i] || 0); if (x > 0) { g.strokeStyle = D('#d8202a'); g.lineWidth = 22; g.beginPath(); g.moveTo(cx - 90, cy - 130); g.lineTo(cx - 90 + 180 * Math.min(1, x * 2), cy - 130 + 180 * Math.min(1, x * 2)); if (x > .5) { g.moveTo(cx + 90, cy - 130); g.lineTo(cx + 90 - 180 * (x - .5) * 2, cy - 130 + 180 * (x - .5) * 2); } g.stroke(); }
    });
  }
  T2.needsUpdate = true;
}
function buildStudy(scene) {
  const x0 = X.study, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), painted(woodTex({ base: '#8a5a3a', rep: [1.2, 1.2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wp = painted(wallpaper({ rep: [3, 1.5] }));
  P(g, 6, 3.2, 0, 1.6, -2.8, 0, wp); P(g, 6, 3.2, 2.8, 1.6, 0, -Math.PI / 2, wp);
  const lw = new THREE.Group(); g.add(lw);                       // the left wall with a window (night, cool)
  const lwm = painted(wallpaper({ rep: [1, 1.5] }));
  for (const [w, h, z, y] of [[2.0, 3.2, -1.8, 1.6], [2.4, 3.2, 1.6, 1.6], [1.6, .9, .0, .45], [1.6, .9, .0, 2.75]]) P(g, w, h, -2.8, y, z, Math.PI / 2, lwm);
  P(g, 1.6, 1.4, -2.95, 1.6, 0, Math.PI / 2, new THREE.MeshBasicMaterial({ color: HDR(.45, .55, 1.15) }));
  for (const dz of [-.8, 0, .8]) B(g, .08, 1.5, .07, -2.76, 1.6, dz, flat('#e8dcc0')); for (const y of [.9, 1.6, 2.3]) B(g, .08, .07, 1.7, -2.76, y, 0, flat('#e8dcc0'));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), flat('#5a4a5a')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.2; g.add(ceil);
  B(g, 6, .16, .06, 0, .9, -2.76, flat('#6a4a3a')); B(g, .06, .16, 6, 2.76, .9, 0, flat('#6a4a3a'));
  // the desk: papers, books, an inkwell, the candle (key)
  const dw = painted(woodTex({ base: '#7a4a2a', rep: [1, 1] }));
  B(g, 1.7, .07, .85, 0, .78, -1.3, dw); for (const [dx, dz] of [[-.78, -.36], [.78, -.36], [-.78, .36], [.78, .36]]) B(g, .07, .78, .07, dx, .39, -1.3 + dz, dw);
  B(g, 1.6, .5, .05, 0, .5, -1.7, dw);
  const paperM = flat('#f6efdc'); for (let k = 0; k < 6; k++) { const p = B(g, .3, .006, .22, -.1 + (k % 3) * .22 + Math.sin(k) * .05, .82 + k * .004, -1.2 + Math.floor(k / 3) * .18, paperM); p.rotation.y = Math.sin(k * 3) * .4; }
  for (const [c, y] of [['#b8323a', .85], ['#3a5a9a', .91], ['#2f7a5a', .97]]) B(g, .36, .06, .26, .55, y, -1.5, flat(c));
  Cy(g, .05, .06, .07, .35, .85, -1.1, flat('#2a2236'));
  Cy(g, .06, .07, .03, -.55, .83, -1.4, flat('#e0a83c')); Cy(g, .025, .025, .2, -.55, .94, -1.4, flat('#f4efe4'));
  o.flame = flame(g, -.55, 1.075, -1.4, 1.1); o.flamePos = V(x0 - .55, 1.08, -1.4);
  // the chart on the right wall
  o.chart = canvasTex(1024, 640, () => {}); const ch = P(g, 2.2, 1.375, 2.74, 1.75, -.4, -Math.PI / 2, new THREE.MeshLambertMaterial({ map: o.chart })); o.chartPos = V(x0 + 2.74, 1.75, -.4);
  B(g, .05, 1.48, 2.3, 2.77, 1.75, -.4, flat('#6a3a24'));
  // the pile of letters (scene 31)
  o.letters = new THREE.Group(); g.add(o.letters); for (let k = 0; k < 14; k++) { const p = B(o.letters, .26, .008, .18, .1 + Math.sin(k * 7) * .2, .82 + k * .012, -1.25 + Math.cos(k * 5) * .1, paperM); p.rotation.y = k * .7; }
  // a bookshelf by the back wall
  B(g, 1.0, 2.2, .3, -1.9, 1.1, -2.6, dw); for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) B(g, .1, .3 + (k % 3) * .04, .22, -2.3 + k * .13, .4 + r * .52, -2.55, flat(['#b8323a', '#3a5a9a', '#d8a441', '#2f7a5a'][(k + r) % 4]));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#6a78d8', '#3a2c58', 1.15));
  const cl = pointKey('#ffb466', 7, V(x0 - .55, 1.15, -1.3), 9, 1.2); Lg.add(cl); o.candle = cl;
  const moon = spotKey('#8aa6ff', 5, V(x0 - 6, 3.4, 0), V(x0 - .6, 0, .4), .35, { near: 2, far: 14 }); Lg.add(moon); Lg.add(moon.target);
  const cg = glow(scene, [x0 - .55, 1.08, -1.4], '#ffb25c', .5, .5);
  const mb = beam(scene, [x0 - 2.8, 1.6, 0], [x0 - .6, .1, .45], { r0: .65, r1: .9, color: '#a9bcff', strength: .14 });
  shadows(g);
  Object.assign(o, { L: Lg, extra: [cg, mb], bg: null, fog: null });
  return o;
}

// ---------------------------------------------------------------- ANATOMY (x = 400): skylight, white tiles
function buildAnat(scene) {
  const x0 = X.anat, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), painted(stoneTex({ base: '#8a8aa8', bw: 128, bh: 128, rep: [2, 2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const tiles = painted(tileTex({ a: '#eef2f8', b: '#d4e0f0', motif: '#5a7ac0', rep: [8, 5] })), up = painted(stoneTex({ base: '#9aa8c8', bw: 256, bh: 128, rep: [2, 1] }));
  for (const [x, z, ry] of [[0, -4, 0], [-4, 0, Math.PI / 2], [4, 0, -Math.PI / 2]]) { P(g, 8, 2.6, x, 1.3, z, ry, tiles); P(g, 8, 2.6, x, 3.9, z, ry, up); }
  for (const [w, x, z, ry] of [[8, 0, -3.94, 0], [8, -3.94, 0, Math.PI / 2], [8, 3.94, 0, Math.PI / 2]]) { const b = B(g, w, .1, .1, x, 2.62, z, flat('#4a5a8a')); b.rotation.y = ry; }
  // the ceiling with a skylight (the cool key light comes from it)
  for (const [w, d, x, z] of [[8, 3.2, 0, -2.4], [8, 3.2, 0, 2.4], [3.2, 1.6, -2.4, 0], [3.2, 1.6, 2.4, 0]]) B(g, w, .15, d, x, 5.2, z, flat('#b8c0d8'));
  P(g, 1.6, 1.6, 0, 5.6, 0, 0, new THREE.MeshBasicMaterial({ color: HDR(1.4, 1.5, 1.8), side: THREE.DoubleSide })).rotation.x = Math.PI / 2;
  for (const d of [-.5, .5]) { B(g, 1.6, .06, .06, 0, 5.2, d, flat('#3a3a4a')); B(g, .06, .06, 1.6, d, 5.2, 0, flat('#3a3a4a')); }
  // the stone table with a sheet over the shape on it; a tray of instruments
  const stone = flat('#b8b8c8'); B(g, 2.2, .14, 1.0, 0, .92, 0, stone); Cy(g, .2, .3, .85, 0, .425, 0, stone);
  const sh = flat('#dcdae8'); B(g, 1.8, .14, .62, -.05, 1.06, 0, sh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.17, 18, 12), sh); head.scale.set(1, .7, 1); head.position.set(-.82, 1.12, 0); g.add(head);
  const fold = B(g, .06, .5, .9, .95, .82, 0, sh);
  B(g, .5, .04, .32, .3, .99, .7, flat('#c8ccd8')); for (let k = 0; k < 4; k++) B(g, .2, .015, .025, .25 + k * .03, 1.02, .62 + k * .05, flat('#e8ecf4'));
  B(g, .6, 1.4, .4, 3.4, .7, -3.4, painted(woodTex({ base: '#7a5a3a', rep: [.5, .5] })));
  for (let k = 0; k < 5; k++) Cy(g, .07, .07, .22, 3.2 + (k % 3) * .14, 1.52, -3.4 + Math.floor(k / 3) * .14, flat(['#7ab8a8', '#c8a86a', '#a8c8e8'][k % 3]));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#b8c4ff', '#5a5078', 1.4));
  const sky = spotKey('#e8f0ff', 3.2, V(x0 + .3, 11, .4), V(x0 - .2, 0, -.2), .3, { near: 4, far: 16 }); Lg.add(sky); Lg.add(sky.target);
  const warm = new THREE.PointLight('#ffb070', 2.5, 6, 1.4); warm.position.set(x0 + 3.0, 2.2, -3.0); Lg.add(warm);
  const lamp = B(g, .2, .28, .2, 3.0, 2.25, -3.75, new THREE.MeshBasicMaterial({ color: HDR(2.6, 1.8, .7) })); lamp.userData.noShadow = true;
  const lg = glow(scene, [x0 + 3.0, 2.25, -3.7], '#ffb25c', .9, .5);
  const bm = beam(scene, [x0, 5.5, 0], [x0 - .2, .1, -.2], { r0: .8, r1: 1.4, color: '#dde8ff', strength: .09 });
  shadows(g);
  Object.assign(o, { L: Lg, extra: [lg, bm], bg: null, fog: null });
  return o;
}

// ---------------------------------------------------------------- KITCHEN (x = 500): knife, chicken, bread
function buildKitch(scene) {
  const x0 = X.kitch, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), painted(woodTex({ base: '#a8743e', rep: [1.5, 1.5] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  P(g, 6, 3, 0, 1.5, -1.6, 0, painted(tileTex({ a: '#f2f6fa', b: '#bcd2ee', motif: '#3a6ac0', rep: [10, 5] })));
  const tw = painted(woodTex({ base: '#b8844a', rep: [1, 1] }));
  B(g, 2.4, .08, 1.1, 0, .88, -.6, tw); for (const [dx, dz] of [[-1.1, -1], [1.1, -1], [-1.1, -.15], [1.1, -.15]]) B(g, .08, .88, .08, dx, .44, dz, tw);
  B(g, .9, .04, .5, 0, .94, -.55, painted(woodTex({ base: '#d8a868', rep: [.8, .8] })));
  const pink = flat('#f0a8a0'), meat = flat('#e88a88');
  o.chicken = new THREE.Group(); o.chicken.position.set(x0 - .22, .99, -.55); scene.add(o.chicken);
  const body = new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), pink); body.scale.set(1.25, .8, 1); o.chicken.add(body);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.04, .08, 4, 8), meat); leg.position.set(.14, .02, s * .08); leg.rotation.z = -1.2; o.chicken.add(leg); }
  o.chicken.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  o.bread = new THREE.Group(); o.bread.position.set(x0 + .24, .99, -.55); scene.add(o.bread);
  const loaf = new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), flat('#c8823a')); loaf.scale.set(1.4, .7, .85); o.bread.add(loaf);
  for (let k = -1; k <= 1; k++) { const cut = new THREE.Mesh(new THREE.BoxGeometry(.012, .03, .17), flat('#f2d8a0')); cut.position.set(k * .07, .085, 0); cut.rotation.z = .3; o.bread.add(cut); }
  o.bread.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // the knife: origin at the tip of the blade, the blade along -x
  const kn = new THREE.Group(); const blade = new THREE.Mesh(new THREE.BoxGeometry(.2, .045, .006), new THREE.MeshLambertMaterial({ color: '#dfe4ee', emissive: '#30343c' })); blade.position.x = .1; kn.add(blade);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(.12, .03, .022), flat('#5a3020')); hd.position.x = .26; kn.add(hd);
  kn.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(kn); o.knife = kn;
  // a window with the sun on the left (key), a jug and a pot for colour
  P(g, 1.2, 1.0, -1.4, 1.75, -1.58, 0, new THREE.MeshBasicMaterial({ color: HDR(1.6, 1.45, 1.1) }));
  for (const dx of [-.6, 0, .6]) B(g, .06, 1.1, .06, -1.4 + dx, 1.75, -1.55, flat('#f0e6cc')); for (const y of [1.25, 2.25]) B(g, 1.3, .06, .06, -1.4, y, -1.55, flat('#f0e6cc'));
  Cy(g, .1, .08, .26, .85, 1.05, -.9, flat('#3f7fd6')); Cy(g, .14, .12, .2, -.85, 1.02, -.95, flat('#c8663a'));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#c8d4ff', '#8a7090', 1.7));
  const sunDir = V(.55, -.62, .55).normalize(); const sun = dirLight('#ffd49a', 3.4, V(x0, .9, -.5), sunDir, 3); Lg.add(sun); Lg.add(sun.target);
  shadows(g);
  smokes.germs = new Smoke(scene, { color: '#7aff9a', maxPoints: 600, H: C.H, additive: true, near: .2 });
  Object.assign(o, { L: Lg, extra: [o.chicken, o.bread, kn], bg: null, fog: null, sunDir });
  return o;
}

// ---------------------------------------------------------------- LECTURE HALL (x = 600)
function buildLect(scene) {
  const x0 = X.lect, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), painted(woodTex({ base: '#9a6a44', rep: [2, 2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wall = painted(stoneTex({ base: '#5a6aa8', bw: 256, bh: 128, rep: [3, 2] }));
  P(g, 12, 6, 0, 3, -7, 0, wall); P(g, 14, 6, -6, 3, 0, Math.PI / 2, wall); P(g, 14, 6, 6, 3, 0, -Math.PI / 2, wall); P(g, 12, 6, 0, 3, 7, Math.PI, wall);
  const panel = painted(canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#8a5a3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a3420'; c.lineWidth = 8; for (let x = 0; x < w; x += 128) c.strokeRect(x + 14, 20, 100, h - 40); c.strokeStyle = '#c8945a'; c.lineWidth = 3; for (let x = 0; x < w; x += 128) c.strokeRect(x + 24, 30, 80, h - 60); }, [6, 1]));
  for (const [x, z, ry, w] of [[0, -6.94, 0, 12], [-5.94, 0, Math.PI / 2, 14], [5.94, 0, -Math.PI / 2, 14]]) P(g, w, 1.4, x, .7, z, ry, panel);
  // tiers of benches rising away from the lectern
  const wood = painted(woodTex({ base: '#8a5634', rep: [2, .4] }));
  o.tiers = [];
  for (let k = 0; k < 3; k++) { const y = k * .5, z = -1.6 - k * 1.6; B(g, 10, y + .02, 1.6, 0, (y + .02) / 2, z - .1, wood); B(g, 10, .1, .4, 0, y + .45, z + .55, wood); B(g, 10, .45, .08, 0, y + .225, z + .74, wood); o.tiers.push([y, z]); }
  // the lectern, a chalkboard with the chart, the chandelier (key)
  B(g, .8, 1.1, .5, 0, .55, 2.6, wood); B(g, .9, .06, .6, 0, 1.13, 2.55, wood);
  o.board = canvasTex(1024, 640, () => {}); P(g, 3.0, 1.875, 0, 2.6, 6.9, Math.PI, new THREE.MeshLambertMaterial({ map: o.board })); B(g, 3.2, 2.05, .06, 0, 2.6, 6.96, flat('#5a3420'));
  const ch = new THREE.Group(); ch.position.set(x0, 4.6, -1.5); scene.add(ch); o.chand = ch;
  const brass = flat('#e0a83c'); const rg = new THREE.Mesh(new THREE.TorusGeometry(.9, .03, 6, 40), brass); rg.rotation.x = Math.PI / 2; ch.add(rg); const rod = Cy(ch, .02, .02, 1.6, 0, .8, 0, brass);
  o.chFl = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; Cy(ch, .025, .025, .16, Math.cos(a) * .9, .1, Math.sin(a) * .9, flat('#f4efe4')); o.chFl.push(flame(ch, Math.cos(a) * .9, .23, Math.sin(a) * .9, 1.4)); }
  ch.traverse(m => { if (m.isMesh) m.userData.noShadow = true; });
  // two tall windows (cool) on the right
  for (const z of [-3.5, 2.5]) { P(g, 1.4, 2.6, 5.92, 3.2, z, -Math.PI / 2, new THREE.MeshBasicMaterial({ color: HDR(.55, .65, 1.2) })); for (const dz of [-.7, 0, .7]) B(g, .08, 2.7, .07, 5.88, 3.2, z + dz, flat('#e8dcc0')); }
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#7a86e0', '#3a2c58', 1.3));
  const key = pointKey('#ffc070', 14, V(x0, 4.6, -1.5), 16, 1.0); Lg.add(key);
  const front = new THREE.PointLight('#ffb466', 4, 7, 1.4); front.position.set(x0, 3, 3); Lg.add(front);
  const cg = glow(scene, [x0, 4.8, -1.5], '#ffc070', 3.0, .45);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [ch, cg], bg: null, fog: null, keyPos: V(x0, 4.6, -1.5) });
  return o;
}

// ---------------------------------------------------------------- CELL (x = 700): moonlight through bars
function buildCell(scene) {
  const x0 = X.cell, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const st = painted(stoneTex({ base: '#5a5480', bw: 160, bh: 80, rep: [1.5, 1] }));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), painted(stoneTex({ base: '#4a4468', bw: 128, bh: 128, rep: [1, 1] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  P(g, 5, 3.4, -2.5, 1.7, 0, Math.PI / 2, st); P(g, 5, 3.4, 2.5, 1.7, 0, -Math.PI / 2, st);
  for (const [w, h, x, y] of [[1.8, 3.4, -1.6, 1.7], [1.8, 3.4, 1.6, 1.7], [1.4, 2.1, 0, 1.05], [1.4, .5, 0, 3.15]]) P(g, w, h, x, y, -2.5, 0, st);
  P(g, 1.4, .8, 0, 2.5, -2.7, 0, new THREE.MeshBasicMaterial({ color: HDR(.6, .7, 1.4) }));
  for (let k = -2; k <= 2; k++) B(g, .05, .85, .05, k * .26, 2.5, -2.46, flat('#2a2638'));
  const cot = painted(woodTex({ base: '#6a4a3a', rep: [.6, .3] })); B(g, 1.9, .1, .8, -1.2, .45, -1.5, cot); B(g, 1.8, .1, .75, -1.2, .55, -1.5, flat('#8a8ab0')); for (const [dx, dz] of [[-.9, -.35], [.9, -.35], [-.9, .35], [.9, .35]]) B(g, .06, .45, .06, -1.2 + dx, .22, -1.5 + dz, cot);
  Cy(g, .1, .08, .14, 1.6, .07, -1.8, flat('#7a7a90'));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#4a58b8', '#221c40', 1.0));
  const bars = gobo((c, s) => { c.fillStyle = '#fff'; c.fillRect(s * .22, s * .3, s * .56, s * .4); c.fillStyle = '#000'; for (let k = -2; k <= 2; k++) c.fillRect(s * (.5 + k * .1) - 4, 0, 8, s); });
  const moon = spotKey('#9fb4ff', 9, V(x0, 5.4, -7.5), V(x0 + .2, 0, .4), .25, { map: bars, near: 3, far: 16, penumbra: .15 }); Lg.add(moon); Lg.add(moon.target);
  const bm = beam(scene, [x0, 2.5, -2.55], [x0 + .25, .05, .3], { r0: .55, r1: .9, color: '#a9bcff', strength: .17 });
  shadows(g);
  Object.assign(o, { L: Lg, extra: [bm], bg: null, fog: null, moon: V(x0, 5.4, -7.5) });
  return o;
}

// ---------------------------------------------------------------- LAB (x = 800) + MICRO (x = 850)
function buildLab(scene) {
  const x0 = X.lab, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), painted(woodTex({ base: '#8a5a3a', rep: [1.2, 1.2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wl = painted(wallpaper({ base: '#3a4a8a', stripe: '#34427c', dot: '#e8b84a', rep: [3, 1.5] }));
  P(g, 6, 3.2, 0, 1.6, -2.4, 0, wl); P(g, 6, 3.2, -3, 1.6, 0, Math.PI / 2, wl); P(g, 6, 3.2, 3, 1.6, 0, -Math.PI / 2, wl);
  const wood = painted(woodTex({ base: '#6a4a2a', rep: [1, 1] }));
  B(g, 2.2, .07, .8, 0, .9, -1.2, wood); B(g, 2.1, .85, .7, 0, .43, -1.2, wood);
  for (let r = 0; r < 2; r++) { B(g, 2.6, .05, .3, 0, 1.75 + r * .55, -2.25, wood); for (let k = 0; k < 9; k++) { const b = Cy(g, .06, .07, .22 + (k % 3) * .06, -1.1 + k * .27, 1.9 + r * .55, -2.25, new THREE.MeshLambertMaterial({ color: ['#e8384a', '#3fbcae', '#e8c84a', '#7a5ad8'][(k + r) % 4], transparent: true, opacity: .85 })); } }
  // the microscope (brass) and two swan-neck flasks
  const brass = flat('#d8a03c'), dark = flat('#2a2838');
  B(g, .26, .04, .2, .35, .955, -1.2, dark); Cy(g, .025, .025, .35, .35, 1.14, -1.3, brass); B(g, .16, .02, .16, .35, 1.08, -1.2, dark);
  const tube = Cy(g, .035, .035, .3, .35, 1.32, -1.2, brass); tube.rotation.x = .25; Cy(g, .025, .02, .06, .35, 1.49, -1.24, dark);
  o.eye = V(x0 + .35, 1.52, -1.24);
  for (const dx of [-.55, -.25]) { const f = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 12), new THREE.MeshLambertMaterial({ color: '#c8f0e8', transparent: true, opacity: .75 })); f.position.set(dx, 1.03, -1.1); g.add(f);
    const pts = []; for (let k = 0; k <= 12; k++) { const a = k / 12; pts.push(V(dx + a * .18, 1.12 + Math.sin(a * Math.PI) * .18 - a * .06, -1.1)); } const n = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .012, 6), new THREE.MeshLambertMaterial({ color: '#c8f0e8', transparent: true, opacity: .8 })); g.add(n); }
  // the oil lamp (key)
  Cy(g, .07, .09, .12, -.85, .99, -1.35, brass); const gl = new THREE.Mesh(new THREE.SphereGeometry(.08, 14, 10), new THREE.MeshBasicMaterial({ color: HDR(2.4, 1.7, .7) })); gl.scale.y = 1.4; gl.position.set(-.85, 1.15, -1.35); gl.userData.noShadow = true; g.add(gl);
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#7a88e8', '#3a2c58', 1.2));
  const lamp = pointKey('#ffb466', 7, V(x0 - .85, 1.2, -1.2), 9, 1.2); Lg.add(lamp);
  const lg = glow(scene, [x0 - .85, 1.15, -1.35], '#ffb25c', .7, .55);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [lg], bg: null, fog: null, lampPos: V(x0 - .85, 1.2, -1.2) });
  return o;
}
function drawMicro(T2, t) {
  const g = T2.userData.g, w = 1024, c = w / 2;
  g.fillStyle = D('#14122c'); g.fillRect(0, 0, w, w);
  const gr = g.createRadialGradient(c, c, 0, c, c, c * .92); gr.addColorStop(0, D('#f2f6e8')); gr.addColorStop(.85, D('#d8e8d8')); gr.addColorStop(1, D('#9ab8a8'));
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * .9, 0, 6.29); g.fill();
  g.save(); g.beginPath(); g.arc(c, c, c * .9, 0, 6.29); g.clip();
  const R = rng(5);
  for (let i = 0; i < 26; i++) {
    const kind = i % 3, bx = R() * w, by = R() * w, sp = .3 + R() * .5, ph = R() * 6;
    const x = (bx + Math.sin(t * sp + ph) * 40 + t * 12 * (R() - .5)) % w, y = by + Math.cos(t * sp * 1.3 + ph) * 30;
    const col = ['#4aa85a', '#8a5ad8', '#d8504a'][kind];
    g.save(); g.translate(x, y); g.rotate(ph + t * sp * .4);
    g.fillStyle = D(col); g.strokeStyle = D('#2a1a2c'); g.lineWidth = 5;
    if (kind === 0) { g.beginPath(); g.ellipse(0, 0, 46, 20, 0, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = D('#c8f0b0'); g.beginPath(); g.arc(-10, -4, 6, 0, 6.29); g.arc(14, 4, 5, 0, 6.29); g.fill(); }
    else if (kind === 1) { for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(k * 22 - 33, Math.sin(k + t * 3) * 6, 13, 0, 6.29); g.fill(); g.stroke(); } }
    else { g.beginPath(); g.arc(0, 0, 24, 0, 6.29); g.fill(); g.stroke(); g.lineWidth = 4; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); g.lineTo(Math.cos(a + .3 * Math.sin(t * 5)) * 40, Math.sin(a + .3 * Math.sin(t * 5)) * 40); g.stroke(); } }
    g.restore();
  }
  g.restore();
  g.strokeStyle = D('#2a2236'); g.lineWidth = 30; g.beginPath(); g.arc(c, c, c * .9, 0, 6.29); g.stroke();
  T2.needsUpdate = true;
}
function buildMicro(scene) {
  const x0 = X.micro, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  o.tex = canvasTex(1024, 1024, () => {});
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: o.tex, color: HDR(1.1, 1.1, 1.1) })); disc.position.set(0, 2, -2); g.add(disc);
  B(g, 8, .2, .2, 0, 6, -3, flat('#20203a'));
  const Lg = new THREE.Group(); scene.add(Lg); Lg.add(new THREE.HemisphereLight('#ffffff', '#888888', 1));
  Object.assign(o, { L: Lg, extra: [], bg: null, fog: null });
  return o;
}

// ---------------------------------------------------------------- CAST
export const LOOK = {
  semm: { cloth: '#3a3a5c', buttons: '#e8b84a', hair: '#3a2a24', mustache: '#3a2a24', height: 1.74, headW: 270, headH: 254 },
  kolle: { beard: '#b8b2bc', beardLen: .6, mustache: '#a8a2ac', cloth: '#7a4a32', buttons: '#e8b84a', height: 1.7, headW: 286, headH: 262 },
  prof1: { hat: 'tophat', hatColor: '#2e2a44', beard: '#d0cad4', beardLen: .5, cloth: '#6a2a4a', buttons: '#e8b84a', height: 1.76 },
  prof2: { hat: 'tophat', hatColor: '#5a3a2a', hatBand: '#2a2a3a', mustache: '#8a6a4a', cloth: '#2f5a4a', bodyW: 230, height: 1.7 },
  prof3: { hair: '#cfc8d0', mustache: '#cfc8d0', cloth: '#4a4a7a', trim: '#e0aa3e', height: 1.68 },
  student: { hat: 'kulah', hatColor: '#3d5a8a', cloth: '#5a8a4a', pocket: true, height: 1.66 },
  student2: { hair: '#8a5a32', cloth: '#c89a3a', buttons: '#7a4a2a', height: 1.64, headW: 262, headH: 246 },
  akush: { hat: 'bonnet', cloth: '#5a7ac8', apron: true, height: 1.6 },
  akush2: { hat: 'bonnet', cloth: '#b8563a', apron: true, height: 1.58, headW: 262, headH: 246 },
  mother1: { hat: 'nightcap', cloth: '#f0c8d8', clothDark: '#c89ab0', body: 'sit', collar: false, height: 1.2 },
  mother2: { hat: 'nightcap', hatTrim: '#8ab4e8', cloth: '#c8d8f4', clothDark: '#98a8d0', body: 'sit', collar: false, height: 1.2, headW: 266, headH: 250 },
  mother3: { hat: 'nightcap', hatTrim: '#e8c86a', cloth: '#f2e2b0', clothDark: '#c8b07a', body: 'sit', collar: false, height: 1.2, headW: 282, headH: 258 },
  woman: { hat: 'bonnet', hatColor: '#f0e2d0', hatShade: '#c8b8a8', cloth: '#a83a4a', apron: true, height: 1.6 },
  priest: { body: 'robe', cloth: '#2e2a40', trim: '#cfc8d8', height: 1.72, headW: 270, headH: 256 },
  pasteur: { beard: '#5a4a40', beardLen: .62, mustache: '#5a4a40', hair: '#5a4a40', cloth: '#2e3048', buttons: '#c8c8d8', height: 1.72 },
  cook: { hat: 'cook', cloth: '#3a7ab8', apron: true, mustache: true, hair: '#4a3020', height: 1.64 },
};

// ---------------------------------------------------------------- CAMERA (seconds from words)
function cameraPath() {
  const w = W, s = (name) => X[name];
  const K = (t, set, pos, look, fov = 48, more = {}) => ({ t, pos: [s(set) + pos[0], pos[1], pos[2]], look: [s(set) + look[0], look[1], look[2]], fov, creep: .28, ...more });
  const whip = { move: 'whip', dur: .32 };
  const keys = [
    // 1 hook: hands in the basin -> thrown out of the door -> the doctor on the steps
    K(0, 'ward1', [2.2, 1.5, -3.7], [3.35, 1.1, -4.95], 44, { creep: .32, drift: .04 }),
    K(w('выгнали') + .12, 'street', [-1.8, 1.7, 1.6], [-4, 1.6, -4.6], 50, { ...whip, creep: .3 }),
    K(w('заставлял') - .05, 'street', [-3.2, 1.25, -1.8], [-4.1, 1.15, -4.3], 42, { dur: .5 }),
    // 2 Vienna 1847: pull back to the facade under the moon; 3 two departments: the two doors
    K(T[2] + .2, 'street', [0, 2.2, 9], [0, 4.2, -5], 56, { dur: 1.6, creep: .2 }),
    K(T[3] + .5, 'street', [0, 1.6, 6.5], [0, 2.7, -6], 60, { dur: 1.4, creep: .22 }),
    // 4 doctors and students / midwives
    K(T[4] + .1, 'ward1', [2.6, 1.6, 6.2], [-1.5, 1.2, -1.5], 50, { ...whip }),
    K(w('другом') - .05, 'ward2', [2.6, 1.6, 6.2], [-1.5, 1.2, -1.5], 50, { ...whip }),
    // 5 mothers died far more often in the first: a slow push onto a sick mother
    K(T[5] + .1, 'ward1', [.2, 1.45, -.2], [-3.3, .95, -3.4], 46, { ...whip, creep: .3 }),
    // 6 women begged on their knees; 7 some gave birth in the street
    K(T[6] + .1, 'street', [-1.6, 1.4, -1.8], [-4.1, 1.0, -4.6], 48, { ...whip }),
    // 8 Semmelweis lost sleep; 9 the guesses on the wall; 10 the priest; 11 nothing changed
    K(T[8] + .1, 'study', [.4, 1.35, .9], [-.05, 1.25, -1.7], 46, { ...whip }),
    K(T[9] + .15, 'study', [.3, 1.6, 1.1], [2.74, 1.75, -.4], 44, { dur: .8 }),
    K(T[11] + .1, 'study', [.6, 1.4, 1.3], [.2, 1.2, -1.7], 48, { ...whip }),
    // 12 a misfortune; 13 the cut; 14 he died
    K(T[13] + .1, 'anat', [1.4, 1.7, 2.2], [.1, 1.15, -.6], 48, { ...whip, creep: .25 }),
    K(w('режет') - .1, 'anat', [.75, 1.4, .55], [.25, 1.2, -.7], 38, { dur: .3 }),
    K(T[14] + .1, 'study', [.8, 1.35, .6], [-.05, 1.3, -1.7], 44, { ...whip }),
    K(w('теми') - .2, 'ward1', [-.8, 1.3, -1.4], [-3.3, .95, -3.4], 42, { ...whip }),
    // 15 he understood (a fast push in on his face)
    // 16 the doctors' morning began in the anatomy room; 17 then straight to the ward without washing
    K(T[16] + .1, 'anat', [-2.2, 1.9, 3.2], [.2, 1.1, -.4], 52, { ...whip }),
    K(T[17] + .1, 'ward1', [1.2, 1.55, -1.6], [3.4, 1.3, -6.2], 50, { ...whip }),
    // 18 invisible particles on their hands
    K(T[18] + .1, 'ward1', [.8, 1.4, -3.0], [2.0, 1.15, -4.5], 40, { dur: .6, creep: .3 }),
    // 19 the midwives never touched the dead
    // 20-21 like cutting bread with the knife you used on raw chicken
    K(T[20] + .1, 'kitch', [.1, 1.45, .55], [0, .95, -.55], 44, { ...whip }),
    K(T[21] + .1, 'kitch', [.35, 1.12, -.1], [.22, .98, -.55], 36, { dur: .6, creep: .32 }),
    // 22 the basin and the order; 23 the line drops; 24 a victory
    K(T[22] + .1, 'ward1', [1.0, 1.55, -2.3], [3.3, 1.3, -5.0], 50, { ...whip }),
    K(T[23] + .1, 'study', [.3, 1.6, 1.0], [2.74, 1.75, -.4], 44, { ...whip, creep: .25 }),
    // 25-29 the professors: fury, the quote, the laughter
    K(T[25] + .1, 'lect', [0, 1.6, 2.2], [0, 1.6, -3.2], 56, { ...whip }),
    K(T[28] + .05, 'lect', [.4, 1.85, 1.6], [-1.1, 1.3, -1.4], 40, { dur: .35 }),
    K(T[29] + .1, 'lect', [0, 1.8, 1.6], [0, 1.7, -3.4], 58, { dur: .6 }),
    // 30 mocked and driven out of Vienna (the door again)
    K(T[30] + .1, 'street', [-1.4, 1.6, 1.8], [-4, 1.4, -4.6], 50, { ...whip }),
    K(w('Вены') - .3, 'street', [-1.0, 2.0, 5.0], [-2.4, 1.2, -1], 54, { dur: .8 }),
    // 31 angry letters; 32 the asylum
    // 33 Pasteur proved it; 34 the killers under the microscope
    K(T[33] + .15, 'lab', [.9, 1.5, .8], [.1, 1.25, -1.3], 46, { ...whip }),
    K(T[34] - .1, 'micro', [0, 2, 2.2], [0, 2, -2], 60, { ...whip, creep: .2 }),
    // 35 the world understood; 36 every time you wash your hands (back to the first frame: it loops)
    K(T[36] + .1, 'ward1', [2.0, 1.5, -3.5], [3.3, 1.1, -4.95], 46, { ...whip, creep: .3 }),
    K(DUR - .3, 'ward1', [2.3, 1.5, -3.75], [3.35, 1.1, -4.95], 44, { dur: 2.5, creep: .3 }),
  ];
  keys.sort((a, b) => a.t - b.t);
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(w('выгнали') + .3, 1.0); cp.kick(w('режет') + .05, .8); cp.kick(w('хлоркой') + .05, .5);
  cp.kick(w('ярости') + .02, .6); cp.kick(w('чисты') + .02, .8); cp.kick(w('выгоняют') + .3, 1.0);
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  { const W0 = W, MAP = {"Вена|1": ["Vienna", 1], "Вены|1": ["Vienna", 2], "Воздух|1": ["air", 1], "Его|2": ["They", 1], "Женщины|1": ["Women", 1], "Молодой|1": ["young", 1], "Ничего|1": ["Nothing", 1], "Пастер|1": ["Pasteur", 1], "Понимаете|1": ["You", 1], "Так|1": ["So", 1], "Теснота|1": ["crowding", 1], "Это|1": ["Its", 1], "врачей|1": ["And", 1], "выгнали|1": ["fired", 1], "выгоняют|1": ["drove", 1], "докажет|1": ["prove", 1], "другой|1": ["other", 1], "другом|1": ["other", 1], "заставлял|1": ["making", 1], "звон|1": ["fit", 1], "коллеги|1": ["colleagues", 2], "одном|1": ["one", 1], "понял|1": ["cause", 1], "потом|1": ["Then", 2], "принимать|1": ["deliver", 1], "разы|2": ["dramatically", 1], "режет|1": ["cut", 1], "роддоме|1": ["maternity", 1], "руки|2": ["gentlemans", 1], "смертность|1": ["deaths", 1], "ставит|1": ["put", 1], "сходится|1": ["fit", 1], "сырую|1": ["raw", 1], "теми|1": ["same", 1], "тут|1": ["Then", 1], "умирает|1": ["dead", 1], "умоляют|1": ["begged", 1], "хлоркой|1": ["chlorine", 1], "через|1": ["few", 1], "чисты|1": ["clean", 1], "ярости|1": ["furious", 1]}; W = (w, n = 1) => { const k = MAP[w + '|' + n]; return k ? W0(k[0], k[1]) : W0(w, n); }; }   // English version: the Russian anchors point at English words
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .55) * FPS) / FPS;
  const s0 = (w, n, d = 0) => W(w, n) + d;
  // the scene numbers of the long version; the ones this cut skips get the start of the next one (zero length)
  T = { 1: 0, 2: s0('Вена'), 3: s0('роддоме', 1, -.3), 4: s0('одном', 1, -.15), 5: s0('врачей', 1, -.25), 6: s0('Женщины'), 8: s0('Молодой'), 9: s0('Воздух', 1, -.1),
    11: s0('Ничего', 1, -.05), 13: s0('тут', 1, -.12), 14: s0('через', 1, -.1), 16: s0('Понимаете'), 17: s0('потом', 1, -.12), 18: s0('принимать', 1, -.2), 20: s0('Это', 1), 21: s0('сырую', 1, -.3),
    22: s0('ставит', 1, -.5), 23: s0('смертность', 1, -.1), 25: s0('коллеги', 1, -.15), 28: s0('руки', 2), 29: s0('Его', 2), 30: s0('выгоняют', 1, -.2), 33: s0('Пастер', 1, -.45), 34: s0('докажет', 1, .3), 36: s0('Так') };
  for (let i = 36; i >= 1; i--) if (T[i] == null) T[i] = T[i + 1];
  const { scene } = ctx;
  await document.fonts.ready;
  sets.ward1 = buildWard(scene, X.ward1, false); sets.ward2 = buildWard(scene, X.ward2, true);
  sets.street = buildStreet(scene); sets.study = buildStudy(scene); sets.anat = buildAnat(scene); sets.kitch = buildKitch(scene);
  sets.lect = buildLect(scene); sets.cell = buildCell(scene); sets.lab = buildLab(scene); sets.micro = buildMicro(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  for (const k of ['mother1', 'mother2', 'mother3']) cast[k + 'b'] = new Toon(LOOK[k], scene);
  cast.prof1b = new Toon(LOOK.prof1, scene); cast.prof2b = new Toon(LOOK.prof2, scene); cast.student3 = new Toon(LOOK.student, scene);
  dyn.armL = new Arm3D(scene, cast.semm); dyn.armR = new Arm3D(scene, cast.semm); dyn.armC = new Arm3D(scene, cast.cook);
  dyn.blood = new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), new THREE.MeshBasicMaterial({ color: '#d8202a' })); dyn.blood.layers.set(1); scene.add(dyn.blood);
  // foam at the hands in the basin, and the green "invisible particles"
  smokes.foam = new Smoke(scene, { color: '#ffffff', maxPoints: 300, H: ctx.H, near: .3 });
  smokes.foam.wisps.push({ n: 120, size: .02, alpha: .85, speed: .15, on: () => dyn.washing,
    path: (u, t, i) => { const b = sets.ward1.basin, a = i * 2.4 + t * 2; return [b.x + Math.cos(a) * .12 * (1 - u * .3), b.y + .02 + u * .08 + Math.sin(i) * .02, b.z + Math.sin(a) * .1]; } });
  smokes.hands = new Smoke(scene, { color: '#6aff8a', maxPoints: 700, H: ctx.H, additive: true, near: .3 });
  dyn.germHands = [];
  smokes.hands.wisps.push({ n: 240, size: .016, alpha: .9, speed: .3, on: () => dyn.germHands.length > 0,
    path: (u, t, i) => { const p = dyn.germHands[i % dyn.germHands.length] || V(); const a = i * 1.7 + t * 2.2; return [p.x + Math.cos(a) * .06 * (1 + u), p.y + Math.sin(i * 3.1 + t) * .05 + u * .05, p.z + Math.sin(a) * .06 * (1 + u)]; } });
  smokes.drift = new Smoke(scene, { color: '#6aff8a', maxPoints: 300, H: ctx.H, additive: true, near: .3 });
  smokes.drift.wisps.push({ n: 160, size: .02, alpha: .8, speed: .18, on: () => !!dyn.driftFrom,
    path: (u, t, i) => { const a = dyn.driftFrom, b = dyn.driftTo; const k = (u + i * .013) % 1; return [lerpN(a.x, b.x, k) + Math.sin(i * 2 + t * 3) * .08, lerpN(a.y, b.y, k) + Math.sin(k * Math.PI) * .3 + Math.cos(i + t * 2) * .04, lerpN(a.z, b.z, k) + Math.cos(i * 3 + t * 2) * .08]; } });
  smokes.germs.wisps.push({ n: 160, size: .012, alpha: .9, speed: .25, on: () => dyn.germOn,
    path: (u, t, i) => { const p = dyn.germAt || V(); const a = i * 2.2 + t * 1.5; return [p.x + Math.cos(a) * .05 * (.6 + u), p.y + .01 + Math.sin(i * 1.3 + t) * .015 + u * .03, p.z + Math.sin(a) * .04 * (.6 + u)]; } });
  dyn.cam = cameraPath();
  const cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  cue(T[4], 'whoosh'); cue(T[12], 'whoosh'); cue(T[25], 'whoosh');
  CUES.length = 0;   // this version is narrated without music or effects (the user asked for the voice only)
}

// ---------------------------------------------------------------- PER FRAME
const NAMES = Object.keys(X);
const vis = (s, on) => { const o = sets[s]; o.g.visible = on; o.L.visible = on; (o.extra || []).forEach(e => e.visible = on); };
const GRADE = { ward1: [1.0, .99, 1.02], ward2: [1.04, 1.0, .95], street: [.95, .96, 1.07], study: [.98, .97, 1.04], anat: [.96, .98, 1.05], kitch: [1.03, 1.0, .96], lect: [1.02, .98, 1.0], cell: [.92, .95, 1.1], lab: [1.0, .97, 1.03], micro: [1, 1, 1] };
const FACE = { ward1: [1, .99, .98], ward2: [1, .99, .96], street: [.94, .95, 1], study: [.99, .97, .95], anat: [.96, .98, 1], kitch: [1, .99, .97], lect: [1, .98, .95], cell: [.9, .93, 1], lab: [.99, .97, .96], micro: [1, 1, 1] };
const DAY = '#e6e1f4', NIGHT = '#c9c5ee', WARMSH = '#efe0e0';
export function frame(t, ctx) {
  const { cam, scene, env } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const x = cam.position.x;
  const where = NAMES.slice().reverse().find(n => x >= X[n] - 40) || 'ward1';
  for (const s of NAMES) vis(s, s === where);
  scene.background = sets[where].bg || new THREE.Color(D('#1e1a30'));
  scene.fog = sets[where].fog;
  const A = (w, n) => W(w, n) - 2 / FPS;
  const bl = (seed, ...swaps) => blinkAt(t, seed, swaps, FPS);
  const tint = FACE[where].map((v, i) => v / GRADE[where][i]);
  for (const c of Object.values(cast)) c.hide();
  dyn.armL.hide(); dyn.armR.hide(); dyn.armC.hide(); dyn.blood.visible = false;
  dyn.washing = false; dyn.germHands = []; dyn.driftFrom = null; dyn.germOn = false;
  const sec = (() => { let k = 1; for (let i = 1; i <= 36; i++) if (t >= T[i] - .35) k = i; return k; })();
  const show = (name, lx, ly, lz, p, castFrom, isDir) => { const c = cast[name]; c.show(); c.place(X[where] + lx, ly, lz, cam, tint); c.draw(p); if (castFrom) c.castFrom(castFrom, isDir); return c; };
  const talk = (a, b) => t > a && t < b ? (env.length ? flap(env, t) : .25 + .75 * Math.abs(Math.sin(t * 17))) : 0;
  let look = { focus: 4, coc: 0, range: 4 };
  const focusOn = (p, coc = 5, range = 2.5) => ({ focus: cam.position.distanceTo(p), coc, range });
  if (where === 'ward1' || where === 'ward2') {
    const o = sets[where], w1 = where === 'ward1';
    const happy = sec >= 35 || !w1;
    o.sun.intensity = w1 ? (happy ? 3.6 : sec >= 22 ? 3.2 : 2.6) : 3.6;
    if (w1) o.sign.visible = sec >= 22;
    const lit = -1, sh = { lit, shade: DAY, rim: { color: '#ffd9a0', a: .28 } };
    // mothers in the beds: sick in the first ward (until the basin), well in the second and at the end
    const mood = happy ? 'smile' : sec >= 22 ? 'neutral' : 'worried';
    [['mother1', 0], ['mother2', 1], ['mother3', 2], ['mother1b', 3], ['mother2b', 4], ['mother3b', 5]].forEach(([n, i]) => {
      const z = o.beds[i], sick = !happy && sec < 22 && i % 2 === 0;
      show(n, -3.08, .42, z, { expr: sick ? 'worried' : mood, look: .5, lookY: sick ? .3 : 0, sweat: sick ? 1 : 0, blink: bl(10 + i, T[22], T[35]), armL: [14, 40], armR: [14, 40], ...(happy && i === 1 ? { propR: 'baby', armR: [40, 60] } : {}), ...sh }, o.sunDir, true);
    });
    if (w1) {
      if (sec <= 1 || sec >= 36 || (sec >= 22 && sec < 23)) {
        // Semmelweis at the basin: both hands in the water (3D arms), foam
        const c = show('semm', 3.62, 0, -5.0, { expr: sec >= 36 ? 'smile' : sec === 22 ? 'focused' : 'focused', look: -.3, lookY: .8, gazeY: 1, blink: bl(1, T[22], T[36]), noArmL: true, noArmR: true, ...sh, lit: 1 }, o.sunDir, true);
        const b = o.basin, a = t * 7;
        dyn.armL.set(-1, V(b.x - .02 + Math.cos(a) * .05, b.y + .01, b.z + .08 + Math.sin(a) * .03), { sag: .05, tint });
        dyn.armR.set(1, V(b.x - .02 - Math.cos(a) * .05, b.y + .01, b.z - .08 - Math.sin(a) * .03), { sag: .05, tint });
        dyn.washing = true;
        if (sec === 1) show('prof1', 2.5, 0, -6.4, { expr: 'angry', look: .6, blink: bl(2), armL: [40, 100], armR: [40, 100], ...sh }, o.sunDir, true);
        if (sec === 22) {
          const q = ramp(t, T[22] + 1, T[22] + 4);
          show('prof1', 3.3, 0, lerpN(-6.6, -6.1, q), { expr: t > A('хлоркой') ? 'angry' : 'neutral', look: -.2, blink: bl(2, A('хлоркой')), ...sh }, o.sunDir, true);
          show('student', 2.4, 0, -6.4, { expr: 'worried', look: .5, blink: bl(3), ...sh }, o.sunDir, true);
        }
        if (sec >= 36) show('akush', 2.3, 0, -6.2, { expr: 'smile', look: .6, blink: bl(4), ...sh }, o.sunDir, true);
      }
      if (sec === 4) {                   // doctors and students walk the ward
        show('prof1', .2, 0, -1.4, { expr: 'smug', look: -.6, blink: bl(2), armL: [20, 10], armR: [20, 10], propR: 'bag', ...sh }, o.sunDir, true);
        show('student', 1.2, 0, -.2, { expr: 'neutral', look: -.5, blink: bl(3), ...sh }, o.sunDir, true);
        show('student2', .9, 0, -2.6, { expr: 'neutral', look: -.7, blink: bl(5), ...sh }, o.sunDir, true);
      }
      if (sec === 5 || sec === 14) show('prof2', -.9, 0, -2.4, { expr: 'worried', look: -.7, blink: bl(2), ...sh }, o.sunDir, true);
      if (sec === 10) {                  // the priest with his bell walks the ward; Semmelweis points the other way
        const k = lin(t, T[10] - .3, T[11]);
        const ring = t > A('звон') - .3;
        show('priest', -.6, 0, lerpN(4.5, -2.5, k), { expr: ring ? 'surprised' : 'neutral', look: .4, blink: bl(6, A('звон') - .3), armR: [70, 50 + (ring ? Math.sin(t * 30) * 25 : 0)], propR: 'bell', ...sh }, o.sunDir, true);
        show('semm', 1.4, 0, 2.2, { expr: 'focused', look: -.6, blink: bl(1, A('другой')), armL: t > A('другой') ? [100, -10] : [14, 8], ...sh }, o.sunDir, true);
      }
      if (sec === 17 || sec === 18) {    // straight from the dead to the births: green specks on their hands
        const k = ramp(t, T[17] + 1.3, T[18] + .8);
        const p1 = show('prof1', lerpN(3.3, 1.9, k), 0, lerpN(-6.4, -4.6, k), { expr: 'smug', look: -.5, blink: bl(2), armL: [26, 20], armR: [26, 20], ...sh }, o.sunDir, true);
        const p2 = show('student', lerpN(3.4, 2.6, k), 0, lerpN(-7.2, -5.6, k), { expr: 'neutral', look: -.4, blink: bl(3), armL: [26, 20], armR: [26, 20], ...sh }, o.sunDir, true);
        dyn.germHands = [p1.hand(-1), p1.hand(1), p2.hand(-1), p2.hand(1)].filter(Boolean);
        if (sec === 18 && t > A('принимать') + .3) { dyn.driftFrom = p1.hand(-1); dyn.driftTo = V(X.ward1 - 3.2, 1.2, o.beds[1]); }
      }
      if (sec === 22) {                  // the order at the door
        const c = cast.semm; if (!c.mesh.visible) show('semm', 3.62, 0, -5.0, { expr: 'angry', look: -.4, blink: bl(1), armR: [120, 20], ...sh }, o.sunDir, true);
      }
      if (sec === 35) show('semm', .6, 0, -.4, { expr: 'proud', look: -.4, lookY: -.1, blink: bl(1, T[35]), armL: [16, 10], armR: [16, 10], ...sh }, o.sunDir, true);
    } else {
      show('akush', .6, 0, -.6, { expr: 'smile', look: -.6, blink: bl(4), armL: [30, 40], armR: [30, 40], ...sh }, o.sunDir, true);
      show('akush2', -.4, 0, 1.4, { expr: 'proud', look: -.5, blink: bl(5), armL: [24, 60], armR: [24, 60], propR: sec >= 19 ? 'baby' : undefined, ...sh }, o.sunDir, true);
    }
    const sub = sec <= 1 || sec >= 36 || sec === 22 ? o.basin || V(X[where] - 2, 1, 0) : sec === 18 ? V(X.ward1 + 1.9, 1.2, -4.6) : sec === 5 || sec === 14 ? V(X.ward1 - 3.3, 1, o.beds[1]) : V(X[where] - 1, 1.2, -1);
    look = { ...focusOn(sub, sec <= 1 || sec >= 36 || sec === 18 ? 7 : 4, sec <= 1 || sec >= 36 ? 1.2 : 3), sat: w1 && !happy ? 1.02 : 1.2, lift: [.1, .095, .16], bloom: .8, vignette: w1 && !happy ? .3 : .2 };
  } else if (where === 'street') {
    const o = sets.street, lp = o.lampPos, sh = { lit: 1, shade: NIGHT, rim: { color: '#ffb466', a: .4 } };
    // the door of department I: slammed shut in the hook and in scene 30
    const slamAt = sec === 30 ? A('выгоняют') + .3 : A('выгнали') + .25;
    const open = (sec <= 1 || sec === 30) ? 1 - ramp(t, slamAt - .05, slamAt + .12) : sec === 6 ? 1 : 0;
    o.doors[0].rotation.y = -open * 1.4;
    if (sec <= 1 || sec === 30) {
      const out = ramp(t, slamAt - .6, slamAt - .1), away = sec === 30 ? ramp(t, A('Вены') - .2, A('Вены') + 1.0) : 0;
      show('semm', lerpN(-4.2, -3.7, out) + away * 2.2, lerpN(.45, 0, out), lerpN(-5.2, -4.0, out) + away * 3.2, { expr: t > slamAt ? (sec === 30 ? 'angry' : 'worried') : 'surprised', look: .3, lookY: t > slamAt ? .4 : -.2, sweat: t > slamAt ? 1 : 0, blink: bl(1, slamAt), propR: 'bag', armR: [16, 10], lean: (1 - out) * -8, ...sh }, lp);
    }
    if (sec <= 1 || sec === 30) show('prof1', -4.0, .45, -5.55, { expr: 'angry', look: .2, blink: bl(2), armL: [100, -20], ...sh }, lp);
    if (sec === 6) {
      show('prof2', -4.0, .45, -5.5, { expr: 'smug', look: .4, blink: bl(2), ...sh }, lp);
      show('woman', -3.9, -.62, -4.25, { lean: -10, expr: 'worried', look: -.3, lookY: -.6, sweat: 1, blink: bl(7, A('умоляют')), armL: [150, 30], armR: [150, 30], ...sh }, lp);
    }
    if (sec === 7) {
      show('woman', 1.85, -.42, -2.45, { expr: 'smile', look: .4, lookY: .4, blink: bl(7), armL: [40, 80], armR: [40, 80], propR: 'baby', ...sh }, lp);
      show('akush', 2.9, 0, -2.2, { expr: 'worried', look: -.6, blink: bl(4), ...sh }, lp);
    }
    if (sec === 3) { show('akush', 4.4, .45, -5.2, { expr: 'smile', look: -.3, blink: bl(4), ...sh }, lp); show('student', -3.4, .45, -5.2, { expr: 'neutral', look: .3, blink: bl(3), ...sh }, lp); }
    look = { ...focusOn(sec === 2 || sec === 3 ? V(X.street, 4, -6) : sec === 7 ? V(X.street + 1.9, 1, -2.5) : V(X.street - 4, 1.3, -4.5), sec === 2 || sec === 3 ? 0 : 5, 3), sat: 1.15, lift: [.1, .09, .19], bloom: .9, vignette: .26 };
  } else if (where === 'study') {
    const o = sets.study, sh = { lit: -1, shade: '#e0d4dc', rim: { color: '#ffb466', a: .45 } };
    o.flame.scale.set(1, 1.9 * (1 + .12 * Math.sin(t * 29) * Math.sin(t * 13)), 1); o.candle.intensity = 7 * (1 + .06 * Math.sin(t * 23));
    o.letters.visible = sec === 31;
    const icons = sec >= 9 && sec <= 11 ? [ramp(t, A('Воздух') + .2, A('Воздух') + .6), ramp(t, A('Теснота') + .2, A('Теснота') + .6), ramp(t, A('Ничего'), A('Ничего') + .4), ramp(t, A('сходится'), A('сходится') + .4)] : null;
    drawChart(o.chart, { icons, drop: sec >= 23 ? ramp(t, T[23] + .3, W('разы', 2) + .3) : 0, grow: 1 });
    const ex = sec === 8 ? 'worried' : sec === 9 ? 'focused' : sec === 11 ? 'angry' : sec === 14 ? (t > A('умирает') ? 'surprised' : 'worried') : sec === 15 ? (t > A('понял') ? 'surprised' : 'focused') : sec === 23 ? 'smile' : sec === 24 ? 'proud' : sec === 31 ? 'angry' : 'neutral';
    const writing = sec === 31 || sec === 8;
    show('semm', -.05, 0, -2.05, { expr: ex, look: sec === 9 || sec === 23 ? .8 : .1, lookY: writing ? .7 : 0, gazeY: writing ? 1 : 0, sweat: sec === 8 || sec === 11 || sec === 15 ? 1 : 0, lid: sec === 8 ? .25 : 0,
      blink: bl(1, T[9], T[14] + 1, A('умирает')), armL: sec === 14 ? [60, 40] : [24, 50], armR: writing ? [50, 70 + Math.sin(t * 12) * 10] : sec === 24 ? [150, 10] : [24, 50], propL: sec === 14 ? 'letter' : undefined, propR: writing ? 'pen' : undefined, ...sh }, o.flamePos);
    look = { ...focusOn(sec === 9 || sec === 23 ? o.chartPos : V(X.study, 1.4, -2.05), 4, 2), sat: 1.15, lift: [.1, .085, .16], bloom: .9, vignette: .24 };
  } else if (where === 'anat') {
    const o = sets.anat, sh = { lit: 1, shade: '#dfe2f4', rim: { color: '#e8f0ff', a: .2 } }, sky = V(X.anat, 11, .4);
    const cut = A('режет') + .1;
    if (sec <= 15) {
      const kc = show('kolle', 0, 0, -.95, { expr: t > cut ? 'surprised' : 'focused', look: .4, lookY: t > cut ? .4 : .6, gazeY: 1, sweat: t > cut ? 1 : 0, blink: bl(8, cut), armL: [40, 70], armR: t > cut ? [70, 110] : [40, 70], propL: 'scalpel', ...sh }, sky);
      const st = show('student', 1.05, 0, -.5, { expr: t > cut ? 'worried' : 'focused', look: -.6, lookY: .6, blink: bl(3, cut), armL: [60, 40], propL: 'scalpel', lean: t > cut - .3 && t < cut + .2 ? -6 : 0, ...sh }, sky);
      show('student2', -1.2, 0, -.7, { expr: t > cut ? 'surprised' : 'neutral', look: .5, lookY: .5, blink: bl(5, cut), ...sh }, sky);
      if (t > cut) { const h = kc.hand(1); if (h) { dyn.blood.visible = true; dyn.blood.position.copy(h).add(V(0, -.01 - Math.min(.06, (t - cut) * .05), .02)); } }
    } else {
      show('prof1', -.2, 0, -.95, { expr: 'smug', look: .3, lookY: .5, blink: bl(2), armL: [40, 70], armR: [40, 70], propR: 'scalpel', ...sh }, sky);
      show('student', 1.1, 0, -.5, { expr: 'focused', look: -.6, lookY: .6, blink: bl(3), ...sh }, sky);
      show('student2', -1.3, 0, -.6, { expr: 'neutral', look: .5, lookY: .6, blink: bl(5), ...sh }, sky);
      show('semm', -1.9, 0, .9, { expr: 'focused', look: .7, blink: bl(1), ...sh }, sky);
      if (sec === 17) dyn.germHands = [cast.prof1.hand(-1), cast.prof1.hand(1)].filter(Boolean);
    }
    look = { ...focusOn(V(X.anat, 1.2, -.6), 5, 2.2), sat: 1.08, lift: [.1, .1, .17], bloom: .8, vignette: .24 };
  } else if (where === 'kitch') {
    const o = sets.kitch, sh = { lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .3 } };
    // the knife: slices the chicken, then the bread; the green specks ride on its blade from one to the other
    const u = lin(t, T[20] + .2, T[22] - .6);
    const ch = o.chicken.position, br = o.bread.position;
    const phase = u < .42 ? 0 : u < .55 ? 1 : 2;
    const cutAt = (p, k) => V(p.x + .02, p.y + .16 - Math.abs(Math.sin(k * Math.PI * 3)) * .14, p.z + .07);
    const tip = phase === 0 ? cutAt(ch, u / .42) : phase === 1 ? cutAt(ch, 1).lerp(cutAt(br, 0), (u - .42) / .13).add(V(0, Math.sin((u - .42) / .13 * Math.PI) * .12, 0)) : cutAt(br, (u - .55) / .45);
    o.knife.position.copy(tip); o.knife.rotation.set(0, -.25, -.35 + Math.sin(t * 6) * .05);
    const hand = tip.clone().add(V(.27, .06, .02).applyEuler(o.knife.rotation));
    show('cook', .55, 0, .05, { expr: phase === 2 ? 'smile' : 'focused', look: -.5, lookY: .7, gazeY: 1, blink: bl(9), noArmR: false, noArmL: true, ...sh }, o.sunDir, true);
    dyn.armC.set(-1, hand, { sag: .05, tint });
    dyn.germOn = u > .12; dyn.germAt = phase === 2 && u > .7 ? br.clone().add(V(0, .08, 0)) : tip.clone().add(V(.08, 0, 0));
    look = { ...focusOn(tip, 8, .5), sat: 1.2, lift: [.1, .095, .16], bloom: .7, vignette: .2 };
  } else if (where === 'lect') {
    const o = sets.lect, kp = o.keyPos, sh = { lit: 1, shade: '#ecdcdc', rim: { color: '#ffc070', a: .32 } };
    o.chFl.forEach((f, i) => f.scale.set(1, 1.9 * (1 + .12 * Math.sin(t * 27 + i)), 1));
    drawChart(o.board, { drop: 1 });
    const laugh = sec === 29, quote = sec === 28;
    const ang = sec >= 25 && sec <= 27;
    const pro = [['prof1', -1.2, 0], ['prof2', 1.4, 0], ['prof3', -.1, 1], ['prof1b', -2.3, 1], ['prof2b', 2.4, 1], ['student3', .9, 2]];
    pro.forEach(([n, px, tier], i) => {
      const [y, z] = o.tiers[tier];
      const shout = quote && n === 'prof1';
      show(n, px, y, z + .1, { expr: laugh ? (i % 2 ? 'laugh' : 'grin') : shout ? 'angry' : ang ? (sec === 27 && i === 0 ? 'worried' : 'angry') : 'neutral', look: -px * .25, lookY: sec === 27 && i === 0 ? .8 : 0,
        mouth: shout ? talk(T[28] - .1, T[29]) : laugh ? .7 : 0, laughMarks: laugh && i % 2 ? .9 : 0, bob: laugh ? -Math.abs(Math.sin(t * 13 + i)) * 10 : 0, blink: bl(20 + i, T[25], T[28], T[29]),
        armL: shout ? [140 + Math.sin(t * 9) * 10, 30] : sec === 27 && i === 0 ? [60, 90] : [20, 10], armR: sec === 27 && i === 0 ? [60, 90] : laugh ? [40, 120] : [20, 10], ...sh }, kp);
    });
    show('semm', 0, 0, 3.05, { expr: sec === 26 ? 'angry' : laugh ? 'worried' : 'focused', look: sec === 26 ? -.4 : 0, blink: bl(1, T[26], T[29]), armR: sec === 26 ? [110, 0] : [20, 10], ...sh }, kp);
    look = { ...focusOn(sec === 26 ? V(X.lect, 1.4, 3) : V(X.lect - .5, 1.8, -2.8), 4, 3), sat: 1.15, lift: [.1, .09, .17], bloom: .9, vignette: .24 };
  } else if (where === 'cell') {
    const o = sets.cell;
    show('semm', .2, 0, -.6, { expr: 'worried', look: -.2, lookY: -.7, blink: bl(1), lid: .2, armL: [10, 5], armR: [10, 5], lit: 1, shade: NIGHT, rim: { color: '#9fb4ff', a: .35 } }, o.moon);
    look = { ...focusOn(V(X.cell + .2, 1.5, -.6), 3, 3), sat: .95, lift: [.09, .09, .2], bloom: .9, vignette: .34 };
  } else if (where === 'lab') {
    const o = sets.lab;
    show('pasteur', .3, 0, -1.85, { expr: t > A('докажет') ? 'proud' : 'focused', look: .2, lookY: .9, gazeY: 1, blink: bl(11, A('докажет')), armL: [50, 60], armR: [40, 70], lit: -1, shade: '#e8dce0', rim: { color: '#ffb466', a: .4 } }, o.lampPos);
    look = { ...focusOn(o.eye, 4, 1.5), sat: 1.15, lift: [.1, .09, .17], bloom: .9, vignette: .24 };
  } else {
    drawMicro(sets.micro.tex, t);
    look = { focus: 4, coc: 0, range: 4, sat: 1.15, lift: [.08, .07, .14], bloom: .7, vignette: .3 };
  }
  for (const s of Object.values(smokes)) s.update(t);
  look.tint = GRADE[where];
  look.blur = cp.moving > .15 ? 16 : 0;
  return look;
}
