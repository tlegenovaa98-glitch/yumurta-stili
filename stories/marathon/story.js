// Marathon — the runner who finished 54 years later (Shizo Kanakuri, Stockholm 1912 -> 1967).
// One voice line = one shot. Sets sit far apart in x:
//   STADIUM 0 (lines 1, 8, 9, 12, 13) · START 100 · HEAT 200 · YARD 300 · ROOM 400 · PORT 500 · BEDROOM 600 · GAMER 800 · GARDEN 900
// Every event is pinned to a word of voice/words.json; acting lands 2 frames before its word (A()).
// Light per set: one visible or plainly implied key, warm against a cool hemisphere fill, real cast shadows.
import * as THREE from 'three';
import { stoneTex, woodTex, painted, flat, rng, D } from '/engine/src/paint.js';
import { Toon, PROPS, PLUM, flap, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, glow, ribbon } from '/engine/src/fx.js';
import { vistaMat, dayGardenTex } from '/engine/src/vista.js';

export const NAME = 'marathon';
export const FPS = 30;
export let DUR = 51;
export const CUES = [];

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const mix = (a, b, k) => a + (b - a) * k;
const V = (...a) => new THREE.Vector3(...a);
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
let W, cast = {}, sets = {}, dyn = {};

function wordTimes(words) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w); };
}
function shadows(g) {
  g.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.isMeshLambertMaterial) o.receiveShadow = true;
    if (/Box|Cylinder|Sphere|Cone|Torus|Lathe/.test(o.geometry.type) && !o.userData.noShadow) o.castShadow = true;
  });
}
const box = (g, w, h, d, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); return b; };
const cyl = (g, r0, r1, h, m, x, y, z, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); g.add(c); return c; };
const ball = (g, r, m, x, y, z) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); s.position.set(x, y, z); g.add(s); return s; };
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
// a drawn flat (a sign, a form, a scoreboard) that keeps its painted colours (unlit)
function sign(g, w, h, draw, pw = 1024, opts = {}) {
  const t = canvasTex(pw, Math.round(pw * h / w), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, ...opts })); g.add(m); m.tex = t; return m;
}
// a drawn card floating in the world (layer 1: no world ink), e.g. a "?" over a head
function card(scene, w, h, draw, pw = 512) {
  const t = canvasTex(pw, Math.round(pw * h / w), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.layers.set(1); m.renderOrder = 20; m.visible = false; m.tex = t; scene.add(m); return m;
}
function sky(g, cx, top, bot, sun) {          // a painted sky dome; sun = [az, el] puts a blooming disc in it
  const t = canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h * .5); gr.addColorStop(0, D(top)); gr.addColorStop(1, D(bot)); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = D(bot); c.fillRect(0, h * .5, w, h * .5); });
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false }));
  m.position.set(cx, 0, 0); g.add(m);
  if (sun) {
    const [az, el, k = 1] = sun, d = V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshBasicMaterial({ color: HDR(3.2 * k, 2.7 * k, 1.7 * k) }));
    disc.position.set(cx, 0, 0).addScaledVector(d, 80); disc.lookAt(cx, 0, 0); g.add(disc);
    const halo = glow(g, disc.position.toArray(), '#ffd890', 40, .55); halo.layers.set(1);
  }
  return m;
}
const ground = (g, w, d, mat, x, z = 0, y = 0) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z); g.add(f); return f; };
function sunLight(L, color, k, from, at, size = 14) {
  const s = new THREE.DirectionalLight(color, k); s.position.set(...from); s.target.position.set(...at); s.castShadow = true;
  const c = s.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = .5; c.far = 80;
  s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0006; s.shadow.normalBias = .03; s.shadow.radius = 3;
  L.add(s); L.add(s.target); return s;
}
function newSet(scene, name) { const g = new THREE.Group(), L = new THREE.Group(); scene.add(g); scene.add(L); sets[name] = { g, L }; return [g, L]; }

// ---------------------------------------------------------------- textures
const trackTex = () => canvasTex(1024, 512, (c, w, h) => {
  c.fillStyle = '#c4553f'; c.fillRect(0, 0, w, h);
  const R = rng(5); for (let i = 0; i < 900; i++) { c.fillStyle = R() < .5 ? '#b44a37' : '#d0644c'; c.globalAlpha = .35; c.fillRect(R() * w, R() * h, 3, 3); } c.globalAlpha = 1;
  c.fillStyle = '#f6efe2'; for (let k = 0; k <= 4; k++) c.fillRect(0, k * h / 4 - (k === 4 ? 6 : 0), w, 6);
}, [6, 1]);
const grassTex = (base = '#5fae4a', rep = [8, 8]) => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); const R = rng(8);
  for (let i = 0; i < 1400; i++) { c.strokeStyle = R() < .5 ? '#4f9a3e' : '#78c25a'; c.globalAlpha = .5; c.lineWidth = 2; const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 4, y - 7); c.stroke(); }
  c.globalAlpha = 1;
}, rep);
const crowdTex = (seed = 3) => canvasTex(1024, 256, (c, w, h) => {
  c.fillStyle = '#3a4a8a'; c.fillRect(0, 0, w, h); const R = rng(seed), cols = ['#f2e6d0', '#e8603f', '#f0c455', '#8adccc', '#ffffff', '#d23a4a', '#5b8fe0'];
  for (let row = 0; row < 4; row++) { c.fillStyle = '#2c3a74'; c.fillRect(0, row * h / 4 + h / 4 - 8, w, 8);
    for (let x = 8; x < w; x += 22) { c.fillStyle = cols[Math.floor(R() * cols.length)]; c.beginPath(); c.arc(x + R() * 6, row * h / 4 + 22, 9, 0, 6.29); c.fill(); c.fillStyle = '#f6efe8'; c.beginPath(); c.arc(x + R() * 4, row * h / 4 + 10, 7, 0, 6.29); c.fill(); } }
}, [4, 1]);
const brickTex = (rep) => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#b4583e'; c.fillRect(0, 0, w, h); const R = rng(4);
  for (let y = 0; y < h; y += 32) for (let x = -64; x < w; x += 64) { c.fillStyle = ['#b85c40', '#a84f37', '#c06a4a'][Math.floor(R() * 3)]; c.fillRect(x + (y / 32 % 2) * 32 + 2, y + 2, 60, 28); }
  c.strokeStyle = '#8a3e2c'; c.lineWidth = 3; for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
}, rep);
const asphaltTex = () => canvasTex(512, 1024, (c, w, h) => {
  c.fillStyle = '#7d7488'; c.fillRect(0, 0, w, h); const R = rng(12);
  for (let i = 0; i < 1500; i++) { c.fillStyle = R() < .5 ? '#6e6680' : '#8c849a'; c.globalAlpha = .5; c.fillRect(R() * w, R() * h, 4, 4); } c.globalAlpha = 1;
  c.fillStyle = '#f2e6c0'; for (let y = 0; y < h; y += 160) c.fillRect(w / 2 - 6, y, 12, 90);
}, [1, 4]);
const wallpaperTex = () => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#9cc4c8'; c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) { c.fillStyle = '#b6d8d8'; c.fillRect(x, 0, 30, h); }
  c.strokeStyle = '#5e8a96'; c.lineWidth = 3;
  for (let x = 32; x < w; x += 128) for (let y = 40; y < h; y += 110) { c.fillStyle = '#f2e6c8'; c.beginPath(); c.arc(x + 15, y, 14, 0, 6.29); c.fill(); c.stroke(); for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + 15 + Math.cos(k * 1.57) * 22, y + Math.sin(k * 1.57) * 22, 9, 5, k * 1.57, 0, 6.29); c.fillStyle = '#e8907a'; c.fill(); c.stroke(); } }
}, [3, 2]);
const tatamiTex = () => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#c9c07a'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#b4aa64'; c.lineWidth = 2; for (let y = 0; y < h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.fillStyle = '#3a5a4a'; c.fillRect(0, 0, w, 14); c.fillRect(0, h / 2 - 7, w, 14); c.fillRect(0, 0, 14, h);
}, [3, 3]);
const shojiTex = () => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = D('#fff2d8'); c.fillRect(0, 0, w, h);
  c.strokeStyle = D('#7a5634'); c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.lineWidth = 6;
  for (let x = w / 4; x < w; x += w / 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = h / 5; y < h; y += h / 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
});
const plankTex = (base = '#b98a5a', rep = [4, 1]) => woodTex({ base, rep });

