// Капитан и чёрный компас — a Short in the egg-head style (Russian voice, 47 s).
// Story: a captain paints over his only compass in mid-ocean; the crew thinks he is mad. Two days later they reach port.
// The hold had been loaded with magnetised iron: the needle lied, so he steered by the sun and the stars.
// Sets (far apart in x, frame() shows only the one the camera is in):
//   DECK  x = 0    the ship by day: binnacle, wheel, cabin, masts. Sun low behind the masts (warm) against sea and sky (cool)
//   STORM x = 200  the same ship, tiny in the open sea; storm clouds and reefs in fog ahead. Low sun behind the ship
//   PORT  x = 300  a sunny bay: lighthouse (its lamp glows), wooden pier, houses; the ship comes in
//   NIGHT x = 400  the deck at night: the cabin lantern (warm key) against moonlight; stars and constellations
//   HOLD  x = 500  the hold before departure: sunlight through the hatch (warm) against the blue glow of magnetised iron
// Every cue is pinned to a word of voice/words.json: W('word', n) = start of the n-th match.
import * as THREE from 'three';
import { woodTex, stoneTex, painted, flat, rng, D, shade } from '/engine/src/paint.js';
import { Toon, Arm3D, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, beam, glow, addBlend } from '/engine/src/fx.js';

export const NAME = 'kapitan';
export const FPS = 30;
export let DUR = 47.8;          // recomputed in setup() from the last word
export const CUES = [];
export const CAPTION = { family: 'CapFont', url: '/engine/fonts/Montserrat-Black.ttf' };   // Segoe UI Black has no Linux build; a heavy sans with Cyrillic

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerpN = (a, b, k) => a + (b - a) * k;
const V = (...a) => new THREE.Vector3(...a);
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const NX = 400, HX = 500;                  // night deck, hold
let C, W;
const cast = {}, sets = {}, dyn = {}, smokes = {};

function wordTimes(words) {
  const norm = s => s.toLocaleLowerCase('ru-RU').replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w); };
}
function shadows(g) {
  g.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.isMeshLambertMaterial || (Array.isArray(o.material) && o.material[0].isMeshLambertMaterial)) o.receiveShadow = true;
    if (/Box|Cylinder|Extrude|Lathe|Torus|Tube|Cone|Icosa|Dodeca/.test(o.geometry.type) && !o.userData.noShadow) o.castShadow = true;
  });
}
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
let _soft;
function softTex() {
  return _soft ||= canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
}
// a bright disc (sun, moon, star): HDR colour, so it blooms; on layer 1 (no ink ring around it)
function orb(scene, pos, color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, depthWrite: false, fog: false }));
  s.position.copy(pos); s.scale.setScalar(size); s.layers.set(1); scene.add(s); return s;
}
function dirLight(color, k, target, dir, half, { far = 80, size = 2048 } = {}) {
  const l = new THREE.DirectionalLight(color, k); l.position.copy(target).addScaledVector(dir, -40); l.target.position.copy(target);
  l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far });
  l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3; return l;
}

// ---------------------------------------------------------------- painted textures
// Sea: a flat blue with painted wave crests (light arcs) and troughs (dark ticks): drawn, not noise.
function waterTex({ base = '#2f6fc0', hi = '#8fc4f0', lo = '#21508f', seed = 3, rep = [40, 40] } = {}) {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const R = rng(seed);
    for (let i = 0; i < 140; i++) { g.fillStyle = shade(base, .92 + R() * .16); g.globalAlpha = .5; g.beginPath(); g.ellipse(R() * w, R() * h, 60 + R() * 90, 14 + R() * 20, 0, 0, 6.29); g.fill(); }
    g.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const x = R() * w, y = R() * h, l = 14 + R() * 26, crest = R() < .55;
      g.globalAlpha = crest ? .75 : .45; g.strokeStyle = crest ? hi : lo; g.lineWidth = crest ? 4 : 3;
      g.beginPath(); g.moveTo(x - l, y + 4); g.quadraticCurveTo(x - l * .4, y - 6, x, y); g.quadraticCurveTo(x + l * .4, y - 6, x + l, y + 4); g.stroke();
      for (const dx of [-w, w]) for (const dy of [-h, 0, h]) if (x + dx > -60 && x + dx < w + 60 && y + dy > -20 && y + dy < h + 20 && (dx || dy)) { g.beginPath(); g.moveTo(x + dx - l, y + dy + 4); g.quadraticCurveTo(x + dx, y + dy - 10, x + dx + l, y + dy + 4); g.stroke(); }
    }
    g.globalAlpha = 1;
  }, rep);
}
function ocean(scene, x0, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), painted(waterTex(opts)));
  m.rotation.x = -Math.PI / 2; m.position.set(x0, -1.6, 0); m.receiveShadow = true; scene.add(m); return m;
}
// Equirect sky (scene.background). (dir -> canvas): x = (atan2(z, x) / 2π + .5) W, y = (.5 - asin(y) / π) H
const skyXY = (d, w, h) => { d = d.clone().normalize(); return [(Math.atan2(d.z, d.x) / (2 * Math.PI) + .5) * w, (.5 - Math.asin(d.y) / Math.PI) * h]; };
function skyTex({ zen, mid, hor, sea, sun, sunCol = '#ffe2a8', clouds = 0, cloudCol = '#ffffff', cloudShade = '#c4c0e8', storm, stars = 0, seed = 5 }) {
  const t = canvasTex(4096, 2048, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, D(zen)); gr.addColorStop(.62, D(mid)); gr.addColorStop(1, D(hor));
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = D(sea); g.fillRect(0, h / 2, w, h / 2);
    const R = rng(seed);
    if (stars) {
      for (let i = 0; i < stars; i++) { const y = R() * h * .48, r = R() < .06 ? 2.6 : R() < .3 ? 1.6 : 1; g.fillStyle = D('#ffffff', .45 + R() * .5); g.beginPath(); g.arc(R() * w, y, r, 0, 6.29); g.fill(); }
      g.globalAlpha = .1; for (let i = 0; i < 260; i++) { g.fillStyle = D('#b8b0ff'); g.beginPath(); g.ellipse(w * .15 + i * w * .0025 + R() * 60, h * (.12 + i * .0011) + R() * 60, 40 + R() * 60, 20 + R() * 30, .3, 0, 6.29); g.fill(); } g.globalAlpha = 1;   // the milky way
    }
    if (sun) {                                        // the glow of the sky around the sun (the disc itself is a sprite that blooms)
      const [sx, sy] = skyXY(sun, w, h), rg = g.createRadialGradient(sx, sy, 0, sx, sy, h * .45);
      rg.addColorStop(0, D(sunCol, .95)); rg.addColorStop(.25, D(sunCol, .45)); rg.addColorStop(1, D(sunCol, 0)); g.fillStyle = rg; g.fillRect(0, 0, w, h / 2 + 4);
    }
    if (storm) {                                      // a dark storm wall over the part of the horizon `storm` points at
      const [sx] = skyXY(storm, w, h);
      for (const dx of [-w, 0, w]) {
        const lg = g.createLinearGradient(sx + dx - w * .3, 0, sx + dx + w * .3, 0); lg.addColorStop(0, D('#3a3660', 0)); lg.addColorStop(.3, D('#3a3660', .95)); lg.addColorStop(.7, D('#3a3660', .95)); lg.addColorStop(1, D('#3a3660', 0));
        g.fillStyle = lg; g.fillRect(sx + dx - w * .3, 0, w * .6, h / 2 + 2);
      }
    }
    for (let i = 0; i < clouds; i++) {                // flat painted clouds: a white top, a lavender belly, thin darker outline
      const x = R() * w, y = h * (.3 + R() * .17), s = 60 + R() * 120;
      const blob = () => { g.beginPath(); for (let k = 0; k < 5; k++) g.ellipse(x + (k - 2) * s * .55, y - Math.sin(k / 4 * Math.PI) * s * .35, s * (.45 + R() * .2), s * .32, 0, 0, 6.29); };
      g.fillStyle = D(cloudShade); g.save(); g.translate(0, s * .1); blob(); g.fill(); g.restore();
      g.fillStyle = D(cloudCol); blob(); g.fill();
    }
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
// The compass card: a cream disc with a blue and gold rose, degree ticks, Cyrillic cardinal letters
function cardTex() {
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2; g.fillStyle = D('#f4ead2'); g.beginPath(); g.arc(c, c, c, 0, 6.29); g.fill();
    g.strokeStyle = D('#3a2a3c'); g.lineWidth = 3; for (let k = 0; k < 72; k++) { const a = k / 72 * 6.283, r0 = c * (k % 2 ? .9 : .84); g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * c * .97, c + Math.sin(a) * c * .97); g.stroke(); }
    g.lineWidth = 5; g.beginPath(); g.arc(c, c, c * .8, 0, 6.29); g.stroke();
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283 - Math.PI / 2, L = k % 2 ? c * .45 : c * .72, s = k % 2 ? c * .08 : c * .12;
      for (const sd of [-1, 1]) { g.fillStyle = D(sd > 0 ? (k % 2 ? '#e8b84a' : '#2f58b4') : (k % 2 ? '#c8922e' : '#203e86')); g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a + sd * .5) * s, c + Math.sin(a + sd * .5) * s); g.lineTo(c + Math.cos(a) * L, c + Math.sin(a) * L); g.closePath(); g.fill(); }
    }
    g.fillStyle = D('#3a2a3c'); g.font = '900 52px "CapFont", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['С', 0], ['В', 1], ['Ю', 2], ['З', 3]].forEach(([s, k]) => { const a = k / 4 * 6.283 - Math.PI / 2; g.save(); g.translate(c + Math.cos(a) * c * .62, c + Math.sin(a) * c * .62); g.rotate(a + Math.PI / 2); g.fillText(s, 0, 0); g.restore(); });
  });
}
// the hull planks: horizontal boards (v = height along the hull side)
const hullTex = (base) => woodTex({ base, plank: 64, rep: [.45, .45] });

