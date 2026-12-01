// world.js — a detailed brick town for the brick-avatar variant: houses with plinth, porch, door, glowing windows,
// stepped studded roofs, chimneys and downpipes; a street (asphalt, markings, curbs, studded sidewalk); street props
// (lamps, benches, picket fences, bushes, hydrants); tiered trees; a hazy far skyline and hills.
// Rules kept from the style: nothing shares a plane with its neighbour (every add-on stands a few cm proud), lit things
// that glow carry a colour above 1 (they bloom), the world ink comes from post.js (depth + normal edges).
// Every builder returns a THREE.Group with its origin on the ground; a house faces +z.
import * as THREE from 'three';
import { plasticTex, studTex } from './blocky.js';
import { rng, shade } from './paint.js';

const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const MAT = new Map();
// a cached plastic material: one texture per colour and (rounded) repeat, so a town of hundreds of parts stays cheap
function mat(color, rx = 1, ry = 1, studs = false) {
  rx = Math.max(1, Math.round(rx)); ry = Math.max(1, Math.round(ry));
  const k = `${color}|${rx}|${ry}|${studs}`;
  if (!MAT.has(k)) MAT.set(k, new THREE.MeshLambertMaterial({ map: studs ? studTex({ base: color, rep: [rx, ry] }) : plasticTex({ base: color, rep: [rx, ry] }) }));
  return MAT.get(k);
}
export const WORLD = { studs: true };          // studs: false = smooth modern parts (set before building)
// a box part: (w, h, d) sitting with its bottom at y, centred at (x, z); studs on top (one stud per 0.5 m)
export function part(w, h, d, color, { x = 0, y = 0, z = 0, studs = false, basic, rx = 0, rz = 0 } = {}) {
  const side = basic || mat(color, w / 2, h / 2), front = basic || mat(color, d / 2, h / 2), top = basic || (studs && WORLD.studs ? mat(color, w / .5, d / .5, true) : mat(color, w / 2, d / 2));
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [front, front, top, top, side, side]);
  m.position.set(x, y + h / 2, z); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; return m;
}
const cyl = (r, h, color, { x = 0, y = 0, z = 0, seg = 12, basic } = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), basic || new THREE.MeshLambertMaterial({ color })); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m; };
const GLASS = new THREE.MeshBasicMaterial({ color: HDR(1.18, .98, .52) });          // warm lit panes: just above white, a soft bloom
const GOLD = new THREE.MeshLambertMaterial({ color: '#f2c23a', emissive: '#6a4a08' });

// ------------------------------------------------------------------ house
// w, d: footprint; h: wall height above the plinth; floors 1-2; windows per floor beside the door
export function house({ w = 8, d = 6, h = 3.4, floors = 1, wall = '#f2e6c8', roof = '#c8423a', trim = '#ffffff', door = '#8a4f2a', plinth = '#5a5866', seed = 1 } = {}) {
  const g = new THREE.Group(), R = rng(seed), P = .5, H = P + h * floors, F = d / 2;
  g.add(part(w + .2, P, d + .2, plinth, { studs: false }));                                   // plinth, 10 cm proud all round
  g.add(part(w, H - .02, d, wall, { y: .01 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(part(.22, H - P, .22, trim, { x: sx * (w / 2 - .06), y: P, z: sz * (F - .06) }));   // corner boards
  if (floors > 1) g.add(part(w + .08, .16, d + .08, trim, { y: P + h - .08 }));              // a belt between the floors
  // roof: an eave slab, then studded steps that narrow front to back (a pitched roof built of bricks), a ridge
  g.add(part(w + .9, .22, d + .9, shade(roof, .7), { y: H }));
  const steps = 4;
  for (let i = 0; i < steps; i++) g.add(part(w + .7 - i * .1, .42, (d + .7) * (1 - i / steps * .9), i % 2 ? shade(roof, .9) : roof, { y: H + .22 + i * .42, studs: true }));
  g.add(part(w + .3, .2, .5, shade(roof, .7), { y: H + .22 + steps * .42 }));
  // chimney: brick red with a cap, rising through the steps
  const cx = (R() < .5 ? -1 : 1) * w * .28;
  g.add(part(.8, 2.6, .8, '#a8483a', { x: cx, y: H, z: -d * .12 }), part(1.0, .18, 1.0, '#6a6a74', { x: cx, y: H + 2.6, z: -d * .12 }));
  // downpipes at the front corners: a gutter along the eave, a pipe, a shoe at the bottom
  g.add(part(w + .9, .14, .16, '#9a9aa6', { y: H - .14, z: F + .53 }));
  for (const sx of [-1, 1]) { g.add(cyl(.07, H - .35, '#9a9aa6', { x: sx * (w / 2 + .3), y: .2, z: F + .5 })); g.add(part(.18, .16, .4, '#9a9aa6', { x: sx * (w / 2 + .3), y: .1, z: F + .62 })); }
  // porch: a deck 3 cm above the plinth (no shared plane), two steps
  const pw = 2.8;
  g.add(part(pw, P + .03, 1.5, '#b8b4ae', { z: F + .75, studs: true }), part(pw, P * .66, .45, '#c4c0ba', { z: F + 1.72, studs: true }), part(pw, P * .33, .45, '#cfcbc5', { z: F + 2.17, studs: true }));
  // door: a trim frame, a door that stands proud of the frame, two panels, a gold knob; an awning on two brackets
  g.add(part(1.5, 2.45, .1, trim, { y: P, z: F + .05 }));
  g.add(part(1.1, 2.2, .16, door, { y: P, z: F + .08 }));
  for (const yy of [.35, 1.25]) g.add(part(.7, .7, .06, shade(door, 1.18), { y: P + yy, z: F + .17 }));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), GOLD); knob.position.set(.38, P + 1.1, F + .22); g.add(knob);
  g.add(part(2.2, .14, 1.1, shade(roof, .85), { y: P + 2.75, z: F + .55, rx: -.18 }));
  for (const sx of [-1, 1]) g.add(part(.1, .5, .7, trim, { x: sx * .95, y: P + 2.3, z: F + .35 }));
  // windows: a frame of four bars, a glowing pane set back behind it, a cross, a sill that sticks out
  const win = (x, y) => {
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, .06), GLASS).translateX(x).translateY(y + .7).translateZ(F + .03));
    for (const [bw, bh, bx, by] of [[1.5, .16, 0, 0], [1.5, .16, 0, 1.24], [.16, 1.4, -.67, 0], [.16, 1.4, .67, 0]]) g.add(part(bw, bh, .14, trim, { x: x + bx, y: y + by, z: F + .07 }));
    g.add(part(.08, 1.1, .1, trim, { x, y: y + .15, z: F + .06 }), part(1.2, .08, .1, trim, { x, y: y + .66, z: F + .06 }));
    g.add(part(1.75, .12, .34, trim, { x, y: y - .1, z: F + .17 }));
  };
  for (let f = 0; f < floors; f++) {
    const y = P + .9 + f * h;
    for (const x of f === 0 ? [-w * .3, w * .3] : [-w * .3, 0, w * .3]) win(x, y);
    if (f === 0 && w > 9) for (const x of [-w * .45, w * .45]) win(x, y);
  }
  return g;
}