// ---------------------------------------------------------------- STADIUM (x = 0)
function buildStadium(scene) {
  const [g, L] = newSet(scene, 'stadium');
  sky(g, 0, '#3f86e6', '#cfeaff');
  ground(g, 120, 60, painted(grassTex('#5fae4a', [24, 12])), 0, -8, -.01);
  ground(g, 120, 4.8, painted(trackTex()), 0, 0, 0);
  const tr = trackTex(); tr.repeat.set(1, 6); tr.rotation = Math.PI / 2;
  const crowd = painted(crowdTex()), concrete = flat('#d9d2e6');
  for (const [z, ry] of [[-13, 0], [13, Math.PI]]) for (let k = 0; k < 4; k++) {        // stepped stands, full of a painted crowd
    const s = box(g, 90, 1.1, 1.6, concrete, 0, .55 + k * 1.1, z + Math.sign(z) * k * 1.6, ry);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 1.05), crowd); f.position.set(0, 1.0 + k * 1.1 + .55, z + Math.sign(z) * (k * 1.6 - .81)); f.rotation.y = ry; g.add(f);
  }
  box(g, 90, .5, .3, flat('#f2e6d0'), 0, .25, -3.4); box(g, 90, .5, .3, flat('#f2e6d0'), 0, .25, 3.4);   // the track's kerb walls
  // finish posts and the tape (two halves on hinges at the posts, so it can snap)
  const post = flat('#f4f1ea');
  for (const z of [-2.5, 2.5]) { cyl(g, .05, .05, 1.5, post, 0, .75, z); ball(g, .08, flat('#d8323c'), 0, 1.52, z); }
  dyn.tape = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, 1.18, s * 2.5); g.add(p);
    const t = new THREE.Mesh(new THREE.BoxGeometry(.03, .06, 2.5), flat('#ffffff')); t.position.z = -s * 1.25; t.userData.noShadow = true; p.add(t);
    const st = new THREE.Mesh(new THREE.BoxGeometry(.035, .02, 2.5), flat('#d8323c')); st.position.z = -s * 1.25; st.userData.noShadow = true; p.add(st); return { p, s }; });
  // floodlight towers: the visible light sources of the stadium (HDR lamps bloom)
  const lampM = new THREE.MeshBasicMaterial({ color: HDR(2.6, 2.4, 1.8) });
  for (const [x, z] of [[-22, -16], [22, -16], [-22, 16], [22, 16], [-8, -18]]) {
    cyl(g, .25, .35, 18, flat('#8a8ea8'), x, 9, z, 8);
    box(g, 3.2, 2.0, .3, flat('#4a4e6a'), x, 18.4, z);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const l = new THREE.Mesh(new THREE.CircleGeometry(.34, 16), lampM); l.position.set(x - 1 + i, 18 + j * .8, z - Math.sign(z) * .17); l.rotation.y = z > 0 ? Math.PI : 0; g.add(l); }
  }
  // the judges' table (line 9) at x = 20
  const wood = painted(plankTex('#9a6a3e', [2, 1]));
  box(g, 2.4, .08, 1.0, wood, 20, .78, -2.2); for (const [dx, dz] of [[-1.1, -.42], [1.1, -.42], [-1.1, .42], [1.1, .42]]) box(g, .07, .78, .07, wood, 20 + dx, .39, -2.2 + dz);
  box(g, 2.42, .45, .04, flat('#2f4f8a'), 20, .52, -1.69);
  dyn.form = sign(g, .62, .82, (c, w, h) => {
    c.fillStyle = D('#f6f0e0'); c.fillRect(0, 0, w, h); c.strokeStyle = D('#2a3a6a'); c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = D('#c8323c'); c.font = '900 64px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('WITHDRAWAL', w / 2, 120); c.fillText('FORM', w / 2, 190);
    c.fillStyle = D('#2a3a6a'); c.font = '700 44px Inter, sans-serif'; c.textAlign = 'left';
    for (const [k, s] of ['NAME', 'BIB No.', 'REASON', 'SIGNATURE'].entries()) { const y = 330 + k * 200; c.fillText(s, 70, y); c.fillRect(70, y + 70, w - 140, 6); }
  }, 768);
  dyn.form.position.set(20.1, 1.08, -2.05); dyn.form.rotation.x = -.42;
  box(g, .66, .06, .5, flat('#7a5634'), 20.1, .85, -2.25).rotation.x = -.5;      // the clipboard's stand
  // scoreboard (line 13) at the far end, facing the track, with a podium for the medal and the cup
  box(g, 15, 8.6, .8, flat('#3a4266'), 0, 9.6, -20.5); for (const x of [-6, 6]) box(g, .7, 5.4, .7, flat('#8a8ea8'), x, 2.7, -20.5);
  dyn.board = sign(g, 14, 7.6, (c, w, h) => {
    c.fillStyle = D('#1c2450'); c.fillRect(0, 0, w, h);
    const bulbs = (y) => { for (let x = 30; x < w; x += 60) { c.fillStyle = D('#ffd774'); c.beginPath(); c.arc(x, y, 12, 0, 6.29); c.fill(); } };
    bulbs(30); bulbs(h - 30);
    c.textAlign = 'center'; c.fillStyle = D('#8adccc'); c.font = '900 104px Inter, sans-serif'; c.fillText('SHIZO KANAKURI · JAPAN', w / 2, 210);
    c.fillStyle = D('#ffd774'); c.font = '900 200px Inter, sans-serif'; c.fillText('54 YEARS', w / 2, 470);
    c.font = '900 150px Inter, sans-serif'; c.fillText('8 MONTHS  6 DAYS', w / 2, 660);
    c.fillStyle = D('#f6efe8'); c.font = '800 96px Inter, sans-serif'; c.fillText('5 H  32 MIN  20 SEC', w / 2, 820);
  }, 2048);
  dyn.board.material.color = HDR(1.25, 1.25, 1.25);                       // the LED board is a light source: it blooms
  dyn.board.position.set(0, 9.6, -20.08);
  const pod = flat('#f2ead8');
  box(g, 1.4, .9, 1.0, pod, -.9, .45, -8); box(g, 1.4, 1.3, 1.0, pod, .6, .65, -8);
  const gold = new THREE.MeshLambertMaterial({ color: '#f0b63c', emissive: '#6a4208' });
  // the cup: a lathe with handles
  const prof = [[0, 0], [.22, 0], [.22, .05], [.07, .1], [.06, .32], [.1, .38], [.3, .55], [.33, .82], [.31, .86]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), gold); cup.position.set(.6, 1.3, -8); g.add(cup);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.13, .025, 8, 20, Math.PI), gold); h.position.set(.6 + s * .33, 1.98, -8); h.rotation.z = -s * Math.PI / 2; g.add(h); }
  // the medal on a ribbon, hanging from a stand
  box(g, .06, 1.1, .06, flat('#8a8ea8'), -.9, 1.45, -8.2); box(g, .5, .06, .06, flat('#8a8ea8'), -.9, 2.0, -8.2);
  for (const s of [-1, 1]) { const r = box(g, .08, .5, .02, flat(s < 0 ? '#2f5fbf' : '#d8323c'), -.9 + s * .08, 1.8, -8.15); r.rotation.z = s * .3; }
  dyn.medal = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .04, 40), gold); dyn.medal.rotation.x = Math.PI / 2; dyn.medal.position.set(-.9, 1.5, -8.1); g.add(dyn.medal);
  shadows(g);
  L.add(new THREE.HemisphereLight('#c8d6ff', '#7a8a6a', 2.3));
  dyn.sunS = sunLight(L, '#ffd89c', 3.6, [14, 22, 16], [4, 0, -4], 26);
}

// ---------------------------------------------------------------- START LINE, Stockholm 1912 (x = 100)
function buildStart(scene) {
  const [g, L] = newSet(scene, 'start');
  sky(g, 100, '#4a8ee8', '#d8eeff', [2.3, .5, .9]);
  ground(g, 120, 60, painted(grassTex('#5aa848', [24, 12])), 100, -8, -.01);
  const tr = trackTex(); tr.colorSpace = THREE.SRGBColorSpace;
  ground(g, 120, 4.8, painted(tr), 100, 0, 0);
  box(g, .12, .012, 4.8, flat('#ffffff'), 100, .006, 0);                  // the start line
  // the brick stadium of 1912: a long wall with towers, arches, flags
  const brick = painted(brickTex([10, 2])), brickT = painted(brickTex([2, 3])), roof = flat('#3e6a8a');
  box(g, 60, 6, 1.2, brick, 100, 3, -11);
  for (let x = 74; x <= 126; x += 4) { const a = new THREE.Mesh(new THREE.CircleGeometry(.9, 24, 0, Math.PI), flat('#5a3a4a')); a.position.set(x, 1.8, -10.38); g.add(a); box(g, 1.8, 1.8, .05, flat('#5a3a4a'), x, .9, -10.37); }
  for (const x of [88, 112]) { box(g, 4.2, 12, 4.2, brickT, x, 6, -11); const r = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.6, 4), roof); r.position.set(x, 13.8, -11); r.rotation.y = Math.PI / 4; g.add(r); }
  box(g, 60, .4, 1.5, flat('#e8d8b8'), 100, 6.2, -11);
  dyn.banner = sign(g, 12, 1.6, (c, w, h) => { c.fillStyle = D('#f2e6c8'); c.fillRect(0, 0, w, h); c.strokeStyle = D('#2f5fbf'); c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = D('#2f5fbf'); c.font = '900 150px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STOCKHOLM 1912', w / 2, h / 2 + 8); }, 1536);
  dyn.banner.position.set(100, 4.6, -10.36);
  // Swedish flags on poles along the wall
  const flagT = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#2f6ac8'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6c83a'; c.fillRect(70, 0, 34, h); c.fillRect(0, 63, w, 34); });
  dyn.flags = [];
  for (const x of [80, 94, 106, 120]) { cyl(g, .06, .06, 9, flat('#e6e2ee'), x, 4.5, -9.8, 8); const f = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.25, 12, 1), new THREE.MeshLambertMaterial({ map: flagT, side: THREE.DoubleSide })); f.position.set(x + 1.02, 8.3, -9.8); g.add(f); dyn.flags.push(f); }
  shadows(g);
  L.add(new THREE.HemisphereLight('#c4d4ff', '#7a8a6a', 2.3));
  sunLight(L, '#ffd496', 3.7, [120, 20, 14], [100, 0, -3], 18);
}

