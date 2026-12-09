// Poezd (Runaway train) — one short sentence = one simple 3D shot, 20 shots, every cut pinned to a word of voice/words.json.
// Sets: OUT (open country, x≈0: the trains stand still in this frame and the ground slides past, see `Dfn`) and CAB (x=200, one cab
// interior reused for the red and the blue loco). Key light: the low sun ahead-right (a visible disc in the sky, cast shadows, warm
// against a cool sky fill); in the cab a sun patch through an (unseen) side window against the cool fill.
import * as THREE from 'three';
import { D, flat } from '/engine/src/paint.js';
import { Toon, Arm3D, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, glow } from '/engine/src/fx.js';
import { holedWall } from '/engine/src/vista.js';

export const NAME = 'tgame_train_62s';
export const FPS = 30;
export let DUR = 62.4;
export const CUES = [];

const S = smoother, V = (...a) => new THREE.Vector3(...a), HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const ramp = (t, a, b) => S((t - a) / (b - a)), lerpN = (a, b, k) => a + (b - a) * k;
const interp = (K, t) => { let i = 0; while (i + 2 < K.length && K[i + 1][0] <= t) i++; const [a, x] = K[i], [b, y] = K[i + 1]; return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a))); };
const hash = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const TRAIN_END = 88.6, R_WHEEL = .5;
const SUN = V(-.42, -.46, .75).normalize();                 // the direction the sunlight travels (the sun stands ahead-right, low)
let W, C, shots = [], ST = [], dyn = {}, cast = {}, fx = {};

function wordTimes(words) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w); };
}
const MC = {}, M = c => MC[c] || (MC[c] = flat(c));
function box(g, w, h, d, x, y, z, col, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof col === 'string' ? M(col) : col);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m;
}
const cumulate = (f, T) => { const dt = 1 / 60, n = Math.ceil(T / dt) + 2, a = new Float64Array(n); for (let i = 1; i < n; i++) a[i] = a[i - 1] + f((i - .5) * dt) * dt;
  return t => { const x = Math.max(0, t) / dt, i = Math.min(n - 2, Math.floor(x)); return a[i] + (a[i + 1] - a[i]) * (x - i); }; };

// ---------------------------------------------------------------- trains (one model: loco + tank cars)
const wheelGeo = new THREE.CylinderGeometry(R_WHEEL, R_WHEEL, .16, 22).rotateZ(Math.PI / 2);
function wheel(g, x, z, list, r = R_WHEEL) {
  const w = new THREE.Group(); w.position.set(x, .35 + r, z); w.scale.setScalar(r / R_WHEEL);
  const rim = new THREE.Mesh(wheelGeo, M('#6a7090')); rim.castShadow = true; w.add(rim);
  box(w, .2, .86, .1, Math.sign(x) * .02, 0, 0, '#e3e6f0', false); box(w, .22, .2, .2, Math.sign(x) * .02, 0, 0, '#f0b43a', false);
  g.add(w); list.push(w); return w;
}
function buildLoco(body, accent, wheels) {
  const g = new THREE.Group(), B = (w, h, d, x, y, z, c, cs) => box(g, w, h, d, x, y, z, c, cs);
  B(1.3, .5, 15.2, 0, 1.0, 7.7, '#33384a');
  B(2.7, 1.75, 5.2, 0, 2.125, 2.6, body); B(2.76, .3, 5.2, 0, 1.55, 2.6, accent);
  B(3.0, 3.15, 4.2, 0, 2.825, 7.3, body); B(3.3, .2, 4.6, 0, 4.5, 7.3, '#eef0f6');
  B(2.7, 2.05, 6.0, 0, 2.275, 12.4, body); B(2.76, .3, 6.0, 0, 1.55, 12.4, accent);
  B(2.4, 1.2, .08, 0, 2.25, -.04, '#2f3446');
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .12, 18).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: HDR(3.2, 2.9, 2.0) })); lamp.position.set(0, 2.6, -.12); g.add(lamp);
  B(2.4, 1.15, .06, 0, 3.15, 5.16, '#2a3b66', false);
  for (const s of [-1, 1]) {
    B(.06, 1.15, 2.6, s * 1.53, 3.15, 7.3, '#2a3b66', false);
    for (let k = 0; k < 3; k++) B(.55, .08, .5, s * 1.78, .55 + k * .42, 5.7, '#d9dce6', false);       // ladder to the cab door
    B(.06, 1.5, .06, s * 1.55, 1.7, 5.45, '#d9dce6', false);
  }
  B(.36, .7, .36, 0, 3.6, 12.4, '#2c2f3c');
  for (const z0 of [3.6, 11.4]) for (const dz of [-1.1, 1.1]) for (const s of [-1, 1]) wheel(g, s * .72, z0 + dz, wheels);
  return g;
}
let placardTex;
function placard() {
  if (placardTex) return placardTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = D('#fff6e0'); g.strokeStyle = D('#d8281e'); g.lineWidth = 22; g.fillRect(-82, -82, 164, 164); g.strokeRect(-82, -82, 164, 164);
  g.rotate(-Math.PI / 4); g.fillStyle = D('#1b1420'); g.font = 'bold 150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 8);
  placardTex = new THREE.CanvasTexture(c); placardTex.colorSpace = THREE.SRGBColorSpace; return placardTex;
}
function buildCar(wheels) {
  const g = new THREE.Group();
  box(g, 1.3, .5, 11.5, 0, 1.0, 0, '#33384a');
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 8.2, 8, 28).rotateX(Math.PI / 2), M('#fbdc3c')); tank.position.y = 2.65; tank.castShadow = tank.receiveShadow = true; g.add(tank);
  for (const z of [-3, 0, 3]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(1.43, 1.43, .14, 28).rotateX(Math.PI / 2), M('#3d3544')); h.position.set(0, 2.65, z); g.add(h); }
  box(g, .6, .1, 10, 0, 4.1, 0, '#3a3b46', false); box(g, .9, .35, .9, 0, 4.2, 1.5, '#7b7f92', false);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: placard(), transparent: true })); p.position.set(s * 1.43, 2.7, 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
  for (const z of [-4.8, -3.0, 3.0, 4.8]) for (const s of [-1, 1]) wheel(g, s * .72, z, wheels);
  for (const s of [-1, 1]) box(g, .35, .28, .5, 0, 1.0, s * 6.0, '#222633', false);
  return g;
}