// ------------------------------------------------------------------ street
// A street along x at z = 0: asphalt, a dashed centre line and solid edge lines, curbs, studded sidewalks (top at .16).
export function street({ len = 300, width = 8, walk = 3.6 } = {}) {
  const g = new THREE.Group(), W2 = width / 2;
  const road = part(len, .04, width, '#8b919f');   // looks darker than painted (no sRGB encode): this reads as mid-grey asphalt
  road.castShadow = false; g.add(road);                                        // asphalt: mid grey, so its shadows still read blue
  for (let x = -len / 2 + 1; x < len / 2; x += 4) g.add(part(2, .02, .16, '#f4f4f8', { x, y: .04 }));
  for (const s of [-1, 1]) {
    g.add(part(len, .02, .12, '#f4f4f8', { y: .04, z: s * (W2 - .35) }));
    g.add(part(len, .2, .3, '#dcdce4', { z: s * (W2 + .15) }));                                  // curb: a few cm above the sidewalk
    g.add(part(len, .16, walk, '#c9ccd6', { z: s * (W2 + .3 + walk / 2), studs: true }));
  }
  // a crossing
  for (let z = -W2 + .6; z < W2 - .4; z += .9) g.add(part(2.6, .02, .5, '#f4f4f8', { x: 6, y: .04, z: z + .25 }));
  return g;
}