// ---------------------------------------------------------------- HEAT on the road (x = 200)
function buildHeat(scene) {
  const [g, L] = newSet(scene, 'heat');
  sky(g, 200, '#2f78d8', '#ffe0a8', [0, .2, 1.4]);                       // the sun stands right over the road
  ground(g, 6, 120, painted(asphaltTex()), 200, -40, 0);
  ground(g, 140, 140, painted(grassTex('#8ab84a', [30, 30])), 200, -40, -.01);
  const birch = flat('#f2eee8'), leaf = flat('#6aa84a');
  for (let k = 0; k < 10; k++) for (const s of [-1, 1]) {
    const x = 200 + s * (5 + (k % 3)), z = 2 - k * 7;
    cyl(g, .12, .16, 4, birch, x, 2, z, 8); ball(g, 1.4, leaf, x, 4.6, z); ball(g, 1.0, leaf, x + s * .7, 4.0, z + .5);
  }
  dyn.heatRib = [-1.5, 0, 1.5, -.7, .7].map((x, i) => ribbon(scene, [[200 + x, .15, 2], [200 + x * 1.3, .5 + i * .1, -6], [200 + x, .25, -16], [200 + x * .8, .7, -30]], { radius: .05, color: '#fff0c8' }));
  shadows(g);
  L.add(new THREE.HemisphereLight('#bcd0ff', '#9a8a5a', 2.0));
  sunLight(L, '#ffcf7a', 4.4, [200, 14, -40], [200, 0, -2], 16);         // backlight from the visible sun: shadows run at the camera
}

// ---------------------------------------------------------------- the stranger's YARD (x = 300)
function buildYard(scene) {
  const [g, L] = newSet(scene, 'yard');
  sky(g, 300, '#3f86e6', '#d8f0ff');
  ground(g, 120, 4, painted(asphaltTex()), 300, 1.5, 0).material.map.rotation = Math.PI / 2;
  ground(g, 140, 140, painted(grassTex('#62b04c', [30, 30])), 300, -30, -.01);
  ground(g, 1.4, 6, painted(stoneTex({ base: '#d8ccb0', rep: [1, 4] })), 300, -2.5, .005);       // a garden path to the door
  // the white picket fence with an open gate
  const white = flat('#f6f2ea');
  for (let x = 290; x <= 310; x += .32) { if (Math.abs(x - 300) < .8) continue; box(g, .1, .9, .04, white, x, .45, -.4); }
  box(g, 20, .07, .05, white, 300, .7, -.44); box(g, 20, .07, .05, white, 300, .3, -.44);
  dyn.gate = new THREE.Group(); dyn.gate.position.set(300.75, 0, -.4); g.add(dyn.gate);
  for (let k = 0; k < 5; k++) box(dyn.gate, .1, .9, .04, white, -.15 - k * .3, .45, 0);
  box(dyn.gate, 1.4, .07, .05, white, -.7, .6, 0);
  // the red Swedish cottage
  const red = painted(woodTex({ base: '#b8323a', plank: 40, rep: [3, 2], vertical: true }));
  box(g, 7, 3.2, 5, red, 300, 1.6, -8.5);
  const roofM = flat('#3a3e5a');
  for (const s of [-1, 1]) { const r = box(g, 7.6, .15, 3.3, roofM, 300, 4.15, -8.5 + s * 1.3); r.rotation.x = s * .62; }
  const gable = new THREE.Shape(); gable.moveTo(-3.5, 0); gable.lineTo(3.5, 0); gable.lineTo(0, 1.9); gable.closePath();
  const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), red.clone()); gm.position.set(300, 3.2, -5.99); g.add(gm);
  for (const x of [297.9, 302.1]) { box(g, 1.3, 1.3, .08, flat('#9fd0f0'), x, 1.8, -5.97); box(g, 1.5, .14, .12, white, x, 2.52, -5.95); box(g, 1.5, .14, .12, white, x, 1.08, -5.95); box(g, .14, 1.42, .12, white, x - .72, 1.8, -5.95); box(g, .14, 1.42, .12, white, x + .72, 1.8, -5.95); box(g, .06, 1.3, .1, white, x, 1.8, -5.94); }
  box(g, 1.1, 2.1, .08, flat('#2f5f8a'), 300, 1.05, -5.97); box(g, 1.3, .14, .14, white, 300, 2.16, -5.95);
  cyl(g, .05, .05, .2, flat('#f0c455'), 300.35, 1.0, -5.9);
  // an apple tree
  cyl(g, .16, .22, 2.4, painted(plankTex('#7a5234', [1, 2])), 304.5, 1.2, -3.6); for (const [dx, dy, r] of [[0, 3.0, 1.3], [.8, 2.6, .9], [-.8, 2.7, .9]]) ball(g, r, flat('#5aa844'), 304.5 + dx, dy, -3.6);
  for (let k = 0; k < 9; k++) ball(g, .1, flat('#e0323c'), 304.5 + Math.cos(k * 2.1) * 1.1, 2.6 + Math.sin(k * 1.7) * .6, -2.6 + Math.sin(k) * .2);
  shadows(g);
  L.add(new THREE.HemisphereLight('#c8d6ff', '#7a8a6a', 2.4));
  sunLight(L, '#ffd496', 3.6, [312, 16, 10], [300, 0, -3], 16);
}

// ---------------------------------------------------------------- LIVING ROOM (x = 400)
function buildRoom(scene) {
  const [g, L] = newSet(scene, 'room');
  ground(g, 10, 8, painted(plankTex('#c4935e', [6, 4])), 400, 0);
  const wp = painted(wallpaperTex());
  const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.4), wp); back.position.set(400, 1.7, -2.6); g.add(back);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.4), wp); side.position.set(395.5, 1.7, 0); side.rotation.y = Math.PI / 2; g.add(side);
  box(g, 10, .14, .05, flat('#f2ead8'), 400, .14, -2.56); box(g, 10, .08, .05, flat('#f2ead8'), 400, 2.4, -2.56);
  // the window with the day outside
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.5), vistaMat(dayGardenTex(), { yaw: Math.atan2(402.2 - 400, -2.6 - 3), az: Math.PI / 2, el: [-.15, .55], gain: 1.2 }));
  view.position.set(402.2, 1.65, -2.58); g.add(view);
  const white = flat('#f6f2ea');
  for (const [w, h, x, y] of [[1.6, .1, 402.2, 2.43], [1.6, .14, 402.2, .87], [.1, 1.6, 401.45, 1.65], [.1, 1.6, 402.95, 1.65], [.05, 1.5, 402.2, 1.65]]) box(g, w, h, .08, white, x, y, -2.54);
  // the sofa
  const sofaM = painted(woodTex({ base: '#d27a4a', plank: 512, rep: [1, 1] }));
  box(g, 2.4, .42, .9, sofaM, 400.5, .21, -1.9); box(g, 2.4, .8, .25, sofaM, 400.5, .6, -2.33);
  for (const s of [-1, 1]) box(g, .25, .62, .9, sofaM, 400.5 + s * 1.2, .31, -1.9);
  for (const s of [-1, 1]) box(g, 1.1, .14, .7, flat('#e6956a'), 400.5 + s * .56, .49, -1.85);
  box(g, .4, .3, .14, flat('#f0c455'), 399.55, .7, -2.1).rotation.z = .3;
  // the floor lamp: the warm key of the room
  cyl(g, .02, .02, 1.5, flat('#4a3a4a'), 398.2, .75, -2.0, 8); cyl(g, .18, .18, .03, flat('#4a3a4a'), 398.2, .015, -2.0);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(.18, .3, .32, 24, 1, true), new THREE.MeshBasicMaterial({ color: HDR(2.4, 1.7, .9), side: THREE.DoubleSide })); shade.position.set(398.2, 1.62, -2.0); g.add(shade);
  glow(g, [398.2, 1.62, -1.95], '#ffc070', .9, .5);
  // the side table with the jug of juice
  box(g, .55, .55, .55, painted(plankTex('#8a5a3a', [1, 1])), 398.9, .275, -1.95);
  cyl(g, .09, .11, .26, new THREE.MeshLambertMaterial({ color: '#ff9a2a', emissive: '#6a2a00' }), 398.9, .68, -1.95);
  shadows(g);
  L.add(new THREE.HemisphereLight('#c4d0ff', '#8a6a6a', 1.6));
  const lamp = new THREE.PointLight('#ffc070', 8, 7, 1.4); lamp.position.set(398.2, 1.6, -1.8); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.003; L.add(lamp);
  sunLight(L, '#dfe8ff', 1.4, [403.5, 3.5, -6], [400.5, 0, -.5], 6);   // cool daylight from the window
}

