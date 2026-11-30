// kuyumcu — "Ювелир с кувалдой": 12 scenes pinned to the words of voice/words.json (W('слово', n) = start of the n-th match).
// One street, one shop. Key light: the low warm sun from the front left (awning, window frame and every figure throw shadows)
// against the cool blue sky fill; inside the shop a weak lamp that becomes the glow of a full shop in the last scene.
import * as THREE from 'three';
import { Toon, Arm3D, flap, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, glow } from '/engine/src/fx.js';
import { rng, D } from '/engine/src/paint.js';
import { build, S, V, HDR, SUN, DOME, WIN, DOOR, card, FONT } from './world.js';

export const NAME = 'kuyumcu';
export const FPS = 30;
export let DUR = 78.2;
export const CUES = [];
const ramp = (t, a, b) => smoother((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const backOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
const DEG = Math.PI / 180;
const EN = /-en$/.test(new URLSearchParams(location.search).get('story') || '');
let SMASH = 3.38, BUL = 70.52, anchors = {};
let W, C; const cast = {}, arms = {}; let cp, smoke, crowd = {};

function wordTimes(words) {
  const norm = s => s.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { const a = anchors[w + '#' + n]; if (a != null) return words[a].start; let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w + ' #' + n); };
}

// ---------------------------------------------------------------- CAST
export const LOOK = {
  jew: { cloth: '#f6f2ea', vest: '#2f2740', mustache: '#ece7e0', hair: '#d8d2ca', glasses: '#4a3622', height: 1.66, buttons: false },
  sher: { hat: 'sheriff', hatColor: '#7a4a26', cloth: '#8c5632', badge: true, sash: '#3f2416', mustache: '#5a3a22', buttons: '#e8c45a', height: 1.84 },
  woman: { cloth: '#d84a7a', hair: '#6a3a20', height: 1.6 },
  man2: { cloth: '#3d7ad8', pattern: 'stripes', mustache: true, hair: '#2a2224', height: 1.74 },
  man3: { hat: 'kulah', hatColor: '#2f9a78', cloth: '#e0a83a', height: 1.66, buttons: '#7a4a2a' },
  cap: { hat: 'cap', hatColor: '#3d6ac8', cloth: '#e8453a', hair: '#3a2a24', height: 1.74 },
  body: { cloth: '#fbf6ee', hair: '#2a2224', armW: 30, bodyW: 292, headW: 300, headH: 270, height: 2.0, mustache: '#2a2224' },
  rep: { cloth: '#e8453a', hair: '#7a3a20', height: 1.64 },
  cam: { hat: 'cap', hatColor: '#2a2a50', cloth: '#3a4a8a', height: 1.76, mustache: true, hair: '#3a2a24' },
};
const CV = [   // the crowd: a handful of drawn figures, instanced
  [{ cloth: '#e8453a', hair: '#3a2a24', height: 1.7 }, { armR: [158, -8], propR: 'phone', expr: 'surprised', look: .3 }],
  [{ cloth: '#3d7ad8', hat: 'cap', hatColor: '#f2c23a', height: 1.78 }, { armR: [160, -5], propR: 'phone', expr: 'grin' }],
  [{ cloth: '#2fa88a', hair: '#6a3a20', height: 1.58 }, { armL: [165, -10], armR: [160, -10], expr: 'laugh' }],
  [{ cloth: '#f2a43a', hat: 'kulah', hatColor: '#8a5a3a', height: 1.7 }, { armR: [155, 0], propR: 'phone', expr: 'smile', look: -.3 }],
  [{ cloth: '#a05ad8', hair: '#2a2224', height: 1.64 }, { armL: [150, -5], propL: 'phone', expr: 'surprised' }],
  [{ cloth: '#4aa8d8', mustache: true, hair: '#4a3020', height: 1.8 }, { armR: [158, -6], propR: 'phone', expr: 'smug' }],
  [{ cloth: '#f06a8a', hair: '#4a2a1a', height: 1.62 }, { armR: [40, 25], propR: 'bag', expr: 'smile' }],
  [{ cloth: '#3aa86a', hat: 'cap', hatColor: '#d84a3a', height: 1.72 }, { armL: [35, 30], propL: 'bag', expr: 'grin' }],
];
const FACE = [1, .985, .965], GRADE = [1.02, 1, .97];
const SHADE = '#dcd8f2';

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; if (EN) anchors = await (await fetch('/stories/kuyumcu-en/voice/anchors.json')).json(); W = wordTimes(ctx.words);
  SMASH = W('разбил') + .06; BUL = W('пули') + .13; { const s8 = W('уже'), d8 = W('приехали') - s8; S.hits = [.133, .33, .53, .727, .918].map(f => s8 + d8 * f); }
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .5) * FPS) / FPS;
  const { scene } = ctx; scene.background = new THREE.Color('#7fa6e8');
  build(scene, ctx.H);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  S.sledge.layers.enableAll();
  for (const k of ['j1', 'j2']) arms[k] = new Arm3D(scene, cast.jew);
  for (const k of ['c1', 'c2']) arms[k] = new Arm3D(scene, cast.cap);
  for (const k of ['b1', 'b2']) arms[k] = new Arm3D(scene, cast.body);
  // the crowd: figures drawn once, instanced as camera-facing cards
  const R = rng(5), vars = CV.map(([l, p], i) => { const t = new Toon(l, scene); t.draw({ ...p, lit: -1, shade: SHADE, blink: 0 }); t.hide(); return t; });
  const make = (pts) => pts.map(p => { const v = vars[p.v], m = new THREE.Mesh(v.mesh.geometry, new THREE.MeshBasicMaterial({ map: v.tex, transparent: true, alphaTest: .02, side: THREE.DoubleSide })); m.layers.set(1); m.visible = false; scene.add(m);
    const sh = new THREE.Mesh(v.shadow.geometry, v.shadow.material); sh.layers.set(1); sh.renderOrder = -1; sh.visible = false; scene.add(sh); return { ...p, m, sh }; });
  const queue = [], plaza = [], inside = [], out12 = [];
  for (let i = 0; i < 34; i++) queue.push({ v: i % CV.length, x: 1.6 + i * .72 + R() * .2, z: 1.75 + R() * .3, s: .92 + R() * .16 });
  for (let i = 0; i < 74; i++) { const a = R() * Math.PI, r = 1.7 + R() * 3.6; plaza.push({ v: Math.floor(R() * 6), x: Math.cos(a) * r * 1.5 - .3 + (R() - .5) * 1.5, z: DOME.z + Math.sin(a) * r + .3 + R() * .3, s: .9 + R() * .2 }); }
  for (let i = 0; i < 5; i++) inside.push({ v: 6 + (i % 2), x: -1.6 + i * .62, z: -1.0 - (i % 2) * .15, s: .95 + R() * .1 });
  for (let i = 0; i < 14; i++) out12.push({ v: 6 + (i % 2) + (i % 3 === 0 ? 0 : 0), x: 3.2 + i * .62 + R() * .12, z: 1.7 + R() * .3, s: .94 + R() * .1 });
  crowd = { queue: make(queue), plaza: make(plaza.filter(p => !(p.x > 2.4 && p.z > 4.6 && p.x < 7.4))), inside: make(inside), out12: make(out12) };
  // moths flying out of the empty till
  const mt = document.createElement('canvas'); mt.width = 128; mt.height = 64; { const g = mt.getContext('2d'); g.fillStyle = D('#e8dcc8'); g.strokeStyle = D('#4a3a50'); g.lineWidth = 4;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64, 32); g.quadraticCurveTo(64 + s * 40, 0, 64 + s * 58, 30); g.quadraticCurveTo(64 + s * 40, 56, 64, 36); g.closePath(); g.fill(); g.stroke(); } g.fillStyle = D('#4a3a50'); g.fillRect(61, 24, 6, 18); }
  const mtex = new THREE.CanvasTexture(mt); mtex.colorSpace = THREE.SRGBColorSpace;
  S.moths = [0, 1, 2, 3, 4].map(i => { const m = card(scene, .2, .1, mtex, { order: 15 }); return m; });
  // thought cloud (scene 5): three states
  const cloud = (state) => { const c = document.createElement('canvas'); c.width = 768; c.height = 640; const g = c.getContext('2d'); g.lineJoin = 'round';
    g.fillStyle = D('#ffffff'); g.strokeStyle = D('#2a1a2c'); g.lineWidth = 14;
    const blob = [[384, 250, 280, 200], [200, 300, 150, 120], [560, 300, 160, 120], [300, 140, 130, 100], [480, 140, 130, 100]];
    for (const [x, y, rx, ry] of blob) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.29); g.stroke(); } for (const [x, y, rx, ry] of blob) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.29); g.fill(); }
    for (const [x, y, r] of [[250, 520, 44], [190, 590, 26]]) { g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); g.stroke(); }
    if (state >= 1) { g.fillStyle = D('#f2c23a'); g.strokeStyle = D('#2a1a2c'); g.lineWidth = 10; g.beginPath(); g.moveTo(520, 270); g.bezierCurveTo(470, 270, 480, 330, 530, 360); g.bezierCurveTo(580, 330, 590, 270, 540, 270); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = D('#c9a15a'); g.beginPath(); g.ellipse(520, 360, 70, 58, 0, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = D('#2a1a2c'); g.font = FONT.replace('{S}', 70); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 520, 366); }
    if (state >= 2) { g.fillStyle = D('#ffd23a'); g.strokeStyle = D('#2a1a2c'); g.lineWidth = 10; g.fillRect(120, 150, 270, 130); g.strokeRect(120, 150, 270, 130); g.fillRect(150, 280, 14, 70); g.fillRect(350, 280, 14, 70);
      g.fillStyle = D('#2a1a2c'); g.font = FONT.replace('{S}', 44); g.fillText(EN ? 'ADS' : 'РЕКЛАМА', 255, 215);
      g.strokeStyle = D('#e0283a'); g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(90, 120); g.lineTo(420, 330); g.moveTo(420, 120); g.lineTo(90, 330); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  S.cloudTex = [cloud(0), cloud(1), cloud(2)]; S.cloud = card(scene, 1.25, 1.04, S.cloudTex[0], { order: 25 });
  // sparks and dust
  smoke = new Smoke(scene, { color: '#ffe3a0', maxPoints: 1200, H: ctx.H, additive: true, near: .3 });
  S.hits.forEach((h, k) => smoke.wisps.push({ n: 26, size: .04, alpha: .95, speed: 1.6, seed: k, on: t => t >= h && t < h + .35,
    path: (u, t, i) => { const a = (i * 2.399) % 6.28, r = (t - h) * (1 + (i % 5) * .5), up = 1.0 - 3 * (t - h); return [.28 + Math.cos(a) * r * .5, .34 + Math.max(0, Math.abs(Math.sin(a * 1.7)) * r * .9 + up * (t - h) * .6), 1.45 + Math.sin(a) * r * .5]; } }));
  S.hitsB = [67.2];                                               // the bullet's sparks (cut-away)
  smoke.wisps.push({ n: 30, size: .035, alpha: .95, speed: 1.6, on: t => t >= BUL && t < BUL + .38, path: (u, t, i) => { const a = (i * 2.399) % 6.28, r = (t - BUL) * (.7 + (i % 4) * .4); return [99.65 - Math.abs(Math.cos(a)) * r * .6, 1.0 + Math.sin(a) * r * .6, Math.cos(a * 2) * r * .3]; } });
  cp = cameraPath();
  // sound cues for audio/mix.py (the first three whooshes carry the score)
  const cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  cue(W('видите') - .12, 'whoosh'); cue(W('вместо') - .2, 'whoosh'); cue(W('приехали') - .2, 'whoosh');
  cue(SMASH - .7, 'rise', { dur: .7 }); cue(SMASH - .02, 'boom'); cue(SMASH, 'shutters'); cue(W('купол') - .1, 'whoosh');
  for (const h of S.hits) cue(h, 'boom'); cue(BUL, 'boom'); cue(W('накрыл') + .1, 'lock'); cue(W('прикрученным'), 'scrape', { dur: .8 });
  cue(W('одну') + .2, 'shimmer'); cue(0, 'lamps', { dur: 4 });
  cue(W('прохожие') - .05, 'rise', { dur: .5 }); cue(W('он', 2) - .1, 'rise', { dur: .3 });
}