// ---------------------------------------------------------------- OUT
function skyTex() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, D('#3f95f0')); gr.addColorStop(.5, D('#8ccaff')); gr.addColorStop(.62, D('#dff3ff')); gr.addColorStop(.63, D('#9fd88a')); gr.addColorStop(1, D('#9fd88a'));
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildOut(scene) {
  const g = new THREE.Group(); scene.add(g); const root = g;
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(1400, 2000), M('#78c455')); gm.rotation.x = -Math.PI / 2; gm.position.z = -300; gm.receiveShadow = true; g.add(gm);
  box(g, 5, .12, 2000, 0, .06, -300, '#b9aca0', false);
  for (const s of [-1, 1]) box(g, .12, .14, 2000, s * .72, .28, -300, '#e1e4ee', false);
  box(g, 4.6, .14, 2000, 6.7, .07, -300, '#7a8096', false);                                   // the road beside the track
  // far hills and the sky: a gradient dome that follows the camera, with the sun in it
  const sky = new THREE.Group(); g.add(sky); dyn.sky = sky;
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, depthWrite: false })));
  const sun = new THREE.Mesh(new THREE.CircleGeometry(36, 32), new THREE.MeshBasicMaterial({ color: HDR(4, 3.4, 2.2) })); sun.position.copy(SUN).multiplyScalar(-850); sun.lookAt(0, 0, 0); sky.add(sun);
  const hillM = new THREE.MeshBasicMaterial({ color: D('#6fb85a') });
  for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, 6.29, 0, 1.6), hillM); const a = -2.2 + i * .55; h.scale.set(230, 30 + hash(i, 1) * 45, 170); h.position.set(Math.sin(a) * 760, -4, -Math.cos(a) * 760); sky.add(h); }
  // town far ahead (it slides toward us as the ground does)
  const town = new THREE.Group(); g.add(town); dyn.town = town;
  const pal = ['#f3c89b', '#efe6c4', '#dd8d78', '#a9cbe9', '#f2e38a', '#c9a8e0'], roof = ['#c4553a', '#7a5a8c', '#3d6aa8', '#8a3a3a'];
  for (let i = 0; i < 26; i++) {
    const w = 22 + hash(i, 2) * 26, h = 24 + hash(i, 3) * 40, x = -110 + hash(i, 4) * 240, z = -50 + hash(i, 5) * 90;
    box(town, w, h, w * .8, x, h / 2, z, pal[i % 6], false);
    const r = new THREE.Mesh(new THREE.ConeGeometry(w * .78, h * .35, 4).rotateY(Math.PI / 4), M(roof[i % 4])); r.position.set(x, h + h * .175, z); town.add(r);
  }
  // sleepers, poles, trees and road dashes recycle along the track as the ground slides past
  const span = 640, zmin = -420, SP = .65, nS = Math.floor(span / SP);
  dyn.sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.7, .1, .34), M('#a47a50'), nS); dyn.sleepers.receiveShadow = true; g.add(dyn.sleepers);
  dyn.dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(.18, .02, 2.2), M('#f3f0de'), 90); g.add(dyn.dashes);
  dyn.recycle = [];
  for (let i = 0; i < 20; i++) {
    const p = new THREE.Group(); box(p, .26, 7, .26, 0, 3.5, 0, '#8a6a48'); box(p, .16, .16, 2.4, 0, 6.6, 0, '#8a6a48', false); box(p, 2.4, .16, .16, 0, 6.2, 0, '#8a6a48', false);
    p.position.x = -5.6; g.add(p); dyn.recycle.push({ o: p, z: i * 32 });
  }
  for (let i = 0; i < 70; i++) {
    const tr = new THREE.Group(), s = .8 + hash(i, 6) * .9; box(tr, .5, 1.6, .5, 0, .8, 0, '#7a5232', false);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 5, 7), M(i % 3 ? '#3f9f4a' : '#5cb84c')); cone.position.y = 3.6; cone.castShadow = true; tr.add(cone);
    tr.scale.setScalar(s); const side = i % 2 ? 1 : -1; tr.position.x = side * (11 + hash(i, 7) * 40) + (side > 0 ? 6 : 0); g.add(tr); dyn.recycle.push({ o: tr, z: hash(i, 8) * span });
  }
  dyn.span = span; dyn.zmin = zmin; dyn.SP = SP; dyn.nS = nS;
  // the trains
  dyn.w1 = []; dyn.wB = []; dyn.wP = [];
  const t1 = new THREE.Group(); g.add(t1); t1.add(buildLoco('#e5472b', '#f7d64a', dyn.w1));
  for (let i = 0; i < 6; i++) { const c = buildCar(dyn.w1); c.position.z = 15.6 + 5.75 + i * 12.3; t1.add(c); }
  box(t1, .5, .4, .7, 0, 1.0, TRAIN_END + .35, '#c7ccd9', false);
  const blue = buildLoco('#2c6fd8', '#f2d24a', dyn.wB); g.add(blue); dyn.blue = blue;
  box(blue, .5, .4, .7, 0, 1.0, -.35, '#c7ccd9', false);
  // manual track switch beside the cab door
  const sw = new THREE.Group(); sw.position.set(2.95, 0, 4.6); g.add(sw); dyn.sw = sw; 
  box(sw, .6, .3, .6, 0, .15, 0, '#6c6f80'); box(sw, .12, 1.1, .12, 0, .8, 0, '#44485a');
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .06, 20).rotateZ(Math.PI / 2), M('#e8402c')); disc.position.set(-.1, 1.5, 0); disc.castShadow = true; sw.add(disc);
  const bar = new THREE.Group(); bar.position.y = 1.12; sw.add(bar); dyn.bar = bar; box(bar, .09, .09, 1.0, 0, 0, .45, '#d9dce6'); box(bar, .2, .2, .2, 0, 0, .95, '#2e3140');
  // police car (faces -z, driver on the track side)
  const pc = new THREE.Group(); pc.position.set(6.6, 0, 3.5); g.add(pc); dyn.car = pc;
  box(pc, 1.9, .7, 4.2, 0, .75, 0, '#f4f6fc'); box(pc, 1.92, .22, 4.22, 0, .9, 0, '#2a5ad8'); box(pc, 1.7, .55, 1.3, 0, 1.3, -1.4, '#f4f6fc');
  for (const [x, z] of [[-.85, -.4], [.85, -.4], [-.85, 1.0], [.85, 1.0]]) box(pc, .08, 1.0, .08, x, 1.6, z, '#2a5ad8', false);
  box(pc, 1.9, .1, 1.7, 0, 2.15, .3, '#f4f6fc'); dyn.lr = box(pc, .5, .2, .3, -.5, 2.3, .3, new THREE.MeshBasicMaterial({ color: HDR(3, .3, .3) }), false); dyn.lb = box(pc, .5, .2, .3, .5, 2.3, .3, new THREE.MeshBasicMaterial({ color: HDR(.3, .8, 3) }), false);
  for (const [x, z] of [[-.9, -1.3], [.9, -1.3], [-.9, 1.3], [.9, 1.3]]) wheel(pc, x, z, dyn.wP, .3);
  dyn.gun = new THREE.Group(); g.add(dyn.gun); box(dyn.gun, .32, .1, .07, -.16, 0, 0, '#2a2c36', false); box(dyn.gun, .08, .2, .07, -.02, -.1, 0, '#2a2c36', false);
  dyn.flash = glow(scene, [0, 0, 0], '#ffd890', .9, 1); dyn.flash.visible = false; g.add(dyn.flash);
  // decals where bullets only scratch the tank
  const dc = document.createElement('canvas'); dc.width = 256; dc.height = 128; const x = dc.getContext('2d');
  x.fillStyle = D('#c79a10'); x.beginPath(); x.ellipse(128, 64, 46, 24, .2, 0, 6.29); x.fill();
  x.strokeStyle = D('#fff6d8'); x.lineWidth = 7; x.lineCap = 'round'; for (const [a, b, c2, d] of [[40, 90, 215, 40], [60, 110, 200, 64], [50, 50, 190, 98]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d); x.stroke(); }
  x.strokeStyle = D('#3d3544'); x.lineWidth = 4; x.beginPath(); x.ellipse(128, 64, 46, 24, .2, 0, 6.29); x.stroke();
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; dyn.decals = [];
  const zc = 21.35 + 12.3;
  for (const [y, z, r] of [[2.95, zc - .55, .2], [2.35, zc + .6, -.3], [3.2, zc + .15, .5], [2.1, zc - .4, -.1], [2.7, zc + .85, .3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .21), new THREE.MeshBasicMaterial({ map: dt, transparent: true })); m.position.set(1.425, y, z); m.rotation.set(0, Math.PI / 2, r); m.visible = false; g.add(m); dyn.decals.push(m);
  }
  // lights
  const L = new THREE.Group(); scene.add(L);
  L.add(new THREE.HemisphereLight('#c4dcff', '#8fa070', 2.5));
  const sunL = new THREE.DirectionalLight('#ffdfa6', 3.3); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -.0005; sunL.shadow.normalBias = .03; sunL.shadow.radius = 3;
  L.add(sunL); L.add(sunL.target); dyn.sun = sunL;
  return { g, L };
}