// ---------------------------------------------------------------- PORT at dawn (x = 500)
function buildPort(scene) {
  const [g, L] = newSet(scene, 'port');
  sky(g, 500, '#5a6ad0', '#ffc8a0', [-.6, .12, 1.1]);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: '#3a6ab8' })); water.rotation.x = -Math.PI / 2; water.position.set(500, -.6, -40); g.add(water);
  ground(g, 30, 5, painted(plankTex('#a8784a', [10, 2])), 500, 1.5, 0);
  box(g, 30, .6, 5, flat('#6a5040'), 500, -.31, 1.5);
  for (let x = 486; x <= 514; x += 2) cyl(g, .14, .14, 1.2, painted(plankTex('#7a5234', [1, 1])), x, -.3, -.95, 8);
  // the steamship: navy hull, red waterline, white decks, two funnels
  const hull = new THREE.Group(); hull.position.set(500, 0, -5.4); g.add(hull);
  box(hull, 22, 2.6, 4, flat('#2a3a6a'), 0, .4, 0); box(hull, 22, .5, 4.02, flat('#c23a3a'), 0, -.7, 0);
  box(hull, 22.2, .14, 4.1, flat('#f2ead8'), 0, 1.72, 0);
  box(hull, 12, 1.6, 3, flat('#f4f1ea'), 0, 2.5, 0); box(hull, 6, 1.2, 2.6, flat('#f4f1ea'), 1, 3.9, 0);
  for (let x = -5.4; x <= 5.4; x += .9) ball(hull, .16, flat('#9fd0f0'), x, 2.6, 1.5);
  for (const x of [-2.5, 2.5]) { cyl(hull, .55, .6, 3.4, flat('#e8a83a'), x, 5.6, 0); cyl(hull, .58, .58, .5, flat('#2a2a3a'), x, 7.4, 0); }
  // the gangway up to the deck
  const gw = box(g, 1.0, .08, 3.4, painted(plankTex('#9a6a3e', [1, 3])), 503.2, .9, -2.0); gw.rotation.x = -.45;
  dyn.portSmoke = new Smoke(scene, { color: '#d8d0e0', maxPoints: 400, H: 1920 });
  for (const x of [-2.5, 2.5]) dyn.portSmoke.wisps.push({ n: 60, size: .9, alpha: .4, speed: .12, seed: x, path: (u, t) => [500 + x - u * 5 + Math.sin(u * 6 + t) * .3, 7.6 + u * 4, -5.4 + Math.cos(u * 5) * .3] });
  shadows(g);
  L.add(new THREE.HemisphereLight('#b4bcff', '#8a6a7a', 2.8));
  sunLight(L, '#ffb880', 3.4, [480, 8, -30], [500, 0, 0], 16);
}

// ---------------------------------------------------------------- BEDROOM in Japan (x = 600)
function buildBedroom(scene) {
  const [g, L] = newSet(scene, 'bed');
  ground(g, 8, 6, painted(tatamiTex()), 600, 0);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), new THREE.MeshBasicMaterial({ map: shojiTex(), color: HDR(1.1, 1.02, .88) })); sh.position.set(600, 1.2, -2.2); g.add(sh);   // morning sun behind the paper: the key
  const wood = painted(plankTex('#8a5a3a', [1, 1]));
  box(g, 6, .16, .14, wood, 600, 2.48, -2.15); for (const x of [597.5, 602.5]) box(g, .16, 2.6, .16, wood, x, 1.3, -2.15);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), flat('#e8dcc4')); wall.position.set(600, 1.5, -2.25); g.add(wall);
  // the futon and the blanket that covers the sleeper's body
  box(g, 2.3, .16, 1.1, flat('#f2eee8'), 600, .08, -.6);
  dyn.blanket = box(g, .9, .2, 1.16, painted(canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#4a7ad0'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2eee8'; for (let y = 16; y < h; y += 48) for (let x = (y / 48 % 2) * 24; x < w; x += 48) { c.beginPath(); c.arc(x, y, 9, 0, 6.29); c.fill(); } })), 599.4, .24, -.6);
  box(g, .5, .16, .42, flat('#f4e6c8'), 601.05, .24, -.6);                // pillow
  cyl(g, .2, .2, .55, flat('#c23a3a'), 602.4, .275, -1.6); glow(g, [602.4, .7, -1.6], '#ffb060', .5, .5);   // a paper lantern
  ball(g, .22, new THREE.MeshBasicMaterial({ color: HDR(2.2, 1.5, .8) }), 602.4, .78, -1.6);
  shadows(g);
  L.add(new THREE.HemisphereLight('#c0ccff', '#8a7a6a', 1.8));
  const k = new THREE.SpotLight('#ffcf8a', 3.2, 0, .8, .5, 0); k.position.set(600.6, 2.0, -2.0); k.target.position.set(600, 0, -.3); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -.002; L.add(k); L.add(k.target);
}

// ---------------------------------------------------------------- GAMER's room at night (x = 800)
function buildGamer(scene) {
  const [g, L] = newSet(scene, 'gamer');
  ground(g, 8, 6, painted(plankTex('#6a5a7a', [5, 3])), 800, 0);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2), painted(canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#3a4a8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#4656a0'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 14, h); }, [6, 2])));
  wall.position.set(800, 1.6, -2.0); g.add(wall);
  for (const [x, y, c] of [[798.2, 2.0, '#e8603f'], [801.8, 2.1, '#3fbcae']]) box(g, .7, .5, .03, flat(c), x, y, -1.97);   // posters
  const desk = painted(plankTex('#c49a6a', [2, 1]));
  box(g, 2.2, .07, .8, desk, 800, .76, -1.4); for (const x of [-1, 1]) box(g, .07, .76, .76, desk, 800 + x, .38, -1.4);
  box(g, 1.2, .74, .06, flat('#2a2e44'), 800, 1.3, -1.62); box(g, .1, .3, .1, flat('#2a2e44'), 800, .92, -1.62); box(g, .4, .03, .25, flat('#2a2e44'), 800, .8, -1.6);
  dyn.screenC = document.createElement('canvas'); dyn.screenC.width = 1024; dyn.screenC.height = 600;
  dyn.screenT = new THREE.CanvasTexture(dyn.screenC); dyn.screenT.colorSpace = THREE.SRGBColorSpace;
  dyn.screen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, .66), new THREE.MeshBasicMaterial({ map: dyn.screenT, color: HDR(1.15, 1.15, 1.15) })); dyn.screen.position.set(800, 1.3, -1.585); g.add(dyn.screen);
  box(g, .5, .03, .18, flat('#4a4e6a'), 799.9, .8, -1.15);                // keyboard
  // desk lamp (warm) against the screen's blue
  cyl(g, .02, .02, .4, flat('#e8a83a'), 801, .98, -1.5, 8); const lh = new THREE.Mesh(new THREE.ConeGeometry(.12, .16, 16, 1, true), flat('#e8a83a', { side: THREE.DoubleSide })); lh.position.set(801, 1.18, -1.5); g.add(lh);
  ball(g, .05, new THREE.MeshBasicMaterial({ color: HDR(3, 2.4, 1.4) }), 801, 1.12, -1.5);
  // the chair
  box(g, .55, .08, .5, flat('#d8323c'), 800.1, .5, -.55); box(g, .55, .7, .08, flat('#d8323c'), 800.1, .9, -.28); cyl(g, .03, .03, .46, flat('#4a4e6a'), 800.1, .23, -.55, 8);
  shadows(g);
  L.add(new THREE.HemisphereLight('#6a7ad8', '#3a2a5a', 1.6));
  const sc = new THREE.PointLight('#8ab4ff', 7, 5, 1.4); sc.position.set(800, 1.3, -1.2); sc.castShadow = true; sc.shadow.mapSize.set(1024, 1024); sc.shadow.bias = -.003; L.add(sc);
  const dl = new THREE.PointLight('#ffc070', 4, 3, 1.5); dl.position.set(801, 1.05, -1.4); L.add(dl);
}
function drawScreen(t) {
  const c = dyn.screenC.getContext('2d'), w = 1024, h = 600, on = t < W('mid-match,') + .1 || true;
  const key = Math.floor(t * 10); if (dyn.screenK === key) return; dyn.screenK = key;
  c.fillStyle = D('#7ac85a'); c.fillRect(0, 0, w, h);
  c.fillStyle = D('#5aa848'); for (let k = 0; k < 40; k++) c.fillRect((k * 173) % w, (k * 97) % h, 30, 12);
  c.fillStyle = D('#c9a46a'); c.beginPath(); c.moveTo(0, h * .62); c.bezierCurveTo(w * .3, h * .5, w * .6, h * .8, w, h * .66); c.lineTo(w, h * .76); c.bezierCurveTo(w * .6, h * .9, w * .3, h * .6, 0, h * .72); c.fill();
  for (const [x, y] of [[120, 120], [880, 140], [700, 420], [220, 470]]) { c.fillStyle = D('#3a7a3a'); c.beginPath(); c.arc(x, y, 50, 0, 6.29); c.fill(); }
  // the little avatar: stands still in the middle of the map
  const x = 512, y = 330;
  c.strokeStyle = D('#2a1a2c'); c.lineWidth = 6; c.fillStyle = D('#e8603f'); c.beginPath(); c.roundRect(x - 22, y - 10, 44, 60, 14); c.fill(); c.stroke();
  c.fillStyle = D('#ffffff'); c.beginPath(); c.ellipse(x, y - 38, 32, 30, 0, 0, 6.29); c.fill(); c.stroke();
  c.fillStyle = D('#2a1a2c'); c.fillRect(x - 14, y - 42, 7, 9); c.fillRect(x + 7, y - 42, 7, 9);
  if (t > W('stands') - .4) { c.fillStyle = D('#ffffff'); c.beginPath(); c.roundRect(x + 30, y - 120, 120, 60, 14); c.fill(); c.stroke(); c.fillStyle = D('#2a1a2c'); c.font = '900 40px Inter, sans-serif'; c.fillText('AFK', x + 52, y - 76); }
  c.fillStyle = D('#1c2450'); c.fillRect(0, 0, w, 54); c.fillStyle = D('#ffd774'); c.font = '800 34px Inter, sans-serif'; c.fillText('MATCH 12:4' + (key % 10), 20, 38); c.fillStyle = D('#f6efe8'); c.fillText('PLAYER 1  —  DISCONNECTED?', 420, 38);
  dyn.screenT.needsUpdate = true;
}