// ---------------------------------------------------------------- CAMERA
function cameraPath() {
  const t = W, T = (s, n = 1) => t(s, n);
  const keys = [
    // 1 — hook: low-angle close on the jeweller winding up -> close on the glass -> wide as it shatters -> the ring on the pavement
    { t: 0, pos: [-1.5, .55, 3.7], look: [-.4, 1.5, 1.0], fov: 46, creep: .28, drift: .06 },
    { t: SMASH - 1.33, dur: .3, move: 'whip', pos: [1.5, 1.25, 2.4], look: [-.5, 1.3, .2], fov: 40, creep: .3, drift: -.04 },
    { t: SMASH + .62, dur: .9, pos: [3.0, 1.5, 5.4], look: [-.3, .9, .9], fov: 52, creep: .24 },
    { t: SMASH + 1.92, dur: .55, move: 'whip', pos: [-.8, .24, 3.0], look: [0, .12, 1.3], fov: 36, creep: .28, drift: .05 },
    // 2 — the empty street, pushing in through the window to the sad jeweller
    { t: T('видите') - .05, dur: .3, move: 'whip', pos: [7.2, 1.9, 10.8], look: [-.6, 1.6, 0], fov: 54, creep: .26, drift: -.05 },
    { t: T('на', 2) + .2, dur: 1.4, pos: [3.6, 1.4, 3.6], look: [1.9, 1.5, 0], fov: 44, creep: .24 },
    { t: T('нескольких') + .2, dur: 1.5, pos: [-.15, 1.4, .6], look: [-.6, 1.1, -2.6], fov: 48, creep: .2 },
    { t: T('полного') + .7, dur: 1.3, pos: [-.4, 1.3, -1.2], look: [-.7, 1.05, -2.8], fov: 42, creep: .3, drift: .04 },
    // 3 — the three passers-by
    { t: T('прохожие') - .05, dur: .3, move: 'whip', pos: [1.4, 1.3, 7.0], look: [0, 1.1, 2.0], fov: 62, creep: .27, drift: .05 },
    { t: T('старик') - .3, dur: 1.4, pos: [-.7, 1.1, 6.6], look: [0, 1.15, 2.0], fov: 58, creep: .27 },
    // 4 — over the sheriff's shoulder
    { t: T('даже') - .05, dur: .3, move: 'whip', pos: [-2.6, 1.45, 5.6], look: [-.2, 1.3, 1.6], fov: 46, creep: .26, drift: .06 },
    { t: T('спокойно') - .1, dur: 1.5, pos: [-1.2, 1.4, 4.6], look: [-.05, 1.35, 1.6], fov: 42, creep: .27 },
    // 5 — close-up, tapping the temple
    { t: T('вместо') - .05, dur: .3, move: 'whip', pos: [.4, 1.75, 4.2], look: [.6, 1.9, 1.3], fov: 42, creep: .27, drift: .04 },
    // 6 — the dome, a slow fly-around (an orbit is added in frame() on top of these keys)
    { t: T('он', 2) - .05, dur: .3, move: 'whip', pos: [1.0, .85, 2.9], look: [0, .2, 1.3], fov: 38, creep: .2 },
    // 7 — the offer
    { t: T('яркая') - .08, dur: .3, move: 'whip', pos: [0, .95, 4.3], look: [0, .75, 1.0], fov: 46, creep: .28, drift: .05 },
    // 8 — the queue, handheld
    { t: T('уже') - .05, dur: .3, move: 'whip', pos: [-2.6, 1.3, 6.3], look: [1.7, .95, 1.5], fov: 60, creep: .26, drift: .1 },
    // 9 — from above
    { t: T('приехали') - .05, dur: .35, move: 'whip', pos: [2.6, 8.8, 12.6], look: [2.4, .3, 4.2], fov: 58, creep: .22, drift: .08 },
    // 10 — the strongman
    { t: T('силачи') - .05, dur: .3, move: 'whip', pos: [1.2, 1.5, 6.3], look: [-.1, 1.25, 1.5], fov: 48, creep: .26, drift: -.05 },
    // 11 — section through the glass
    { t: T('купол') - .05, dur: .3, move: 'whip', pos: [100.15, 1.0, 3.9], look: [100.15, 1.0, 0], fov: 40, creep: .18 },
    { t: T('держащего') - .5, dur: 1.2, pos: [100.15, 1.0, 3.5], look: [100.15, 1.0, 0], fov: 38, creep: .1, drift: .03 },
    // 12 — the finale: close on the jeweller at his door, pulling back all the way
    { t: T('тем') - .05, dur: .3, move: 'whip', pos: [2.45, 1.5, 2.3], look: [2.1, 1.4, .4], fov: 34, creep: .2, drift: .03 },
    { t: T('ночь') + .3, dur: 6.0, pos: [1.6, 2.4, 10.4], look: [1.4, 1.5, 0], fov: 54, creep: .16 },
  ];
  const c = new CamPath(keys, { fps: FPS });
  c.kick(SMASH, 1.4); for (const h of S.hits) c.kick(h, .7); c.kick(T('не', 1) + .1, .8); c.kick(BUL, .6);
  return c;
}

