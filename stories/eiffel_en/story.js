// [EN] Эйфелева башня на продажу — a ~70 s Short in the egg-head style (ElevenLabs voice "Lev Lavrin").
// Story (true): Paris 1925. Victor Lustig read that the Eiffel Tower was rusting and costly to repair, posed as a ministry
// official, invited scrap dealers to a grand hotel and "sold" the tower. The buyer, André Poisson, grew suspicious, so Lustig
// asked him for a bribe: a crooked official must be a real one. Poisson paid, was too ashamed to go to the police; Lustig fled
// to Vienna, came back a month later to do it again, was reported and escaped to America.
// Sets (far apart in x): PARIS 0 (the square, the tower; sunset, night at the end) · NEWS 100 (the newspaper) · OFFICE 200
// (forged letters, a desk lamp) · HOTEL 300 (chandelier, damask, the tower in the window) · STATION 400 (night train, steam)
// · SCRAP 500 (Poisson's yard) · MARKET 600 (the analogy) · DOCK 700 (the ship to America)
import * as THREE from 'three';
import { woodTex, stoneTex, painted, flat, rng, D, shade } from '/engine/src/paint.js';
import { Toon, Arm3D, flap, blinkAt, PLUM } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, beam, glow, addBlend } from '/engine/src/fx.js';
import { V, HDR, shadows, canvasTex, orb, dirLight, spotKey, pointKey, B, P, Cy, flame, signMat, wallpaper, nightSky, daySky } from '/engine/src/kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const NAME = 'eiffel_en';
export const FPS = 30;
export let DUR = 72;
export const CUES = [];
export const CAPTION = { family: 'CapFont', url: '/engine/fonts/Montserrat-Black.ttf' };

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerpN = (a, b, k) => a + (b - a) * k;
const backOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
const X = { paris: 0, news: 100, office: 200, hotel: 300, station: 400, scrap: 500, market: 600, dock: 700 };
let C, W, T = {};
const cast = {}, sets = {}, dyn = {}, smokes = {};
function wordTimes(words) {
  const norm = s => s.toLocaleLowerCase('ru-RU').replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w + ' ' + n); };
}
// a drawn card that pops in (the "SOLD" stamp of the hook)
function popCard(scene, w, h, draw) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(1024, Math.round(1024 * h / w), draw), transparent: true, depthWrite: false }));
  m.layers.set(1); m.renderOrder = 20; m.visible = false; scene.add(m); return m;
}

// ---------------------------------------------------------------- the Eiffel tower (a lattice of thin members, ~60 m)
function eiffel(scale = 1, mat) {
  const geos = [], Hh = 60, half = y => 12.5 * Math.exp(-y / 13) + .7 - y * .004;
  const bar = (a, b, r) => { const len = a.distanceTo(b); const g = new THREE.CylinderGeometry(r, r, len, 5); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z); geos.push(g); };
  const corner = (y, sx, sz, inset = 0) => { const h = half(y) - inset; return V(sx * h, y, sz * h); };
  const C4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const lv = [0, 4, 8, 11, 15, 19, 23, 28, 33, 38, 44, 50, 56];
  for (const [sx, sz] of C4) for (const ins of [0, 2.2]) for (let i = 0; i < lv.length - 1; i++) { const ia = ins * Math.max(0, 1 - lv[i] / 12), ib = ins * Math.max(0, 1 - lv[i + 1] / 12); bar(corner(lv[i], sx, sz, ia), corner(lv[i + 1], sx, sz, ib), .22 - i * .012); }
  for (let i = 0; i < lv.length; i++) for (let k = 0; k < 4; k++) { const [ax, az] = C4[k], [bx, bz] = C4[(k + 1) % 4]; bar(corner(lv[i], ax, az), corner(lv[i], bx, bz), .1); }
  for (let i = 0; i < lv.length - 1; i++) for (let k = 0; k < 4; k++) { const [ax, az] = C4[k], [bx, bz] = C4[(k + 1) % 4]; bar(corner(lv[i], ax, az), corner(lv[i + 1], bx, bz), .07); bar(corner(lv[i], bx, bz), corner(lv[i + 1], ax, az), .07); }
  // the base arches between the legs
  for (let k = 0; k < 4; k++) { const [ax, az] = C4[k], [bx, bz] = C4[(k + 1) % 4]; let prev = null; for (let j = 0; j <= 16; j++) { const u = j / 16, p = corner(0, ax, az).lerp(corner(0, bx, bz), u); const y = 1 + Math.sin(u * Math.PI) * 8.5; const q = corner(y, ax, az, 1.4).lerp(corner(y, bx, bz, 1.4), u); q.y = y; if (prev) bar(prev, q, .16); prev = q; } }
  const out = new THREE.Group();
  const latt = new THREE.Mesh(mergeGeometries(geos), mat); out.add(latt);
  for (const [y, w] of [[11, 2 * half(11) + 2.5], [23, 2 * half(23) + 1.6], [56, 2 * half(56) + .8]]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, w), mat); pl.position.y = y; out.add(pl); }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.0, 3, 8), mat); top.position.y = 58.5; out.add(top);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 5, 6), mat); ant.position.y = 62.5; out.add(ant);
  out.scale.setScalar(scale); return out;
}