// ------------------------------------------------------------------ props
export function streetLamp({ h = 4.2 } = {}) {
  const g = new THREE.Group(), dark = '#2e2f3a';
  g.add(part(.5, .3, .5, dark), cyl(.09, h, dark, { y: .3 }), part(1.1, .12, .14, dark, { x: .45, y: h + .2 }));
  g.add(part(.6, .2, .6, dark, { x: .9, y: h + .06 }));
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.44, .3, .44), new THREE.MeshBasicMaterial({ color: HDR(2.6, 2.1, 1.2) }));
  lamp.position.set(.9, h - .1, 0); g.add(lamp); return g;
}
export function bench() {
  const g = new THREE.Group(), wood = '#b8743a', iron = '#33343e';
  for (const x of [-.8, .8]) g.add(part(.12, .45, .6, iron, { x }), part(.12, .55, .1, iron, { x, y: .45, z: -.28 }));
  for (const z of [-.18, 0, .18]) g.add(part(2, .07, .16, wood, { y: .45, z }));
  for (const y of [.62, .82]) g.add(part(2, .14, .06, wood, { y, z: -.32 }));
  return g;
}
export function picketFence({ len = 6, h = .9, gap = 0, color = '#f6f6fa' } = {}) {
  const g = new THREE.Group(), n = Math.round(len / .32);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + i * len / n; if (gap && Math.abs(x) < gap / 2) continue;
    g.add(part(.14, h, .08, color, { x }), part(.1, .1, .08, color, { x, y: h, rz: Math.PI / 4 }));
  }
  for (const y of [.25, .62]) for (const s of [-1, 1]) {
    const a = gap ? gap / 2 : 0, L = gap ? len / 2 - a : len;
    if (!gap && s > 0) continue;
    g.add(part(L, .1, .06, color, { x: gap ? s * (a + L / 2) : 0, y, z: -.07 }));
  }
  return g;
}
export function bush({ s = 1, seed = 1 } = {}) {
  const g = new THREE.Group(), R = rng(seed), G = ['#3f9e3a', '#56b545', '#2f8030'];
  g.add(part(1.2 * s, .7 * s, .9 * s, G[0], { studs: true }));
  g.add(part(.8 * s, .45 * s, .7 * s, G[1], { x: (R() - .5) * .4 * s, y: .7 * s, studs: true }));
  g.add(part(.6 * s, .5 * s, .6 * s, G[2], { x: (R() < .5 ? -1 : 1) * .55 * s, y: .1 * s, z: .15 * s }));
  return g;
}
export function hydrant() {
  const g = new THREE.Group(), red = '#d8262e';
  g.add(cyl(.2, .1, '#9a1a20'), cyl(.15, .55, red, { y: .1 }), cyl(.19, .08, '#9a1a20', { y: .62 }));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: red })); dome.position.y = .7; dome.castShadow = true; g.add(dome);
  g.add(cyl(.04, .08, '#f2c23a', { y: .84 }));
  for (const s of [-1, 1]) { const n = cyl(.07, .14, '#f2c23a', { y: 0 }); n.rotation.z = Math.PI / 2; n.position.set(s * .2, .4, 0); g.add(n); }
  const front = cyl(.09, .1, red); front.rotation.x = Math.PI / 2; front.position.set(0, .4, .18); g.add(front);
  return g;
}
// A tiered tree: a thick trunk with a step at the root, three canopy tiers in three greens, a few loose leaf cubes.
export function tieredTree({ s = 1, seed = 1 } = {}) {
  const g = new THREE.Group(), R = rng(seed), G = ['#2f8a34', '#46a53c', '#66c04a'], tr = '#7a4a26';
  g.add(part(.95 * s, .3 * s, .95 * s, shade(tr, .85)), part(.7 * s, 2.2 * s, .7 * s, tr, { y: .3 * s }));
  g.add(part(.3 * s, .25 * s, 1.2 * s, tr, { y: 1.6 * s, rx: .0, x: .4 * s }));
  const tiers = [[3.2, 1.2, 2.2], [2.5, 1.0, 3.3], [1.6, .9, 4.2]];
  tiers.forEach(([w, h, y], i) => g.add(part(w * s, h * s, w * s, G[i], { y: y * s, studs: true })));
  for (let i = 0; i < 4; i++) { const a = R() * 6.28; g.add(part(.7 * s, .6 * s, .7 * s, G[(i + 1) % 3], { x: Math.cos(a) * 1.5 * s, y: (2.4 + R() * 1.2) * s, z: Math.sin(a) * 1.5 * s })); }
  return g;
}

// ------------------------------------------------------------------ horizon
// A far city: blocky towers with lit window grids, in a hazy blue-grey (the scene fog takes them further back),
// and stepped green hills behind. Place it 90-160 m away.
export function skyline({ n = 26, span = 260, z = -110, seed = 5 } = {}) {
  const g = new THREE.Group(), R = rng(seed);
  const winTex = (base) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 64, 64);
    x.fillStyle = shade(base, 1.18); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) x.fillRect(5 + i * 15, 5 + j * 15, 8, 9);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const cols = ['#b4c4e0', '#c2cfe6', '#a8bad8', '#cbd6ea'];                // pale: haze, not silhouettes
  for (let i = 0; i < n; i++) {
    const w = 8 + R() * 10, h = 12 + R() * 34, d = 8 + R() * 6, base = cols[i % 4];
    const t = winTex(base); t.repeat.set(Math.round(w / 3), Math.round(h / 3));
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ map: t }));
    m.position.set(-span / 2 + i * span / n + R() * 4, h / 2, z - R() * 30); g.add(m);
    if (R() < .4) { const top = new THREE.Mesh(new THREE.BoxGeometry(w * .5, 4, d * .5), new THREE.MeshLambertMaterial({ color: base })); top.position.set(m.position.x, h + 2, m.position.z); g.add(top); }
  }
  for (let i = 0; i < 7; i++) {                                                     // hills: stepped green blocks
    const w = 60 + R() * 40, x = -180 + i * 60, zz = z - 50 - R() * 20;
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(w * (1 - k * .28), 8, 30), new THREE.MeshLambertMaterial({ color: ['#8cc48a', '#9bcf98', '#abd9a8'][k] })); m.position.set(x, 4 + k * 8, zz - k * 4); g.add(m); }
  }
  return g;
}