// ---------------------------------------------------------------- JAPANESE GARDEN (x = 900)
function buildGarden(scene) {
  const [g, L] = newSet(scene, 'garden');
  sky(g, 900, '#4a8ee8', '#e0f0ff');
  ground(g, 40, 30, painted(canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e2d8c4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c8bca4'; c.lineWidth = 3; for (let y = 10; y < h; y += 22) { c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 40) * 4); c.stroke(); } }, [6, 6])), 900, -5);
  // the house behind: dark wood, a veranda, glowing shoji
  const wood = painted(plankTex('#6a4a3a', [3, 1]));
  box(g, 10, .4, 2, wood, 900, .2, -4.5); box(g, 10, 2.8, .2, wood, 900, 1.8, -5.5);
  for (const x of [897, 900, 903]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), new THREE.MeshBasicMaterial({ map: shojiTex(), color: HDR(1.0, .96, .88) })); s.position.set(x, 1.45, -5.38); g.add(s); }
  for (const x of [895, 898.5, 901.5, 905]) box(g, .2, 3.2, .2, wood, x, 1.6, -3.6);
  box(g, 11, .3, 3, flat('#3a4a6a'), 900, 3.3, -4.6).rotation.x = .25;
  // the stone lantern (lit), a red maple, a small pond
  const stone = painted(stoneTex({ base: '#b8b4c4', rep: [1, 1] }));
  box(g, .5, .12, .5, stone, 897.4, .06, -2.2); cyl(g, .1, .12, .7, stone, 897.4, .47, -2.2, 8); box(g, .5, .38, .5, stone, 897.4, .99, -2.2);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(.5, .3, 4), stone); roof.position.set(897.4, 1.33, -2.2); roof.rotation.y = Math.PI / 4; g.add(roof);
  box(g, .22, .2, .52, new THREE.MeshBasicMaterial({ color: HDR(2.8, 1.9, .9) }), 897.4, .99, -2.2); glow(g, [897.4, .99, -1.9], '#ffb060', .7, .6);
  cyl(g, .12, .18, 2.2, painted(plankTex('#5a3a2a', [1, 2])), 903.2, 1.1, -2.6);
  for (const [dx, dy, r] of [[0, 2.5, 1.1], [.8, 2.1, .8], [-.7, 2.2, .8], [.2, 3.1, .7]]) ball(g, r, flat('#d8443a'), 903.2 + dx, dy, -2.6);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), flat('#5a8ad8')); pond.rotation.x = -Math.PI / 2; pond.position.set(902.6, .01, .2); pond.scale.set(1.4, 1, 1); g.add(pond);
  shadows(g);
  L.add(new THREE.HemisphereLight('#c4d0ff', '#8a7a6a', 2.2));
  sunLight(L, '#ffd496', 3.6, [890, 14, 8], [900, 0, -1], 12);
  const ll = new THREE.PointLight('#ffb060', 2, 3, 1.5); ll.position.set(897.4, 1.0, -1.9); L.add(ll);
}

// ---------------------------------------------------------------- CAST and props
export const LOOK = {
  shizo: { hat: 'band', hair: '#2a2236', cloth: '#eef1f6', clothDark: '#b4bcd6', emblem: '#d8323c', collar: false, height: 1.62 },
  old: { hat: 'band', hair: '#d6d2dc', mustache: '#e0dce4', cloth: '#3a5a8c', buttons: '#e0aa3e', height: 1.56, headW: 268, headH: 250 },
  judge: { hat: 'kulah', hatColor: '#2a3a6a', cloth: '#2f4f8a', buttons: '#e0b84a', mustache: true, hair: '#c9a24a', height: 1.74 },
  runA: { cloth: '#3a8ad8', hair: '#c99a4a', collar: false, height: 1.68 },
  runB: { cloth: '#e0a63a', hair: '#6a4028', collar: false, height: 1.7, headW: 262, headH: 246 },
  host: { cloth: '#4a8a5a', mustache: true, hair: '#e0bf6a', buttons: '#f0e0b0', height: 1.74 },
  gamer: { cloth: '#7a4ab8', hair: '#5a3a2a', body: 'sit', height: 1.2 },
  gamerUp: { cloth: '#7a4ab8', hair: '#5a3a2a', height: 1.5 },
  rep1: { hat: 'kulah', hatColor: '#6a5a4a', cloth: '#b8925a', pocket: true, hair: '#3a2a24', height: 1.7 },
  rep2: { cloth: '#8a9ab0', hair: '#2a2236', height: 1.64, buttons: '#3a4a6a' },
};
Object.assign(PROPS, {
  cane(g, x, y) { g.save(); g.translate(x, y); g.strokeStyle = PLUM; g.lineWidth = 6; g.fillStyle = '#8a5a3a'; g.beginPath(); g.roundRect(-7, -4, 14, 330, 6); g.fill(); g.stroke();
    g.lineWidth = 14; g.strokeStyle = '#8a5a3a'; g.beginPath(); g.arc(-22, -4, 22, Math.PI * 2, Math.PI, true); g.stroke(); g.restore(); },
  pistol(g, x, y, s) { g.save(); g.translate(x, y); g.rotate(-.2 * s); g.fillStyle = '#5a5e7a'; g.strokeStyle = PLUM; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-10, -80, 20, 70, 6); g.fill(); g.stroke(); g.fillStyle = '#7a5234'; g.beginPath(); g.roundRect(-12, -12, 24, 40, 8); g.fill(); g.stroke(); g.restore(); },
  glass(g, x, y) { g.save(); g.translate(x, y); g.strokeStyle = PLUM; g.lineWidth = 6; g.fillStyle = 'rgba(230,240,255,.8)'; g.beginPath(); g.moveTo(-24, -70); g.lineTo(24, -70); g.lineTo(19, 10); g.lineTo(-19, 10); g.closePath(); g.fill();
    g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-22, -46); g.lineTo(22, -46); g.lineTo(19, 10); g.lineTo(-19, 10); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-24, -70); g.lineTo(-19, 10); g.lineTo(19, 10); g.lineTo(24, -70); g.stroke(); g.restore(); },
  camera(g, x, y, s) { g.save(); g.translate(x, y); g.fillStyle = '#3a3e5a'; g.strokeStyle = PLUM; g.lineWidth = 6; g.beginPath(); g.roundRect(-46, -70, 92, 64, 10); g.fill(); g.stroke();
    g.fillStyle = '#8ab4e8'; g.beginPath(); g.arc(-s * 6, -38, 20, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = '#f2ead8'; g.beginPath(); g.roundRect(-40, -104, 44, 32, 6); g.fill(); g.stroke(); g.restore(); },
  ticket(g, x, y, s) { g.save(); g.translate(x, y); g.rotate(-.2 * s); g.fillStyle = '#f6e6a8'; g.strokeStyle = PLUM; g.lineWidth = 6; g.beginPath(); g.roundRect(-10, -60, 150 * s, 76, 8); g.fill(); g.stroke();
    g.fillStyle = '#2f5fbf'; g.font = '900 26px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('STOCKHOLM', 65 * s, -28); g.fillStyle = '#c23a3a'; g.fillText('1967', 65 * s, 4); g.restore(); },
  watch(g, x, y, s, p) { g.save(); g.translate(x, y - 70); g.strokeStyle = PLUM; g.lineWidth = 8; g.fillStyle = '#e8b23e'; g.beginPath(); g.arc(0, 0, 78, 0, 6.29); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 62, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = '#e8b23e'; g.beginPath(); g.roundRect(-14, -104, 28, 26, 6); g.fill(); g.stroke();
    const a = p.spin || 0; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * 52, -Math.cos(a) * 52); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a / 12) * 32, -Math.cos(a / 12) * 32); g.stroke();
    g.fillStyle = '#c23a3a'; g.font = '900 30px Inter, sans-serif'; g.textAlign = 'center'; g.fillText(String(p.year || 1912), 0, 40); g.restore(); },
});