// ---------------------------------------------------------------- PARIS (x = 0)
function buildParis(scene) {
  const x0 = X.paris, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), painted(stoneTex({ base: '#b8a88a', bw: 64, bh: 64, rep: [14, 7] }))); ground.rotation.x = -Math.PI / 2; ground.position.z = 5; g.add(ground);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 50), flat('#3a6ab0')); water.rotation.x = -Math.PI / 2; water.position.set(0, -2, -35); g.add(water);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), painted(canvasTex(512, 512, (c, w) => { c.fillStyle = '#7aa85a'; c.fillRect(0, 0, w, w); const r = rng(3); for (let i = 0; i < 300; i++) { c.fillStyle = ['#5a8a4a', '#8ab86a', '#4a7a40'][i % 3]; c.beginPath(); c.arc(r() * w, r() * w, 6 + r() * 14, 0, 6.29); c.fill(); } }, [20, 15])));
  far.rotation.x = -Math.PI / 2; far.position.set(0, -.5, -160); g.add(far);
  // the parapet along the river, lamp posts on it
  const st = painted(stoneTex({ base: '#d8c8a8', bw: 160, bh: 64, rep: [10, 1] }));
  B(g, 60, 1.0, .5, 0, .5, -6, st); B(g, 60, .14, .7, 0, 1.07, -6, flat('#c8b898'));
  const iron = flat('#2a3040');
  o.lamps = [];
  for (const lx of [-9, -1.6, 6]) { Cy(g, .07, .1, 3.6, lx, 2.9, -6, iron); const lg = B(g, .3, .42, .3, lx, 4.9, -6, new THREE.MeshBasicMaterial({ color: HDR(1.0, .9, .7) })); lg.userData.noShadow = true; o.lamps.push(lg); }
  // a bench, a Morris column with posters, trees, facades on both sides
  const bm = painted(woodTex({ base: '#3f7a5a', rep: [1, .3] }));
  B(g, 1.8, .08, .5, 1.4, .48, -3.6, bm); B(g, 1.8, .45, .07, 1.4, .82, -3.86, bm); for (const dx of [-.8, .8]) B(g, .08, .48, .45, 1.4 + dx, .24, -3.6, iron);
  const col = Cy(g, .7, .7, 3.4, -3.2, 1.7, -4.2, painted(canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#2f6a4a'; c.fillRect(0, 0, w, h);
    const ps = [['#e8c84a', 'CIRQUE'], ['#d8503a', 'OPÉRA'], ['#5a8ad8', 'CABARET'], ['#f2e6c8', 'EXPO 1925']]; ps.forEach(([b, s], i) => { c.fillStyle = b; c.fillRect(20 + i * 250, 60, 220, 380); c.fillStyle = '#2a1a2c'; c.font = '900 44px "CapFont", sans-serif'; c.textAlign = 'center'; c.fillText(s, 130 + i * 250, 260); }); }), 24));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.85, .7, 24), flat('#2f6a4a')); cap.position.set(-3.2, 3.75, -4.2); g.add(cap);
  for (const [tx, tz] of [[-8, -4.5], [8.5, -4.6], [11.5, -4.2]]) { Cy(g, .15, .2, 2.4, tx, 1.2, tz, flat('#6a4a3a')); const cr = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), flat('#4f9a4a')); cr.scale.y = .85; cr.position.set(tx, 3.4, tz); g.add(cr); }
  const fac = painted(canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#efe2c6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = 40 + i * 165, y = 70 + j * 160; c.fillStyle = '#3a4a7a'; c.fillRect(x, y, 90, 110); c.strokeStyle = '#8a7a5a'; c.lineWidth = 8; c.strokeRect(x - 6, y - 6, 102, 122); c.fillStyle = '#2a2a3a'; c.fillRect(x - 10, y + 104, 110, 10); } c.fillStyle = '#4a5a7a'; c.fillRect(0, 0, w, 40); }, [1, 1]));
  for (const s of [-1, 1]) { const f = B(g, 4, 20, 28, s * 15, 10, 4, fac); f.material = [fac, fac, flat('#5a6a8a'), fac, fac, fac]; }
  // the tower beyond the river
  const towerM = new THREE.MeshLambertMaterial({ color: '#9a6440' });
  const tw = eiffel(1, towerM); tw.position.set(0, -2, -85); g.add(tw); o.tower = tw; o.towerM = towerM;
  o.towerLights = []; const lm = new THREE.MeshBasicMaterial({ color: HDR(2.6, 1.9, .9) });
  for (let i = 0; i < 70; i++) { const y = (i / 70) ** 1.25 * 58, h = 12.5 * Math.exp(-y / 13) + .7 - y * .004, k = i % 4, sx = k < 2 ? 1 : -1, sz = k % 3 ? 1 : -1; const s = new THREE.Mesh(new THREE.SphereGeometry(.35, 6, 4), lm); s.position.set(sx * h, y - 2, -85 + sz * h); s.layers.set(1); g.add(s); o.towerLights.push(s); }
  // "SOLD" stamp over the tower (the hook)
  o.sold = popCard(scene, 3.2, 1.3, (c, w, h) => { c.translate(w / 2, h / 2); c.rotate(-.12); c.strokeStyle = '#d8202a'; c.lineWidth = 34; c.strokeRect(-w * .44, -h * .36, w * .88, h * .72); c.fillStyle = '#d8202a'; c.font = `900 ${h * .42}px "CapFont", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SOLD', 0, 6); });
  // light: a low sunset behind the tower (warm) against blue facades and water; at the end, night
  const Lday = new THREE.Group(); scene.add(Lday);
  Lday.add(new THREE.HemisphereLight('#a8b8ff', '#6a5a80', 1.5));
  const sunDir = V(.25, -.32, .92).normalize();
  const sun = dirLight('#ffc888', 3.4, V(x0 + 1, 0, -3), sunDir, 12); Lday.add(sun); Lday.add(sun.target);
  const sp = V(x0, 0, -40).addScaledVector(sunDir, -320); sp.y = Math.max(20, sp.y);
  const disc = orb(scene, sp, HDR(3.2, 2.4, 1.5), 26), halo = orb(scene, sp, HDR(1, .6, .35), 120); halo.material.opacity = .5; addBlend(halo.material);
  const Lnight = new THREE.Group(); scene.add(Lnight);
  Lnight.add(new THREE.HemisphereLight('#4a5ac8', '#221c48', 1.2));
  const ml = dirLight('#9fb4ff', .9, V(x0, 0, -3), V(-.3, -.6, .7).normalize(), 12); Lnight.add(ml); Lnight.add(ml.target);
  for (const lx of [-9, -1.6, 6]) { const p = new THREE.PointLight('#ffb466', 5, 9, 1.3); p.position.set(x0 + lx, 4.8, -5.7); Lnight.add(p); }
  const sky = canvasTex(2048, 1024, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, D('#3a5ab8')); gr.addColorStop(.7, D('#e89aa0')); gr.addColorStop(1, D('#ffd49a')); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 16; i++) { const x = r() * w, y = h * (.25 + r() * .18), s2 = 40 + r() * 70; c.fillStyle = D('#f8b8a8'); for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + k * s2 * .5, y - Math.sin(k) * s2 * .25, s2 * .5, s2 * .22, 0, 0, 6.29); c.fill(); } } });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  shadows(g); tw.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
  Object.assign(o, { L: Lday, Lnight, extra: [disc, halo], sunExtra: [disc, halo], bg: sky, bgNight: nightSky({ roofs: true }), fog: new THREE.Fog(D('#e8b8a8'), 60, 260), fogNight: new THREE.Fog(D('#2a2a5a'), 60, 240), sunDir });
  return o;
}
// ---------------------------------------------------------------- NEWS (x = 100): the newspaper on a café table
function buildNews(scene) {
  const x0 = X.news, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, .06, 40), flat('#e8e2d8')); table.position.y = .75; g.add(table);
  Cy(g, .05, .08, .75, 0, .375, 0, flat('#2a2838'));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), painted(stoneTex({ base: '#a8987a', bw: 64, bh: 64, rep: [3, 3] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const paper = canvasTex(1400, 1000, (c, w, h) => {
    c.fillStyle = D('#efe8d6'); c.fillRect(0, 0, w, h); c.fillStyle = D('#2a1a2c'); c.textAlign = 'center';
    c.font = '900 92px "CapFont", sans-serif'; c.fillText('PARIS HERALD', w / 2, 110); c.fillRect(40, 140, w - 80, 8); c.font = '700 34px sans-serif'; c.fillText('1925', w / 2, 190);
    c.fillStyle = D('#c8202a'); c.font = '900 70px "CapFont", sans-serif'; c.fillText('TOWER RUSTING!', w / 2 + 150, 300);
    c.fillStyle = D('#2a1a2c'); c.font = '900 46px "CapFont", sans-serif'; c.fillText('REPAIRS WILL COST', w / 2 + 150, 390); c.fillText('MILLIONS', w / 2 + 150, 450);
    c.strokeStyle = D('#8a5a3a'); c.lineWidth = 10; c.beginPath(); c.moveTo(120, 760); c.quadraticCurveTo(250, 500, 260, 250); c.quadraticCurveTo(270, 500, 400, 760); c.moveTo(165, 640); c.lineTo(355, 640); c.moveTo(210, 480); c.lineTo(310, 480); c.stroke();
    c.fillStyle = D('#b8a68a'); for (let k = 0; k < 9; k++) { c.fillRect(520, 520 + k * 48, 360, 16); c.fillRect(920, 520 + k * 48, 400, 16); }
    c.strokeStyle = D('#c8202a'); c.lineWidth = 12; c.beginPath(); c.ellipse(w / 2 + 150, 285, 330, 75, 0, 0, 6.29); c.stroke();
  });
  const np = new THREE.Mesh(new THREE.PlaneGeometry(1.12, .8), new THREE.MeshLambertMaterial({ map: paper })); np.rotation.x = -Math.PI / 2; np.rotation.z = .08; np.position.set(0, .785, 0); g.add(np);
  const cup = Cy(g, .05, .04, .08, .48, .82, .22, flat('#f4f0ea')); const cof = new THREE.Mesh(new THREE.CircleGeometry(.045, 16), flat('#5a3020')); cof.rotation.x = -Math.PI / 2; cof.position.set(.48, .861, .22); g.add(cof);
  const sau = Cy(g, .09, .09, .012, .48, .785, .22, flat('#f4f0ea'));
  const cr = new THREE.Mesh(new THREE.TorusGeometry(.06, .03, 8, 16, Math.PI), flat('#e0a050')); cr.rotation.x = -Math.PI / 2; cr.position.set(-.5, .8, .3); g.add(cr);
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#b8c4ff', '#7a6a90', 1.5));
  const sunDir = V(.4, -.6, .7).normalize(); const sun = dirLight('#ffc888', 3.2, V(x0, .8, 0), sunDir, 2.5); Lg.add(sun); Lg.add(sun.target);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [], bg: null, fog: null, sunDir, paper: V(x0, .79, 0) });
  return o;
}
// ---------------------------------------------------------------- OFFICE (x = 200): forged letters, a typewriter, a desk lamp
function buildOffice(scene) {
  const x0 = X.office, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), painted(woodTex({ base: '#7a4a2a', rep: [1.2, 1.2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wp = painted(wallpaper({ base: '#2f5a5a', stripe: '#2a5050', dot: '#e8b84a', rep: [3, 1.5] }));
  P(g, 6, 3.2, 0, 1.6, -2.4, 0, wp); P(g, 6, 3.2, -3, 1.6, 0, Math.PI / 2, wp);
  const dw = painted(woodTex({ base: '#6a3a22', rep: [1, 1] }));
  B(g, 1.8, .07, .9, 0, .78, -1.2, dw); B(g, 1.7, .74, .8, 0, .37, -1.2, dw);
  const tm = flat('#2a2838'); B(g, .42, .12, .32, .1, .88, -1.05, tm); B(g, .38, .16, .06, .1, .99, -1.2, tm); B(g, .46, .05, .05, .1, 1.05, -1.18, flat('#b8bcc8'));
  for (let k = 0; k < 4; k++) for (let j = 0; j < 9; j++) Cy(g, .014, .014, .015, -.07 + j * .042, .95 + k * .006, -.95 - k * .04, flat('#e8e4dc'), 8);
  o.sheet = B(g, .24, .32, .005, .1, 1.12, -1.22, flat('#f6f0de'));
  // the forged letters with the ministry heading and a seal
  const letter = new THREE.MeshLambertMaterial({ map: canvasTex(600, 800, (c, w, h) => { c.fillStyle = D('#f6f0de'); c.fillRect(0, 0, w, h); c.fillStyle = D('#1e3a6a'); c.textAlign = 'center'; c.font = '900 40px "CapFont", sans-serif'; c.fillText('MINISTRY OF', w / 2, 90); c.fillText('POSTS & TELEGRAPHS', w / 2, 140); c.fillRect(60, 165, w - 120, 6); c.font = '900 34px "CapFont", sans-serif'; c.fillStyle = D('#c8202a'); c.fillText('TOP SECRET', w / 2, 230); c.fillStyle = D('#8a8098'); for (let k = 0; k < 10; k++) c.fillRect(70, 280 + k * 36, w - 140 - (k % 3) * 60, 12); c.strokeStyle = D('#c8202a'); c.lineWidth = 10; c.beginPath(); c.arc(w - 150, h - 130, 70, 0, 6.29); c.stroke(); c.font = '900 26px "CapFont", sans-serif'; c.fillStyle = D('#c8202a'); c.fillText('SEAL', w - 150, h - 122); }) });
  o.letters = [];
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.21, .28), letter); l.rotation.x = -Math.PI / 2; l.rotation.z = -.5 + k * .25; l.position.set(-.5 + k * .09, .816 + k * .002, -1.0 + Math.sin(k) * .06); g.add(l); o.letters.push(l); }
  const stamp = Cy(g, .035, .04, .05, .55, .84, -.95, flat('#c8202a')); Cy(g, .015, .02, .09, .55, .91, -.95, flat('#5a3020'));
  // the desk lamp (key): a green shade over a bright bulb
  Cy(g, .07, .09, .04, -.6, .835, -1.4, flat('#d8a03c')); Cy(g, .015, .015, .35, -.6, 1.0, -1.4, flat('#d8a03c'));
  const shade2 = new THREE.Mesh(new THREE.CylinderGeometry(.08, .2, .12, 20, 1, true), flat('#2f8a5a', { side: THREE.DoubleSide })); shade2.position.set(-.6, 1.2, -1.32); g.add(shade2);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: HDR(2.0, 1.7, 1.0) })); bulb.position.set(-.6, 1.15, -1.32); bulb.userData.noShadow = true; g.add(bulb);
  // a framed map of Paris with the tower circled in red
  P(g, 1.4, 1.0, .6, 2.0, -2.37, 0, new THREE.MeshLambertMaterial({ map: canvasTex(700, 500, (c, w, h) => { c.fillStyle = D('#f2e6c8'); c.fillRect(0, 0, w, h); c.strokeStyle = D('#7aa8d8'); c.lineWidth = 26; c.beginPath(); c.moveTo(0, 300); c.bezierCurveTo(200, 200, 400, 420, w, 260); c.stroke(); c.strokeStyle = D('#b8a68a'); c.lineWidth = 4; for (let k = 0; k < 14; k++) { c.beginPath(); c.moveTo(k * 55, 0); c.lineTo(k * 55 + 80, h); c.stroke(); } c.strokeStyle = D('#c8202a'); c.lineWidth = 10; c.beginPath(); c.arc(300, 260, 45, 0, 6.29); c.stroke(); c.fillStyle = D('#8a5a3a'); c.beginPath(); c.moveTo(285, 280); c.lineTo(300, 225); c.lineTo(315, 280); c.fill(); }) }));
  B(g, 1.5, 1.1, .04, .6, 2.0, -2.39, flat('#8a5a2a'));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#6a7ad8', '#3a2c58', 1.15));
  const key = pointKey('#ffd090', 3.5, V(x0 - .6, 1.45, -1.25), 8, 1.2); Lg.add(key);   // weaker and higher: at 6 the desk under the shade burnt out to white
  const gl = glow(scene, [x0 - .6, 1.15, -1.3], '#ffd090', .3, .3);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [gl], bg: null, fog: null, keyPos: V(x0 - .6, 1.12, -1.25) });
  return o;
}
// ---------------------------------------------------------------- HOTEL (x = 300)
function buildHotel(scene) {
  const x0 = X.hotel, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 9), painted(canvasTex(512, 512, (c, w) => { c.fillStyle = '#8a2a3a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#e8b84a'; c.lineWidth = 10; c.strokeRect(30, 30, w - 60, w - 60); c.fillStyle = '#2a3a7a'; c.beginPath(); c.moveTo(w / 2, 90); c.lineTo(w - 90, w / 2); c.lineTo(w / 2, w - 90); c.lineTo(90, w / 2); c.closePath(); c.fill(); c.strokeStyle = '#e8b84a'; c.lineWidth = 6; c.stroke(); }, [3, 3]))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const dam = painted(wallpaper({ base: '#9a2a3e', stripe: '#8a2236', dot: '#f0c860', rep: [4, 1.8] }));
  P(g, 10, 4, 0, 2, -4.5, 0, dam); P(g, 9, 4, -5, 2, 0, Math.PI / 2, dam); P(g, 9, 4, 5, 2, 0, -Math.PI / 2, dam);
  const gold = flat('#e8b84a'); for (const [w, x, z, ry] of [[10, 0, -4.44, 0], [9, -4.94, 0, Math.PI / 2], [9, 4.94, 0, Math.PI / 2]]) { for (const y of [1.0, 3.6]) { const b = B(g, w, .08, .1, x, y, z, gold); b.rotation.y = ry; } }
  const panel = painted(canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#f2e6d0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c89a4a'; c.lineWidth = 8; for (let x = 0; x < w; x += 128) c.strokeRect(x + 14, 20, 100, h - 40); }, [5, 1]));
  for (const [x, z, ry, w] of [[0, -4.44, 0, 10], [-4.94, 0, Math.PI / 2, 9], [4.94, 0, -Math.PI / 2, 9]]) { const p = P(g, w, .96, x, .48, z, ry, panel); p.translateZ(.03); }
  // a tall window with the night city and the lit tower in it
  const view = new THREE.MeshBasicMaterial({ map: canvasTex(800, 1000, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, D('#141a4a')); gr.addColorStop(.75, D('#4a3a8a')); gr.addColorStop(1, D('#2a2050')); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(2); c.fillStyle = D('#ffffff', .7); for (let i = 0; i < 90; i++) c.fillRect(r() * w, r() * h * .6, 2, 2); c.fillStyle = D('#1a1838'); c.fillRect(0, h * .8, w, h * .2); c.fillStyle = D('#ffcf7a'); for (let i = 0; i < 120; i++) c.fillRect(r() * w, h * .8 + r() * h * .18, 4, 5); c.strokeStyle = D('#ffc060'); c.lineWidth = 8; c.beginPath(); c.moveTo(w * .3, h * .82); c.quadraticCurveTo(w * .47, h * .5, w * .5, h * .18); c.quadraticCurveTo(w * .53, h * .5, w * .7, h * .82); c.moveTo(w * .36, h * .7); c.lineTo(w * .64, h * .7); c.moveTo(w * .42, h * .52); c.lineTo(w * .58, h * .52); c.stroke(); }), color: HDR(1.25, 1.25, 1.25) });
  P(g, 1.8, 2.6, -1.6, 2.1, -4.55, 0, view);
  for (const dx of [-.9, 0, .9]) B(g, .08, 2.7, .08, -1.6 + dx, 2.1, -4.42, gold); for (const y of [.8, 2.1, 3.4]) B(g, 1.9, .08, .08, -1.6, y, -4.42, gold);
  for (const s of [-1, 1]) { const cu = B(g, .5, 3.2, .08, -1.6 + s * 1.2, 2.0, -4.36, flat('#c8323a')); }
  // the long table with a green cloth, chairs; the easel with the tower drawn and crossed out
  B(g, 3.6, .08, 1.3, 0, .78, -.6, flat('#2f7a4a')); B(g, 3.5, .72, 1.2, 0, .36, -.6, painted(woodTex({ base: '#5a3020', rep: [1, 1] })));
  for (let k = 0; k < 4; k++) { B(g, .5, .5, .06, -1.35 + k * .9, 1.0, -1.45, painted(woodTex({ base: '#6a3a22', rep: [.4, .4] }))); }
  for (let k = 0; k < 3; k++) { const gl = Cy(g, .04, .03, .14, -1 + k, .89, -.4, new THREE.MeshLambertMaterial({ color: '#f0e0a0', transparent: true, opacity: .8 })); }
  const ez = new THREE.Group(); ez.position.set(2.7, 0, -1.6); ez.rotation.y = -.5; g.add(ez);
  const ew = flat('#8a5a34'); for (const s of [-1, 1]) { const l = B(ez, .05, 2.0, .05, s * .45, 1.0, 0, ew); l.rotation.z = s * .08; } B(ez, 1.1, .05, .1, 0, .9, .05, ew);
  o.drawing = P(ez, 1.0, 1.25, 0, 1.55, .06, 0, new THREE.MeshLambertMaterial({ map: canvasTex(600, 750, (c, w, h) => { c.fillStyle = D('#f6efdc'); c.fillRect(0, 0, w, h); c.strokeStyle = D('#5a3a2a'); c.lineWidth = 12; c.beginPath(); c.moveTo(100, 680); c.quadraticCurveTo(270, 400, 300, 90); c.quadraticCurveTo(330, 400, 500, 680); c.moveTo(150, 560); c.lineTo(450, 560); c.moveTo(220, 380); c.lineTo(380, 380); c.stroke(); c.strokeStyle = D('#d8202a'); c.lineWidth = 26; c.beginPath(); c.moveTo(60, 120); c.lineTo(540, 700); c.moveTo(540, 120); c.lineTo(60, 700); c.stroke(); c.fillStyle = D('#d8202a'); c.font = '900 64px "CapFont", sans-serif'; c.textAlign = 'center'; c.fillText('SCRAP IT', w / 2, 60); }) }));
  const palm = new THREE.Group(); palm.position.set(-3.8, 0, -3.4); g.add(palm); Cy(palm, .3, .22, .6, 0, .3, 0, flat('#c8663a')); for (let k = 0; k < 7; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 6), flat('#3f8a4a')); lf.scale.set(1.4, .18, .4); lf.position.set(Math.cos(k) * .5, 1.3 + (k % 3) * .2, Math.sin(k) * .5); lf.rotation.y = k; lf.rotation.z = -.4; palm.add(lf); }
  // the chandelier (key)
  const ch = new THREE.Group(); ch.position.set(x0, 3.4, -.6); scene.add(ch); o.chand = ch;
  const rg = new THREE.Mesh(new THREE.TorusGeometry(.8, .035, 6, 40), gold); rg.rotation.x = Math.PI / 2; ch.add(rg); Cy(ch, .02, .02, 1.2, 0, .6, 0, gold);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, cs = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: HDR(2.6, 2.1, 1.3) })); cs.position.set(Math.cos(a) * .8, .08, Math.sin(a) * .8); ch.add(cs); }
  ch.traverse(m => { if (m.isMesh) m.userData.noShadow = true; });
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#8a90e0', '#4a2a48', 1.25));
  const key = pointKey('#ffcf90', 13, V(x0, 3.35, -.6), 12, 1.0); Lg.add(key);
  const cool = new THREE.PointLight('#7a9aff', 3, 6, 1.3); cool.position.set(x0 - 1.6, 2.1, -3.6); Lg.add(cool);
  const cg = glow(scene, [x0, 3.45, -.6], '#ffcf90', 2.6, .45);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [ch, cg], bg: null, fog: null, keyPos: V(x0, 3.35, -.6) });
  return o;
}
// ---------------------------------------------------------------- STATION (x = 400): the night train to Vienna
function buildStation(scene) {
  const x0 = X.station, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), painted(stoneTex({ base: '#8a8aa0', bw: 128, bh: 64, rep: [6, 2] }))); pl.rotation.x = -Math.PI / 2; pl.position.z = 2; g.add(pl);
  B(g, 30, .1, .3, 0, .05, -2.9, flat('#e8d870'));
  const car = painted(canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#2f5a8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8b84a'; c.fillRect(0, 40, w, 8); c.fillRect(0, h - 50, w, 8); c.fillStyle = '#e8d8b0'; c.font = '900 30px "CapFont", sans-serif'; c.fillText('PARIS — VIENNA', 380, h - 15); }, [2, 1]));
  B(g, 24, 3.0, 3.0, 0, 2.2, -4.8, car);
  const lit = new THREE.MeshBasicMaterial({ color: HDR(1.8, 1.3, .6) });
  for (let k = -5; k <= 5; k++) { B(g, 1.1, .8, .05, k * 2.0, 2.7, -3.28, lit); B(g, 1.2, .08, .08, k * 2.0, 3.15, -3.26, flat('#e8e0c0')); }
  B(g, .9, 2.0, .05, .9, 1.7, -3.28, flat('#1e3a6a')); o.door = V(x0 + .9, 0, -3);
  for (const s of [-1, 1]) for (let k = -6; k <= 6; k++) { const w = Cy(g, .45, .45, .2, k * 1.9, .55, -4.8 + s * 1.5, flat('#2a2838'), 16); w.rotation.x = Math.PI / 2; }
  // a lamp post with a clock (key)
  Cy(g, .07, .1, 3.6, -2.6, 1.8, -1.6, flat('#2a2838'));
  const lg = B(g, .3, .4, .3, -2.6, 3.7, -1.6, new THREE.MeshBasicMaterial({ color: HDR(2.8, 2.0, .9) })); lg.userData.noShadow = true;
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .1, 24), new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (c, w) => { c.fillStyle = '#f4efe4'; c.beginPath(); c.arc(128, 128, 126, 0, 6.29); c.fill(); c.strokeStyle = '#2a1a2c'; c.lineWidth = 10; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 50); c.moveTo(128, 128); c.lineTo(180, 150); c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; c.fillStyle = '#2a1a2c'; c.fillRect(128 + Math.cos(a) * 105 - 4, 128 + Math.sin(a) * 105 - 4, 8, 8); } }) }));
  clock.rotation.x = Math.PI / 2; clock.position.set(-2.6, 3.0, -1.55); g.add(clock);
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#5a6ad8', '#2a2050', 1.2));
  const key = pointKey('#ffb466', 8, V(x0 - 2.6, 3.6, -1.6), 11, 1.2); Lg.add(key);
  const win = new THREE.PointLight('#ffb070', 3, 6, 1.4); win.position.set(x0, 2.6, -2.6); Lg.add(win);
  const gg = glow(scene, [x0 - 2.6, 3.7, -1.6], '#ffb25c', 1.2, .55);
  shadows(g);
  smokes.steam = new Smoke(scene, { color: '#d4d0e0', maxPoints: 500, H: C.H });
  for (let i = 0; i < 4; i++) smokes.steam.wisps.push({ n: 70, size: .9, alpha: .22, speed: .1, seed: i, on: () => dyn.where === 'station', path: (u, t, k) => [x0 - 6 + i * 4 + Math.sin(k + t) * .6 + u * 2, .3 + u * 2.4 + Math.sin(k * 2) * .3, -2.9 + u * 1.5] });
  Object.assign(o, { L: Lg, extra: [gg], bg: nightSky({ roofs: false }), fog: new THREE.Fog(D('#2a2a5a'), 18, 90), keyPos: V(x0 - 2.6, 3.6, -1.6) });
  return o;
}
// ---------------------------------------------------------------- SCRAP (x = 500): Poisson's yard
function buildScrap(scene) {
  const x0 = X.scrap, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), painted(stoneTex({ base: '#9a8a7a', bw: 96, bh: 96, rep: [4, 3] }))); gr.rotation.x = -Math.PI / 2; g.add(gr);
  const fence = painted(woodTex({ base: '#5a6a9a', vertical: true, plank: 48, rep: [4, 1] })); B(g, 16, 2.4, .1, 0, 1.2, -4, fence);
  P(g, 3.2, .7, -2, 1.9, -3.94, 0, signMat(640, 140, ['POISSON — SCRAP METAL'], { bg: '#f2e6c8', ink: '#2a1a2c', size: .55 }));
  const rust = ['#a85a3a', '#7a4a3a', '#8a7a6a', '#b8743a', '#5a5a6a']; const R = rng(4);
  for (let i = 0; i < 26; i++) { const m = flat(rust[i % 5]); const k = i % 3; let mesh; if (k === 0) mesh = new THREE.Mesh(new THREE.BoxGeometry(.4 + R() * .8, .2 + R() * .4, .3 + R() * .6), m); else if (k === 1) { mesh = new THREE.Mesh(new THREE.CylinderGeometry(.15 + R() * .2, .15 + R() * .2, .6 + R() * .8, 12), m); mesh.rotation.z = Math.PI / 2; } else { mesh = new THREE.Mesh(new THREE.TorusGeometry(.3 + R() * .2, .06, 6, 16), m); mesh.rotation.x = R() * 3; }
    const pile = i % 2 ? -2.2 : 2.4; mesh.position.set(pile + (R() - .5) * 1.8, .2 + R() * .8, -2.6 + (R() - .5) * 1.2); mesh.rotation.y = R() * 3; g.add(mesh); }
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#a8b4e8', '#6a5a7a', 1.5));
  const sunDir = V(-.5, -.45, -.74).normalize(); const sun = dirLight('#ffcf98', 2.6, V(x0, 0, -2), sunDir, 7); Lg.add(sun); Lg.add(sun.target);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [], bg: daySky(), fog: new THREE.Fog(D('#c8d0e4'), 30, 120), sunDir });
  return o;
}
// ---------------------------------------------------------------- MARKET (x = 600): the analogy
function buildMarket(scene) {
  const x0 = X.market, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), painted(stoneTex({ base: '#c8b898', bw: 64, bh: 64, rep: [6, 4] }))); gr.rotation.x = -Math.PI / 2; g.add(gr);
  const wood = painted(woodTex({ base: '#a8743e', rep: [1, 1] }));
  B(g, 2.4, .9, .9, 0, .45, -1.6, wood);
  const aw = painted(canvasTex(512, 128, (c, w, h) => { for (let x = 0; x < w; x += 64) { c.fillStyle = (x / 64) % 2 ? '#f4efe4' : '#3a7ab8'; c.fillRect(x, 0, 64, h); } }, [2, 1]));
  for (const s of [-1, 1]) Cy(g, .05, .05, 2.6, s * 1.15, 1.3, -2.0, wood);
  const awn = B(g, 2.6, .05, 1.2, 0, 2.5, -1.7, aw); awn.rotation.x = -.3;
  for (const [cx, col] of [[-.7, '#d8323a'], [0, '#f2b83a'], [.7, '#5aa84a']]) { B(g, .6, .2, .5, cx, 1.0, -1.6, wood); for (let k = 0; k < 9; k++) { const a = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), flat(col)); a.position.set(cx - .18 + (k % 3) * .18, 1.15 + Math.floor(k / 3) * .03, -1.75 + Math.floor(k / 3) * .15); g.add(a); } }
  P(g, 1.0, .35, 0, 1.75, -1.25, 0, signMat(400, 140, ['FRUIT'], { size: .7 }));
  const fac = painted(stoneTex({ base: '#e8c89a', bw: 192, bh: 96, rep: [3, 2] })); B(g, 20, 8, .5, 0, 4, -6, fac);
  for (let k = -4; k <= 4; k++) B(g, .9, 1.4, .05, k * 2.2, 3.6, -5.72, flat('#3a5a8a'));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#b8c8ff', '#8a7090', 1.6));
  const sunDir = V(.5, -.55, .67).normalize(); const sun = dirLight('#ffd49a', 3.4, V(x0, 0, -1.5), sunDir, 7); Lg.add(sun); Lg.add(sun.target);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [], bg: daySky(), fog: new THREE.Fog(D('#d8e0f0'), 30, 120), sunDir });
  return o;
}
// ---------------------------------------------------------------- DOCK (x = 700): the ship to America
function buildDock(scene) {
  const x0 = X.dock, g = new THREE.Group(); g.position.x = x0; scene.add(g); const o = { g };
  const pier = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), painted(woodTex({ base: '#7a5a3a', rep: [6, 2] }))); pier.rotation.x = -Math.PI / 2; pier.position.z = 2; g.add(pier);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), flat('#1e3070')); water.rotation.x = -Math.PI / 2; water.position.set(0, -1.5, -40); g.add(water);
  const hull = painted(canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#2a2a3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8323a'; c.fillRect(0, h * .78, w, h * .22); c.fillStyle = '#f4efe4'; c.fillRect(0, 0, w, h * .12); c.font = '900 60px "CapFont", sans-serif'; c.fillStyle = '#f4efe4'; c.fillText('NEW YORK', 60, h * .7); }, [1, 1]));
  B(g, 40, 9, 6, 4, 2.5, -8, hull);
  const port = new THREE.MeshBasicMaterial({ color: HDR(1.9, 1.4, .6) });
  for (let k = -12; k <= 12; k++) for (const y of [4.6, 5.8]) { const p = new THREE.Mesh(new THREE.CircleGeometry(.22, 14), port); p.position.set(4 + k * 1.5, y, -4.98); g.add(p); }
  for (const fx of [-4, 4, 12]) { Cy(g, 1.0, 1.1, 5, fx, 9.5, -9, flat('#c8323a')); Cy(g, 1.05, 1.05, .8, fx, 11.8, -9, flat('#2a2a3a')); }
  const ramp2 = B(g, 1.2, .1, 4.2, -2, 1.6, -2.9, painted(woodTex({ base: '#8a6a4a', rep: [.5, 1] }))); ramp2.rotation.x = .78; o.ramp = ramp2;
  for (const s of [-1, 1]) { const r = B(g, .05, .05, 4.2, -2 + s * .6, 2.15, -2.9, flat('#e8e0c0')); r.rotation.x = .78; }
  Cy(g, .07, .1, 3.6, 2.5, 1.8, -.8, flat('#2a2838'));
  const lg = B(g, .3, .4, .3, 2.5, 3.7, -.8, new THREE.MeshBasicMaterial({ color: HDR(2.8, 2.0, .9) })); lg.userData.noShadow = true;
  for (let k = 0; k < 5; k++) Cy(g, .2, .22, .5, -6 + k * 3, .25, -4.6, flat('#3a3448'));
  const Lg = new THREE.Group(); scene.add(Lg);
  Lg.add(new THREE.HemisphereLight('#5a6ad8', '#221c48', 1.25));
  const key = pointKey('#ffb466', 9, V(x0 + 2.5, 3.6, -.8), 12, 1.2); Lg.add(key);
  const md = dirLight('#9fb4ff', 1.0, V(x0, 0, -2), V(-.3, -.6, .74).normalize(), 12); Lg.add(md); Lg.add(md.target);
  const gg = glow(scene, [x0 + 2.5, 3.7, -.8], '#ffb25c', 1.2, .55);
  shadows(g);
  Object.assign(o, { L: Lg, extra: [gg], bg: nightSky({ roofs: false }), fog: new THREE.Fog(D('#2a2a5a'), 25, 120), keyPos: V(x0 + 2.5, 3.6, -.8) });
  return o;
}

// ---------------------------------------------------------------- CAST
export const LOOK = {
  lustig: { hat: 'tophat', hatColor: '#3a3a4a', hatBand: '#c8323a', mustache: '#2e2026', cloth: '#3a3f5a', trim: '#c8323a', height: 1.78, headW: 262, headH: 250 },
  poisson: { hat: 'bowler', hatColor: '#5a3a2a', mustache: '#8a6a4a', cloth: '#8a5a3a', buttons: '#e8b84a', bodyW: 236, height: 1.64, headW: 292, headH: 266 },
  dealer1: { hat: 'bowler', hatColor: '#2a2a3a', beard: '#6a5a50', beardLen: .5, cloth: '#4a6a5a', height: 1.7 },
  dealer2: { hat: 'kulah', hatColor: '#7a5a3a', cloth: '#6a4a7a', mustache: true, hair: '#3a2a24', height: 1.66 },
  dealer3: { hair: '#cfc8d0', mustache: '#cfc8d0', cloth: '#5a6a9a', buttons: '#c8c8d8', height: 1.68 },
  gendarme: { hat: 'kepi', cloth: '#2a3a7a', buttons: '#e8b84a', mustache: true, hair: '#3a2a24', height: 1.74 },
  vendor: { hat: 'bandana', hatColor: '#3a8a5a', cloth: '#c8563a', apron: true, mustache: true, hair: '#3a2a24', height: 1.66 },
  buyer: { hat: 'bonnet', hatColor: '#f0d0d8', hatShade: '#c8a8b4', cloth: '#3a7ab8', height: 1.6 },
};

// ---------------------------------------------------------------- CAMERA
function cameraPath() {
  const w = W;
  const K = (t, set, pos, look, fov = 48, more = {}) => ({ t, pos: [X[set] + pos[0], pos[1], pos[2]], look: [X[set] + look[0], look[1], look[2]], fov, creep: .28, ...more });
  const whip = { move: 'whip', dur: .3 };
  const keys = [
    // hook: the swindler before the tower -> SOLD stamped on the tower -> the buyer hands over a bribe
    K(0, 'paris', [2.4, 1.2, 1.4], [1.0, 2.0, -4], 50, { creep: .3, drift: .05 }),
    K(w('продал') + .05, 'paris', [.4, 2.2, 4], [0, 20, -85], 42, { ...whip, creep: .32 }),
    K(w('покупатель') - .1, 'hotel', [-1.1, 1.5, .6], [-2.6, 1.25, -2.6], 46, { ...whip }),
    // Paris, 1925: the square at sunset; Lustig with the paper; the headline
    K(T[2] + .1, 'paris', [5, 2.2, 7], [0, 10, -60], 56, { ...whip, creep: .2 }),
    K(w('Люстиг') - .1, 'paris', [3.2, 1.3, 1.6], [1.4, 1.1, -3.6], 46, { dur: .8 }),
    K(w('газете') + .1, 'news', [.1, 2.05, .42], [0, .79, -.02], 46, { ...whip, creep: .32 }),
    // the plan: a push onto his grin
    K(T[3] + .1, 'paris', [2.1, 1.5, -1.6], [1.45, 1.55, -3.7], 40, { ...whip }),
    // forged letters
    K(T[4] + .1, 'office', [.7, 1.45, .7], [0, 1.0, -1.4], 48, { ...whip }),
    K(w('приглашает') - .1, 'office', [.3, 1.3, -.3], [-.35, .82, -1.0], 40, { dur: .6 }),
    // the hotel, the pitch
    K(w('отель') - .2, 'hotel', [1.6, 2.2, 4.2], [0, 1.4, -1.4], 56, { ...whip, creep: .25 }),
    K(T[5] + .1, 'hotel', [3.6, 1.7, 1.6], [1.6, 1.55, -1.2], 48, { dur: .7 }),
    K(w('металл') - .1, 'hotel', [.2, 1.6, 2.4], [-.4, 1.4, -1.6], 50, { dur: .6 }),
    // Poisson: dreams of high society; suspicion
    K(T[6] + .1, 'hotel', [-.4, 1.5, .6], [-.4, 1.4, -1.6], 40, { dur: .5, drift: 0 }),   // centred on Poisson: the dealers beside him stay out of frame
    // the brilliant move: the bribe
    K(T[7] + .05, 'hotel', [-1.0, 1.5, .5], [-2.6, 1.3, -2.6], 46, { ...whip }),
    K(w('взятку', 2) - .2, 'hotel', [-2.0, 1.5, -.6], [-2.6, 1.4, -2.65], 52, { dur: .4 }),
    // Poisson's logic
    K(T[8] + .1, 'hotel', [-2.0, 1.45, -.7], [-2.9, 1.4, -2.8], 42, { dur: .6, creep: .3 }),
    // the analogy: a market seller haggling
    K(T[9] + .1, 'market', [.4, 1.5, 3.0], [0, 1.3, -1.2], 50, { ...whip }),
    // he paid; the train to Vienna
    K(T[10] + .1, 'hotel', [-1.2, 1.4, .3], [-2.6, 1.15, -2.6], 44, { ...whip }),
    K(w('Вену') - .3, 'station', [3.0, 1.5, 2.6], [.6, 1.6, -3], 50, { ...whip, creep: .25 }),
    // ashamed
    K(T[11] + .1, 'scrap', [.6, 1.4, 1.8], [0, 1.2, -2.2], 46, { ...whip, creep: .3 }),
    // a month later: back in Paris, a new buyer
    K(T[12] + .1, 'paris', [3.8, 1.5, 2.6], [1.0, 1.4, -3.6], 50, { ...whip }),
    // police -> the ship to America
    K(T[13] + .1, 'paris', [-1.4, 1.6, 2.2], [-2.6, 1.4, -2.8], 48, { ...whip }),
    K(w('Америку') - .4, 'dock', [3.2, 1.8, 4.5], [-1.6, 2.0, -3], 52, { ...whip, creep: .25 }),
    // the tower still stands (night, a slow pull back)
    K(T[14] + .1, 'paris', [1.0, 1.8, 0], [0, 18, -85], 40, { ...whip, creep: .05 }),
    K(DUR - .2, 'paris', [3, 1.6, 6], [0, 16, -85], 52, { dur: 3.2, creep: .05 }),
  ];
  keys.sort((a, b) => a.t - b.t);
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(w('продал') + .3, 1.0); cp.kick(w('гениальный') + .02, .5); cp.kick(w('полицию', 2) + .05, .7);
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  { const W0 = W, MAP = {"Америку|1": ["America", 1], "Вену|1": ["Vienna", 1], "Господа|1": ["Gentlemen", 1], "Люстиг|1": ["Lustig", 1], "Один|1": ["One", 1], "Париж|1": ["Paris", 1], "Понимаете|1": ["You", 1], "Пуассону|1": ["Poisson", 3], "взятку|2": ["bribe", 2], "газете|1": ["paper", 1], "гениальный|1": ["brilliant", 1], "дважды|1": ["twice", 1], "заплатил|1": ["paid", 2], "месяц|1": ["month", 1], "металл|1": ["metal", 2], "настоящий|1": ["real", 1], "новый|1": ["time", 1], "отель|1": ["hotel", 1], "печатает|1": ["prints", 1], "подделка|1": ["genuine", 1], "подозрительным|1": ["off", 1], "покупатель|1": ["buyer", 1], "полицию|2": ["police", 2], "приглашает|1": ["invites", 1], "продавец|1": ["seller", 1], "продал|1": ["sold", 1], "рождается|1": ["idea", 1], "тогда|1": ["So", 1]}; W = (w, n = 1) => { const k = MAP[w + '|' + n]; return k ? W0(k[0], k[1]) : W0(w, n); }; }   // English version: the Russian anchors point at English words
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .6) * FPS) / FPS;
  T = { 1: 0, 2: W('Париж'), 3: W('рождается') - .35, 4: W('печатает') - .2, 5: W('Господа'), 6: W('Один'), 7: W('тогда') - .15, 8: W('Понимаете'), 9: W('продавец') - .5,
    10: W('заплатил') - .6, 11: W('Пуассону') - .2, 12: W('месяц') - .4, 13: W('новый') - .2, 14: W('дважды') - 1.0 };
  const { scene } = ctx;
  await document.fonts.ready;
  sets.paris = buildParis(scene); sets.news = buildNews(scene); sets.office = buildOffice(scene); sets.hotel = buildHotel(scene);
  sets.station = buildStation(scene); sets.scrap = buildScrap(scene); sets.market = buildMarket(scene); sets.dock = buildDock(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  dyn.armN = new Arm3D(scene, cast.lustig);
  dyn.cam = cameraPath();
}

// ---------------------------------------------------------------- PER FRAME
const NAMES = Object.keys(X);
const vis = (s, on) => { const o = sets[s]; o.g.visible = on; o.L.visible = on; if (o.Lnight) o.Lnight.visible = false; (o.extra || []).forEach(e => e.visible = on); };
const GRADE = { paris: [1.02, .99, .99], news: [1.03, 1.0, .96], office: [.98, .99, 1.03], hotel: [1.02, .98, .99], station: [.95, .96, 1.07], scrap: [1.0, .99, 1.02], market: [1.03, 1.0, .96], dock: [.95, .96, 1.07] };
const FACE = { paris: [1, .99, .97], news: [1, 1, 1], office: [.98, .99, 1], hotel: [1, .98, .96], station: [.94, .95, 1], scrap: [1, .99, .99], market: [1, .99, .97], dock: [.94, .95, 1] };
const DAY = '#e6e1f4', NIGHT = '#c9c5ee';
export function frame(t, ctx) {
  const { cam, scene, env } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const x = cam.position.x;
  const where = NAMES.slice().reverse().find(n => x >= X[n] - 40) || 'paris';
  dyn.where = where;
  for (const s of NAMES) vis(s, s === where);
  const night = where === 'paris' && t >= T[14] - .3;
  const o = sets[where];
  if (where === 'paris') {
    o.L.visible = !night; o.Lnight.visible = night; o.sunExtra.forEach(e => e.visible = !night);
    o.towerLights.forEach(l => l.visible = night); o.lamps.forEach(l => l.material.color.copy(night ? HDR(2.8, 2.0, .9) : HDR(1.0, .9, .7)));
  }
  scene.background = (night ? o.bgNight : o.bg) || new THREE.Color(D('#1e1a30'));
  scene.fog = night ? o.fogNight : o.fog;
  const A = (w, n) => W(w, n) - 2 / FPS;
  const bl = (seed, ...swaps) => blinkAt(t, seed, swaps, FPS);
  const tint = FACE[where].map((v, i) => v / GRADE[where][i]);
  for (const c of Object.values(cast)) c.hide();
  dyn.armN.hide(); sets.paris.sold.visible = false;
  const sec = (() => { let k = 1; for (let i = 1; i <= 14; i++) if (t >= T[i] - .3) k = i; return k; })();
  const show = (name, lx, ly, lz, p, from, isDir) => { const c = cast[name]; c.show(); c.place(X[where] + lx, ly, lz, cam, tint); c.draw(p); if (from) c.castFrom(from, isDir); return c; };
  const talk = (a, b) => t > a && t < b ? (env.length ? flap(env, t) : .25 + .75 * Math.abs(Math.sin(t * 17))) : 0;
  const focusOn = (p, coc = 5, range = 2.5) => ({ focus: cam.position.distanceTo(p), coc, range });
  let look;
  if (where === 'paris') {
    const sh = night ? { lit: 1, shade: NIGHT, rim: { color: '#ffb466', a: .35 } } : { lit: 1, shade: DAY, rim: { color: '#ffc888', a: .35 } };
    const sd = night ? V(-.3, -.6, .7) : o.sunDir;
    if (sec <= 1) {
      if (t < A('продал') + .1) show('lustig', 1.0, 0, -2.6, { expr: 'smug', look: .5, lookY: -.3, blink: bl(1, A('продал')), armR: [110, -20], armL: [16, 10], ...sh }, sd, true);
      const k = t - (A('продал') + .25); const s = sets.paris.sold;
      if (k > 0 && t < A('покупатель')) { s.visible = true; s.position.set(X.paris + .2, 22, -60); s.lookAt(cam.position); s.scale.setScalar(5 * (.2 + .8 * backOut(k / .2))); }
    } else if ((sec === 2 && t > A('Люстиг') - .3) || sec === 3) {
      const grin = sec === 3;
      show('lustig', 1.45, .02, -3.55, { expr: grin ? 'smug' : 'focused', look: grin ? .6 : -.2, lookY: grin ? -.1 : .6, gazeY: grin ? 0 : 1, blink: bl(1, T[3]), armL: grin ? [16, 10] : [60, 70], armR: grin ? [120, 100] : [60, 70], propL: grin ? undefined : 'newspaper', lean: grin ? 0 : 0, ...sh }, sd, true);
    } else if (sec === 12) {
      show('lustig', .9, 0, -2.9, { expr: 'smug', look: .5, blink: bl(1), armL: [16, 10], armR: [100, 20], ...sh }, sd, true);
      show('dealer2', 2.2, 0, -2.4, { expr: 'smile', look: -.6, blink: bl(3), ...sh }, sd, true);
    } else if (sec === 13) {
      const blow = t > A('полицию', 2);
      show('gendarme', -2.6, 0, -2.6, { expr: blow ? 'angry' : 'focused', look: .4, blink: bl(6, A('полицию', 2)), armR: blow ? [120, 70] : [16, 10], propR: blow ? 'whistle' : undefined, ...sh }, sd, true);
      show('dealer2', -1.7, 0, -2.0, { expr: 'angry', look: -.6, blink: bl(3), armL: [110, 10], ...sh }, sd, true);
    }
    const sub = sec === 1 && t > A('продал') ? V(X.paris, 20, -85) : sec >= 14 ? V(X.paris, 20, -85) : V(X.paris + 1.2, 1.4, -3);
    look = { ...focusOn(sub, sec >= 14 || (sec === 1 && t > A('продал')) ? 0 : 5, 4), sat: 1.18, lift: night ? [.09, .09, .19] : [.1, .095, .16], bloom: .85, vignette: night ? .28 : .2 };
  } else if (where === 'news') {
    look = { ...focusOn(o.paper, 4, .6), sat: 1.15, lift: [.1, .095, .15], bloom: .7, vignette: .22 };
  } else if (where === 'office') {
    const sh = { lit: -1, shade: '#d8dcec', rim: { color: '#ffd090', a: .4 } };
    const typing = sec === 4 && t < A('приглашает');
    show('lustig', .1, 0, -1.95, { expr: 'smug', look: -.1, lookY: .6, gazeY: 1, blink: bl(1, A('приглашает')), armL: typing ? [40, 80 + Math.sin(t * 22) * 12] : [24, 60], armR: typing ? [40, 80 + Math.cos(t * 19) * 12] : [24, 60], ...sh }, o.keyPos);
    look = { ...focusOn(typing ? V(X.office + .1, 1.2, -1.6) : V(X.office - .4, .82, -1.0), 5, 1.2), sat: 1.12, lift: [.1, .09, .16], bloom: .85, vignette: .25 };
  } else if (where === 'hotel') {
    const kp = o.keyPos, sh = { lit: 1, shade: '#ecdce4', rim: { color: '#ffcf90', a: .32 } };
    const pitch = sec === 4 || sec === 5 || sec === 6;
    const corner = sec <= 1 || sec === 7 || sec === 8 || sec === 10;
    if (pitch) {
      const greed = t > A('металл');
      show('lustig', 2.3, 0, -.95, { expr: 'smug', look: -.5, blink: bl(1, T[5]), mouth: talk(T[5], T[6] - .3), armR: [120, 10], propR: 'pointer', ...sh }, kp);
      [['dealer1', -1.3], ['poisson', -.4], ['dealer2', .45], ['dealer3', 1.2]].forEach(([n, px], i) => {
        const p = n === 'poisson';
        const ex = sec === 6 && p ? (t > A('подозрительным') - .3 ? 'focused' : 'smile') : greed ? (i % 2 ? 'grin' : 'surprised') : 'neutral';
        show(n, px, 0, -1.55, { expr: ex, look: .5, lookY: sec === 6 && p && t < A('подозрительным') - .3 ? -.6 : 0, lid: sec === 6 && p && t > A('подозрительным') - .3 ? .25 : 0, blink: bl(10 + i, A('металл'), A('подозрительным') - .3), mouth: greed && i % 2 ? .5 : 0, ...sh }, kp);
      });
    } else if (corner) {
      // the private word by the window: the bribe
      const pay = sec <= 1 || sec === 10;
      const asks = sec === 7 && t > A('взятку', 2) - .3;
      show('lustig', -2.15, 0, -2.75, { expr: pay ? 'smug' : asks ? 'smug' : 'neutral', look: -.6, lookY: .1, blink: bl(1, A('взятку', 2) - .3), armL: asks ? [70, 60 + Math.sin(t * 14) * 15] : [16, 10], armR: pay ? [70, 40] : [16, 10], propR: pay ? 'envelope' : undefined, ...sh }, kp);
      const real = sec === 8 && t > A('настоящий') - .4;
      show('poisson', -3.05, 0, -2.5, { expr: pay ? 'smile' : sec === 8 ? (real ? 'smile' : 'focused') : asks ? 'surprised' : 'focused', look: .6, lookY: sec === 8 && !real ? -.5 : 0, gazeX: sec === 8 && !real ? -.6 : undefined, blink: bl(10, A('взятку', 2) - .3, A('настоящий') - .4), armL: [16, 10], armR: pay ? [70, 40] : sec === 8 ? [120, 110] : [16, 10], ...sh }, kp);
    }
    look = { ...focusOn(corner ? V(X.hotel - 2.6, 1.4, -2.6) : V(X.hotel + .2, 1.4, -1.4), 5, 2), sat: 1.14, lift: [.1, .085, .15], bloom: .9, vignette: .24 };
  } else if (where === 'station') {
    const sh = { lit: -1, shade: NIGHT, rim: { color: '#ffb466', a: .4 } };
    show('lustig', .4, 0, -2.4, { expr: 'smug', look: .6, blink: bl(1), armR: [24, 20], propR: 'suitcase', armL: [150, 40], ...sh }, o.keyPos);
    look = { ...focusOn(V(X.station + .4, 1.5, -2.4), 5, 2.5), sat: 1.12, lift: [.1, .09, .19], bloom: .9, vignette: .26 };
  } else if (where === 'scrap') {
    const sh = { lit: 1, shade: DAY, rim: { color: '#ffcf98', a: .25 } };
    show('poisson', 0, 0, -2.3, { expr: 'worried', look: .1, lookY: .7, sweat: 1, blink: bl(10), armL: [150, 120], armR: [150, 120], ...sh }, o.sunDir, true);
    look = { ...focusOn(V(X.scrap, 1.4, -2.3), 4, 2.5), sat: 1.0, lift: [.1, .1, .17], bloom: .7, vignette: .3 };
  } else if (where === 'market') {
    const sh = { lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .25 } };
    const deal = t > A('подделка') - .3;
    show('vendor', -.3, 0, -2.2, { expr: deal ? 'grin' : 'focused', look: .5, mouth: t < A('подделка') - .3 ? talk(T[9] + .6, A('подделка') - .3) * .7 : 0, blink: bl(12, A('подделка') - .3), armR: [100 + Math.sin(t * 8) * 30, 40], armL: [40, 60], ...sh }, o.sunDir, true);
    show('buyer', .9, 0, -.9, { expr: deal ? 'smile' : 'focused', look: -.6, blink: bl(13, A('подделка') - .3), armL: deal ? [60, 40] : [100, 60], propL: deal ? undefined : undefined, ...sh }, o.sunDir, true);
    look = { ...focusOn(V(X.market + .5, 1.4, -1.4), 4, 2.5), sat: 1.2, lift: [.1, .095, .16], bloom: .7, vignette: .2 };
  } else {
    const sh = { lit: 1, shade: NIGHT, rim: { color: '#ffb466', a: .4 } };
    const k = lin(t, W('Америку') - .4, W('Америку') + 1.6);
    show('lustig', lerpN(-1.2, -2.0, k), lerpN(0, 1.9, k), lerpN(-1.0, -3.5, k), { expr: 'smug', look: -.5, blink: bl(1), armR: [24, 20], propR: 'suitcase', armL: [100, -10], bob: -Math.abs(Math.sin(t * 12)) * 10, lean: -6, ...sh }, o.keyPos);
    show('gendarme', 2.6, 0, .4, { expr: 'angry', look: -.6, blink: bl(6), armR: [120, 70], propR: 'whistle', armL: [110, 10], ...sh }, o.keyPos);
    look = { ...focusOn(V(X.dock - 1.6, 1.8, -2.4), 3, 4), sat: 1.12, lift: [.09, .09, .19], bloom: .9, vignette: .28 };
  }
  for (const s of Object.values(smokes)) s.update(t);
  look.tint = GRADE[where];
  look.blur = cp.moving > .15 ? 16 : 0;
  return look;
}