// ---------------------------------------------------------------- THE SHIP (local: bow toward +x, deck at y = 0)
function hullShape(inset) {
  const b = 2.8 - inset, st = -8.6 + inset, bow = 9.3 - inset * 1.8, s = new THREE.Shape();
  s.moveTo(st, -b + .5); s.quadraticCurveTo(st, -b, st + 1.2, -b); s.lineTo(2, -b); s.quadraticCurveTo(7.4, -b + .15, bow, 0);
  s.quadraticCurveTo(7.4, b - .15, 2, b); s.lineTo(st + 1.2, b); s.quadraticCurveTo(st, b, st, b - .5); s.closePath(); return s;
}
function ring(inset0, inset1, y0, h, mat) {           // a band around the hull: outline inset0 with the outline inset1 cut out
  const sh = hullShape(inset0); const hole = new THREE.Path(hullShape(inset1).getPoints(40)); sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 20 }); geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
  return new THREE.Mesh(geo, mat);
}
function sailGeo(w, h, bulge) {
  const geo = new THREE.PlaneGeometry(w, h, 12, 6); geo.rotateY(Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / (w / 2), y = p.getY(i) / (h / 2); p.setX(i, bulge * (1 - z * z) * (.65 + .35 * (1 - y * y))); }
  geo.computeVertexNormals(); return geo;
}
function buildShip({ night = false, detail = true } = {}) {
  const g = new THREE.Group(), o = {};
  const deckM = painted(woodTex({ base: night ? '#8a6a56' : '#c08a52', plank: 64, rep: [.32, .32] }));
  const hullM = painted(hullTex('#8a4e2c')), railM = painted(woodTex({ base: '#6e3e26', plank: 128, rep: [.5, .5] }));
  const hull = new THREE.Mesh((() => { const geo = new THREE.ExtrudeGeometry(hullShape(0), { depth: 2.9, bevelEnabled: false, curveSegments: 24 }); geo.rotateX(-Math.PI / 2); geo.translate(0, -2.9, 0); return geo; })(), [deckM, hullM]);
  g.add(hull);
  // bulwark: one piece, the outline with its inset cut out; the inside of it is painted (a blue band with a gold line)
  const bwM = painted(canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#7a4428'; c.fillRect(0, 0, w, h); c.fillStyle = '#5e3220'; for (let y = 0; y < h; y += 128) c.fillRect(0, y, w, 5);
    c.fillStyle = '#2f5aa0'; c.fillRect(0, h * .22, w, h * .3); c.fillStyle = '#e8b84a'; c.fillRect(0, h * .2, w, 10); c.fillRect(0, h * .52, w, 10);
    c.fillStyle = '#f0d070'; for (let x = 32; x < w; x += 128) { c.beginPath(); c.arc(x, h * .37, 16, 0, 6.29); c.fill(); }
  }, [.35, 1.1]));
  const bw = ring(0, .16, 0, .95, [painted(woodTex({ base: '#a0663c', rep: [.5, .5] })), bwM]); g.add(bw);
  const capRail = ring(-.03, .19, .95, .07, flat('#5a3020')); g.add(capRail);
  g.add(ring(-.05, 0, -.62, .3, flat('#2f5aa0')));                 // painted strakes on the outside, proud of the hull (no shared plane)
  g.add(ring(-.07, 0, -.24, .07, flat('#e8b84a')));
  // stern cabin with a door, two windows, a gold band and a railing on its roof
  const cabM = painted(woodTex({ base: '#a8643a', plank: 64, vertical: true, rep: [.6, .6] }));
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.2, 4.6), cabM); cab.position.set(-6.85, 1.1, 0); g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, .14, 5.0), railM); roof.position.set(-6.85, 2.27, 0); g.add(roof);
  const box = (sx, sy, sz, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
  const doorM = painted(woodTex({ base: '#6a3a24', plank: 96, vertical: true, rep: [1.4, 1.4] })), gold = flat('#e8b84a'), frameM = flat('#f0e2c0');
  box(.08, 1.85, .9, -5.16, .93, 0, doorM); box(.1, .1, 1.06, -5.14, 1.9, 0, frameM); for (const z of [-.5, .5]) box(.1, 1.9, .08, -5.14, .95, z, frameM);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), gold); knob.position.set(-5.09, .95, .3); g.add(knob);
  o.windows = [];
  for (const z of [-1.45, 1.45]) {
    const gl = box(.05, .62, .72, -5.18, 1.32, z, night ? new THREE.MeshBasicMaterial({ color: HDR(1.6, 1.05, .45) }) : flat('#4a6ab0')); o.windows.push(gl);
    box(.09, .08, .86, -5.13, 1.66, z, frameM); box(.09, .08, .86, -5.13, .98, z, frameM); for (const dz of [-.39, 0, .39]) box(.09, .7, .06, -5.13, 1.32, z + dz, frameM);
  }
  box(.1, .12, 4.62, -5.13, 2.06, 0, gold); box(.08, .06, 4.62, -5.12, .36, 0, gold);
  for (let k = 0; k <= 8; k++) box(.06, .5, .06, -5.2, 2.6, -2.3 + k * .575, railM);
  box(.08, .07, 4.7, -5.2, 2.86, 0, railM);
  // masts, yards, sails, bowsprit, rigging
  const mastM = painted(woodTex({ base: '#9a6438', vertical: true, rep: [.3, 2] })), sailM = painted(canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#f2e8d4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d2c4aa'; c.lineWidth = 4; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.fillStyle = '#e4d6bc'; c.fillRect(0, h * .02, w, 18); c.fillRect(0, h - 22, w, 18);
  }), { side: THREE.DoubleSide });
  for (const [mx, H, ys] of [[1.6, 15, [[5.6, 7.6, 4.0], [10.2, 6.0, 3.4]]], [5.9, 12.5, [[5.2, 6.2, 3.6], [9.2, 5.0, 2.9]]]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.13, .2, H, 12), mastM); m.position.set(mx, H / 2, 0); g.add(m);
    for (const [y, w, h] of ys) {
      const yd = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, w + .6, 8), mastM); yd.rotation.x = Math.PI / 2; yd.position.set(mx + .18, y + h + .05, 0); g.add(yd);
      const sl = new THREE.Mesh(sailGeo(w, h, .9), sailM); sl.position.set(mx + .25, y + h / 2, 0); sl.castShadow = true; g.add(sl);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .12, 12), railM); top.position.set(mx, H * .62, 0); g.add(top);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .45), flat('#c8323a', { side: THREE.DoubleSide })); flag.position.set(mx - .62, H - .3, 0); g.add(flag); o.flags = (o.flags || []).concat(flag);
    for (const s of [-1, 1]) for (const dx of [-.7, 0, .7]) {
      const a = V(mx, H * .62, 0), b = V(mx + dx, .98, s * 2.62), len = a.distanceTo(b);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, len, 4), flat('#3a2a2c')); c.position.copy(a).lerp(b, .5); c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); c.userData.noShadow = true; g.add(c);
    }
  }
  const bs = new THREE.Mesh(new THREE.CylinderGeometry(.08, .14, 5, 10), mastM); bs.position.set(10.9, 1.5, 0); bs.rotation.z = -1.2; g.add(bs);
  for (const [a, b] of [[V(5.9, 12.3, 0), V(13.0, 2.3, 0)], [V(1.6, 14.7, 0), V(5.9, 9, 0)]]) { const len = a.distanceTo(b), c = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, len, 4), flat('#3a2a2c')); c.position.copy(a).lerp(b, .5); c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); c.userData.noShadow = true; g.add(c); }
  // the wake: a white ring of foam around the hull at the waterline
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(22, 8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(1024, 512, (c, w, h) => {
    const R = rng(4); c.fillStyle = D('#f2f8ff', .9);
    for (let i = 0; i < 900; i++) { const a = R() * 6.283, rx = w * (.38 + R() * .06), ry = h * (.3 + R() * .07), x = w * .47 + Math.cos(a) * rx * (Math.cos(a) > 0 ? 1.05 : .92), y = h / 2 + Math.sin(a) * ry; c.beginPath(); c.ellipse(x, y, 6 + R() * 14, 4 + R() * 7, a, 0, 6.29); c.fill(); }
  }) }));
  foam.rotation.x = -Math.PI / 2; foam.position.set(.4, -1.57, 0); foam.userData.noShadow = true; g.add(foam);
  if (detail) {
    // the binnacle: a wooden pedestal, a brass bowl, the compass card, the needle, the paint on the glass
    const B = new THREE.Group(); B.position.set(-2.1, 0, 0); g.add(B); o.binnacle = B;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(.17, .24, .96, 16), painted(woodTex({ base: '#7a4422', vertical: true, rep: [.5, .5] }))); ped.position.y = .48; B.add(ped);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.3, .32, .08, 18), railM); foot.position.y = .04; B.add(foot);
    const brass = new THREE.MeshLambertMaterial({ color: '#e0a83c', emissive: '#4a3008' });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.28, .2, .16, 28), brass); bowl.position.y = 1.03; B.add(bowl);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.265, .022, 8, 40), brass); rim.rotation.x = Math.PI / 2; rim.position.y = 1.115; B.add(rim);
    const card = new THREE.Mesh(new THREE.CircleGeometry(.245, 48), new THREE.MeshBasicMaterial({ map: cardTex() })); card.rotation.x = -Math.PI / 2; card.position.y = 1.112; B.add(card);
    for (const s of [-1, 1]) { const bl = new THREE.Mesh(new THREE.SphereGeometry(.07, 14, 10), flat(s > 0 ? '#d8402e' : '#2f58b4')); bl.position.set(0, 1.0, s * .36); B.add(bl); }   // the corrector balls
    const pivot = new THREE.Group(); pivot.position.y = 1.118; B.add(pivot); const dip = new THREE.Group(); pivot.add(dip);
    const half = (col, s) => { const sh = new THREE.Shape(); sh.moveTo(0, -.026); sh.lineTo(s * .2, 0); sh.lineTo(0, .026); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; dip.add(m); };
    half(HDR(.95, .14, .12), 1); half(HDR(.85, .86, .95), -1);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .01, 12), brass); cap.position.y = .004; dip.add(cap);
    o.needle = { pivot, dip };
    const pc = document.createElement('canvas'); pc.width = pc.height = 512;
    const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
    const paint = new THREE.Mesh(new THREE.CircleGeometry(.25, 48), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false })); paint.rotation.x = -Math.PI / 2; paint.position.y = 1.13; paint.renderOrder = 2; B.add(paint);
    o.paint = { pc, pg: pc.getContext('2d'), ptex, key: '' };
    // the wheel (axis along x) on its post; the rope that ties it (shown from scene 6 on)
    const Wh = new THREE.Group(); Wh.position.set(-3.4, 1.32, 0); g.add(Wh); o.wheel = Wh;
    const wood = painted(woodTex({ base: '#8a4a26', rep: [.3, .3] }));
    const rimW = new THREE.Mesh(new THREE.TorusGeometry(.56, .045, 8, 48), wood); rimW.rotation.y = Math.PI / 2; Wh.add(rimW);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, 1.5, 8), wood); sp.rotation.x = k * Math.PI / 4; Wh.add(sp);
      for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.CylinderGeometry(.04, .03, .16, 8), wood); hd.rotation.x = k * Math.PI / 4; hd.position.set(0, s * .7 * Math.cos(k * Math.PI / 4), s * -.7 * Math.sin(k * Math.PI / 4)); Wh.add(hd); }
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .16, 16), brass); hub.rotation.z = Math.PI / 2; Wh.add(hub);
    box(.24, 1.3, .26, -3.56, .65, 0, railM);
    const ropeM = painted(canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#d0aa6a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a3a'; c.lineWidth = 7; for (let x = -h; x < w; x += 26) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); } }, [6, 1]));
    const R = new THREE.Group(); g.add(R); o.rope = R;
    const helix = (a, b, turns, r, n = 90) => { const pts = []; const d = b.clone().sub(a), ax = d.clone().normalize(), u = V(1, 0, 0).cross(ax).normalize(); if (u.length() < .1) u.set(0, 0, 1); const v = ax.clone().cross(u);
      for (let i = 0; i <= n; i++) { const k = i / n, ang = k * turns * 6.283; pts.push(a.clone().addScaledVector(d, k).addScaledVector(u, Math.cos(ang) * r).addScaledVector(v, Math.sin(ang) * r)); }
      return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, .034, 7), ropeM); };
    R.add(helix(V(-3.42, .74, 0), V(-3.5, .18, 0), 5, .2));                     // rim bottom lashed down to the post
    R.add(helix(V(-3.4, 1.32 - .2, .52), V(-3.2, .1, 1.5), 4, .1));            // rim side to a cleat on deck
    R.add(helix(V(-3.4, 1.32 - .2, -.52), V(-3.2, .1, -1.5), 4, .1));
    for (let k = 0; k < 7; k++) { const a = -.9 + k * .3, tr = new THREE.Mesh(new THREE.TorusGeometry(.075, .03, 6, 14), ropeM); tr.position.set(-3.4, 1.32 - Math.cos(a) * .56, Math.sin(a) * .56); tr.rotation.x = a; R.add(tr); }
    for (const z of [-1.5, 1.5]) { const cl = new THREE.Mesh(new THREE.BoxGeometry(.3, .1, .12), flat('#3a3040')); cl.position.set(-3.2, .06, z); R.add(cl); }
    // deck things: barrels, crates, a coil of rope, a grating, the paint bucket
    const barM = painted(woodTex({ base: '#9a6034', vertical: true, rep: [.6, .6] })), iron = flat('#3a3448');
    for (const [x, z] of [[3.6, 1.95], [4.25, 1.85], [3.9, 1.3], [3.3, -2.05]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.3, .27, .82, 18), barM); b.position.set(x, .41, z); g.add(b); for (const y of [.15, .67]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.29, .018, 6, 24), iron); r.rotation.x = Math.PI / 2; r.position.set(x, y, z); r.userData.noShadow = true; g.add(r); } }
    const crM = painted(woodTex({ base: '#b88450', rep: [.7, .7] }));
    for (const [x, z, s] of [[4.6, -1.9, .7], [5.2, -2.0, .55], [4.7, -1.85, .5]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crM); c.position.set(x, x === 4.7 ? .7 + s / 2 : s / 2, z); g.add(c); }
    for (let k = 0; k < 4; k++) { const cr = new THREE.Mesh(new THREE.TorusGeometry(.34 - k * .07, .035, 6, 28), ropeM); cr.rotation.x = Math.PI / 2; cr.position.set(.2, .035 + k * .045, 1.85); g.add(cr); }
    const grate = new THREE.Mesh(new THREE.BoxGeometry(1.4, .1, 1.2), painted(canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2430'; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) c.fillRect(i * 32 - 10, j * 32 - 10, 20, 20); }))); grate.position.set(-.2, .05, -.2); g.add(grate);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.12, .1, .22, 16), flat('#8a90a8')); bucket.position.set(-1.62, .11, -.62); g.add(bucket);
    const pnt = new THREE.Mesh(new THREE.CircleGeometry(.105, 16), flat('#1e1a28')); pnt.rotation.x = -Math.PI / 2; pnt.position.set(-1.62, .215, -.62); g.add(pnt);
    // a ship's lantern on the cabin wall (the night's warm key)
    const L = new THREE.Group(); L.position.set(-5.0, 1.95, -.95); g.add(L); o.lantern = L;
    const lg = new THREE.Mesh(new THREE.BoxGeometry(.18, .26, .18), new THREE.MeshBasicMaterial({ color: night ? HDR(2.8, 1.9, .7) : HDR(.9, .8, .55) })); L.add(lg);
    for (const y of [-.15, .15]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.24, .05, .24), iron); p.position.y = y; L.add(p); }
    const rf = new THREE.Mesh(new THREE.ConeGeometry(.17, .14, 4), iron); rf.position.y = .24; rf.rotation.y = Math.PI / 4; L.add(rf);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.2, .04, .04), iron); arm.position.set(-.12, .32, 0); L.add(arm);
    L.traverse(m => { if (m.isMesh) m.userData.noShadow = true; });
  }
  return { g, ...o };
}
// paint on the compass glass: thick dark strokes along a zigzag; `clean` = the patch the rag wiped
const PAINT_ROWS = 7;
function strokeAt(u) {                       // disc coords (-1..1), the path the brush follows
  const k = Math.min(PAINT_ROWS - 1e-6, u * PAINT_ROWS), row = Math.floor(k), f = k - row, z = -.86 + row * (1.72 / (PAINT_ROWS - 1));
  const half = Math.sqrt(Math.max(.05, 1 - z * z)) * 1.05, x = (row % 2 ? 1 : -1) * (-half + 2 * half * f);
  return [x, z + Math.sin(f * 9) * .03];
}
function drawPaint(P, p, clean) {
  const key = p.toFixed(3) + '|' + clean.toFixed(2); if (P.key === key) return; P.key = key;
  const g = P.pg, w = 512, c = w / 2;
  g.clearRect(0, 0, w, w); g.save(); g.beginPath(); g.arc(c, c, c, 0, 6.29); g.clip();
  g.fillStyle = D('#1d1926'); g.strokeStyle = D('#1d1926'); g.lineCap = 'round'; g.lineWidth = 92;
  const N = 300, end = Math.floor(N * p);
  if (end > 0) { g.beginPath(); for (let i = 0; i <= end; i++) { const [x, z] = strokeAt(Math.min(p, i / N)); const X = c + x * c, Y = c + z * c; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } const [x, z] = strokeAt(p); g.lineTo(c + x * c, c + z * c); g.stroke(); }
  g.strokeStyle = D('#3a3448', .6); g.lineWidth = 5; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(c - c * .8, c - c * .7 + i * 70); g.lineTo(c + c * .8 * Math.min(1, p * 3 - i * .3), c - c * .7 + i * 70 + 6); if (p > i / 7) g.stroke(); }   // brush marks
  if (clean > 0) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(c + c * .22, c + c * .12, c * .42 * clean, c * .24 * clean, -.4, 0, 6.29); g.fill(); g.globalCompositeOperation = 'source-over'; }
  g.restore(); P.ptex.needsUpdate = true;
}