// ---------------------------------------------------------------- CAB (x = 200)
function gauge(r, max, label, redFrom, redTo, major) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex })); let last = -1;
  const ang = v => (135 + v / max * 270) * Math.PI / 180;
  mesh.draw = v => {
    const k = Math.round(v * 4); if (k === last) return; last = k;
    g.clearRect(0, 0, 512, 512); g.fillStyle = D('#26202e'); g.beginPath(); g.arc(256, 256, 252, 0, 6.29); g.fill();
    g.fillStyle = D('#fff3d4'); g.beginPath(); g.arc(256, 256, 226, 0, 6.29); g.fill();
    g.strokeStyle = D('#e0402c'); g.lineWidth = 26; g.beginPath(); g.arc(256, 256, 196, ang(redFrom), ang(redTo)); g.stroke();
    g.strokeStyle = D('#26202e'); g.fillStyle = D('#26202e'); g.lineCap = 'round'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let m = 0; m <= max + .01; m += major) { const a = ang(m), c0 = Math.cos(a), s0 = Math.sin(a); g.lineWidth = 8; g.beginPath(); g.moveTo(256 + c0 * 170, 256 + s0 * 170); g.lineTo(256 + c0 * 212, 256 + s0 * 212); g.stroke(); g.fillText(String(m), 256 + c0 * 132, 256 + s0 * 132); }
    g.fillStyle = D('#26202e'); g.beginPath(); g.roundRect(166, 330, 180, 76, 14); g.fill();
    g.fillStyle = D('#ffe9a0'); g.font = 'bold 60px sans-serif'; g.fillText(String(Math.round(v)), 256, 358); g.font = 'bold 22px sans-serif'; g.fillText(label, 256, 392);
    const a = ang(Math.max(0, Math.min(max, v))); g.strokeStyle = D('#d02a2a'); g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(256 - Math.cos(a) * 30, 256 - Math.sin(a) * 30); g.lineTo(256 + Math.cos(a) * 176, 256 + Math.sin(a) * 176); g.stroke();
    g.fillStyle = D('#26202e'); g.beginPath(); g.arc(256, 256, 24, 0, 6.29); g.fill(); tex.needsUpdate = true;
  };
  return mesh;
}
function lever(g, x, color) {
  const p = new THREE.Group(); p.position.set(x, 1.13, -1.6); g.add(p);
  box(p, .06, .45, .06, 0, .225, 0, '#8a90a8', false); const k = new THREE.Mesh(new THREE.SphereGeometry(.075, 14, 10), M(color)); k.position.y = .47; k.castShadow = true; p.add(k);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .08, 14).rotateX(Math.PI / 2), M('#2d394c')); p.add(hub); return p;
}
function panorama() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const sk = g.createLinearGradient(0, 0, 0, 260); sk.addColorStop(0, D('#4a9cf0')); sk.addColorStop(1, D('#d9f1ff')); g.fillStyle = sk; g.fillRect(0, 0, 1024, 270);
  g.fillStyle = D('#6fb85a'); g.beginPath(); g.moveTo(0, 270); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, 235 - 30 * Math.sin(x * .011) - 14 * Math.sin(x * .031)); g.lineTo(1024, 270); g.fill();
  g.fillStyle = D('#8fd36a'); g.fillRect(0, 268, 1024, 244);
  const cols = ['#f3c89b', '#efe6c4', '#dd8d78', '#a9cbe9']; for (let i = 0; i < 14; i++) { g.fillStyle = D(cols[i % 4]); const w = 14 + hash(i, 1) * 12, h = 14 + hash(i, 2) * 22; g.fillRect(560 + i * 18, 270 - h, w, h); g.fillStyle = D('#b4533a'); g.beginPath(); g.moveTo(560 + i * 18 - 2, 270 - h); g.lineTo(560 + i * 18 + w / 2, 270 - h - 9); g.lineTo(560 + i * 18 + w + 2, 270 - h); g.fill(); }
  g.fillStyle = D('#b9aca0'); g.beginPath(); g.moveTo(520, 270); g.lineTo(610, 270); g.lineTo(900, 512); g.lineTo(240, 512); g.fill();
  g.strokeStyle = D('#f1f3fa'); g.lineWidth = 9; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(565 + s * 8, 270); g.lineTo(570 + s * 240, 512); g.stroke(); }
  g.strokeStyle = D('#a47a50'); g.lineWidth = 6; for (let k = 0; k < 9; k++) { const y = 275 + Math.pow(k / 8, 1.7) * 235, w = 14 + (y - 270) * .62; g.beginPath(); g.moveTo(568 - w, y); g.lineTo(568 + w, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildCab(scene) {
  const g = new THREE.Group(); g.position.x = 200; scene.add(g);
  const wall = new THREE.MeshLambertMaterial({ color: '#e3b63e' }); dyn.cabCol = c => wall.color.set(c);
  const P = (w, h, x, y, z, rx, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; g.add(p); return p; };
  P(3.8, 4.9, 0, 0, -.05, -Math.PI / 2, 0, M('#566782')); P(3.8, 4.9, 0, 2.5, -.05, Math.PI / 2, 0, M('#ecebe4'));
  P(3.8, 2.5, 0, 1.25, 2.4, 0, Math.PI, wall); P(4.9, 2.5, -1.9, 1.25, -.05, 0, Math.PI / 2, wall); P(4.9, 2.5, 1.9, 1.25, -.05, 0, -Math.PI / 2, wall);
  const fw = holedWall(3.8, 2.5, [-1.45, 1.05, 1.45, 2.2], wall); fw.position.z = -2.5; fw.castShadow = fw.receiveShadow = true; g.add(fw);
  for (const [w, h, x, y] of [[3.0, .12, 0, 2.26], [3.0, .14, 0, 1.0], [.12, 1.3, -1.5, 1.62], [.12, 1.3, 1.5, 1.62]]) box(g, w, h, .12, x, y, -2.44, '#39415a', false);
  for (const s of [-1, 1]) box(g, .05, .26, 4.9, s * 1.88, .95, -.05, '#f4f1e2', false);
  const pano = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.2), new THREE.MeshBasicMaterial({ map: panorama(), color: HDR(1.2, 1.2, 1.2) })); pano.position.set(0, 1.9, -4.6); g.add(pano);
  box(g, 2.4, 1.1, .7, 0, .55, -1.6, '#44566e'); box(g, 2.46, .05, .76, 0, 1.125, -1.6, '#2d394c', false); box(g, 2.42, .12, .05, 0, .2, -1.24, '#f2b630', false);
  dyn.gSpeed = gauge(.27, 140, 'км/ч', 120, 140, 20); dyn.gSpeed.position.set(.35, .62, -1.185); g.add(dyn.gSpeed);
  dyn.gPress = gauge(.27, 10, 'БАР', 0, 1.5, 2); dyn.gPress.position.set(-.45, .62, -1.185); g.add(dyn.gPress);
  for (const x of [-.45, .35]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.285, .285, .06, 28).rotateX(Math.PI / 2), M('#222633')); r.position.set(x, .62, -1.22); g.add(r); }
  for (const [x, c] of [[.85, '#e8402c'], [1.0, '#3cc46a'], [1.15, '#f2b630']]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .06, 14).rotateX(Math.PI / 2), M(c)); l.position.set(x, .62, -1.22); g.add(l); }
  dyn.leverT = lever(g, -.55, '#e8402c'); dyn.leverB = lever(g, .65, '#2f74e0');
  for (const x of [-1.02, -.08, .1, 1.22]) box(g, .08, .1, .08, x, 1.19, -1.6, x < 0 && x > -1.1 ? '#e8402c' : '#7b7f92', false);
  const L = new THREE.Group(); g.add(L); scene.add(L);
  L.add(new THREE.HemisphereLight('#d0e0ff', '#8a80b0', 2.0));
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#fff'; x.fillRect(110, 90, 292, 332); x.fillStyle = '#000'; x.fillRect(250, 90, 12, 332); x.fillRect(110, 250, 292, 12);
  const gm = new THREE.CanvasTexture(c); gm.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.SpotLight('#ffd68c', 5.5, 0, .5, .2, 0); sp.position.set(196.3, 3.2, 3.4); sp.target.position.set(200.1, .9, -1.8); sp.map = gm; sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.camera.near = 1; sp.shadow.camera.far = 14; sp.shadow.bias = -.0006; sp.shadow.normalBias = .03; sp.shadow.radius = 3;
  L.add(sp); L.add(sp.target); dyn.cabKey = V(196.3, 3.2, 3.4);
  return { g, L };
}