// ---------------------------------------------------------------- helpers per frame
const sledgeAt = (grip, dir, side = V(0, 0, 1)) => {
  const y = dir.clone().normalize(), x = side.clone().sub(y.clone().multiplyScalar(side.dot(y))).normalize(), z = x.clone().cross(y);
  S.sledge.position.copy(grip); S.sledge.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); S.sledge.visible = true; S.sledge.updateMatrixWorld(true);
};
const gripPts = () => [S.sledge.localToWorld(V(0, .02, 0)), S.sledge.localToWorld(V(0, .3, 0))];
const crowdUpdate = (list, on, cam) => { for (const c of list) { c.m.visible = c.sh.visible = on; if (!on) continue;
  const p = c.pitch || 0, v = c.m, ry = Math.atan2(cam.position.x - c.x, cam.position.z - c.z);
  v.position.set(c.x, c.y || 0, c.z); v.scale.setScalar(c.s); v.rotation.order = 'YXZ'; v.rotation.set(p, ry, 0);
  c.m.material.color.setRGB(FACE[0] / GRADE[0], FACE[1] / GRADE[1], FACE[2] / GRADE[2]);
  c.sh.position.set(c.x - .1, (c.y || 0) + .012, c.z - .1); c.sh.scale.set(c.s * .8, 1, c.s * .5); c.sh.rotation.y = ry; } };

