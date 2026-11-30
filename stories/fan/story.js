// The fan — a ~67 s English Short in the egg-head style (ElevenLabs voice "Liam").
// Story (a well-known industry anecdote, told as such): a toothpaste line sealed empty boxes now and then; experts proposed
// a $1,000,000 scale-and-laser system; a night-shift technician pointed a desk fan at the belt and the empty boxes blew off.
// Sets (far apart in x): FACTORY 0 (the line: belt, boxes, packing machine, fan, reject bin; night = warm lamps against
// moonlit windows, day = sun through the high windows) · OFFICE 100 (the director's desk, the experts, the whiteboard)
// · BATH 200 (the angry customer, falling fines)
import * as THREE from 'three';
import { woodTex, stoneTex, painted, flat, rng, D, shade } from '/engine/src/paint.js';
import { Toon, Arm3D, flap, blinkAt, PLUM } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, beam, glow, ribbon, addBlend } from '/engine/src/fx.js';
import { V, HDR, shadows, canvasTex, orb, dirLight, spotKey, pointKey, B, P, Cy, signMat, tileTex, wallpaper, daySky, nightSky } from '/engine/src/kit.js';

export const NAME = 'fan';
export const FPS = 30;
export let DUR = 67.5;
export const CUES = [];
export const CAPTION = { family: 'CapFont', url: '/engine/fonts/Montserrat-Black.ttf' };

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerpN = (a, b, k) => a + (b - a) * k;
const backOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
const X = { factory: 0, office: 100, bath: 200 };
let C, W, T = {};
const cast = {}, sets = {}, dyn = {};
function wordTimes(words) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w + ' ' + n); };
}
function popCard(scene, w, h, draw) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(1024, Math.round(1024 * h / w), draw), transparent: true, depthWrite: false }));
  m.layers.set(1); m.renderOrder = 20; m.visible = false; scene.add(m); return m;
}
const stamp = (txt, col = '#d8202a') => (c, w, h) => { c.translate(w / 2, h / 2); c.rotate(-.1); c.strokeStyle = col; c.lineWidth = h * .09; c.strokeRect(-w * .44, -h * .34, w * .88, h * .68); c.fillStyle = col; c.font = `900 ${h * .42}px "CapFont", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, h * .03); };

// ---------------------------------------------------------------- the toothpaste box (brand "SMILE")
let _boxMats;
function boxMats() {
  if (_boxMats) return _boxMats;
  const side = canvasTex(512, 256, (c, w, h) => { c.fillStyle = D('#f6f6fa'); c.fillRect(0, 0, w, h); c.fillStyle = D('#2f6ad8'); c.fillRect(0, h * .55, w, h * .45); c.fillStyle = D('#d8323a'); c.beginPath(); c.moveTo(0, h * .55); c.quadraticCurveTo(w * .5, h * .25, w, h * .55); c.lineTo(w, h * .62); c.quadraticCurveTo(w * .5, h * .34, 0, h * .62); c.fill(); c.fillStyle = D('#2a1a2c'); c.font = '900 76px "CapFont", sans-serif'; c.fillText('SMILE', 30, h * .42); });
  const end = flat('#f2f2f6'), lam = (m) => new THREE.MeshLambertMaterial({ map: m });
  return _boxMats = [end, end, flat('#eef0f6'), flat('#d8dae4'), lam(side), lam(side)];
}
const BOX = [.34, .1, .1];

// ---------------------------------------------------------------- FACTORY (x = 0)
function buildFactory(scene) {
  const x0 = X.factory, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), painted(canvasTex(512, 512, (c, w) => { c.fillStyle = '#8a92a8'; c.fillRect(0, 0, w, w); c.strokeStyle = '#6a7290'; c.lineWidth = 4; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * 128, 0); c.lineTo(k * 128, w); c.moveTo(0, k * 128); c.lineTo(w, k * 128); c.stroke(); } c.fillStyle = '#e8c84a'; c.fillRect(0, 250, w, 14); }, [8, 4]))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  // walls: blue-grey panels, a yellow safety band, high windows along the back
  const wallM = painted(stoneTex({ base: '#5a6a9a', bw: 256, bh: 128, rep: [6, 2] }));
  const WY = [4.0, 6.4], H = 7.5;
  B(g, 34, WY[0], .4, 0, WY[0] / 2, -6.2, wallM); B(g, 34, H - WY[1], .4, 0, (WY[1] + H) / 2, -6.2, wallM);
  for (let k = -4; k <= 4; k++) { B(g, 1.2, WY[1] - WY[0], .4, k * 3.8 - 1.9 + 1.9, (WY[0] + WY[1]) / 2, -6.2, wallM); }
  o.windows = [];
  for (let k = -4; k < 4; k++) { const w = P(g, 2.6, WY[1] - WY[0], k * 3.8 + 1.9, (WY[0] + WY[1]) / 2, -6.45, 0, new THREE.MeshBasicMaterial({ color: HDR(1.3, 1.35, 1.55) })); o.windows.push(w); for (const dx of [-.65, .65]) B(g, .06, WY[1] - WY[0], .08, k * 3.8 + 1.9 + dx, (WY[0] + WY[1]) / 2, -6.0, flat('#2a2a3a')); }
  P(g, 34, 1.0, 0, .5, -5.98, 0, painted(canvasTex(512, 64, (c, w, h) => { for (let x = 0; x < w; x += 64) { c.fillStyle = (x / 64) % 2 ? '#2a2a3a' : '#e8c84a'; c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, 0); c.lineTo(x + 64, 0); c.lineTo(x + 32, h); c.fill(); } }, [16, 1])));
  P(g, 18, H, -9, H / 2, 0, Math.PI / 2, wallM).position.x = -17;
  // the conveyor: a belt whose texture runs, a steel frame, rollers, legs
  const beltTex = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#3a3a48'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4e4e60'; c.lineWidth = 8; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }, [30, 1]);
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(26, .62), new THREE.MeshLambertMaterial({ map: beltTex })); belt.rotation.x = -Math.PI / 2; belt.position.set(0, .95, 0); g.add(belt); o.beltTex = beltTex;
  const steel = flat('#9aa4c0');
  for (const s of [-1, 1]) B(g, 26, .12, .06, 0, .92, s * .36, steel);
  for (let k = -12; k <= 12; k += 2) for (const s of [-1, 1]) B(g, .07, .9, .07, k, .45, s * .33, flat('#5a6080'));
  // the packing machine straddling the belt (a press that seals each box), with a status light
  const mach = new THREE.Group(); mach.position.set(-6, 0, 0); g.add(mach); o.mach = mach;
  const mm = flat('#d8dce8'), mb = flat('#2f6ad8');
  B(mach, 1.6, 2.4, .25, 0, 1.2, -.6, mm);   // only the back wall: the front stays open so the camera sees the press
  B(mach, 1.6, .5, 1.45, 0, 2.55, 0, mm); B(mach, 1.62, .14, 1.47, 0, 2.2, 0, mb);
  P(mach, 1.2, .3, 0, 2.6, .74, 0, signMat(400, 100, ['PACKER 3000'], { bg: '#2f6ad8', ink: '#ffffff', frame: '#1e3a7a', size: .6 }));
  const lamp = Cy(mach, .09, .09, .14, .6, 2.88, .5, new THREE.MeshBasicMaterial({ color: HDR(.6, 2.2, .7) })); o.machLamp = lamp;
  const inl = new THREE.PointLight('#e8f0ff', 1.6, 3, 1.4); inl.position.set(0, 1.9, .2); mach.add(inl);   // a work light inside the machine
  const press = new THREE.Group(); mach.add(press); B(press, .1, .9, .1, 0, 1.85, 0, steel); B(press, .42, .08, .22, 0, 1.38, 0, flat('#5a6080')); o.press = press;
  // a cut-away box under the press: five walls, nothing inside (scene 4)
  const cut = new THREE.Group(); cut.position.set(-6, .955, 0); g.add(cut); o.cut = cut;
  const cm = boxMats();
  const wall = (w, h, x, y, z, rx, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); cut.add(p); };
  const inner = flat('#c8b8a0', { side: THREE.DoubleSide });
  wall(BOX[0], BOX[2], 0, .001, 0, -Math.PI / 2, 0, inner); wall(BOX[0], BOX[1], 0, BOX[1] / 2, -BOX[2] / 2, 0, 0, inner);
  wall(BOX[2], BOX[1], -BOX[0] / 2, BOX[1] / 2, 0, 0, Math.PI / 2, inner); wall(BOX[2], BOX[1], BOX[0] / 2, BOX[1] / 2, 0, 0, -Math.PI / 2, inner);
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(BOX[0], BOX[2]), flat('#f2f2f6', { side: THREE.DoubleSide })); lid.position.set(0, BOX[1], -BOX[2] / 2); lid.rotation.x = -Math.PI / 2; const lidG = new THREE.Group(); lidG.position.set(0, BOX[1], -BOX[2] / 2); lid.position.set(0, 0, BOX[2] / 2); lidG.add(lid); cut.add(lidG); o.lid = lidG;
  // boxes on the belt (one InstancedMesh), the one empty box in five is just as light as it looks
  const N = 48, box = new THREE.InstancedMesh(new THREE.BoxGeometry(...BOX), boxMats(), N); box.castShadow = true; box.receiveShadow = true; scene.add(box); o.boxes = box; o.N = N;
  // the fan on its stool, the reject bin across the belt
  const fan = new THREE.Group(); fan.position.set(3, 0, 1.05); g.add(fan); o.fan = fan;
  const wood = painted(woodTex({ base: '#a8743e', rep: [.4, .4] }));
  Cy(fan, .22, .22, .05, 0, .62, 0, wood); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283, l = Cy(fan, .025, .025, .62, Math.cos(a) * .16, .31, Math.sin(a) * .16, wood); l.rotation.set(Math.sin(a) * .15, 0, -Math.cos(a) * .15); }
  const white = flat('#f4f4f8'); Cy(fan, .13, .15, .05, 0, .67, 0, white); Cy(fan, .03, .03, .35, 0, .86, 0, white);
  const head = new THREE.Group(); head.position.set(0, 1.08, 0); head.rotation.y = Math.PI; fan.add(head); o.fanHead = head;
  const cage = new THREE.Mesh(new THREE.TorusGeometry(.22, .012, 6, 40), white); head.add(cage);
  for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.006, .44, .006), white); sp.rotation.z = k * Math.PI / 8; sp.position.z = .04; head.add(sp); }
  Cy(head, .06, .06, .1, 0, 0, -.05, white).rotation.x = Math.PI / 2;
  const blades = new THREE.Group(); head.add(blades); o.blades = blades;
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.CircleGeometry(.17, 16, 0, .9), flat('#8ad0f0', { side: THREE.DoubleSide })); b.rotation.z = k * 2.094; blades.add(b); }
  const bin = new THREE.Group(); bin.position.set(3.25, 0, -1.25); g.add(bin);
  B(bin, .9, .7, .7, 0, .35, 0, flat('#d8323a')); B(bin, .8, .02, .6, 0, .69, 0, flat('#5a1a22'));
  const lbl = P(bin, .7, .18, 0, .45, .36, 0, signMat(400, 100, ['REJECT'], { bg: '#f2e6c8', ink: '#d8202a', frame: '#2a1a2c', size: .7 }));
  o.binTop = V(x0 + 3.25, .72, -1.25);
  const fly = new THREE.Mesh(new THREE.BoxGeometry(...BOX), boxMats()); fly.castShadow = true; scene.add(fly); o.fly = fly;   // scene 11: the empty box, in slow motion
  // the night-shift desk with the loan papers (scene 8)
  const desk = new THREE.Group(); desk.position.set(-2.4, 0, 2.6); g.add(desk);
  B(desk, 1.2, .06, .6, 0, .76, 0, wood); for (const [dx, dz] of [[-.55, -.25], [.55, -.25], [-.55, .25], [.55, .25]]) B(desk, .05, .76, .05, dx, .38, dz, wood);
  o.loan = P(desk, .3, .4, 0, .8, 0, 0, signMat(300, 400, ['LOAN', '$1,000,000', '______'], { bg: '#f6f0de', ink: '#2a1a2c', frame: '#8a5a2a', size: .7 })); o.loan.rotation.x = -Math.PI / 2;
  // pop cards
  o.million = popCard(scene, 3.2, 1.2, stamp('$1,000,000', '#2f9a4a'));
  o.wind = [-.2, 0, .2].map((dy, i) => ribbon(scene, [[x0 + 3, 1.08 + dy, .9], [x0 + 3.05, 1.08 + dy * 1.4, .4], [x0 + 3.1, 1.0 + dy, -.2], [x0 + 3.2, .9 + dy, -.9]], { radius: .012 }));
  // light: day (sun through the high windows) and night (warm hanging lamps, moonlit windows)
  const Lday = new THREE.Group(); scene.add(Lday);
  Lday.add(new THREE.HemisphereLight('#c8d4ff', '#7a7090', 1.7));
  const sun = dirLight('#ffd8a0', 3.2, V(x0, 0, 0), V(.25, -.7, .66).normalize(), 14, { far: 80 }); Lday.add(sun); Lday.add(sun.target);
  const Lnight = new THREE.Group(); scene.add(Lnight);
  Lnight.add(new THREE.HemisphereLight('#5a68d0', '#2a2050', 1.1));
  o.lamps = [];
  for (const lx of [-6, 0, 3, 8]) {
    const sh = new THREE.Mesh(new THREE.ConeGeometry(.4, .3, 20, 1, true), flat('#2f8a5a', { side: THREE.DoubleSide })); sh.position.set(lx, 3.4, .4); g.add(sh); Cy(g, .01, .01, 4, lx, 5.5, .4, flat('#2a2a3a'));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), new THREE.MeshBasicMaterial({ color: HDR(2.8, 2.0, 1.0) })); bulb.position.set(lx, 3.28, .4); bulb.userData.noShadow = true; g.add(bulb); o.lamps.push(bulb);
    const p = lx === 3 ? pointKey('#ffc880', 5, V(x0 + lx, 3.2, .4), 9, 1.2) : new THREE.PointLight('#ffc880', 6, 8, 1.3); if (lx !== 3) p.position.set(x0 + lx, 3.2, .4); Lnight.add(p);
  }
  const moon = spotKey('#8aa6ff', 4, V(x0, 12, -16), V(x0, 0, 1), .5, { near: 5, far: 40 }); Lnight.add(moon); Lnight.add(moon.target);
  shadows(g);
  Object.assign(o, { L: Lday, Lday, Lnight, extra: [...o.wind], bg: daySky(), bgNight: nightSky({ roofs: false }), fog: null, keyNight: V(x0 + 3, 3.2, .4), sunDir: V(.25, -.7, .66).normalize() });
  return o;
}
// ---------------------------------------------------------------- OFFICE (x = 100)
function drawBoard(T2, k) {
  const key = Math.round(k * 20); if (T2.userData.key === key) return; T2.userData.key = key;
  const g = T2.userData.g, w = 1024, h = 640;
  g.fillStyle = D('#f8f8fa'); g.fillRect(0, 0, w, h); g.strokeStyle = D('#9aa4c0'); g.lineWidth = 18; g.strokeRect(0, 0, w, h);
  g.strokeStyle = D('#2a1a2c'); g.lineWidth = 8; g.beginPath(); g.moveTo(80, 420); g.lineTo(940, 420); g.moveTo(80, 470); g.lineTo(940, 470); g.stroke();
  for (let i = 0; i < 6; i++) { g.strokeRect(120 + i * 140, 360, 80, 60); }
  g.strokeStyle = D('#d8202a'); g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(200 + i * 190, 140); g.lineTo(160 + i * 190 + 40, 360); g.stroke(); g.fillStyle = D('#d8202a'); g.beginPath(); g.arc(200 + i * 190, 130, 18, 0, 6.29); g.fill(); }
  g.fillStyle = D('#2a1a2c'); g.font = '900 40px "CapFont", sans-serif'; g.fillText('LASER SCANNERS', 90, 90); g.fillText('+ SCALES', 90, 560);
  if (k > 0) { g.save(); g.translate(512, 565); g.rotate(-.08); const s = .4 + .6 * Math.min(1, k); g.scale(s, s); g.fillStyle = D('#d8202a'); g.font = '900 92px "CapFont", sans-serif'; g.textAlign = 'center'; g.fillText('$1,000,000', 0, 0); g.restore(); }
  T2.needsUpdate = true;
}
function buildOffice(scene) {
  const x0 = X.office, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), painted(woodTex({ base: '#8a5a3a', rep: [2, 2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wp = painted(wallpaper({ base: '#2f4a7a', stripe: '#2a4270', dot: '#e8b84a', rep: [4, 1.6] }));
  P(g, 10, 3.6, 0, 1.8, -4, 0, wp); P(g, 8, 3.6, -5, 1.8, 0, Math.PI / 2, wp); P(g, 8, 3.6, 5, 1.8, 0, -Math.PI / 2, wp);
  const pan = painted(canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4a2a1a'; c.lineWidth = 8; for (let x = 0; x < w; x += 128) c.strokeRect(x + 14, 20, 100, h - 40); }, [4, 1]));
  for (const [x, z, ry, w] of [[0, -3.94, 0, 10], [-4.94, 0, Math.PI / 2, 8], [4.94, 0, -Math.PI / 2, 8]]) P(g, w, 1.0, x, .5, z, ry, pan);
  // a window to the city (key light: the sun), the desk, a framed graph, the whiteboard
  P(g, 2.2, 1.8, -2.2, 2.0, -4.06, 0, new THREE.MeshBasicMaterial({ color: HDR(1.35, 1.35, 1.5) }));
  for (const dx of [-1.1, 0, 1.1]) B(g, .08, 1.9, .08, -2.2 + dx, 2.0, -3.95, flat('#e8e0c8')); for (const y of [1.1, 2.0, 2.9]) B(g, 2.3, .08, .08, -2.2, y, -3.95, flat('#e8e0c8'));
  const dw = painted(woodTex({ base: '#5a3020', rep: [1, 1] }));
  B(g, 2.2, .1, 1.0, 0, .78, -2.3, dw); B(g, 2.1, .72, .9, 0, .38, -2.3, dw);
  Cy(g, .05, .06, .18, .7, .92, -2.3, flat('#e8b84a')); P(g, .5, .02, -.4, .84, -2.2, 0, flat('#f6f0de')).rotation.x = -Math.PI / 2;
  P(g, .3, .08, .2, .9, -2.0, 0, signMat(300, 80, ['DIRECTOR'], { size: .6 })).rotation.x = -.6;
  o.board = canvasTex(1024, 640, () => {}); const bd = P(g, 2.6, 1.625, 3.2, 1.75, -1.0, -Math.PI / 2 + .35, new THREE.MeshLambertMaterial({ map: o.board })); o.boardPos = V(x0 + 3.2, 1.75, -1.0);
  const legs = flat('#9aa4c0'); for (const dz of [-1.1, 1.1]) { const l = B(g, .06, 2.6, .06, 3.25, 1.3, -1.0 + dz * Math.cos(.35), legs); }
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#c8d0ff', '#6a5a80', 1.6));
  const sun = spotKey('#ffd8a0', 5, V(x0 - 3.5, 4.5, -9), V(x0 + .3, 0, 0), .45, { near: 3, far: 25 }); Lg.add(sun); Lg.add(sun.target);
  const bm = beam(scene, [x0 - 2.2, 2.0, -4.0], [x0 + .2, .1, .4], { r0: 1.1, r1: 1.5, color: '#ffe2b0', strength: .1 });
  shadows(g);
  Object.assign(o, { L: Lg, extra: [bm], bg: null, fog: null, keyPos: V(x0 - 3.5, 4.5, -9) });
  return o;
}
// ---------------------------------------------------------------- BATH (x = 200)
function buildBath(scene) {
  const x0 = X.bath, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), painted(tileTex({ a: '#e8eef6', b: '#9ab8e0', motif: '#2f5aa8', rep: [6, 6] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const tl = painted(tileTex({ a: '#f2f6fa', b: '#c4e0e8', motif: '#3a8aa8', rep: [6, 4] }));
  P(g, 6, 3, 0, 1.5, -2.5, 0, tl); P(g, 6, 3, -3, 1.5, 0, Math.PI / 2, tl);
  B(g, 1.0, .2, .55, .6, .85, -2.2, flat('#f4f4f8')); Cy(g, .1, .12, .75, .6, .38, -2.2, flat('#f4f4f8'));
  P(g, .9, 1.1, .6, 1.75, -2.47, 0, flat('#b8d4ec'));   // the mirror: pale, not a light (it glared orange) B(g, 1.0, 1.2, .04, .6, 1.75, -2.49, flat('#e8b84a'));
  const lampB = B(g, .8, .08, .08, .6, 2.42, -2.4, new THREE.MeshBasicMaterial({ color: HDR(1.6, 1.45, 1.15) })); lampB.userData.noShadow = true;
  o.fines = [];
  for (let k = 0; k < 6; k++) { const c = popCard(scene, .42, .52, (c2, w, h) => { c2.fillStyle = D('#f6f0de'); c2.fillRect(0, 0, w, h); c2.fillStyle = D('#8a8098'); for (let i = 0; i < 8; i++) c2.fillRect(70, 120 + i * 60, w - 140, 16); stamp('FINE')(c2, w, h); }); o.fines.push(c); }
  o.chart = popCard(scene, 1.3, 1.0, (c, w, h) => { c.fillStyle = D('#f8f8fa'); c.fillRect(0, 0, w, h); c.strokeStyle = D('#2a1a2c'); c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); c.strokeStyle = D('#d8202a'); c.lineWidth = 30; c.lineJoin = 'round'; c.beginPath(); c.moveTo(80, 160); c.lineTo(300, 260); c.lineTo(460, 220); c.lineTo(700, 520); c.lineTo(920, 680); c.stroke(); c.fillStyle = D('#d8202a'); c.beginPath(); c.moveTo(960, 720); c.lineTo(860, 700); c.lineTo(930, 620); c.fill(); });
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#c8d8ff', '#7a7090', 1.5));
  const key = pointKey('#ffe0b0', 2.2, V(x0 + .4, 2.3, -1.2), 8, 1.2); Lg.add(key);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [], bg: null, fog: null, keyPos: V(x0 + .6, 2.35, -2.2) });
  return o;
}

// ---------------------------------------------------------------- CAST
export const LOOK = {
  tech: { hat: 'hardhat', glasses: true, cloth: '#2f58b4', pocket: true, buttons: '#e8b84a', hair: '#5a3a24', height: 1.72, headW: 270, headH: 254 },
  director: { cloth: '#8a8c98', trim: '#c8323a', hair: '#d0cad4', mustache: '#d0cad4', bodyW: 214, height: 1.7, headW: 286, headH: 262 },
  assistant: { cloth: '#5a8a6a', hair: '#3a2a24', height: 1.64 },
  expert1: { cloth: '#2e3048', trim: '#e8b84a', beard: '#6a5a50', beardLen: .5, height: 1.74 },
  expert2: { cloth: '#6a4a3a', trim: '#2f6ad8', mustache: '#3a2a24', hair: '#3a2a24', height: 1.68, headW: 262, headH: 246 },
  expert3: { cloth: '#3a4a6a', trim: '#d8323a', hair: '#cfc8d0', height: 1.7 },
  customer: { hat: 'nightcap', hatTrim: '#e88aa0', cloth: '#e8a0b8', clothDark: '#c87a98', collar: false, height: 1.62 },
};

// ---------------------------------------------------------------- CAMERA
function cameraPath() {
  const w = W;
  const K = (t, set, pos, look, fov = 48, more = {}) => ({ t, pos: [X[set] + pos[0], pos[1], pos[2]], look: [X[set] + look[0], look[1], look[2]], fov, creep: .28, ...more });
  const whip = { move: 'whip', dur: .3 };
  const keys = [
    // hook: the technician sets the fan before the belt -> the belt full of boxes -> $1,000,000 saved
    K(0, 'factory', [5.3, 1.45, 3.9], [3.45, 1.1, .7], 46, { creep: .18, drift: .015 }),
    K(w('conveyor', 1) - .1, 'factory', [1.6, 1.25, 1.2], [3.6, .95, -.1], 44, { ...whip }),
    K(w('saved') - .1, 'factory', [5.5, 2.6, 5.5], [2.0, 1.4, -.5], 54, { dur: .6, creep: .22 }),
    // scene 2: the director points at the exit, the assistant taps his temple
    K(T[2] + .1, 'factory', [.8, 1.6, 5.6], [3.1, 1.3, .9], 54, { ...whip, creep: .2 }),
    // scene 3: the line by day
    K(T[3] + .1, 'factory', [-11, 3.4, 4.5], [2, .9, -1], 56, { ...whip, creep: .15 }),
    // scene 4: the packing machine, the empty box
    K(T[4] + .1, 'factory', [-4.4, 1.8, 2.2], [-6, 1.15, 0], 46, { ...whip }),
    K(w('empty', 1) - .2, 'factory', [-5.2, 1.5, 1.2], [-6, 1.0, 0], 40, { dur: .5, creep: .32 }),
    // scene 5: the angry customer, fines, a falling chart
    K(T[5] + .1, 'bath', [.4, 1.5, 1.8], [-.2, 1.4, -1.2], 50, { ...whip }),
    K(w('supermarkets') - .1, 'bath', [.2, 1.6, 2.4], [-.2, 1.7, -1.2], 54, { dur: .5 }),
    // scene 6: the experts before the director's desk
    K(T[6] + .1, 'office', [1.2, 1.6, 2.2], [-.1, 1.3, -1.6], 50, { ...whip, creep: .2 }),
    // scene 7: the whiteboard, the million
    K(T[7] + .1, 'office', [.3, 1.7, 2.1], [2.6, 1.5, -.8], 50, { dur: .7 }),
    K(w('million', 2) - .3, 'office', [.6, 1.75, 1.3], [3.1, 1.6, -1.0], 48, { dur: .4, creep: .32 }),
    // scene 8: the loan at night; the technician grins with a $20 bill behind
    K(T[8] + .1, 'factory', [-.6, 1.6, 5.8], [-2.45, 1.25, 1.6], 50, { ...whip }),
    // scene 9: he plugs in the fan
    K(T[9] + .1, 'factory', [5.3, 1.45, 3.9], [3.45, 1.1, .7], 46, { ...whip, drift: .015 }),
    // scenes 10-11: heavy boxes roll past; the empty one flies into the bin
    K(T[10] + .1, 'factory', [1.8, 1.25, .9], [3.2, .98, -.2], 42, { ...whip }),
    K(T[11] - .1, 'factory', [4.4, 1.45, 1.0], [3.15, .8, -1.0], 52, { dur: .5, creep: .2 }),
    // scene 12: the handshake by day
    K(T[12], 'factory', [5.6, 1.6, 4.6], [2.75, 1.3, 1.2], 46, { ...whip, creep: .1 }),
  ];
  keys.sort((a, b) => a.t - b.t);
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(w('fired') + .05, .8); cp.kick(w('fines') + .05, .6); cp.kick(w('million', 2) + .02, .7); cp.kick(w('twenty') + .05, .5);
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  const end = ctx.words[ctx.words.length - 1].end;
  DUR = Math.ceil((end + 1.6) * FPS) / FPS;                       // scene 12 is the final second after the voice
  T = { 1: 0, 2: W('At'), 3: W('massive', 1) - .15, 4: W('Every'), 5: W('Angry'), 6: W('To'), 7: W('experts', 1) - .15, 8: W('factory', 3) - .15, 9: W('He', 2), 10: W('heavy') - .15, 11: W('while'), 12: end + .15 };
  const { scene } = ctx;
  await document.fonts.ready;
  sets.factory = buildFactory(scene); sets.office = buildOffice(scene); sets.bath = buildBath(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  dyn.armT = new Arm3D(scene, cast.tech);
  dyn.cam = cameraPath();
}

// ---------------------------------------------------------------- PER FRAME
const NAMES = Object.keys(X);
const vis = (s, on) => { const o = sets[s]; o.g.visible = on; o.L.visible = on; if (o.Lnight) o.Lnight.visible = false; (o.extra || []).forEach(e => e.visible = on); };
const GRADE = { factory: [1.0, .99, 1.02], office: [1.02, .99, .98], bath: [1.0, 1.0, 1.02] };
const FACE = { factory: [1, .99, .98], office: [1, .99, .97], bath: [1, 1, 1] };
const DAY = '#e6e1f4', NIGHT = '#c9c5ee';
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), SC = new THREE.Vector3(1, 1, 1);
export function frame(t, ctx) {
  const { cam, scene, env } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const x = cam.position.x;
  const where = NAMES.slice().reverse().find(n => x >= X[n] - 40) || 'factory';
  for (const s of NAMES) vis(s, s === where);
  const sec = (() => { let k = 1; for (let i = 1; i <= 12; i++) if (t >= T[i] - .05) k = i; return k; })();   // the whip into a scene peaks at T - .05: switch the cast there
  const o = sets[where];
  const night = where === 'factory' && (sec <= 2 || (sec >= 8 && sec <= 11));
  if (where === 'factory') { o.Lday.visible = !night; o.Lnight.visible = night; o.windows.forEach(w2 => w2.material.color.copy(night ? HDR(.45, .55, 1.15) : HDR(1.3, 1.35, 1.55))); o.lamps.forEach(l => l.material.color.copy(night ? HDR(2.8, 2.0, 1.0) : HDR(1.0, .95, .85))); }
  scene.background = (night ? o.bgNight : o.bg) || new THREE.Color(D('#1e1a30'));
  scene.fog = o.fog;
  const A = (w, n) => W(w, n) - 2 / FPS;
  const bl = (seed, ...swaps) => blinkAt(t, seed, swaps, FPS);
  const tint = FACE[where].map((v, i) => v / GRADE[where][i]);
  for (const c of Object.values(cast)) c.hide();
  dyn.armT.hide(); sets.factory.boxes.visible = where === 'factory'; sets.factory.million.visible = false;
  const show = (name, lx, ly, lz, p, from, isDir) => { const c = cast[name]; c.show(); c.place(X[where] + lx, ly, lz, cam, tint); c.draw(p); if (from) c.castFrom(from, isDir); return c; };
  const focusOn = (p, coc = 5, range = 2.5) => ({ focus: cam.position.distanceTo(p), coc, range });
  let look;
  if (where === 'factory') {
    const f = o, sh = night ? { lit: 1, shade: NIGHT, rim: { color: '#ffc880', a: .38 } } : { lit: 1, shade: DAY, rim: { color: '#ffd8a0', a: .25 } };
    const from = night ? f.keyNight : f.sunDir, isDir = !night;
    // the fan: placed in the hook, switched on in scene 9 and after
    const fanOn = sec >= 9 || (sec <= 2 && t > W('household') + .3);
    f.blades.rotation.z = fanOn ? t * 28 : 0;
    f.wind.forEach((r, i) => { r.material.uniforms.uT.value = t * 2.2; r.material.uniforms.uOn.value = sec >= 9 && sec <= 11 ? 1 : 0; });
    const place = sec <= 1 ? ramp(t, 0, W('fan', 1)) : 1;
    f.fan.position.set(3, .12 * (1 - place), 1.05);
    // boxes run along the belt; in scenes 9-12 every empty box is blown off into the bin
    const moving = sec !== 4;
    f.beltTex.offset.x = -t * .6 / 26 * 30;
    const v = .6, sp = .55, Lb = f.N * sp, blowStart = 2.75, blowLen = .7;
    for (let k = 0; k < f.N; k++) {
      const s = ((k * sp + t * v) % Lb) - Lb / 2, empty = k % 5 === 2;
      let px = s, py = .955 + BOX[1] / 2, pz = 0, rx = 0, rz = 0, show2 = Math.abs(s) < 12.8;
      if (empty && fanOn && s > blowStart) {
        const u = Math.min(1, (s - blowStart) / blowLen);
        px = blowStart + .25 * u; pz = -1.25 * S(u); py = .955 + BOX[1] / 2 + Math.sin(u * Math.PI) * .35 - u * .25; rx = u * 5; rz = u * 2;
        if (u >= 1) show2 = false;
      }
      if (sec === 4 && Math.abs(s + 6) < .3) show2 = false;                      // the cut-away box stands there instead
      EU.set(rx, 0, rz); Q.setFromEuler(EU); M4.compose(V(X.factory + px, py, pz), Q, show2 ? SC : V(0, 0, 0)); f.boxes.setMatrixAt(k, M4);
    }
    f.boxes.instanceMatrix.needsUpdate = true; f.boxes.visible = true;
    const fu = sec === 11 ? lin(t, A('lightweight'), A('bin') + .2) : -1; f.fly.visible = fu >= 0;
    if (fu >= 0) { const u = S(fu); f.fly.position.set(X.factory + 2.85 + .3 * u, .955 + BOX[1] / 2 + Math.sin(u * Math.PI) * .45 - u * .2, -1.25 * u); f.fly.rotation.set(u * 4, 0, u * 1.5); }
    // the packing machine's press and the cut-away empty box (scene 4)
    const pr = (t * 1.2) % 1; f.press.position.y = -.25 * Math.sin(pr * Math.PI) ** 2;
    f.cut.visible = sec === 4; f.lid.rotation.x = -1.4 * (1 - ramp(t, W('sealed') - .2, W('sealed') + .4));
    f.machLamp.material.color.copy(sec === 4 && t > A('glitched') && t < A('glitched') + 1.2 && Math.floor(t * 6) % 2 ? HDR(2.6, .4, .3) : HDR(.6, 2.2, .7));
    // the million (hook)
    const mk = t - (A('saved') + .1); f.million.visible = sec === 1 && mk > 0;
    if (f.million.visible) { f.million.position.set(X.factory + 2.4, 2.4, -.8); f.million.lookAt(cam.position); f.million.scale.setScalar(.2 + .8 * backOut(mk / .25)); }
    if (sec <= 1 || sec === 9) {
      // the technician with the fan: his 3D hand on the fan's neck while he sets it down / switches it on
      const hand = f.fan.localToWorld(V(-.02, 1.0, -.1));
      const holding = sec <= 1 ? t < W('fan', 1) + .25 : t < W('pointed') + .2;
      const c = show('tech', 3.9, 0, .95, { expr: sec === 9 ? (t > A('pointed') ? 'proud' : 'focused') : (t > A('saved') ? 'smug' : 'focused'), look: -.5, lookY: holding ? .6 : 0, gazeY: holding ? 1 : 0, blink: bl(1, A('saved'), A('pointed')),
        noArmL: holding, armL: [16, 10], armR: sec === 9 && t > A('pointed') ? [120, 20] : [16, 10], ...sh }, from, isDir);
      if (holding) dyn.armT.set(-1, hand, { sag: .05, tint });
    }
    if (sec === 2) {
      show('tech', 3.9, 0, .95, { expr: 'worried', look: -.6, sweat: 1, blink: bl(1, A('fired')), ...sh }, from, isDir);
      const yell = t > A('fired') - .3;
      show('director', 2.3, 0, 1.3, { expr: 'angry', look: .5, mouth: yell ? .3 + .7 * Math.abs(Math.sin(t * 14)) : 0, blink: bl(2, A('fired') - .3), armR: yell ? [110, -10] : [40, 60], ...sh }, from, isDir);
      show('assistant', 1.6, 0, .9, { expr: 'smug', look: .5, blink: bl(3, A('lost')), armR: t > A('lost') - .2 ? [150, 118 + Math.sin(t * 16) * 12] : [16, 10], ...sh }, from, isDir);
    }
    if (sec === 3) show('tech', -2.0, 0, 1.0, { expr: 'neutral', look: .3, blink: bl(1), ...sh }, from, isDir);
    if (sec === 8) {
      const signK = ramp(t, A('loan') - .2, A('loan') + .4);
      show('director', -2.7, 0, 2.2, { expr: 'worried', look: .2, lookY: .7, gazeY: 1, blink: bl(2, A('until')), armR: [lerpN(40, 70, signK), 70], propR: 'pen', ...sh }, from, isDir);
      show('tech', -1.9, 0, .6, { expr: t > A('until') ? 'smug' : 'neutral', look: -.5, blink: bl(1, A('until')), armR: t > A('twenty') - .2 ? [100, 30] : [16, 10], propR: t > A('twenty') - .2 ? 'bill' : undefined, ...sh }, from, isDir);
    }
    if (sec === 10 || sec === 11) show('tech', 4.2, 0, 1.4, { expr: 'smug', look: -.6, blink: bl(1), armL: [40, 120], armR: [40, 120], ...sh }, from, isDir);
    if (sec === 12) {
      const shake = Math.sin(t * 10) * 8;
      show('tech', 3.4, 0, 1.25, { expr: 'proud', look: -.4, blink: bl(1, T[12]), armL: [40, 120], armR: [70, 20 + shake], ...sh }, from, isDir);
      show('director', 2.1, 0, 1.15, { expr: 'laugh', look: .5, mouth: .5, blink: bl(2, T[12]), armR: [70, 20 - shake], armL: [16, 10], ...sh }, from, isDir);
    }
    const sub = sec === 4 ? V(X.factory - 6, 1.0, 0) : sec === 3 ? V(X.factory, 1, 0) : sec === 8 ? V(X.factory - 2.4, 1.2, 2.1) : V(X.factory + 3, 1.05, .6);
    look = { ...focusOn(sub, sec === 3 ? 0 : 5, sec === 4 ? .8 : 2.5), sat: 1.18, lift: night ? [.09, .09, .18] : [.1, .095, .16], bloom: .85, vignette: night ? .26 : .18 };
  } else if (where === 'office') {
    const sh = { lit: -1, shade: DAY, rim: { color: '#ffd8a0', a: .3 } }, kp = o.keyPos;
    drawBoard(o.board, sec >= 7 ? ramp(t, A('million', 2) - .2, A('million', 2) + .3) : 0);
    show('director', -.1, 0, -3.0, { expr: sec >= 7 ? (t > A('million', 2) ? 'surprised' : 'focused') : 'neutral', look: sec >= 7 ? .7 : .1, blink: bl(2, A('million', 2)), sweat: sec >= 7 && t > A('million', 2) ? 1 : 0, ...sh }, kp);
    [['expert1', -.9, -1.2], ['expert2', 0, -1.0], ['expert3', .9, -1.3]].forEach(([n, px, pz], i) => {
      const pitch = sec >= 7 && i === 0;
      if (sec >= 7 && !pitch) return;
      show(n, pitch ? 1.3 : px, 0, pitch ? -1.4 : pz, { expr: pitch ? 'smug' : 'proud', look: sec >= 7 ? .7 : -.3, blink: bl(10 + i, T[7]), armR: pitch ? [120, 10] : [24, 20], propR: pitch ? 'pointer' : 'bag', propL: i === 1 ? 'scroll' : undefined, armL: i === 1 ? [40, 50] : [16, 10], ...sh }, kp);
    });
    look = { ...focusOn(sec >= 7 ? o.boardPos : V(X.office, 1.4, -1.6), 3, 3), sat: 1.15, lift: [.1, .09, .16], bloom: .8, vignette: .22 };
  } else {
    const sh = { lit: 1, shade: DAY, rim: { color: '#ffe0b0', a: .3 } };
    const shake = Math.sin(t * 18) * 20;
    show('customer', -.2, 0, -1.2, { expr: 'angry', look: .3, mouth: .4 + .5 * Math.abs(Math.sin(t * 9)), blink: bl(5), armR: [120 + shake, 40], propR: 'tbox', armL: [60, 40], sweat: 0, ...sh }, o.keyPos);
    const fk = t - A('fines');
    o.fines.forEach((c, i) => { const k2 = fk - i * .12; c.visible = k2 > 0; if (c.visible) { c.position.set(X.bath + [-1.25, 1.0, -1.0, 1.25, -1.35, .9][i], 2.8 - k2 * 1.1 % 3, -.3 + (i % 2) * .4); c.rotation.set(0, 0, Math.sin(t * 3 + i) * .4); } });
    const ck = t - A('reputation'); o.chart.visible = ck > 0;
    if (o.chart.visible) { o.chart.position.set(X.bath + .9, 1.9, -1.0); o.chart.lookAt(cam.position); o.chart.scale.setScalar(.2 + .8 * backOut(ck / .25)); }
    look = { ...focusOn(V(X.bath - .2, 1.4, -1.2), 4, 2.5), sat: 1.18, lift: [.1, .095, .16], bloom: .7, vignette: .2 };
  }
  look.tint = GRADE[where];
  look.blur = cp.moving > .15 ? 16 : 0;
  return look;
}