// ---------------------------------------------------------------- sparks
const burst = (sm, tb, o, { n = 24, size = .05, speed = 2.4, life = .45, grav = 6, dir = [0, 1, 0] } = {}) => sm.wisps.push({ n, size, alpha: 1.2, speed: 0, on: t => t >= tb && t < tb + life, fade: t => 1 - (t - tb) / life,
  path: (u, t, i) => { const a = t - tb, sp = speed * (.4 + hash(i, 3)); return [o[0] + (dir[0] + hash(i, 1) * 2 - 1) * sp * a, o[1] + (dir[1] + hash(i, 2) * 2 - 1) * sp * a - grav * a * a / 2, o[2] + (dir[2] + hash(i, 4) * 2 - 1) * sp * a]; } });
const stream = (sm, on, o, { n = 60, size = .035, speed = .9, life = .5, vel = [2, 2, 5], grav = 7 } = {}) => sm.wisps.push({ n, size, alpha: 1.2, speed, on,
  path: (u, t, i) => { const a = u * life, k = .5 + hash(i, 3); return [o[0] + vel[0] * k * a * (hash(i, 1) - .3), o[1] + vel[1] * k * a * hash(i, 2) - grav * a * a / 2, o[2] + vel[2] * k * a * (.4 + hash(i, 5))]; } });