// ---------------------------------------------------------------- SETS
function buildDeck(scene, x0, night) {
  const ship = buildShip({ night }); ship.g.position.x = x0; scene.add(ship.g);
  const sea = ocean(scene, x0, night ? { base: '#1f3a78', hi: '#6a8ad8', lo: '#152a5a' } : { base: '#2f72c4', hi: '#a8d4f4', lo: '#1f5094' });
  const L = new THREE.Group(); scene.add(L);
  if (!night) {
    // a low afternoon sun ahead-left of the bow: the masts and sails throw long shadows across the deck
    const sunDir = V(-.55, -.36, .75).normalize();               // the direction the light travels
    L.add(new THREE.HemisphereLight('#a9c0ff', '#6c5a8a', 1.55));
    const sun = dirLight('#ffd49a', 3.4, V(x0 - .5, 0, 0), sunDir, 11); L.add(sun); L.add(sun.target);
    const sp = V(x0, 0, 0).addScaledVector(sunDir, -330); sp.y = Math.max(sp.y, 60);
    const disc = orb(scene, sp, HDR(3.2, 2.7, 1.9), 26), halo = orb(scene, sp, HDR(1.0, .75, .45), 110); halo.material.opacity = .5; addBlend(halo.material);
    sets.deck = { g: ship.g, L, sea, ship, sunDir, extra: [disc, halo],
      bg: skyTex({ zen: '#2f6ad4', mid: '#7fb2ec', hor: '#e8eef4', sea: '#5a86c0', sun: sp.clone().sub(V(x0, 0, 0)), clouds: 26 }), fog: new THREE.Fog(D('#cfe0f2'), 60, 330) };
  } else {
    const moonDir = V(-.4, -.5, .77).normalize();
    L.add(new THREE.HemisphereLight('#5a6ad0', '#2c2058', 1.35));
    const moon = dirLight('#a8bcff', 1.7, V(x0 - 2, 0, 0), moonDir, 9); L.add(moon); L.add(moon.target);
    const lp = new THREE.PointLight('#ffb466', 7.5, 9, 1.3); lp.position.set(x0 - 4.85, 1.95, -.85); lp.castShadow = true; lp.shadow.mapSize.set(1024, 1024); lp.shadow.camera.near = .1; lp.shadow.bias = -.003; lp.shadow.normalBias = .04; L.add(lp);
    for (const z of [-1.45, 1.45]) { const wl = new THREE.PointLight('#ff9c50', 1.6, 3.5, 1.5); wl.position.set(x0 - 4.8, 1.3, z); L.add(wl); }
    const mp = V(x0, 0, 0).addScaledVector(moonDir, -330);
    const disc = orb(scene, mp, HDR(2.4, 2.4, 2.7), 20), halo = orb(scene, mp, HDR(.5, .55, .9), 70); halo.material.opacity = .45; addBlend(halo.material);
    const lglow = glow(scene, [x0 - 5.0, 1.95, -.95], '#ffb25c', 1.1, .55);
    sets.night = { g: ship.g, L, sea, ship, moonDir, lampPos: V(x0 - 5.0, 1.95, -.95), extra: [disc, halo, lglow, ...constellation(scene, x0)],
      bg: skyTex({ zen: '#0e1236', mid: '#28286a', hor: '#4a3e86', sea: '#1c2452', stars: 2600 }), fog: new THREE.Fog(D('#2a2a64'), 50, 300) };
  }
  shadows(ship.g);
}
// stars that bloom and the lines between them: the Big Dipper and the line from its pointers to the Pole Star
function constellation(scene, x0) {
  const C0 = V(x0 - 2, 1.5, 0), d0 = V(-1, .6, -.55).normalize(), right = d0.clone().cross(V(0, 1, 0)).normalize(), up = right.clone().cross(d0).normalize();
  const P = ([a, b]) => C0.clone().addScaledVector(d0, 360).addScaledVector(right, a * 4.2).addScaledVector(up, b * 4.2);
  const dipper = [[-7, -2], [-4.4, -1], [-2, -.4], [.2, -.9], [.6, -3.4], [3.6, -4], [3.4, -1.4]], pole = [5.2, 7.6];
  const out = [];
  [...dipper, pole].forEach((p, i) => { const s = orb(scene, P(p), i === 7 ? HDR(3.6, 3.4, 2.6) : HDR(2.6, 2.7, 3.2), i === 7 ? 9 : 6); out.push(s); });
  const lm = addBlend(new THREE.MeshBasicMaterial({ color: '#cfe0ff', opacity: .45, fog: false }));
  const seg = (a, b, r = .55, m = lm) => { const A = P(a), B = P(b), t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m); t.position.copy(A).lerp(B, .5); t.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); t.layers.set(1); scene.add(t); out.push(t); };
  for (let i = 0; i < 6; i++) seg(dipper[i], dipper[i + 1]); seg(dipper[3], dipper[6]);
  const pm = addBlend(new THREE.MeshBasicMaterial({ color: HDR(1.5, 1.35, .9), opacity: .55, fog: false }));
  for (let k = 0; k < 6; k++) { const a = k / 6, b = a + .1; const L = (u) => [dipper[5][0] + (pole[0] - dipper[5][0]) * u, dipper[5][1] + (pole[1] - dipper[5][1]) * u]; seg(L(a + .03), L(b), .7, pm); }   // the pointer line, dashed
  return out;
}
function buildStorm(scene) {
  const x0 = 200, ship = buildShip({ detail: false }); ship.g.position.x = x0; scene.add(ship.g);
  const sea = ocean(scene, x0, { base: '#285c9e', hi: '#9cc4ea', lo: '#1a4078' });
  const g = new THREE.Group(); scene.add(g);
  // reefs ahead: dark jagged rocks with foam around them
  const R = rng(8), rockM = flat('#5c5478', { flatShading: true }), foamM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(256, 256, (c) => { const r = rng(2); c.fillStyle = D('#eef6ff', .85); for (let i = 0; i < 160; i++) { const a = r() * 6.283, rr = 70 + r() * 40; c.beginPath(); c.ellipse(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 8 + r() * 10, 5 + r() * 6, a, 0, 6.29); c.fill(); } }) });
  dyn.reefs = [];
  for (let i = 0; i < 18; i++) {
    const x = x0 + 34 + R() * 40, z = (R() - .5) * 60 + (i < 4 ? 0 : (R() < .5 ? -8 : 8)), r = .9 + R() * 2.2, h = 2 + R() * 4.5;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5 + Math.floor(R() * 3), 2), rockM); rock.position.set(x, -1.6 + h * .32, z); rock.rotation.set((R() - .5) * .4, R() * 6, (R() - .5) * .5); g.add(rock);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(r * 3.2, r * 3.2), foamM); f.rotation.x = -Math.PI / 2; f.position.set(x, -1.56, z); f.userData.noShadow = true; g.add(f);
    dyn.reefs.push(V(x, -1, z));
  }
  // the storm: a bank of heavy clouds, dark bellies, lighter tops
  const cdark = flat('#3e3864'), clight = flat('#6e6898');
  for (let i = 0; i < 46; i++) {
    const x = x0 + 75 + R() * 70, z = (R() - .5) * 170, y = 7 + R() * 20, s = 8 + R() * 12;
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), y > 18 ? clight : cdark); c.scale.set(s, s * (.42 + R() * .2), s); c.position.set(x, y, z); c.userData.noShadow = true; g.add(c);
  }
  // a lightning bolt (HDR, blooms), shown for a few frames
  const pts = []; let p = V(x0 + 82, 22, -6); for (let i = 0; i < 9; i++) { pts.push(p.clone()); p = p.clone().add(V((R() - .5) * 3, -2.6, (R() - .5) * 3)); }
  dyn.bolt = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, .22, 5), new THREE.MeshBasicMaterial({ color: HDR(3.5, 3.4, 4.2), fog: false })); dyn.bolt.layers.set(1); dyn.bolt.visible = false; scene.add(dyn.bolt);
  const L = new THREE.Group(); scene.add(L);
  const sunDir = V(.82, -.32, -.47).normalize();
  L.add(new THREE.HemisphereLight('#94a6e0', '#4a3e70', 1.5));
  const sun = dirLight('#ffcc88', 3.0, V(x0 + 6, 0, 0), sunDir, 16, { far: 100 }); L.add(sun); L.add(sun.target); dyn.stormSun = sun;
  const sp = V(x0, 0, 0).addScaledVector(sunDir, -330);
  const disc = orb(scene, sp, HDR(3.2, 2.6, 1.7), 26), halo = orb(scene, sp, HDR(1.0, .7, .4), 110); halo.material.opacity = .5; addBlend(halo.material);
  sets.storm = { g, L, sea, ship, sunDir, extra: [disc, halo], bg: skyTex({ zen: '#3c64b8', mid: '#86a8dc', hor: '#dfe4ee', sea: '#4a6aa0', sun: sp.clone().sub(V(x0, 0, 0)), storm: V(1, 0, 0), clouds: 10, cloudShade: '#8a84b0' }), fog: new THREE.Fog(D('#b8bcd8'), 45, 260) };
  shadows(ship.g); shadows(g);
  // fog over the reefs
  smokes.fog = new Smoke(scene, { color: '#d4d2e6', maxPoints: 900, H: C.H });
  for (let i = 0; i < 9; i++) smokes.fog.wisps.push({ n: 70, size: 9, alpha: .16, speed: .02, seed: i, on: t => dyn.where === 'storm',
    path: (u, t, k) => [x0 + 30 + u * 50 + Math.sin(k * 1.7 + i) * 4, -.6 + Math.sin(k * .9 + i * 2) * 1.6 + 1.2, -32 + i * 8 + Math.sin(u * 7 + i) * 4] });
}
function buildPort(scene) {
  const x0 = 300, ship = buildShip({ detail: true }); ship.g.position.x = x0; scene.add(ship.g); ship.rope.visible = true;
  const sea = ocean(scene, x0, { base: '#2c8ec8', hi: '#b4e6f6', lo: '#1e6aa0' });
  const g = new THREE.Group(); scene.add(g);
  const grass = painted(canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#5aa84a'; c.fillRect(0, 0, w, h); const r = rng(6); c.strokeStyle = '#3f8a3a'; c.lineWidth = 3; for (let i = 0; i < 500; i++) { const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y - 10); c.stroke(); } }, [4, 4]));
  const sand = flat('#ecd29a');
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(60, 64, 1.6, 48), sand); beach.scale.z = .45; beach.position.set(x0 + 10, -1.5, -58); g.add(beach);
  for (const [x, z, s, h] of [[x0 - 30, -70, 40, 14], [x0 + 15, -78, 46, 20], [x0 + 55, -66, 34, 12], [x0 - 5, -60, 26, 7]]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), grass); hl.scale.set(s, h, s * .5); hl.position.set(x, -1.5, z); g.add(hl); }
  // houses on the shore: white and yellow walls, red roofs
  const R = rng(12);
  for (let i = 0; i < 9; i++) {
    const x = x0 - 12 + i * 5.5 + R() * 2, z = -36 - R() * 6, w = 3 + R() * 1.6, h = 2.6 + R() * 1.4;
    const hs = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), flat(i % 2 ? '#f2e6c8' : '#f4d27a')); hs.position.set(x, -.3 + h / 2, z); g.add(hs);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(w * .78, 1.6, 4), flat('#c8463a')); rf.rotation.y = Math.PI / 4; rf.scale.z = .7; rf.position.set(x, -.3 + h + .8, z); g.add(rf);
    for (const dx of [-.6, .6]) { const wn = new THREE.Mesh(new THREE.BoxGeometry(.5, .6, .08), flat('#3f6aa8')); wn.position.set(x + dx * w * .4, -.3 + h * .55, z + 1.52); g.add(wn); }
  }
  // the lighthouse on its rock: red and white bands, a glowing lamp room
  const lx = x0 - 9, lz = -40;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6, 0), flat('#7a7090', { flatShading: true })); rock.scale.set(1.2, .5, 1); rock.position.set(lx, -1.2, lz); g.add(rock);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.9, 14, 24), painted(canvasTex(256, 512, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#f4f0ea' : '#d43c36'; c.fillRect(0, i * h / 6, w, h / 6); } }))); tower.position.set(lx, 8.6, lz); g.add(tower);
  const gal = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, .25, 24), flat('#3a3448')); gal.position.set(lx, 15.7, lz); g.add(gal);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 16), new THREE.MeshBasicMaterial({ color: HDR(2.8, 2.3, 1.2) })); lamp.position.set(lx, 16.6, lz); g.add(lamp);
  const lroof = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.4, 16), flat('#d43c36')); lroof.position.set(lx, 18.1, lz); g.add(lroof);
  const lglow = glow(scene, [lx, 16.6, lz], '#ffd27a', 9, .55);
  // the pier: planks on piles, bollards, a lamp post
  const plank = painted(woodTex({ base: '#b07a45', rep: [3, .3] }));
  const pier = new THREE.Mesh(new THREE.BoxGeometry(30, .22, 2.6), plank); pier.position.set(x0 + 14, -.45, -6.8); g.add(pier);
  for (let k = 0; k < 11; k++) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 2.2, 8), flat('#6e4a30')); p.position.set(x0 + 0 + k * 2.8, -1.2, -6.8 + s * 1.2); g.add(p); }
  for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, .4, 10), flat('#3a3448')); b.position.set(x0 + 2 + k * 6, -.14, -5.7); g.add(b); }
  const pier2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, .22, 30), plank); pier2.position.set(x0 + 29, -.45, -20); g.add(pier2);
  const L = new THREE.Group(); scene.add(L);
  const sunDir = V(-.5, -.45, -.74).normalize();
  L.add(new THREE.HemisphereLight('#b4ccff', '#7a6a90', 1.6));
  const sun = dirLight('#ffd8a0', 3.3, V(x0, 0, -2), sunDir, 13); L.add(sun); L.add(sun.target); dyn.portSun = sun;
  sets.port = { g, L, sea, ship, sunDir, extra: [lglow], bg: skyTex({ zen: '#2a6ad8', mid: '#80bcf0', hor: '#f0f2ea', sea: '#4a92c8', clouds: 30, sun: V(.5, .45, .74) }), fog: new THREE.Fog(D('#d6e6f4'), 70, 320) };
  shadows(ship.g); shadows(g);
}
function buildHold(scene) {
  const x0 = HX, g = new THREE.Group(); g.position.x = x0; scene.add(g);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), painted(woodTex({ base: '#9a6a44', rep: [1.4, 1.4] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wallM = painted(woodTex({ base: '#6a7ab8', seam: '#3a4478', rep: [1.6, .9] }));          // planks painted blue-grey: the cool half of the frame
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), wallM); back.position.set(0, 1.5, -2.8); g.add(back);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.2), wallM); sw.position.set(s * 3.6, 1.5, 0); sw.rotation.set(0, -s * Math.PI / 2, -s * .16); g.add(sw); }
  const ribM = painted(woodTex({ base: '#8a5a36', vertical: true, rep: [.4, .8] }));
  for (const x of [-3, -1.5, 0, 1.5, 3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.8, .16), ribM); r.position.set(x, 1.4, -2.7); g.add(r); }
  // the ceiling (the deck above) with an open hatch; beams across
  const ceilM = painted(woodTex({ base: '#7a5034', rep: [1, 1] }));
  for (const [w, d, x, z] of [[3.6, 6, -2.7, 0], [3.6, 6, 2.7, 0], [1.8, 2.2, 0, -1.9], [1.8, 2.2, 0, 1.9]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, .14, d), ceilM); c.position.set(x, 2.95, z); g.add(c); }
  for (const z of [-2.2, -.8, .8, 2.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(9, .2, .2), ribM); b.position.set(0, 2.78, z); g.add(b); }
  // a ladder up to the hatch, crates, sacks
  for (const s of [-1, 1]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(.07, 3.1, .07), ribM); rl.position.set(.5 + s * .25, 1.45, -.35); rl.rotation.x = .25; g.add(rl); }
  for (let k = 0; k < 8; k++) { const rg = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .05), ribM); rg.position.set(.5, .2 + k * .35, -.35 + Math.tan(.25) * (1.45 - (.2 + k * .35))); g.add(rg); }
  const crM = painted(woodTex({ base: '#b88450', rep: [.7, .7] }));
  for (const [x, z, s] of [[2.6, -2.0, .8], [2.9, -1.1, .7], [-2.9, -1.9, .75]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crM); c.position.set(x, s / 2, z); g.add(c); }
  // the iron: a pyramid of dark bars on the floor
  const ironM = flat('#4c5370'), topM = flat('#6c7494');
  const ingot = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .13, .17), [ironM, ironM, topM, ironM, ironM, ironM]); return m; };
  dyn.pile = V(x0, .3, -1.1);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) for (const zz of [-.12, .12]) { const m = ingot(); m.position.set(-.82 + row * .27 + i * .54, .065 + row * .135, -1.1 + zz); g.add(m); }
  dyn.lastIngot = ingot(); dyn.lastIngot.position.set(.0, .065 + 3 * .135, -1.1); g.add(dyn.lastIngot);
  // the magnetic field: rings that spread from the pile, arcs over it (HDR blue, additive, they bloom)
  const fm = (op) => addBlend(new THREE.MeshBasicMaterial({ color: HDR(.6, 1.2, 3.0), opacity: op, side: THREE.DoubleSide }));
  dyn.waves = [];
  for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.RingGeometry(.94, 1.0, 64), fm(.6)); r.rotation.x = -Math.PI / 2; r.position.set(x0, .25, -1.1); r.layers.set(1); scene.add(r); dyn.waves.push(r); }
  dyn.arcs = [];
  for (let k = 0; k < 5; k++) { const rr = .35 + k * .17, pts = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; pts.push(V(x0 - Math.cos(a) * rr * 1.5, .3 + Math.sin(a) * rr, -1.1 + (k - 2) * .05)); }
    const a = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .012, 5), fm(.5)); a.layers.set(1); scene.add(a); dyn.arcs.push(a); }
  const L = new THREE.Group(); scene.add(L);
  L.add(new THREE.HemisphereLight('#8a96e0', '#3e3462', 1.3));
  const spot = new THREE.SpotLight('#ffcf8a', 9, 0, .42, .3, 0); spot.position.set(x0 + .2, 9, .6); spot.target.position.set(x0 - .3, 0, -.6); spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048); spot.shadow.camera.near = 3; spot.shadow.camera.far = 14; spot.shadow.bias = -.0006; spot.shadow.normalBias = .03; L.add(spot); L.add(spot.target);
  const blue = new THREE.PointLight('#5c8cff', 6, 4.5, 1.4); blue.position.set(x0, .9, -.7); L.add(blue); dyn.blueLight = blue;
  const lan = new THREE.PointLight('#ffb060', 3, 6, 1.4); lan.position.set(x0 - 2.4, 2.1, -1.8); L.add(lan);
  const lg = new THREE.Mesh(new THREE.BoxGeometry(.16, .24, .16), new THREE.MeshBasicMaterial({ color: HDR(2.8, 1.9, .7) })); lg.position.set(-2.4, 2.25, -1.8); g.add(lg);
  const lgl = glow(scene, [x0 - 2.4, 2.25, -1.8], '#ffb25c', .9, .45);
  const hb = beam(scene, [x0 + .1, 3.05, .45], [x0 - .45, .05, -.85], { r0: .7, r1: 1.0, color: '#ffe2a8', strength: .17 });
  sets.hold = { g, L, extra: [lgl, hb, ...dyn.waves, ...dyn.arcs], bg: null, fog: null, hatch: spot.position.clone() };
  shadows(g);
  smokes.motes = new Smoke(scene, { color: '#fff0d0', maxPoints: 260, H: C.H, additive: true, near: 1.5 });
  const hash = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  smokes.motes.wisps.push({ n: 200, size: .008, alpha: .55, speed: .04, on: () => dyn.where === 'hold',
    path: (u, t, i) => { const y = 3 * hash(i, 2); return [x0 + .1 - (3 - y) * .18 + (hash(i, 1) - .5) * 1.1 + Math.sin(t * .5 + i) * .05, y, .45 - (3 - y) * .43 + (hash(i, 3) - .5) * 1.1]; } });
}