// ---------------------------------------------------------------- CAMERA: one shot per line, hard cuts on the stressed word
function cameraPath() {
  const t = W;
  const keys = [
    // 1 stadium: the old man with his cane bursts through the tape right at the lens
    { t: 0, pos: [4.4, .8, 1.3], look: [-1.6, 1.15, -.2], fov: 40, creep: .3, drift: .04 },
    { t: t('finished') + 1.5, dur: 1.3, pos: [3.4, 1.0, 3.6], look: [7, 1.1, -.2], fov: 44 },
    // 2 Stockholm 1912: the banner, then down onto the start line
    { t: t('Nineteen') - .02, move: 'cut', pos: [103.5, 3.0, 9.5], look: [100, 4.2, -10], fov: 50, creep: .2 },
    { t: t('Japanese') + .3, dur: 1.1, pos: [102.6, 1.15, 3.6], look: [100, 1.05, 0], fov: 42, creep: .3 },
    { t: t('life.') + .2, dur: 1.3, pos: [105.4, 1.3, 3.8], look: [106.6, 1.1, 0], fov: 46 },
    // 3 the heat
    { t: t('heat') - .05, move: 'cut', pos: [200.1, 1.25, 4.4], look: [200, 1.55, -6], fov: 50, creep: .28 },
    // 4 into the yard
    { t: t('Halfway') - .02, move: 'cut', pos: [303.2, 1.5, 4.8], look: [299.5, 1.1, -1.5], fov: 46, creep: .25 },
    { t: t('stranger\'s') + .2, dur: 1.2, pos: [301.2, 1.6, 2.8], look: [300, 1.4, -6], fov: 44 },
    // 5 juice and the sofa
    { t: t('Kind') - .02, move: 'cut', pos: [400.0, 1.35, 3.6], look: [400.0, 1.0, -1.3], fov: 46, creep: .26 },
    { t: t('passes') + .1, dur: .9, pos: [400.4, 1.15, 1.7], look: [400.3, .75, -1.7], fov: 46 },
    // 6 the port at dawn
    { t: t('Waking') - .02, move: 'cut', pos: [500.6, 1.3, 4.0], look: [500.5, 1.35, -1.5], fov: 50, creep: .25 },
    { t: t('sails') + .1, dur: 1.0, pos: [502.6, 1.9, 6.4], look: [501.4, 2.1, -3.5], fov: 54 },
    // 7 the bed in Japan
    { t: t('Luckily') - .02, move: 'cut', pos: [600.3, 1.9, 1.7], look: [600.2, .35, -.6], fov: 46, creep: .3 },
    // 8 the judge and the stopwatch
    { t: t('Unluckily,') - .02, move: 'cut', pos: [11.8, 1.45, 2.6], look: [10.1, 1.35, -2.6], fov: 42, creep: .3 },
    // 9 the judges' table and the empty form
    { t: t('You') - .02, move: 'cut', pos: [20.9, 1.55, 1.6], look: [20.05, 1.15, -2.3], fov: 44, creep: .28 },
    // 10 the gamer
    { t: t('Remember') - .02, move: 'cut', pos: [801.6, 1.3, 2.4], look: [800.2, 1.05, -1.2], fov: 44, creep: .2 },
    { t: t('character') + .1, dur: 1.0, pos: [800.0, 1.3, -.7], look: [800, 1.3, -1.6], fov: 40, creep: .3 },
    // 11 the reporters in the garden
    { t: t('Half', 2) - .02, move: 'cut', pos: [900.6, 1.4, 6.2], look: [900.3, 1.2, -1.3], fov: 46, creep: .25 },
    { t: t('invite') - .2, dur: .7, pos: [900.4, 1.35, 4.8], look: [900.2, 1.15, -1.2], fov: 44 },
    // 12 the finish in 1967
    { t: t('At') - .02, move: 'cut', pos: [2.6, 1.1, 3.8], look: [-.6, 1.1, -.3], fov: 46, creep: .22 },
    // 13 the scoreboard
    { t: t('The', 6) - .02, move: 'cut', pos: [0, 1.35, -4.6], look: [-.15, 1.65, -8], fov: 46, creep: .3 },
    { t: t('Nobody') + .1, dur: 1.4, pos: [0, 2.8, -1], look: [0, 7.2, -20], fov: 64, creep: .35 },
  ];
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(t('finished') - .05, .8); cp.kick(t('starts') - .03, .7); cp.kick(t('collapse') + .05, .5); cp.kick(t('passes') + .1, .6); cp.kick(t('breaks') + .1, .8);
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  W = wordTimes(ctx.words);
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .7) * FPS) / FPS;
  const { scene } = ctx;
  scene.background = new THREE.Color('#9cc8f0');
  buildStadium(scene); buildStart(scene); buildHeat(scene); buildYard(scene); buildRoom(scene); buildPort(scene); buildBedroom(scene); buildGamer(scene); buildGarden(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  cast.runC = new Toon({ ...LOOK.runA, cloth: '#3fbcae', hair: '#e0bf6a' }, scene);
  // drawn cards
  const ink = (c, lw) => { c.strokeStyle = PLUM; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; };
  dyn.q = card(scene, .5, .7, (c, w, h) => { c.font = `900 ${h * .95}px Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; ink(c, 34); c.strokeText('?', w / 2, h * .52); c.fillStyle = '#e8323c'; c.fillText('?', w / 2, h * .52); });
  dyn.check = card(scene, .55, .55, (c, w, h) => { c.fillStyle = '#3fbf5a'; c.beginPath(); c.arc(w / 2, h / 2, w * .44, 0, 6.29); c.fill(); ink(c, 22); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 48; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * .28, h * .52); c.lineTo(w * .44, h * .68); c.lineTo(w * .74, h * .34); c.stroke(); });
  dyn.zzz = card(scene, .7, .6, (c, w, h) => { c.font = '900 110px Inter, sans-serif'; c.textAlign = 'center'; ink(c, 22); for (const [x, y, s] of [[.25, .85, 1], [.55, .55, .8], [.8, .3, .6]]) { c.save(); c.translate(w * x, h * y); c.scale(s, s); c.strokeText('Z', 0, 0); c.fillStyle = '#ffffff'; c.fillText('Z', 0, 0); c.restore(); } });
  dyn.spiral = card(scene, .5, .3, (c, w, h) => { ink(c, 12); c.beginPath(); for (let a = 0; a < 18; a += .1) { const r = 6 + a * 6.5; c.lineTo(w / 2 + Math.cos(a) * r * 1.6, h / 2 + Math.sin(a) * r * .55); } c.stroke(); });
  dyn.puff = card(scene, .9, .7, (c, w, h) => { c.fillStyle = '#f2eef4'; ink(c, 14); for (const [x, y, r] of [[.3, .55, .22], [.5, .4, .26], [.7, .55, .22], [.5, .65, .2]]) { c.beginPath(); c.arc(w * x, h * y, w * r * .7, 0, 6.29); c.fill(); c.stroke(); } c.fillStyle = '#f2eef4'; for (const [x, y, r] of [[.3, .55, .22], [.5, .4, .26], [.7, .55, .22], [.5, .65, .2]]) { c.beginPath(); c.arc(w * x, h * y, w * r * .7 - 8, 0, 6.29); c.fill(); } });
  dyn.speed = card(scene, 1.6, .9, (c, w, h) => { c.strokeStyle = '#ffffff'; c.lineCap = 'round'; for (let k = 0; k < 5; k++) { c.lineWidth = 14; c.globalAlpha = .9; c.beginPath(); c.moveTo(w * (.05 + k * .05), h * (.15 + k * .17)); c.lineTo(w * (.6 + (k % 2) * .2), h * (.15 + k * .17)); c.stroke(); } });
  dyn.flashes = [glow(scene, [0, 0, 0], '#ffffff', .6, 0), glow(scene, [0, 0, 0], '#ffffff', .6, 0)];
  // confetti at the 1967 finish
  dyn.conf = ['#f0c455', '#e8323c', '#5b8fe0', '#3fbcae'].map((col, j) => { const s = new Smoke(scene, { color: col, maxPoints: 220, H: ctx.H }); const R = rng(40 + j);
    const P = Array.from({ length: 200 }, () => [R() * 6 - 3, R() * 3, R() * 4 - 2.5, R() * 6.28]);
    s.wisps.push({ n: 200, size: .05, alpha: 1.4, speed: .05, on: t => t > W('breaks') - .1 && t < W('The', 6), path: (u, t, i) => { const p = P[i], k = t - W('breaks'); return [p[0] + Math.sin(t * 2 + p[3]) * .2, 3.2 + p[1] - k * 1.1 + (i % 7) * .1, p[2] + Math.cos(t * 1.7 + p[3]) * .2]; } });
    return s; });
  // heat sweat drops above the runners? -> dust specks in the sun
  dyn.motes = new Smoke(scene, { color: '#fff0d0', maxPoints: 300, H: ctx.H, additive: true, near: 2.4 });
  const hash = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  dyn.motes.wisps.push({ n: 160, size: .01, alpha: .5, speed: .05, on: t => t > W('Kind') - .1 && t < W('Waking'), path: (u, t, i) => [401.8 + (hash(i, 1) - .5) * 2.6, .6 + hash(i, 2) * 1.8 + (u - .5) * .3, -1.4 + (hash(i, 3) - .5) * 2] });
  dyn.motes.wisps.push({ n: 140, size: .012, alpha: .45, speed: .05, on: t => t > W('Luckily') - .1 && t < W('Unluckily,'), path: (u, t, i) => [600 + (hash(i, 1) - .5) * 3, .3 + hash(i, 2) * 1.8 + (u - .5) * .3, -1.2 + (hash(i, 3) - .5) * 1.6] });
  dyn.cam = cameraPath();
  // sound cues for audio/mix.py (the first three 'whoosh' cues mark the score's sections)
  const cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  cue(W('Nineteen') - .12, 'whoosh'); cue(W('Unluckily,') - .12, 'whoosh'); cue(W('At') - .12, 'whoosh');
  cue(W('vanished') - .1, 'rise', { dur: .5 }); cue(W('finished') - .05, 'boom');
  cue(W('starts') - .05, 'lock'); cue(W('collapse') + .05, 'boom'); cue(W('turns') - .1, 'rise', { dur: .6 });
  cue(W('juice,'), 'stir', { dur: .6 }); cue(W('passes') + .1, 'boom'); cue(W('sails') + .05, 'wind', { dur: 1.2 });
  cue(W('really') - .05, 'shimmer'); cue(W('listed') - .1, 'scrape', { dur: 1.4 }); cue(W('You') - .05, 'cut');
  cue(W('quitting', 2) - .05, 'cut'); cue(W('find') - .05, 'shutters'); cue(W('breaks') + .1, 'boom'); cue(W('breaks') + .1, 'shimmer'); cue(W('Nobody') + .1, 'rise', { dur: 1.2 });
  for (const [w, n] of [['Halfway', 1], ['Kind', 1], ['Waking', 1], ['Luckily', 1], ['Remember', 1], ['Half', 2], ['The', 6]]) cue(W(w, n) - .1, 'cut');
}

// ---------------------------------------------------------------- PER FRAME
const SETX = [['stadium', 50], ['start', 150], ['heat', 250], ['yard', 350], ['room', 450], ['port', 550], ['bed', 700], ['gamer', 850], ['garden', 1e9]];
const faceTo = (m, cam) => { m.rotation.set(0, Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z), 0); };
export function frame(t, ctx) {
  const { cam, env } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const x = cam.position.x;
  const where = SETX.find(([, lim]) => x < lim)[0];
  for (const [s] of SETX) { sets[s].g.visible = sets[s].L.visible = s === where; }
  const T = W, A = (w, n) => W(w, n) - 2 / FPS;
  for (const c of Object.values(cast)) c.hide();
  for (const k of ['q', 'check', 'zzz', 'spiral', 'puff', 'speed']) dyn[k].visible = false;
  dyn.flashes.forEach(f => f.material.opacity = 0);
  dyn.heatRib.forEach(r => r.visible = false);
  const bl = (seed, ...sw) => blinkAt(t, seed, sw, FPS);
  const tint = [1, 1, 1], SH = '#e2ddf2', RIM = { color: '#ffd8a0', a: .28 };
  const line = n => { const b = [0, T('Nineteen'), T('heat') - .1, T('Halfway'), T('Kind'), T('Waking'), T('Luckily'), T('Unluckily,'), T('You'), T('Remember'), T('Half', 2), T('At'), T('The', 6), 1e9]; return t >= b[n - 1] && t < b[n]; };
  const run = (k) => Math.sin(t * 16 + k);                       // a runner's arm swing
  const runArms = (k, a = 1) => ({ armL: [30 + 40 * run(k) * a, 60], armR: [30 - 40 * run(k) * a, 60], bob: -Math.abs(run(k)) * 14 * a, lean: 6 * a });
  let look = { focus: 5, coc: 0, range: 6 };

  if (where === 'stadium') {
    const tapeBreak = line(1) ? A('finished') : line(12) ? A('breaks') : 1e9;
    const k = Math.max(0, t - tapeBreak);
    dyn.tape.forEach(({ p, s }) => { p.rotation.y = -s * Math.min(1.35, k * 5) * (1 - .15 * Math.sin(k * 9) * Math.exp(-k * 3)); p.rotation.x = Math.min(.5, k * 2) * s; });
    if (line(1)) {
      // 0 -> 2.3 s: he runs at the tape (x -7 -> 0) and on past the lens
      const u = t / A('finished'), px = u < 1 ? mix(-4.6, 0, u) : 0 + (t - A('finished')) * 3.2;
      cast.old.show(); cast.old.place(px, 0, -.1, cam, tint);
      cast.old.draw({ expr: t < A('finished') ? 'focused' : 'grin', look: .5, blink: bl(1, A('finished')), ...runArms(0), armR: [40 - 30 * run(0), 50], propR: 'cane', lit: 1, shade: SH, rim: RIM, sweat: t > A('fifty-four') ? .8 : 0 });
      cast.old.castFrom(dyn.sunS.position.clone().sub(dyn.sunS.target.position), true);
      dyn.speed.visible = t > A('vanished') - .3 && t < A('finished') + .6; dyn.speed.position.set(px - .9, 1.0, -.1); faceTo(dyn.speed, cam);
      look = { focus: cam.position.distanceTo(V(px, 1.2, 0)), coc: 7, range: 2.5 };
    } else if (line(8)) {
      const k = lin(t, A('listed'), A('century.') + .3), year = Math.round(1912 + 50 * S(k));
      cast.judge.show(); cast.judge.place(10.1, 0, -2.6, cam, tint);
      cast.judge.draw({ expr: t < A('missing') ? 'worried' : 'surprised', look: .15, lookY: .4, gazeX: .4, gazeY: .6, blink: bl(2, A('missing')), armR: [55, 75], propR: 'watch', spin: t * 40 * (.3 + k * 3), year, armL: [20, 10], sweat: t > A('half') ? 1 : 0, lit: 1, shade: SH, rim: RIM });
      cast.judge.castFrom(dyn.sunS.position.clone().sub(dyn.sunS.target.position), true);
      look = { focus: cam.position.distanceTo(V(10.1, 1.3, -2.6)), coc: 7, range: 2.2 };
    } else if (line(9)) {
      cast.shizo.show(); cast.shizo.place(19.4, 0, -3.0, cam, tint);
      const conf = t > A('didn\'t');
      cast.shizo.draw({ expr: conf ? 'worried' : 'neutral', look: .35, lookY: .5, gazeX: .5, gazeY: 1, brow: conf ? .5 : 0, blink: bl(3, A('didn\'t')), armR: [20, 40], armL: [conf ? 120 : 15, conf ? 90 : 10], lit: 1, shade: SH, rim: RIM });
      cast.shizo.castFrom(dyn.sunS.position.clone().sub(dyn.sunS.target.position), true);
      const qk = t - A('didn\'t');
      if (qk > 0) { dyn.q.visible = true; const sc = .3 + .7 * Math.min(1, qk / .15) + .08 * Math.sin(qk * 20) * Math.exp(-qk * 4); dyn.q.scale.setScalar(sc); dyn.q.position.copy(cast.shizo.toWorld(0, -140)); faceTo(dyn.q, cam); }
      look = { focus: cam.position.distanceTo(V(20.05, 1.05, -2.1)), coc: 5, range: 2.4 };
    } else if (line(12)) {
      const u = lin(t, A('At'), A('breaks')), px = mix(-1.7, -.05, u) + Math.min(.3, Math.max(0, t - A('breaks')) * 1.2);
      cast.old.show(); cast.old.place(px, 0, -.1, cam, tint);
      const won = t > A('breaks');
      cast.old.draw({ expr: t < A('smiles') ? 'focused' : won ? 'laugh' : 'grin', look: .4, blink: bl(1, A('smiles'), A('breaks')), ...runArms(0, .6), ...(won ? { armL: [160, -10], armR: [160, -10] } : {}), lit: 1, shade: SH, rim: RIM, laughMarks: won ? .8 : 0 });
      cast.old.castFrom(dyn.sunS.position.clone().sub(dyn.sunS.target.position), true);
      look = { focus: cam.position.distanceTo(V(px, 1.2, 0)), coc: 6, range: 2.5 };
    } else {
      dyn.medal.rotation.z = t * 1.2;
      look = t < T('Nobody') + .2 ? { focus: cam.position.distanceTo(V(0, 1.5, -8)), coc: 5, range: 2 } : { focus: 20, coc: 0, range: 10 };
    }
  } else if (where === 'start') {
    dyn.flags.forEach((f, i) => { const p = f.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const xx = p.getX(k) + 1; p.setZ(k, Math.sin(xx * 3 - t * 6 + i) * .08 * xx); } p.needsUpdate = true; });
    const go = A('starts'), k = Math.max(0, t - go);
    const runnerX = d => 100 + (k > 0 ? Math.min(6.5, k * k * 3 + k * 2) : 0) + d;
    for (const [c, z, d, seed] of [['runA', -1.3, -.15, 4], ['shizo', 0, 0, 3], ['runB', 1.2, .05, 5]]) {
      cast[c].show(); cast[c].place(runnerX(d), 0, z, cam, tint);
      const set = t > A('athlete');
      cast[c].draw({ expr: k > 0 ? (c === 'shizo' ? 'proud' : 'focused') : set ? 'focused' : 'neutral', look: .8, blink: bl(seed, A('athlete'), go), ...(k > 0 ? runArms(seed) : { armL: [set ? 40 : 12, set ? 70 : 8], armR: [set ? 40 : 12, set ? 70 : 8], lean: set ? 14 : 0 }), lit: 1, shade: SH, rim: RIM });
      cast[c].castFrom(V(-1, -1.2, -.7), true);
    }
    cast.judge.show(); cast.judge.place(101.4, 0, -2.9, cam, tint);
    cast.judge.draw({ expr: k > 0 ? 'surprised' : 'focused', look: -.6, blink: bl(2, go), armR: [k > 0 ? 170 : 150, k > 0 ? -5 : 0], propR: 'pistol', armL: [k > 0 ? 60 : 10, 30], lit: 1, shade: SH, rim: RIM });
    cast.judge.castFrom(V(-1, -1.2, -.7), true);
    if (k > 0 && k < .5) { dyn.puff.visible = true; const h = cast.judge.toWorld(160, -40); dyn.puff.position.copy(h); dyn.puff.scale.setScalar(.6 + k * 2.5); dyn.puff.material.opacity = 1 - k * 2; faceTo(dyn.puff, cam); dyn.flashes[0].position.copy(h); dyn.flashes[0].material.opacity = Math.max(0, 1 - k * 6); }
    look = t < T('Japanese') + .3 ? { focus: 14, coc: 0, range: 10 } : { focus: cam.position.distanceTo(V(100, 1.1, 0)), coc: 6, range: 2.5 };
  } else if (where === 'heat') {
    dyn.heatRib.forEach(r => { r.visible = true; r.material.uniforms.uT.value = t; r.material.uniforms.uOn.value = 1; });
    const dz = (t - T('heat')) * .55;
    const fall = (c, x, z, at, side, seed) => {
      const f = ramp(t, at, at + .35);
      cast[c].show(); cast[c].place(x + side * f * .4, 0, z - dz * .9, cam, tint);
      cast[c].mesh.rotation.z = -side * f * 1.45; cast[c].caster.rotation.z = cast[c].mesh.rotation.z;
      cast[c].draw({ expr: f > .2 ? 'worried' : 'focused', look: -side * .3, blink: f > .9 ? 1 : bl(seed, at), sweat: 1, ...(f > 0 ? { armL: [120, 20], armR: [120, 20] } : runArms(seed, .4)), lit: -1, shade: SH, rim: RIM });
    };
    fall('runA', 198.7, -2.0, A('collapse'), -1, 4); fall('runB', 201.4, -3.0, A('right') - .05, 1, 5); fall('runC', 199.2, -4.6, A('onto') - .05, -1, 6);
    cast.shizo.show(); cast.shizo.place(200.1, 0, -.6 - dz, cam, tint);
    const dizzy = t > A('brutal,');
    cast.shizo.draw({ expr: dizzy ? 'worried' : 'focused', look: Math.sin(t * 5) * .4, blink: bl(3, A('brutal,')), sweat: 1, ...runArms(3, .35), lean: dizzy ? Math.sin(t * 4.5) * 8 : 4, tilt: dizzy ? Math.sin(t * 4.5 + 1) * 6 : 0, lit: -1, shade: SH, rim: { color: '#ffc070', a: .45 } });
    cast.shizo.castFrom(V(0, -.6, 1), true);
    if (dizzy) { dyn.spiral.visible = true; dyn.spiral.position.copy(cast.shizo.toWorld(0, -60)); faceTo(dyn.spiral, cam); dyn.spiral.rotation.z = t * 3; }
    look = { focus: cam.position.distanceTo(cast.shizo.mesh.position) + .2, coc: 5, range: 3, sat: 1.22 };
  } else if (where === 'yard') {
    const u = lin(t, A('Halfway'), A('turns')), v = lin(t, A('turns'), A('yard.') + .6);
    const px = mix(296.2, 300, u) , pz = mix(1.4, 1.4, u) - 4.2 * S(v);
    dyn.gate.rotation.y = -ramp(t, A('turns') - .1, A('turns') + .4) * 1.6;
    cast.shizo.show(); cast.shizo.place(px, 0, pz, cam, tint);
    cast.shizo.draw({ expr: t > A('quiet') ? 'smile' : 'worried', look: v > 0 ? -.3 : .8, lookY: v > 0 ? -.4 : 0, blink: bl(3, A('turns'), A('quiet')), sweat: .8, ...runArms(3, v > 0 ? .25 : .5), lit: 1, shade: SH, rim: RIM });
    cast.shizo.castFrom(V(-12, -16, -10), true);
    look = { focus: cam.position.distanceTo(cast.shizo.mesh.position) + .2, coc: 5, range: 3 };
  } else if (where === 'room') {
    const handed = t > A('juice,'), out = A('passes'), f = ramp(t, out, out + .3);
    cast.host.show(); cast.host.place(399.45, 0, -1.0, cam, tint);
    cast.host.draw({ expr: f > .5 ? 'surprised' : 'smile', look: .7, blink: bl(7, A('juice,'), out), armR: handed ? [20, 10] : [75, 25], propR: handed ? null : 'glass', armL: [15, 10], lit: -1, shade: SH, rim: { color: '#ffc070', a: .4 } });
    cast.host.castFrom(V(398.2, 1.6, -1.8));
    cast.shizo.show(); cast.shizo.place(400.55 - f * .85, f * .5, -1.0 - f * .7, cam, tint);
    cast.shizo.mesh.rotation.z = -f * 1.35; cast.shizo.caster.rotation.z = -f * 1.35;
    const drink = handed && f < .3;
    cast.shizo.draw({ expr: f > .4 ? 'neutral' : drink ? 'smile' : 'worried', look: -.7, blink: f > .4 ? 1 : bl(3, A('juice,')), armL: drink ? [150, 30] : [75, 20], propL: handed && f < .5 ? 'glass' : null, armR: [15, 10], sweat: handed ? 0 : .7, lit: -1, shade: SH, rim: { color: '#ffc070', a: .4 } });
    cast.shizo.castFrom(V(398.2, 1.6, -1.8));
    if (f > .9) { dyn.zzz.visible = true; dyn.zzz.position.set(401.2, 1.0 + Math.sin(t * 2) * .05, -1.4); faceTo(dyn.zzz, cam); dyn.zzz.scale.setScalar(.8 + .1 * Math.sin(t * 3)); }
    look = { focus: cam.position.distanceTo(V(400, 1.0, -1.1)), coc: 6, range: 2, sat: 1.15 };
  } else if (where === 'port') {
    dyn.portSmoke.update(t);
    const u = lin(t, A('Waking'), A('home.') + .4), tip = Math.abs(Math.sin(t * 7));
    cast.shizo.show(); cast.shizo.place(mix(499.4, 501.9, u), tip * .05, -.6 - u * .5, cam, tint);
    const ash = t > A('ashamed');
    cast.shizo.draw({ expr: ash ? 'worried' : 'surprised', look: -.8, blink: bl(3, A('ashamed')), blush: ash ? 1 : 0, sweat: ash ? 1 : 0, armL: [60 + tip * 10, 90], armR: [60 + tip * 10, 90], lean: 4, lit: -1, shade: '#e8d8ee', rim: { color: '#ffb080', a: .4 } });
    cast.shizo.castFrom(V(-.6, -.25, .75), true);
    look = { focus: cam.position.distanceTo(cast.shizo.mesh.position), coc: 5, range: 3, sat: 1.15 };
  } else if (where === 'bed') {
    const s = ramp(t, A('really') - .1, A('really') + .4) * (1 - ramp(t, A('sleep.') + .2, A('sleep.') + .7));
    cast.shizo.show(); cast.shizo.place(600.0, .2, -.62, cam, tint, .95);
    cast.shizo.mesh.rotation.x = -1.35; cast.shizo.mesh.rotation.z = -Math.PI / 2;     // lying on his back, head to the right
    cast.shizo.caster.visible = false; cast.shizo.shadow.visible = false;
    cast.shizo.mesh.position.set(599.05, .37, -.62);
    cast.shizo.draw({ expr: 'smile', look: 0, blink: 1, armL: [mix(20, 175, s), 0], armR: [mix(20, 175, s), 0], tilt: s * 6, lit: 1, shade: '#ecdcd8', rim: { color: '#ffc070', a: .4 } });
    const ck = t - A('really');
    if (ck > 0) { dyn.check.visible = true; dyn.check.scale.setScalar(.2 + .8 * Math.min(1, ck / .15) + .1 * Math.sin(ck * 18) * Math.exp(-ck * 5)); dyn.check.position.set(600.4, .95, -1.0); faceTo(dyn.check, cam); }
    look = { focus: cam.position.distanceTo(V(600, .3, -.6)), coc: 5, range: 1.6, sat: 1.12 };
  } else if (where === 'gamer') {
    drawScreen(t);
    const leave = A('quitting', 2), k = Math.max(0, t - leave);
    if (k === 0) {
      cast.gamer.show(); cast.gamer.place(800.15, .42, -.75, cam, tint);
      cast.gamer.draw({ expr: 'focused', look: -.6, lookY: -.2, blink: bl(8), armL: [60 + Math.sin(t * 18) * 6, 80], armR: [60 + Math.cos(t * 21) * 6, 80], lit: -1, shade: '#c8d0f6', rim: { color: '#8ab4ff', a: .45 } });
      cast.gamer.castFrom(V(800, 1.3, -1.2));
    } else {
      cast.gamerUp.show(); cast.gamerUp.place(800.4 + k * 1.8, 0, -.6 + k * .2, cam, tint);
      cast.gamerUp.draw({ expr: 'smile', look: .8, blink: bl(8, leave), ...runArms(8, .4), lit: -1, shade: '#c8d0f6', rim: { color: '#8ab4ff', a: .45 } });
      cast.gamerUp.castFrom(V(800, 1.3, -1.2));
    }
    look = { focus: cam.position.distanceTo(V(800, 1.25, -1.5)), coc: t < T('character') ? 5 : 0, range: 2, sat: 1.15 };
  } else {
    cast.old.show(); cast.old.place(899.4, 0, -1.4, cam, tint);
    const found = t > A('find'), inv = t > A('invite');
    cast.old.draw({ expr: inv ? 'grin' : found ? 'surprised' : 'smile', look: .5, blink: bl(1, A('find'), A('invite')), armL: [12, 8], armR: inv ? [60, 40] : [14, 8], lit: -1, shade: SH, rim: RIM });
    cast.old.castFrom(V(890, 14, 8));
    const walk = lin(t, A('Half', 2), A('reporters') + .3);
    for (const [c, x, z, seed, prop] of [['rep1', 900.6, -.9, 9, inv ? 'ticket' : 'camera'], ['rep2', 901.4, -1.7, 10, 'camera']]) {
      cast[c].show(); cast[c].place(x + (1 - S(walk)) * 2.4, 0, z, cam, tint);
      const shoot = c === 'rep2' || !inv;
      cast[c].draw({ expr: 'smile', look: -.7, blink: bl(seed, A('find')), armL: shoot ? [70, 95] : [15, 8], armR: shoot ? [70, 95] : [80, 15], propR: prop, flip: false, lit: -1, shade: SH, rim: RIM });
      cast[c].castFrom(V(890, 14, 8));
    }
    for (const [i, at] of [[0, A('find')], [1, A('Japan')], [0, A('and', 6)]]) { const k = t - at; if (k > 0 && k < .25) { const f = dyn.flashes[i]; f.material.opacity = 1 - k * 4; f.position.copy(cast[i ? 'rep2' : 'rep1'].toWorld(-40, 220)); } }
    look = { focus: cam.position.distanceTo(V(900, 1.2, -1.3)), coc: 6, range: 2.4 };
  }
  for (const c of dyn.conf) c.update(t);
  dyn.motes.update(t);
  // whole-frame flash on the camera flashes
  let flash = 0; for (const at of [T('find'), T('Japan')]) { const k = t - at + 2 / FPS; if (k >= 0 && k < 2 / FPS) flash = .3; }
  return { sat: 1.18, lift: [.09, .085, .15], bloom: .8, vignette: .2, ...look, blur: cp.moving > .15 ? 16 : 0, flash };
}