// ---------------------------------------------------------------- cast
export const LOOK = {
  hero: { hat: 'kulah', hatColor: '#2d4f9c', cloth: '#f08a24', mustache: true, hair: '#4a3020', height: 1.72, pocket: true, buttons: '#3a2a20' },
  crew1: { hat: 'kulah', hatColor: '#1d5fc0', cloth: '#f2cf3a', mustache: '#2a2a2e', hair: '#2a2a2e', height: 1.7, buttons: '#3a2a20' },
  crew2: { hat: 'kulah', hatColor: '#c94a2a', cloth: '#58c279', hair: '#6a4a2a', height: 1.62, pocket: true },
  cop: { hat: 'kulah', hatColor: '#26347a', cloth: '#3b66c8', mustache: true, hair: '#222', height: 1.7, buttons: '#f0d060' },
};
const GRADE = { out: [1.03, 1, .96], cab: [1.02, 1, .97] }, FACE = { out: [1, .99, .97], cab: [1, .99, .96] };
const cab = (x, y, z) => [200 + x, y, z];

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + 1.3) * FPS) / FPS;
  const { scene } = ctx; ctx.cam.near = .2; ctx.cam.far = 1300; ctx.cam.updateProjectionMatrix();
  scene.background = new THREE.Color('#9fd0ff');
  dyn.out = buildOut(scene); dyn.cabSet = buildCab(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  dyn.armH = new Arm3D(scene, cast.hero); dyn.armC = new Arm3D(scene, cast.crew1); dyn.armP = new Arm3D(scene, cast.cop);
  // shot starts: the first word of each of the 20 sentences
  const first = [['В', 1], ['Он', 1], ['Но', 1], ['Состав'], ['Машинист', 2], ['В', 2], ['Неуправляемый'], ['Полиция'], ['Но', 3], ['Тогда'], ['Внутри'], ['Они'], ['Сзади'], ['Автосцепка'], ['Машинисты'], ['Из-под'], ['Скорость', 2], ['Один'], ['Он', 2], ['Поезд', 4]];
  ST = first.map(([w, n], i) => i ? W(w, n) - .03 : 0);
  // speeds: the ground slides past a train that stands still in this frame
  const v = t => interp([[0, 0], [W('Состав') + .4, 0], [W('Машинист', 2) + .6, 5], [W('Неуправляемый'), 11], [W('Автосцепка') - 4, 12], [W('Машинисты'), 12], [W('Скорость', 2), 5], [W('Поезд', 4) + .2, .2], [200, 0]], t);
  const slip = t => 1 - .93 * ramp(t, W('Из-под') - .1, W('Из-под') + .5) * (1 - ramp(t, W('Один'), W('Один') + 1));
  dyn.Dfn = cumulate(v, DUR + 2); dyn.Awfn = cumulate(t => v(t) * slip(t) / R_WHEEL, DUR + 2); dyn.v = v;
  dyn.gap = t => interp([[0, 200], [W('Тогда'), 78], [W('Они') + 2, 40], [W('Сзади') - .1, 10], [W('Автосцепка'), 2.6], [W('ударом'), .9], [300, .9]], t);
  dyn.bk = t => interp([[0, 40], [W('Они'), 70], [W('десяти'), 110], [W('Машинисты'), 110], [W('Скорость', 2), 106], [W('падать') + .5, 30], [W('Один'), 26], [W('Поезд', 4), 0], [300, 0]], t);
  dyn.yk = t => interp([[0, 0], [W('Состав') + .4, 0], [W('Неуправляемый'), 66], [W('Машинисты'), 70], [W('Скорость', 2), 30], [W('заглушил') - .05, 8], [W('заглушил') + .3, 0], [300, 0]], t);
  dyn.press = t => t < W('случайно') ? 7 : 7 * (1 - ramp(t, W('случайно'), W('тормозов.') + .2));
  dyn.thr = t => t < ST[2] ? lerpN(-30, 55, ramp(t, .35, 1.3)) : t < W('заглушил') ? 55 : lerpN(55, -55, ramp(t, W('заглушил') - .1, W('заглушил') + .35));
  dyn.brkA = t => 72 * ramp(t, W('включили') - .12, W('включили') + .12);
  // cameras. Every shot: first key = the whip (or the opening), later keys glide inside the shot. Positions are in the shot's frame (train, or the ground for shot 5).
  const hz = W('случайно') - ST[0];
  const def = [
    ['cab', 'y', [[0, cab(.15, 1.5, 1.3), cab(-.45, 1.15, -2.0), 52, .28], [hz, cab(.05, 1.3, .45), cab(-.45, 1.1, -1.9), 46, .28, 1.4]]],
    ['out', 't', [[0, [10.5, 1.9, 5.6], [0, 1.7, 5.2], 40, .2]]],
    ['cab', 'y', [[0, cab(-.35, 1.5, -.2), cab(-.5, 1.3, -2.1), 42, .3]]],
    ['out', 't', [[0, [7.8, .8, 11.4], [0, .9, 11.4], 44, .2]]],
    ['out', 'g', [[0, [10.5, 1.7, 2.5], [2, 1.4, 1.5], 46, .15], [2.6, [10.5, 1.7, -9], [2, 1.4, -10], 46, .15, 2.6]]],
    ['out', 't', [[0, [-12, 2.8, 20], [0, 2.4, 42], 46, .15], [3, [-10, 2.6, 26], [0, 2.4, 48], 46, .15, 3]]],
    ['out', 't', [[0, [0, 2.9, -.8], [30.6, 16.8, -95], 62, .2]]],
    ['out', 't', [[0, [3.3, 1.3, -1.5], [6.2, 1.15, 3.7], 46, .2]]],
    ['out', 't', [[0, [6.8, 2.6, 33.8], [0, 2.6, 33.8], 38, .3]]],
    ['out', 't', [[0, [6, 2.2, 104], [0, 2.6, 168], 34, .2], [2.2, [5, 2.2, 108], [0, 2.4, 158], 34, .2, 2.2]]],
    ['cab', 'b', [[0, cab(.05, 1.45, 1.35), cab(.05, 1.3, -1.9), 56, .25]]],
    ['cab', 'b', [[0, cab(.35, .85, .45), cab(.35, .64, -1.2), 36, .3]]],
    ['out', 't', [[0, [6.5, 2.2, 100], [0, 1.9, 93], 50, .2]]],
    ['out', 't', [[0, [4.4, 1.45, 89.2], [0, 1.0, 89.2], 36, .3]]],
    ['cab', 'b', [[0, cab(.65, 1.5, .2), cab(.65, 1.3, -2.0), 42, .3]]],
    ['out', 't', [[0, [5.6, .9, 25.2], [.7, .65, 25.2], 40, .2]]],
    ['cab', 'b', [[0, cab(.3, .8, .4), cab(.35, .64, -1.2), 36, .3]]],
    ['out', 't', [[0, [9, 1.9, 47], [2, 1.4, 47], 44, .1], [3.1, [9, 1.9, 21], [2, 1.4, 21], 44, .1, 3.1]]],
    ['cab', 'y', [[0, cab(-.3, 1.5, .25), cab(-.5, 1.3, -2.1), 44, .3]]],
    ['out', 't', [[0, [-6.5, 6.5, 128], [14, 3.0, 20.4], 58, .1], [3, [-6.0, 5.6, 136], [14, 3.0, 28], 58, .1, 3]]],
  ];
  const keys = [];
  def.forEach(([w, cb, ks], i) => { shots.push({ w, cb, anchor: i === 4 ? 'g' : 't', R: [6, 9, 19].includes(i) ? 45 : 18 });
    ks.forEach(([dt, pos, look, fov, creep, dur], j) => keys.push({ t: ST[i] + dt, pos, look, fov, creep, drift: .05, ...(j === 0 ? (i ? { move: 'whip', dur: .22 } : {}) : { dur }) })); });
  dyn.cam = new CamPath(keys, { fps: FPS });
  dyn.cam.kick(W('ударом') + .02, 1.3); dyn.cam.kick(W('защёлкнулась') - .05, .6);
  // effects
  fx.smoke = new Smoke(scene, { color: '#8e8896', maxPoints: 300, H: ctx.H });
  fx.smoke.wisps.push({ n: 60, size: .7, alpha: .4, speed: .12, on: t => t > W('Состав') + .4 && t < W('Поезд', 4) + 1, path: (u, t) => [Math.sin(u * 9 + t) * .3, 4 + u * 3, 12.4 + u * 14] });
  fx.sp = new Smoke(scene, { color: '#ffffff', maxPoints: 1600, H: ctx.H, additive: true }); fx.sp.mat.uniforms.uColor.value.setRGB(2.8, .8, .12);
  const hits = [W('пули'), W('просто'), W('отскакивали'), W('отскакивали') + .6, W('толстого') + .1]; dyn.hits = hits; dyn.decalAt = [[2.95, 33.1], [2.35, 34.25], [3.2, 33.8], [2.1, 33.25], [2.7, 34.5]];
  hits.forEach((tb, i) => { const [y, z] = dyn.decalAt[i]; burst(fx.sp, tb, [1.5, y, z], { n: 22, size: .05, speed: 2.6, life: .4, dir: [1.2, .5, 0] }); });
  const gz = [W('пыталась') + .2, W('прострелить'), W('прострелить') + .5, W('бак') - .05, W('ружей') - .1]; dyn.shots = gz;
  burst(fx.sp, W('ударом'), [0, 1.05, TRAIN_END + .6], { n: 50, size: .06, speed: 4, life: .6, dir: [0, .6, 0], grav: 7 });
  burst(fx.sp, W('ударом') + .06, [0, 1.05, TRAIN_END + .6], { n: 30, size: .05, speed: 3, life: .5, dir: [0, .8, .4] });
  for (const z of [24.25, 26.05]) stream(fx.sp, t => t > W('Из-под') + .15 && t < W('Скорость', 2) + .4, [.72, .38, z], { n: 130, size: .09, speed: 1.1, life: .5, vel: [1.8, 2.6, 3.5] });
  // sound cues for audio/mix.py (the first three 'whoosh' set its sections)
  const cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  [5, 10, 15].forEach(i => cue(ST[i] - .2, 'whoosh'));
  for (let i = 1; i < 20; i++) if (![5, 10, 15].includes(i)) cue(ST[i] - .2, 'rise', { dur: .22 });
  cue(W('Состав') + .2, 'rumble', { dur: W('остановился') + 1.4 - W('Состав') });
  [4, 6, 17, 19].forEach(i => cue(ST[i] + .3, 'wind', { dur: 2.6 }));
  for (const t of gz) cue(t, 'shot'); for (const t of hits) cue(t, 'shot', { ping: 1 });
  cue(W('ударом'), 'lock'); cue(W('ударом'), 'boom');
  cue(W('Из-под') - .1, 'screech', { dur: W('Скорость', 2) + .6 - W('Из-под') }); cue(W('Поезд', 4) + .6, 'boom');
}