// ---------------------------------------------------------------- CAST (the same look in every scene)
export const LOOK = {
  kapitan: { hat: 'tricorn', hatColor: '#2b2f5a', beard: '#f4f1ec', beardLen: .78, mustache: '#e6e1da', cloth: '#2f58b4', buttons: '#e8b84a', epaulettes: '#e8b84a', sash: '#5a3a2e', height: 1.74, headW: 282, headH: 262 },
  pomosh: { pattern: 'hstripes', cloth: '#f4f2ee', clothDark: '#c9c6d8', stripe: '#27407c', hair: '#4a2e22', collar: false, height: 1.7, headW: 268, headH: 250 },
  matros1: { hat: 'bandana', hatColor: '#c8323a', cloth: '#d9a441', buttons: '#7a4a2a', mustache: true, hair: '#3a2a24', height: 1.66 },
  matros2: { hat: 'kulah', hatColor: '#3d6aa8', cloth: '#3f8a6a', pocket: true, height: 1.62, headW: 262, headH: 246 },
  matros3: { hat: 'bandana', hatColor: '#3a7ab8', cloth: '#b8563a', pattern: 'stripes', hair: '#2e2026', height: 1.7, mustache: '#3a2a24' },
};

// ---------------------------------------------------------------- CAMERA (seconds come from words)
let T = {};
function cameraPath() {
  const t = W;
  const keys = [
    // hook: the captain painting -> the compass going black -> the brush -> the whole ship alone in the ocean
    { t: 0, pos: [-.85, 1.5, 1.3], look: [-2.15, 1.28, -.35], fov: 46, creep: .3, drift: .05 },
    { t: t('намертво') + .1, dur: .28, move: 'whip', pos: [-1.76, 1.74, .5], look: [-2.1, 1.1, -.03], fov: 40, creep: .32, drift: .03 },
    { t: t('черной') + .15, dur: .55, pos: [-1.15, 1.5, .95], look: [-2.15, 1.25, -.25], fov: 46, creep: .3, drift: .04 },
    { t: t('океана.') + .25, dur: 1.0, pos: [11, 12.5, 19], look: [-1, 1.5, 0], fov: 55, creep: .22 },
    // the sailors: one taps his temple
    { t: T[2] + .4, dur: .65, pos: [-1.35, 1.5, 1.7], look: [.6, 1.2, -1.6], fov: 50, creep: .28, drift: .08 },
    // whip pan to the open sea: from above, pulling out until the empty horizon shows
    { t: T[3] + .12, dur: .32, move: 'whip', pos: [203, 44, 14], look: [200.8, 0, 0], fov: 40, creep: .1, drift: .05 },
    { t: T[4] - .15, dur: 3.1, pos: [184, 17, 27], look: [214, 1, -8], fov: 55, creep: .12 },
    // low behind the ship: reefs and the storm ahead
    { t: T[4] + 1.7, dur: 1.8, pos: [196, 3.8, 12], look: [240, 4, -4], fov: 50, creep: .3 },
    // back on deck: the mate runs with the rag; a fast push onto his hands
    { t: T[5] + .12, dur: .32, move: 'whip', pos: [.3, 1.45, 2.9], look: [-1.6, 1.1, .2], fov: 50, creep: .22, drift: .06 },
    { t: t('оттирать') + .28, dur: .35, pos: [-1.6, 1.55, .9], look: [-2.08, 1.12, 0], fov: 40, creep: .3, drift: .03 },
    // the captain slaps his hands away; the wheel is tied behind them
    { t: T[6] + .4, dur: .55, pos: [.6, 1.5, .6], look: [-2.6, 1.3, -.2], fov: 52, creep: .26, drift: .06 },
    // the crew closes in, the camera pushes slowly onto the faces
    { t: T[7] + .35, dur: .8, pos: [.9, 1.7, .5], look: [-2.6, 1.4, -.75], fov: 58, creep: .34, drift: .07 },
    // whip pan to the port: low at the water, then a tilt up to the cheering crew, the pier and the lighthouse
    { t: T[8] + .12, dur: .32, move: 'whip', pos: [302, -1.05, 9.5], look: [297, -.6, 0], fov: 52, creep: .2 },
    { t: T[8] + 3.4, dur: 2.7, pos: [304, 2.6, 9.5], look: [300, 1.0, -4], fov: 50, creep: .25 },
    // the one hard cut: back before the voyage, the hold
    { t: T[9], move: 'cut', pos: [HX + 2.6, 1.55, 3.4], look: [HX, .8, -1], fov: 50, creep: .22, drift: .06 },
    { t: t('намагниченного') + .35, dur: 2.1, pos: [HX + .9, .9, .95], look: [HX, .32, -1.15], fov: 42, creep: .3 },
    // the clean compass: the needle goes mad
    { t: T[10] + .12, dur: .32, move: 'whip', pos: [-1.68, 1.64, .44], look: [-2.1, 1.1, -.03], fov: 44, creep: .34, drift: .03 },
    // night: the captain at the tied wheel under the stars; a slow pull out to the end
    { t: T[11] + .12, dur: .32, move: 'whip', pos: [NX - 1.6, 1.2, 2.0], look: [NX - 4.0, 2.2, .3], fov: 52, creep: .12, drift: .04 },
    { t: DUR - .3, dur: 5.2, pos: [NX + 1.0, 1.6, 4.3], look: [NX - 4.8, 2.4, -.3], fov: 54, creep: .1 },
  ];
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(t('ударил') + .05, 1.0); cp.kick(t('сгинуть') + .05, .6); cp.kick(t('железа.') - .02, .5);
  cp.kick(t('стрелка') + .02, .45); cp.kick(t('ума', 2) + .02, .55); cp.kick(t('врать.') + .02, .7);   // the needle's jolts
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .55) * FPS) / FPS;
  T = { 1: 0, 2: W('Матросы'), 3: W('Вокруг'), 4: W('Без'), 5: W('Старший'), 6: W('Но', 1), 7: W('Команда'), 8: W('Но', 2), 9: W('Оказалось,'), 10: W('Из-за'), 11: W('Хитрый') };
  const { scene } = ctx;
  await document.fonts.ready;
  buildDeck(scene, 0, false); buildDeck(scene, NX, true); buildStorm(scene); buildPort(scene); buildHold(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  cast.kapitanP = new Toon(LOOK.kapitan, scene);          // a second card of the captain for the port ship (same look)
  // the brush: origin at the bristle tip, +y up the handle
  const br = new THREE.Group();
  const h = new THREE.Mesh(new THREE.CylinderGeometry(.011, .009, .24, 8), flat('#b8763a')); h.position.y = .17; br.add(h);
  const fe = new THREE.Mesh(new THREE.CylinderGeometry(.016, .014, .04, 10), flat('#b8bcc8')); fe.position.y = .05; br.add(fe);
  const bt = new THREE.Mesh(new THREE.CylinderGeometry(.02, .008, .05, 10), flat('#1d1926')); bt.position.y = .02; br.add(bt);
  br.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(br); dyn.brush = br; dyn.brushAxis = V(.3, .85, .42).normalize(); br.quaternion.setFromUnitVectors(V(0, 1, 0), dyn.brushAxis);
  // the rag in the mate's 3D hand
  const rag = new THREE.Mesh(new THREE.IcosahedronGeometry(.07, 1), flat('#f6f3ee', { flatShading: true })); rag.scale.set(1.3, .45, 1); rag.castShadow = true; scene.add(rag); dyn.rag = rag;
  dyn.armK = new Arm3D(scene, cast.kapitan); dyn.armK2 = new Arm3D(scene, cast.kapitan); dyn.armP = new Arm3D(scene, cast.pomosh);
  dyn.cam = cameraPath();
  // sound cue table for audio/mix.py
  const cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  cue(T[3] - .1, 'whoosh'); cue(T[5] - .1, 'whoosh'); cue(T[8] - .1, 'whoosh');          // keep these three first: mix.py reads the sections from them
  cue(W('намертво') - .1, 'whoosh'); cue(T[10] - .1, 'whoosh'); cue(T[11] - .1, 'whoosh');
  cue(0, 'stir', { dur: W('краской') + .3 }); cue(W('океана.') - .7, 'rise', { dur: 1.1 });
  cue(T[3] + .2, 'wind', { dur: T[5] - T[3] - .4 }); cue(W('сгинуть') + .05, 'boom');
  cue(W('оттирать') + .3, 'scrape', { dur: W('ударил') - W('оттирать') - .2 }); cue(W('ударил') + .05, 'cut');
  cue(W('земля,'), 'shimmer'); cue(T[9], 'cut'); cue(W('железа.') - .02, 'boom');
  cue(T[10] + .3, 'pen', { dur: T[11] - T[10] - .4 }); cue(W('звездам.') - .6, 'shimmer');
}