// ---------------------------------------------------------------- PER FRAME
export function frame(t, ctx) {
  const { cam, env } = ctx, T = W;
  const starts = [0, T('видите'), T('прохожие'), T('даже'), T('вместо'), T('он', 2), T('яркая'), T('уже'), T('приехали'), T('силачи'), T('купол'), T('тем')];
  let sc = 0; while (sc + 1 < starts.length && t >= starts[sc + 1] - .05) sc++; sc += 1;
  const csp = cp.apply(cam, t);
  // scene 6: a fly-around of the dome on top of the glide
  if (sc === 6) { const k = ramp(t, T('он', 2) + .1, T('он', 2) + .7) * (1 - ramp(t, T('яркая') - .5, T('яркая') - .1));
    const a = lerp(.35, 1.9, lin(t, T('он', 2), T('яркая'))) + Math.PI / 2 * 0, r = lerp(1.7, 1.25, lin(t, T('он', 2), T('яркая'))), y = lerp(.7, .45, lin(t, T('он', 2), T('яркая')));
    const o = V(DOME.x + Math.sin(a - .4) * r * 1.4, y, DOME.z + Math.cos(a - .4) * r);
    cam.position.lerp(o, k); cam.lookAt(V(DOME.x, .24, DOME.z)); cam.fov = lerp(cam.fov, 36, k); cam.updateProjectionMatrix(); }
  const tint = FACE.map((v, i) => v / GRADE[i]);
  const A = (w, n = 1) => W(w, n) - 2 / FPS;
  const bl = (seed, ...sw) => blinkAt(t, seed, sw, FPS);
  const street = sc !== 11;
  S.street.visible = street; S.sky.visible = street; S.cut.visible = !street;
  ctx.scene.background.set(street ? '#7fa6e8' : '#4a3f9a');
  for (const c of Object.values(cast)) c.hide();
  for (const k of Object.keys(arms)) arms[k].hide();
  for (const g of Object.values(crowd)) crowdUpdate(g, false, cam);
  S.sledge.visible = false; S.cloud.visible = false; S.flare.visible = S.flare2.visible = S.cutFlare.visible = false; S.moths.forEach(m => m.visible = false);
  const ty = DOME;
  const flash = sc === 2;                                  // scene 2 is how the shop looked BEFORE: whole window, no ring, no shards
  // ---- the window, shards, ring
  const broken = t >= SMASH && !flash;
  S.glass.visible = street && (t < SMASH || flash); S.broken.visible = street && broken;
  for (const s of S.shards) { const lt = t - SMASH - s.lag, on = street && broken && lt >= 0; s.m.visible = on; if (!on) continue;
    const land = (s.v.y + Math.sqrt(s.v.y * s.v.y + 19.6 * s.p0.y)) / 9.8, tau = Math.min(lt, land);
    s.m.position.set(s.p0.x + s.v.x * tau, lt >= land ? .015 : s.p0.y + s.v.y * tau - 4.9 * tau * tau, s.p0.z + s.v.z * tau);
    if (lt >= land) s.m.rotation.set(-Math.PI / 2, 0, s.spin.z * land); else s.m.rotation.set(s.spin.x * tau, s.spin.y * tau, s.spin.z * tau); }
  // ring: on its stand in the window -> thrown out by the blow -> on the pavement -> on the cushion under the dome
  const fly = lin(t, SMASH + .06, SMASH + .78), onDome = t >= T('накрыл') - .05 && t < T('тем');
  if (street) {
    S.ring.visible = !flash && (t < SMASH || sc <= 10 || true);
    if (t < SMASH + .06) { S.ring.position.set(-.4, .98, .22); S.ring.rotation.set(0, .4, 0); }
    else if (t < SMASH + .78) { S.ring.position.set(lerp(-.4, 0, fly), 1.0 + 2.1 * (fly * .78) - 4.9 * (fly * .78) ** 2 + .0, lerp(.22, ty.z, fly)); S.ring.rotation.set(fly * 9, .4 + fly * 6, 0); }
    else S.ring.position.set(0, onDome ? .115 : .0, ty.z), S.ring.rotation.set(onDome ? 0 : -.55, onDome ? .3 : .8, 0);
    if (t >= T('тем') + 99) S.ring.visible = false;
    S.ring.visible = S.ring.visible && !flash;
    S.gem.getWorldPosition(S._g ||= V()); const gp = S._g, pulse = .8 + .35 * Math.sin(t * 7) * Math.sin(t * 3.1), big = t >= SMASH + .7 ? 1 : .0;
    for (const [f, k, ph] of [[S.flare, 1, 0], [S.flare2, .55, 1.7]]) { f.visible = big > 0 && S.ring.visible && sc !== 2; f.position.copy(gp); f.lookAt(cam.position); f.rotation.z += (ph ? .8 : 0) + t * .4; f.scale.setScalar(k * cam.position.distanceTo(gp) * .07 * pulse * (sc === 7 ? 1.3 : 1)); }
    S.gem.rotation.y = t * 1.4;
  }
  // ---- the dome
  const dropAt = T('накрыл'), dd = lin(t, dropAt, dropAt + .4);
  S.dome.visible = street && t >= dropAt && t < T('тем') + 99;
  if (S.dome.visible) { S.dome.position.set(DOME.x, dd < 1 ? 1.7 * (1 - dd * dd) : 0, DOME.z); S.dome.scale.set(1 + (dd >= 1 ? .06 * Math.exp(-(t - dropAt - .4) * 14) * Math.sin((t - dropAt) * 40) : 0), 1, 1);
    S.bolts.forEach((b, k) => { const u = lin(t, T('прикрученным') + k * .07, T('прикрученным') + k * .07 + .25); b.position.y = .07 + (1 - u) * .09; b.rotation.y = u * 6; });
    S.hl.material.opacity = .45 + .3 * Math.sin(t * 2.2); }
  // ---- inside the shop: the lamp, the sacks
  const lampK = ramp(t, T('тем') - .1, T('тем') + .6); S.lamp.intensity = flash ? 2.2 : lerp(3.0, 26, lampK); S.lampGlow.scale.setScalar(1.2 + lampK * 1.2); S.lampGlow.material.opacity = .45 + .4 * lampK;
  S.sacks.visible = sc === 12; S.web.visible = sc <= 11;
  S.sign.material.map = sc === 12 ? S.signOpen : S.signClosed; S.sign.material.needsUpdate = true;
  S.doorPivot.rotation.y = sc === 12 ? 1.75 * ramp(t, T('тем') - .1, T('тем') + .35) : 0;
  S.offer.visible = street && t >= T('яркая') - .05 && sc < 12;
  if (S.offer.visible) { const k = backOut(lin(t, T('яркая'), T('яркая') + .45)); S.offer.scale.set(k, k, k); S.offerBoard.material.color.setRGB(1 + .5 * ramp(t, T('бесплатно') - .1, T('бесплатно') + .15) * (1 - ramp(t, T('бесплатно') + .3, T('бесплатно') + .8)), 1, 1); }
  // ---- cast and crowd
  const hasLit = (c, k = -1) => ({ lit: k, shade: SHADE, rim: { color: '#ffe0a0', a: .28 } });
  const sun = (c) => c.castFrom(SUN, true);
  const J = cast.jew, jb = bl(1, SMASH, A('он', 1), A('придумал'), A('тем') + .2);
  if (sc === 1) {
    // swing: wind-up over the shoulder, strike at SMASH, recoil, then the hammer rests on the ground
    const jx = -.4, jz = .95, up = ramp(t, 0, SMASH - 1.48), strike = lin(t, SMASH - .43, SMASH), rest = ramp(t, SMASH + .52, SMASH + 1.82);
    let th = lerp(35, -28, up) * DEG; if (t >= SMASH - .43) th = lerp(-28, 93, strike ** 2.2) * DEG; if (t >= SMASH) th = lerp(93, 80, ramp(t, SMASH, SMASH + .15)) * DEG; if (t >= SMASH + .52) th = lerp(80, 150, rest) * DEG;
    const gy = lerp(1.2, 1.5, up) * (1 - strike) + 1.25 * strike; const gyy = t >= SMASH ? lerp(1.25, .85, rest) : gy;
    const dir = V(0, Math.cos(th), -Math.sin(th)), grip = V(jx + .05, gyy, jz + .3 - (t >= SMASH + .52 ? .1 * rest : 0));
    sledgeAt(grip, dir, V(1, 0, 0));
    J.show(); J.place(jx, 0, jz, cam, tint, 1, strike * .25);
    const hit = t >= SMASH - .1, calm = t >= SMASH + 1.02;
    J.draw({ expr: calm ? 'smug' : hit ? 'angry' : 'grin', look: .1, lookY: t < SMASH - .48 ? .1 : -.1, blink: jb, noArmL: true, noArmR: true, lean: strike * 4, ...hasLit(J) });
    const [g1, g2] = gripPts(); arms.j1.set(-1, g1, { sag: .05, tint }); arms.j2.set(1, g2, { sag: .05, tint }); sun(J);
  } else if (sc === 2) {
    J.show(); J.place(-.8, -.12, -2.95, cam, tint, 1, 0);
    J.draw({ expr: 'worried', look: .3, lookY: .4, blink: jb, tilt: 6, armL: [150, -128], armR: [70, 12], lean: 2, ...hasLit(J) }); J.castFrom(V(-.5, 3.4, -1.9));
    S.moths.forEach((m, i) => { const u = (t * .13 + i / 5) % 1; if (t < starts[1] + 3.5) { m.visible = false; return; } const reg = S.register, win = V(-.3 + i * .15, 1.8, -.1);
      const p = reg.clone().lerp(win, u); p.x += Math.sin(u * 14 + i) * .25; p.y += Math.sin(u * 9 + i * 2) * .22 + u * .15; p.z += Math.cos(u * 11 + i) * .18;
      m.visible = true; m.position.copy(p); m.lookAt(cam.position); m.scale.set(.6 + .9 * Math.abs(Math.sin(t * 22 + i * 2)), 1, 1); });
  } else if (sc === 3) {
    const sh = lin(t, T('прохожие'), T('прохожие') + .1);
    const P = [['woman', -.9, 'surprised', { armL: [150, -118], armR: [150, -118] }, A('замерли')], ['man2', 0, 'surprised', { armL: [165, -20], armR: [165, -20] }, A('шоке')], ['man3', .9, 'smug', { armR: [160, -85], armL: [14, 8] }, A('сошел')]];
    P.forEach(([k, x, ex, arms2, tt], i) => { const c = cast[k]; c.show(); c.place(x, 0, 2.5 + (i === 1 ? .15 : 0), cam, tint);
      const react = t >= tt, e2 = react ? (k === 'man3' ? 'laugh' : ex) : 'neutral';
      c.draw({ expr: e2, look: i === 0 ? .5 : i === 1 ? .1 : -.5, lookY: -.3, blink: bl(10 + i, tt), ...(react ? arms2 : {}), sweat: k === 'man2' && react ? .9 : 0, laughMarks: k === 'man3' && react && t > A('сошел') + .3 ? .8 : 0, bob: react ? -4 * Math.abs(Math.sin(t * 10 + i)) : 0, ...hasLit(c) }); sun(c); });
    J.hide();
  } else if (sc === 4) {
    const walk = lin(t, A('подошел') - .3, A('проверить') + .2), sx = lerp(-4.2, -.65, walk), seen = t >= A('увидел');
    cast.sher.show(); cast.sher.place(sx, 0, 2.2, cam, tint, .92, 0);
    cast.sher.draw({ expr: seen ? 'surprised' : 'worried', look: .8, lookY: -.2, brow: seen ? 1 : .5, bob: walk > 0 && walk < 1 ? -5 * Math.abs(Math.sin(t * 9)) : 0, blink: bl(11, A('увидел')), armL: [14, 8], armR: [14, 8], ...hasLit(cast.sher) }); sun(cast.sher);
    const sip = t > A('спокойно') - .4 && t < A('спокойно') + .9, cupUp = sip ? 1 : 0;
    J.show(); J.place(.35, 0, 1.45, cam, tint, 1, 0);
    J.draw({ expr: sip ? 'smile' : 'smug', look: -.3, lookY: -.1, blink: bl(1, A('спокойно') - .4), armR: [cupUp ? 130 : 60, cupUp ? 20 : 40], propR: 'cup', steam: true, armL: [18, 8], tilt: -3, ...hasLit(J) }); sun(J);
  } else if (sc === 5) {
    const tap = t >= A('придумал');
    J.show(); J.place(.05, 0, 1.35, cam, tint, 1, 0);
    J.draw({ expr: tap ? 'smug' : 'proud', look: .2, lookY: .05, brow: tap ? .8 : 0, blink: jb, armR: tap ? [158, -92 + 8 * Math.sin(t * 11)] : [12, 8], armL: [16, 8], ...hasLit(J) }); sun(J);
    const cs = t >= T('вместо') + .5 ? 1 : 0; if (cs) { const st = t >= T('щиты') - .35 ? 2 : t >= T('рекламные') - .1 ? 1 : 0; S.cloud.visible = true; S.cloud.material.map = S.cloudTex[st]; S.cloud.material.needsUpdate = true;
      const k = backOut(lin(t, T('вместо') + .5, T('вместо') + .9)); S.cloud.scale.setScalar(k); S.cloud.position.set(.85, 2.3, 1.2); S.cloud.lookAt(cam.position); S.cloud.position.y += .02 * Math.sin(t * 2); }
  } else if (sc === 6) {
    const dropT = T('положил'), u = lin(t, dropT, dropT + .45), land = V(1.05, .09, 1.95);
    if (t >= dropT) { const gp = V(lerp(1.05, land.x, u), land.y + (1 - u * u) * 1.4, land.z), dir = V(-.62, .05 + (1 - u) * .7, -.52); sledgeAt(gp, dir, V(0, 1, 0).cross(dir.clone().normalize()).length() > .01 ? V(0, 1, 0) : V(1, 0, 0)); }
  } else if (sc === 7) {
    sledgeAt(V(1.05, .09, 1.95), V(-.62, .05, -.52), V(0, 1, 0));
  } else if (sc === 8) {
    const cy = t - S.hits[0] + 1.1; let k = -1; for (let i = 0; i < S.hits.length; i++) if (t < S.hits[i] + .4) { k = i; break; }
    const h = k < 0 ? S.hits[4] : S.hits[k], dt = t - h, hard = k === 4;
    let th, gx = -.62, gy = .85;
    if (dt < -.65) { th = -15 * DEG; gy = 1.45; gx = -.55; } else if (dt < 0) { const u = (dt + .65) / .65; th = lerp(-15, 118, u * u * u) * DEG; gy = lerp(1.45, .82, u * u * u); gx = lerp(-.55, -.62, u); } else { const u = ramp(dt, 0, .4); th = lerp(118, hard ? 40 : 10, u) * DEG; gy = lerp(.82, 1.3, u); }
    sledgeAt(V(gx, gy, 1.62), V(Math.sin(th), Math.cos(th), 0), V(0, 0, 1));
    cast.cap.show(); cast.cap.place(-.95, 0, 1.75, cam, tint, 1, .12);
    cast.cap.draw({ expr: dt > -.2 && dt < .25 ? 'angry' : 'focused', look: .9, lookY: -.2, blink: bl(12), noArmL: true, noArmR: true, lean: 2, sweat: hard ? 1 : 0, ...hasLit(cast.cap) });
    const [g1, g2] = gripPts(); arms.c1.set(-1, g1, { sag: .05, tint }); arms.c2.set(1, g2, { sag: .05, tint }); sun(cast.cap);
    const flr = S.hits.find(x => t >= x && t < x + .12); if (flr) { S.flare.visible = true; S.flare.position.set(.28, .36, 1.7); S.flare.lookAt(cam.position); S.flare.scale.setScalar(1.1 * (1 - (t - flr) / .12)); }
    crowdUpdate(crowd.queue.map(c => (c.pitch = 0, c)), true, cam);
  } else if (sc === 9) {
    // the whole street: a wide ring of phones round the dome, the van, a reporter on the pavement
    const L = crowd.plaza; for (const c of L) c.pitch = .5; crowdUpdate(L, true, cam);
    for (const c of crowd.queue) c.pitch = .5; crowdUpdate(crowd.queue, true, cam);
    S.van.visible = true;
    const k = lin(t, T('приехали'), T('приехали') + .9); S.van.position.set(lerp(16, 4.9, ramp(t, T('приехали') - .2, T('приехали') + 1.0)), 0, 6.8);
    cast.rep.show(); cast.rep.place(2.0, 0, 5.3, cam, tint, 1, .4); cast.rep.draw({ expr: t > T('соцсети') ? 'surprised' : 'smile', look: -.5, armR: [75, 70], propR: 'mic', armL: [18, 8], blink: bl(14), ...hasLit(cast.rep) }); sun(cast.rep);
    cast.cam.show(); cast.cam.place(.9, 0, 5.0, cam, tint, 1, .4); cast.cam.draw({ expr: 'focused', look: -.6, armR: [60, 40], armL: [60, 40], propR: 'tvcam', blink: bl(15), ...hasLit(cast.cam) }); sun(cast.cam);
  } else if (sc === 10) {
    const B = cast.body, thr = A('не', 1) + .45, wipe = t >= A('царапины') - .2, thrown = t >= thr;
    const sw = (t0) => lin(t, t0, t0 + .5);
    let grip, dir;
    if (!thrown) { const s1 = sw(T('силачи') + .2), s2 = sw(T('под') - .1), th = (t < T('под') - .1 ? lerp(-25, 120, s1 ** 2.5) : lerp(-25, 120, s2 ** 2.5)) * DEG, ph = t < T('под') - .1 ? 0 : 1.1;
      grip = V(-.55 + 1.1 * (ph ? 1 : 0) * 0, lerp(1.4, .95, ((t < T('под') - .1 ? s1 : s2)) ** 2.5), 1.75); dir = V(Math.sin(th) * (ph ? -1 : 1), Math.cos(th), 0);
      sledgeAt(grip, dir, V(0, 0, 1)); }
    else { const fall = lin(t, thr, thr + .35); sledgeAt(V(-.9 + fall * -.5, lerp(1.0, .09, fall * fall), 2.1), V(-.2 - fall, .3 * (1 - fall) + .05, 1), V(0, 1, 0)); }
    B.show(); B.place(.2, 0, 1.7, cam, tint, 1, thrown ? 0 : .1);
    const flushK = lin(t, T('силачи'), thr);
    B.draw({ expr: wipe ? 'worried' : thrown ? 'angry' : 'focused', look: -.2, lookY: -.1, blink: bl(16, thr), flush: .2 + .8 * flushK, sweat: flushK > .3 ? 1 : 0, noArmL: !thrown ? true : false, noArmR: !thrown ? true : false,
      armL: wipe ? [160, -110] : thrown ? [60, 10] : [12, 8], armR: wipe ? [74, 50] : thrown ? [70, 10] : [12, 8], lean: thrown ? -3 : 3, ...hasLit(B) });
    if (!thrown) { const [g1, g2] = gripPts(); arms.b1.set(-1, g1, { sag: .05, tint }); arms.b2.set(1, g2, { sag: .05, tint }); }
    sun(B);
  } else if (sc === 11) {
    // section: the bullet hits the outer layers, cracks them, and rebounds
    const hitT = BUL, fly = lin(t, hitT - .55, hitT), back = t - hitT;
    if (t < hitT) { S.bullet.position.set(lerp(-.7, S.wallX0 - .08, fly), 1.0, .05); S.bullet.rotation.set(0, 0, 0); S.bullet.scale.set(1, 1, 1); }
    else { S.bullet.position.set(S.wallX0 - .08 - back * 1.0, 1.0 + back * 1.0 - 4.9 * back * back * .6, .05); S.bullet.rotation.set(back * 18, 0, back * 14); S.bullet.scale.set(.5, 1.5, 1.5); }
    S.bullet.visible = t >= hitT - .6 && t < hitT + .9;
    S.cracks.forEach((c, i) => { c.visible = t >= hitT + i * .04; });
    S.cutGem.rotation.y = t * 1.6; const gp = S.cutGem.getWorldPosition(V()); S.cutFlare.visible = true; S.cutFlare.position.copy(gp); S.cutFlare.lookAt(cam.position); S.cutFlare.rotation.z += t * .5; S.cutFlare.scale.setScalar(.32 + .1 * Math.sin(t * 6));
    S.cutKey.intensity = 6 + (t >= hitT && t < hitT + .1 ? 8 : 0);
  } else {   // 12
    const open = t >= T('тем') + .2;
    J.show(); J.place(2.15, 0, .5, cam, tint, 1, 0);
    J.draw({ expr: t > T('превратив') ? 'proud' : 'smug', look: -.1, lookY: -.05, blink: jb, armL: [-34, 118], armR: [-34, 118], ...hasLit(J) }); sun(J);
    for (const c of crowd.out12) c.pitch = 0; crowdUpdate(crowd.out12, true, cam);
    for (const c of crowd.inside) { c.pitch = 0; } crowdUpdate(crowd.inside, true, cam);
  }
  if (sc !== 8 && sc !== 9) { /* queue only in 8 and 9 */ }
  S.ring.visible = S.ring.visible && street;
  smoke.update(t);
  // ---- lens and grade
  const focusOn = (p, coc, range) => ({ focus: cam.position.distanceTo(p), coc, range });
  let look;
  if (sc === 1) look = t < SMASH - 1.38 ? focusOn(V(-.4, 1.4, .95), 7, 3) : t < SMASH + .62 ? focusOn(V(-.5, 1.3, .2), 6, 2.5) : t < SMASH + 1.92 ? focusOn(V(0, 1, 1), 2, 7) : focusOn(V(0, .1, 1.35), 8, 1.2);
  else if (sc === 2) look = focusOn(t < T('нескольких') ? V(1, 1.5, 0) : V(-.6, 1.1, -2.7), t < T('нескольких') ? 3 : 6, 3.5);
  else if (sc === 3) look = focusOn(V(0, 1.2, 2.5), 5, 4);
  else if (sc === 4) look = focusOn(V(.35, 1.3, 1.45), 7, 3);
  else if (sc === 5) look = focusOn(V(0, 1.4, 1.35), 8, 2.5);
  else if (sc === 6) look = focusOn(V(0, .25, 1.35), 8, 1.2);
  else if (sc === 7) look = focusOn(V(0, .8, .95), 8, 1.5);
  else if (sc === 8) look = focusOn(V(-.3, 1, 1.7), 4, 4);
  else if (sc === 9) look = focusOn(V(1, 0, 3), 3, 12);
  else if (sc === 10) look = focusOn(V(.2, 1.2, 1.7), 6, 3);
  else if (sc === 11) look = focusOn(V(100.1, 1, 0), 3, 2.5);
  else look = focusOn(V(2.1, 1.4, .5), 5, 3);
  Object.assign(look, { sat: street ? 1.32 : 1.2, lift: [.1, .088, .16], bloom: .8, vignette: .18, tint: GRADE });
  look.blur = csp.moving > .15 ? 16 : 0;
  look.flash = (t >= SMASH && t < SMASH + 2 / FPS) ? .5 : 0;
  return look;
}