// ---------------------------------------------------------------- PER FRAME
export function frame(t, ctx) {
  const { cam, env } = ctx;
  // which shot: look 0.11 s ahead so the cast changes in the middle of a whip
  let si = 0; while (si + 1 < ST.length && ST[si + 1] <= t + .11) si++;
  const sh = shots[si], T = W;
  dyn.cam.apply(cam, t);
  // anchor: shot 5 lives in the ground's frame (+D); blended inside the whip into the next shot
  let nx = 0; while (nx < ST.length && ST[nx] <= t) nx++;
  const sh0 = shots[nx - 1], shn = shots[nx], D_ = dyn.Dfn(t), A = s => s === 'g' ? D_ : 0;
  const wk = shn ? S((t - (ST[nx] - .22)) / .22) : 0;
  cam.position.z += shn ? lerpN(A(sh0.anchor), A(shn.anchor), wk) : A(sh0.anchor);
  const inCab = cam.position.x > 100;
  dyn.out.g.visible = dyn.out.L.visible = !inCab; dyn.cabSet.g.visible = dyn.cabSet.L.visible = inCab;
  const Dn = dyn.Dfn(t), AW = dyn.Awfn(t), gap = dyn.gap(t), vv = dyn.v(t);
  if (window.__dbg) console.error(JSON.stringify({ t, si, inCab, x: cam.position.toArray(), Dn, AW, gap }));
  // ---- out dynamics
  if (!inCab) {
    dyn.sky.position.copy(cam.position); dyn.town.position.set(130, 0, -650 + Dn);
    const m = new THREE.Matrix4(), { span, zmin, SP, nS } = dyn;
    for (let i = 0; i < nS; i++) { m.makeTranslation(0, .17, zmin + (i * SP + Dn) % span); dyn.sleepers.setMatrixAt(i, m); }
    for (let i = 0; i < 90; i++) { m.makeTranslation(6.7, .15, zmin + (i * 7.1 + Dn) % span); dyn.dashes.setMatrixAt(i, m); }
    dyn.sleepers.instanceMatrix.needsUpdate = dyn.dashes.instanceMatrix.needsUpdate = true;
    for (const r of dyn.recycle) r.o.position.z = zmin + (r.z + Dn) % span;
    dyn.w1.forEach(w => { w.rotation.x = -AW; });
    dyn.blue.position.z = TRAIN_END + gap; dyn.wB.forEach(w => { w.rotation.x = -(AW + (dyn.gap(0) - gap) / R_WHEEL * (t > T('Они') ? 1 : 0)); });
    dyn.wP.forEach(w => { w.rotation.x = -AW * R_WHEEL / .3; });
    dyn.car.visible = dyn.gun.visible = si === 7; dyn.lr.visible = Math.floor(t * 6) % 2 === 0; dyn.lb.visible = !dyn.lr.visible;
    const fwd = cam.getWorldDirection(V()), F = cam.position.clone().addScaledVector(fwd, sh.R * .8); F.y = 0;
    const sc = dyn.sun.shadow.camera; if (sc.right !== sh.R) { sc.left = -sh.R; sc.right = sh.R; sc.top = sh.R; sc.bottom = -sh.R; sc.near = 1; sc.far = 140; sc.updateProjectionMatrix(); }
    dyn.sun.position.copy(F).addScaledVector(SUN, -60); dyn.sun.target.position.copy(F); dyn.sun.target.updateMatrixWorld();
    // switch bar, decals
    dyn.sw.position.z = 4.6 + Dn; dyn.bar.rotation.y = -1.1 * ramp(t, ST[1] + 2.0, ST[1] + 2.7); dyn.sw.visible = true;
    dyn.decals.forEach((d, i) => { d.visible = t >= dyn.hits[i] + .03; });
  }
  // ---- cab dynamics
  if (inCab) {
    const blue = sh.cb === 'b'; dyn.cabCol(blue ? '#3a78d4' : '#e3b63e');
    dyn.gSpeed.draw(blue ? dyn.bk(t) : dyn.yk(t)); dyn.gPress.draw(blue ? 7 : dyn.press(t));
    const th = dyn.thr(t) + (si === 2 ? Math.sin(t * 61) * 1.2 : 0), ba = dyn.brkA(t);
    dyn.leverT.rotation.z = -th * Math.PI / 180; dyn.leverB.rotation.z = -ba * Math.PI / 180;
    dyn.cabSet.g.updateMatrixWorld(true);
  }
  // ---- cast
  for (const c of Object.values(cast)) c.hide(); dyn.armH.hide(); dyn.armC.hide(); dyn.armP.hide(); dyn.gun.visible = dyn.flash.visible = false;
  const tint = FACE[inCab ? 'cab' : 'out'].map((v, i) => v / GRADE[inCab ? 'cab' : 'out'][i]);
  const A2 = (w, n) => T(w, n) - 2 / FPS, bl = (seed, ...sw) => blinkAt(t, seed, sw, FPS);
  const lit = inCab ? { lit: 1, shade: '#e0dcf2', rim: { color: '#ffc77a', a: .3 } } : { lit: 1, shade: '#e4e1f4', rim: { color: '#ffd89a', a: .3 } };
  const leverKnob = (x, ang) => V(x + .47 * Math.sin(ang * Math.PI / 180), 1.13 + .47 * Math.cos(ang * Math.PI / 180), -1.6);
  const heroAt = (x, y, z, d) => { cast.hero.show(); cast.hero.place(x, y, z, cam, tint); cast.hero.draw({ ...lit, blink: bl(1, ...(d.sw || [])), ...d }); cast.hero.castFrom(inCab ? dyn.cabKey : SUN, !inCab); };
  const run = k => ({ bob: -Math.abs(Math.sin(t * 13)) * 16, lean: 9, armL: [60 + Math.sin(t * 13) * 55, 40], armR: [60 - Math.sin(t * 13) * 55, 40], look: .7 * k });
  switch (si) {
    case 0: case 2: case 18: {                                    // hero in the cab (behind the console)
      const th = dyn.thr(t) + (si === 2 ? Math.sin(t * 61) * 1.2 : 0), hx = 200 - .55;
      const kn = leverKnob(200 - .55, th), side = kn.x > hx ? 1 : -1, jump = si === 18 ? ramp(t, ST[18], ST[18] + .5) : 1;
      const shock = si === 0 && t > A2('оставил'), killed = si === 18 && t > A2('заглушил');
      const d = { expr: si === 18 ? (killed ? 'proud' : 'focused') : shock ? 'surprised' : si === 2 ? 'worried' : 'focused', look: .55, lookY: si === 0 ? -.6 : -.2, brow: shock ? .8 : 0, sweat: shock || si === 2 ? 1 : 0, sw: [A2('оставил')],
        ['noArm' + (side > 0 ? 'R' : 'L')]: true, ['arm' + (side > 0 ? 'L' : 'R')]: [18, 10], lean: si === 2 ? 3 : 0 };
      heroAt(lerpN(200 - 2.6, hx, S(jump)), (1 - jump) * Math.sin(jump * 3.14) * .6, -2.2, d);
      dyn.armH.set(side, kn, { sag: .05, tint }); break;
    }
    case 1: {                                                      // climbs down the ladder, walks to the switch
      const k = t - ST[1], down = ramp(k, .15, 1.15), walk = ramp(k, 1.1, 2.0);
      const x = lerpN(1.78, 2.95, walk), z = lerpN(6.3, 5.5, walk), y = (1 - down) * 1.35;
      const pull = ramp(k, 2.0, 2.7), hand = V(2.95 + .1, 1.12, 5.05 + 0 * pull).add(V(0, 0, 0));
      dyn.bar.updateMatrixWorld(true); dyn.bar.localToWorld(hand.set(0, 0, .85));
      const near = walk > .9;
      heroAt(x, y, z, { expr: 'worried', look: -.4, lookY: -.2, bob: walk > 0 && walk < 1 ? -Math.abs(Math.sin(t * 12)) * 8 : 0, noArmL: near, armR: [down < 1 ? 110 : 18, 10], armL: [110, 10], sw: [ST[1] + 1.1] });
      if (near) dyn.armH.set(-1, hand, { sag: .05, tint });
      break;
    }
    case 4: {                                                      // runs after the train (ground frame: +D)
      const k = t - ST[4], z = 2 - 12 * S(Math.min(1, k / 2.6)) - Math.max(0, k - 2.6) * 2;
      heroAt(3.3, 0, z + Dn, { expr: 'worried', ...run(1), sweat: 1 }); break;
    }
    case 7: {                                                      // officer aims from the window
      cast.cop.show(); cast.cop.place(6.15, .5, 3.9, cam, tint);
      const sh2 = dyn.shots.findIndex(s => t >= s && t < s + .09) >= 0, kick = Math.max(0, 1 - Math.min(...dyn.shots.map(s => Math.abs(t - s - .03))) * 14);
      cast.cop.draw({ ...lit, expr: 'angry', look: .5, lookY: 0, noArmR: true, armL: [18, 10], blink: bl(3) });
      const hand = V(5.55 + kick * .08, 1.18, 3.55); dyn.armP.set(1, hand, { sag: .03, tint });
      dyn.gun.visible = true; dyn.gun.position.copy(hand); dyn.flash.visible = sh2; dyn.flash.position.set(hand.x - .38, hand.y, hand.z); cast.cop.castFrom(SUN, true); break;
    }
    case 10: case 14: {                                            // the crew in the blue cab
      cast.crew2.show(); cast.crew2.place(200 - .55, 0, -2.2, cam, tint);
      cast.crew2.draw({ ...lit, expr: si === 14 ? 'worried' : 'focused', look: .6, lookY: -.2, armL: [18, 10], armR: [18, 10], blink: bl(5), sweat: si === 14 ? 1 : 0 });
      cast.crew1.show(); cast.crew1.place(200 + .65, 0, -2.2, cam, tint);
      const ba = dyn.brkA(t), kn = leverKnob(200 + .65, ba), yank = si === 14 && ba > 2 && ba < 70;
      cast.crew1.draw({ ...lit, expr: si === 14 ? 'angry' : 'smug', look: -.4, lookY: -.1, noArmL: si === 14, armL: [18, 10], armR: [18, 10], lean: yank ? -3 : 0, blink: bl(6, A2('включили')) });
      if (si === 14) dyn.armC.set(-1, kn, { sag: .05, tint });
      cast.crew1.castFrom(dyn.cabKey); cast.crew2.castFrom(dyn.cabKey); break;
    }
    case 17: {                                                     // jumps down and runs to the front (train frame)
      const k = t - ST[17], e = S(Math.min(1, k / 3.1)), hop = Math.max(0, 1 - k / .5);
      heroAt(3.2, hop * Math.sin(hop * 3.14) * 1.2 + hop * .8, lerpN(47, 21, e) + 0, { expr: 'worried', ...run(-1), sweat: 1 }); break;
    }
  }
  for (const s of Object.values(fx)) s.update(t);
  // ---- look: no lens blur (coc 0), no captions, motion blur only on the whips
  const look = { focus: 10, coc: 0, range: 10, captions: false, blur: dyn.cam.at(t).moving > .15 ? 24 : 0, tint: GRADE[inCab ? 'cab' : 'out'] };
  Object.assign(look, inCab ? { sat: 1.3, lift: [.1, .09, .16], bloom: .8, vignette: .2 } : { sat: 1.3, lift: [.09, .09, .16], bloom: .75, vignette: .18 });
  return look;
}