// ---------------------------------------------------------------- PER FRAME
const SETS = ['deck', 'storm', 'port', 'night', 'hold'];
const vis = (s, on) => { const o = sets[s]; o.g.visible = on; o.L.visible = on; if (o.ship) o.ship.g.visible = on; if (o.sea) o.sea.visible = on; (o.extra || []).forEach(e => e.visible = on); };
const GRADE = { deck: [1.02, 1, .97], storm: [.97, .97, 1.05], port: [1.03, 1, .96], night: [.95, .96, 1.07], hold: [.97, .96, 1.05] };
const FACE = { deck: [1, .99, .97], storm: [1, 1, 1], port: [1, .99, .97], night: [.93, .95, 1], hold: [.97, .97, 1] };
const DAY = '#e6e1f4', NIGHT = '#c9c5ee';
export function frame(t, ctx) {
  const { cam, scene } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const x = cam.position.x;
  const where = x < 100 ? 'deck' : x < 250 ? 'storm' : x < 350 ? 'port' : x < 450 ? 'night' : 'hold';
  dyn.where = where;
  for (const s of SETS) vis(s, s === where);
  scene.background = sets[where].bg || new THREE.Color(D('#1e1a30'));
  scene.fog = sets[where].fog;
  if (sets[where].sea) sets[where].sea.material.map.offset.set(t * .012, t * .006);
  const A = (w, n) => W(w, n) - 2 / FPS;                       // acting lands two frames BEFORE its word
  const bl = (seed, ...swaps) => blinkAt(t, seed, swaps, FPS);
  const tint = FACE[where].map((v, i) => v / GRADE[where][i]);
  for (const c of Object.values(cast)) c.hide();
  dyn.armK.hide(); dyn.armK2.hide(); dyn.armP.hide(); dyn.brush.visible = false; dyn.rag.visible = false; dyn.bolt.visible = false;
  const camRight = V(1, 0, 0).applyQuaternion(cam.quaternion);
  const sideTo = (toon, p) => (p.clone().sub(toon.mesh.position).dot(camRight) < 0 ? -1 : 1);
  let look;
  if (where === 'deck') {
    const sh = sets.deck.ship, B = sh.binnacle, G = V(-2.1, 1.13, 0);           // the glass
    const flash = t >= T[10] - .3 && t < T[11];                                   // scene 10 goes back in time: the compass is still clean
    const pp = flash ? 0 : .14 + .86 * lin(t, 0, W('краской') + .45);
    const clean = flash ? 0 : .55 * ramp(t, A('оттирать') + .3, A('ударил'));
    drawPaint(sh.paint, pp, clean);
    sh.rope.visible = t > T[6] - .2 && !flash;
    // the needle: still under the paint; in scene 10 it spins wildly and dips toward the hold
    const nd = sh.needle;
    if (flash) {
      const u = t - T[10], spin = u * 9 + Math.sin(u * 3.1) * 2.5 + Math.sin(u * 7.3) * 1.2 + (t > A('врать.') ? (t - A('врать.')) * 8 : 0);
      nd.pivot.rotation.y = spin; nd.pivot.position.y = 1.16; nd.dip.rotation.z = -.32 - .12 * Math.sin(u * 6);
    } else { nd.pivot.rotation.y = .35; nd.pivot.position.y = 1.118; nd.dip.rotation.z = 0; }
    dyn.deckWaves = flash;
    const capPos = t < T[5] - .3 ? V(-2.2, 0, -.46) : V(-2.78, 0, -.95);
    if (!flash) {
      cast.kapitan.show(); cast.kapitan.place(capPos.x, 0, capPos.z, cam, tint); cast.kapitan.castFrom(sets.deck.sunDir, true);
      const sunLit = -1;
      if (t < T[5] - .3) {
        // hook + scene 2: the captain paints; the brush tip follows the END of the paint, every frame
        const painting = t < W('краской') + .45, u = pp, [px, pz] = strokeAt(Math.min(1, u));
        const tip = painting ? G.clone().add(V(px * .2, .006, pz * .2)) : G.clone().add(V(.05, .32, -.18));
        dyn.brush.visible = true; dyn.brush.position.copy(tip); const hand = tip.clone().addScaledVector(dyn.brushAxis, .2);
        const side = sideTo(cast.kapitan, G);
        const done = t > A('краской') + .5;
        cast.kapitan.draw({ expr: done ? 'smug' : t > A('намертво') ? 'focused' : 'neutral', look: side * .55, lookY: done ? -.1 : .7, gazeY: 1, blink: bl(1, A('намертво'), A('краской') + .5),
          noArmL: side < 0, noArmR: side > 0, armL: [16, 8], armR: [16, 8], lit: sunLit, shade: DAY, rim: { color: '#ffd9a0', a: .25 } });
        dyn.armK.set(side, hand, { sag: .05, tint });
      } else {
        // scenes 5-7: by the tied wheel; slaps the mate's hands away
        const hit = ramp(t, A('ударил') - .22, A('ударил')) * (1 - ramp(t, A('ударил') + .2, A('ударил') + .55));
        const angry = t > A('ударил') - .25 && t < T[7], calm = t >= T[7] - .1;
        const target = dyn.ragPos ? dyn.ragPos.clone() : G.clone();
        const side = sideTo(cast.kapitan, target);
        const rest = cast.kapitan.toWorld(side * 120, 560);
        cast.kapitan.draw({ expr: calm ? (t > A('каюте.') - .4 ? 'smile' : 'smug') : angry ? 'angry' : 'neutral', look: calm ? .35 : side * .6, lookY: .1, blink: bl(1, A('ударил') - .25, T[7] - .1, A('каюте.') - .4),
          noArmL: side < 0 && hit > 0, noArmR: side > 0 && hit > 0, armL: [14, 8], armR: [14, 8], lit: sunLit, shade: DAY, rim: { color: '#ffd9a0', a: .25 } });
        if (hit > 0) dyn.armK.set(side, rest.lerp(target, hit), { sag: .04, tint });
      }
    }
    // the sailors (scene 2: shocked, one taps his temple; scene 7: angry, with ropes, closing in)
    if (t > T[2] - .3 && t < T[3] + .2) {
      const tap = Math.sin(t * 16) * 12;
      const ps = [['matros1', -.05, -1.75, .55, 'surprised', 'worried', [150, 118 + tap]], ['matros2', .6, -1.25, .2, 'surprised', 'surprised', [12, 8]], ['matros3', 1.25, -1.95, -.3, 'worried', 'surprised', [40, 60]]];
      ps.forEach(([n, px, pz, lk, e1, e2, armR], i) => {
        const c = cast[n]; c.show(); c.place(px, 0, pz, cam, tint); c.castFrom(sets.deck.sunDir, true);
        const late = t > A('выжил');
        c.draw({ expr: late ? e2 : e1, look: -.75 + i * .12, lookY: .05, blink: bl(2 + i, A('выжил')), armR: n === 'matros1' && t > A('решили,') ? armR : i === 2 ? armR : [14, 8], armL: [14 + i * 6, 8], sweat: n === 'matros2' ? 1 : 0,
          lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .25 } });
      });
    }
    // the mate: runs in with the rag, rubs the glass (a 3D arm on the glass), gets his hands slapped
    if (t > T[5] - .3 && t < T[7] - .1) {
      const run = ramp(t, A('схватил'), A('оттирать') + .15), p = V(lerpN(-.7, -1.62, run), 0, lerpN(.9, .42, run));
      const c = cast.pomosh; c.show(); c.place(p.x, 0, p.z, cam, tint); c.castFrom(sets.deck.sunDir, true);
      const rubbing = t > A('оттирать') + .15 && t < A('ударил') + .02, slapped = t >= A('ударил') + .02;
      const side = sideTo(c, G);
      if (rubbing) {
        const a = (t - A('оттирать')) * 13, rp = G.clone().add(V(.04 + Math.cos(a) * .07, .025, .03 + Math.sin(a) * .045));
        dyn.rag.visible = true; dyn.rag.position.copy(rp); dyn.rag.rotation.y = a * .3; dyn.ragPos = rp.clone().add(V(0, .03, 0));
        dyn.armP.set(side, rp.clone().add(V(0, .04, 0)), { sag: .05, tint });
      } else dyn.ragPos = null;
      const rag = !rubbing ? (side > 0 ? { propR: 'rag' } : { propL: 'rag' }) : {};
      const runArm = run > 0 && run < 1 ? [40 + Math.sin(t * 15) * 25, 40] : [16, 10];
      c.draw({ expr: slapped ? 'surprised' : rubbing ? 'focused' : 'worried', look: side * .6, lookY: rubbing ? .8 : 0, gazeY: rubbing ? 1 : 0, sweat: slapped ? 1 : 0, blink: bl(4, A('схватил'), A('оттирать') + .15, A('ударил') + .02),
        noArmL: rubbing && side < 0, noArmR: rubbing && side > 0, armL: slapped ? [60, 90] : side < 0 ? runArm : [16, 10], armR: slapped ? [60, 90] : side > 0 ? runArm : [16, 10], ...rag,
        bob: run > 0 && run < 1 ? -Math.abs(Math.sin(t * 15)) * 12 : 0, lean: run > 0 && run < 1 ? -6 : 0, lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .25 } });
    }
    if (t >= T[7] - .1 && t < T[8]) {
      const k = ramp(t, T[7], T[8] - .2);
      const crew = [['matros1', -1.5, .7, -2.0, .35], ['matros3', -1.5, -1.3, -2.0, -1.25], ['matros2', -2.1, -1.9, -2.4, -1.75], ['pomosh', -2.4, .55, -2.6, .3]];
      crew.forEach(([n, x0, z0, x1, z1], i) => {
        const c = cast[n]; c.show(); c.place(lerpN(x0, x1, k), 0, lerpN(z0, z1, k), cam, tint); c.castFrom(sets.deck.sunDir, true);
        const r = i % 2 ? { propR: 'rope', armR: [30, 40] } : { propL: 'rope', armL: [30, 40] };
        c.draw({ expr: 'angry', look: -.7, lookY: .05, blink: bl(2 + i, T[7] + .2 * i), armL: [20, 12], armR: [20, 12], ...r, lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .25 } });
      });
    }
    const subj = t < W('намертво') ? V(-2.2, 1.4, -.46) : t < W('океана.') ? G : t < T[3] ? (t < T[2] ? V(-1, 1, 0) : V(1.9, 1.3, -1.4)) : flash ? G : t < W('оттирать') + .3 ? V(-1.3, 1.2, .6) : t < T[6] ? G : V(-2.3, 1.35, -.2);
    const wide = t > W('океана.') && t < T[2] + .3;
    look = wide ? { focus: 20, coc: 0, range: 20 } : { focus: cam.position.distanceTo(subj), coc: flash || (t > W('намертво') && t < W('океана.')) ? 9 : 5, range: flash ? .6 : 2.2 };
    Object.assign(look, { sat: 1.18, lift: [.1, .095, .17], bloom: .75, vignette: .2 });
  } else if (where === 'storm') {
    const ship = sets.storm.ship.g, sx = 200 + (t - T[3]) * .9;
    ship.position.set(sx, Math.sin(t * 1.3) * .08, 0); ship.rotation.set(Math.sin(t * 1.1) * .025, 0, Math.sin(t * .9) * .02);
    dyn.stormSun.position.copy(V(sx + 6, 0, 0)).addScaledVector(sets.storm.sunDir, -40); dyn.stormSun.target.position.set(sx + 6, 0, 0); dyn.stormSun.target.updateMatrixWorld();
    const bolt = t > W('сгинуть') - .02 && t < W('сгинуть') + .12; dyn.bolt.visible = bolt;
    const dark = ramp(t, T[4] - .3, T[4] + 1.5);
    look = { focus: 30, coc: 0, range: 30, sat: lerpN(1.15, 1.0, dark), lift: [.1, .1, lerpN(.17, .2, dark)], bloom: .8, vignette: lerpN(.18, .34, dark), contrast: lerpN(1.06, 1.12, dark), flash: bolt ? .28 : 0 };
  } else if (where === 'port') {
    const ship = sets.port.ship.g, sx = 293 + (t - T[8]) * 1.6;
    ship.position.set(sx, Math.sin(t * 1.2) * .05, 0); ship.rotation.set(Math.sin(t * 1.0) * .015, 0, 0); ship.updateMatrixWorld(true);
    drawPaint(sets.port.ship.paint, 1, .55);
    dyn.portSun.position.copy(V(sx, 0, -2)).addScaledVector(sets.port.sunDir, -40); dyn.portSun.target.position.set(sx, 0, -2); dyn.portSun.target.updateMatrixWorld();
    const cheer = t > A('показалась') - .1;
    const crew = [['pomosh', .6, 1.7], ['matros1', -.7, 1.3], ['matros2', 1.6, 1.0], ['matros3', 2.6, 1.75]];
    crew.forEach(([n, lx, lz], i) => {
      const c = cast[n], p = ship.localToWorld(V(lx, 0, lz)); c.show(); c.place(p.x, p.y, p.z, cam, tint); c.castFrom(sets.port.sunDir, true);
      const w = Math.sin(t * 9 + i * 1.7) * 14;
      c.draw({ expr: cheer ? (i % 2 ? 'laugh' : 'grin') : 'surprised', look: .3 - i * .15, lookY: -.3, blink: bl(2 + i, A('показалась') - .1), mouth: cheer ? .6 : 0, laughMarks: cheer && i % 2 ? .8 : 0,
        armL: cheer ? [158 + w, 10] : [20, 10], armR: cheer ? [158 - w, 10] : [20, 10], bob: cheer ? -Math.abs(Math.sin(t * 11 + i)) * 10 : 0, lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .22 } });
    });
    const cpp = ship.localToWorld(V(-4.15, 0, .05)), k = cast.kapitanP; k.show(); k.place(cpp.x, cpp.y, cpp.z, cam, tint); k.castFrom(sets.port.sunDir, true);
    k.draw({ expr: cheer ? 'proud' : 'smug', look: .4, lookY: -.2, blink: bl(1, A('показалась') - .1), armL: [24, 30], armR: [24, 30], lit: -1, shade: DAY, rim: { color: '#ffd9a0', a: .22 } });
    look = { focus: cam.position.distanceTo(ship.localToWorld(V(.5, 1.3, 1.4))), coc: 2.5, range: 8, sat: 1.22, lift: [.1, .095, .16], bloom: .8, vignette: .18 };
  } else if (where === 'night') {
    const sh = sets.night.ship; drawPaint(sh.paint, 1, .55); sh.rope.visible = true;
    sh.lantern.rotation.z = .04 * Math.sin(t * 1.7);
    const c = cast.kapitan; c.show(); c.place(NX - 4.0, 0, .78, cam, tint); c.castFrom(sets.night.lampPos);
    const grin = t > A('звездам.') - 1.2;
    c.draw({ expr: grin ? 'smile' : 'smug', look: -.25, lookY: lerpN(-.4, -.9, ramp(t, A('вел'), A('солнцу'))), blink: bl(1, A('подвох,'), A('звездам.') - 1.2), noArmL: true, noArmR: true,
      lit: -1, shade: NIGHT, rim: { color: '#ffb466', a: .42 } });
    dyn.armK.set(-1, V(NX - 3.4, 1.32 + .4, .38), { sag: .06, tint }); dyn.armK2.set(1, V(NX - 3.4, 1.32 + .05, .56), { sag: .06, tint });   // both hands ON the wheel
    look = { focus: cam.position.distanceTo(V(NX - 4.0, 1.5, .78)), coc: 3, range: 3, sat: 1.15, lift: [.1, .09, .19], bloom: .9, vignette: .26 };
  } else {
    // the hold: one loader sets the last bar on the pile, the other brings the next one
    const land = A('железа.');
    const c1 = cast.matros1; c1.show(); c1.place(HX - .5, 0, -.6, cam, tint); c1.castFrom(sets.hold.hatch);
    const down = ramp(t, land - .5, land), put = t > land;
    dyn.lastIngot.visible = put;
    c1.draw({ expr: put ? 'smile' : 'focused', look: .7, lookY: .5 * down, blink: bl(2, land), sweat: .8, armL: put ? [30, 40] : [lerpN(55, 80, down), lerpN(60, 40, down)], armR: put ? [30, 40] : [lerpN(55, 80, down), lerpN(60, 40, down)], propR: put ? undefined : 'ingot', lean: lerpN(0, 6, down) * (put ? .3 : 1),
      lit: 1, shade: '#d4d0f0', rim: { color: '#ffd59a', a: .35 } });
    const c2 = cast.matros2, walk = lin(t, T[9] + .2, land - .3), p2 = V(lerpN(HX + 2.2, HX + 1.05, walk), 0, lerpN(.3, -.35, walk));
    c2.show(); c2.place(p2.x, 0, p2.z, cam, tint); c2.castFrom(sets.hold.hatch);
    c2.draw({ expr: t > land ? 'surprised' : 'worried', look: -.6, blink: bl(3, land), sweat: 1, armL: [60, 50], armR: [60, 50], propL: 'ingot', bob: walk > 0 && walk < 1 ? -Math.abs(Math.sin(t * 12)) * 9 : 0,
      lit: -1, shade: '#d4d0f0', rim: { color: '#9cb4ff', a: .3 } });
    look = { focus: cam.position.distanceTo(dyn.pile), coc: 5, range: 2.2, sat: 1.18, lift: [.1, .09, .18], bloom: .95, vignette: .2 };
  }
  // the magnetic waves: rings spreading over the pile in the hold, rising up the binnacle in scene 10
  const pulse = (k, n, per) => ((t / per + k / n) % 1);
  dyn.waves.forEach((r, k) => {
    if (where === 'hold') { const u = pulse(k, 4, 1.6); r.visible = true; r.position.set(HX, .25 + u * .2, -1.1); r.scale.setScalar(.3 + u * 1.7); r.material.opacity = .45 * (1 - u) * Math.min(1, u * 6); }
    else if (where === 'deck' && dyn.deckWaves) { const u = pulse(k, 4, 1.1); r.visible = true; r.position.set(-2.1, .05 + u * 1.15, 0); r.scale.setScalar(.42 - u * .14); r.material.opacity = .8 * (1 - u * .7) * Math.min(1, u * 5); }
    else r.visible = false;
  });
  dyn.arcs.forEach((a, k) => { a.visible = where === 'hold'; a.material.opacity = .22 + .18 * Math.sin(t * 5 - k); });
  if (where === 'hold') dyn.blueLight.intensity = 5 + 1.5 * Math.sin(t * 5);
  for (const s of Object.values(smokes)) s.update(t);
  look.tint = GRADE[where];
  look.blur = cp.moving > .15 ? 16 : 0;
  if (t >= T[9] && t < T[9] + 2 / FPS) look.flash = .35;
  return look;
}
