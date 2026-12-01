// Blok Meydan — a still-only test set for the brick-avatar look (no voice): a town square with a fountain, lamp posts,
// shops all round, and the cast (noob, bacon, admin, the cap-B kid, two townsfolk). Four hard-cut shots, one second each:
//   node render.mjs blok-meydan --stills=0.5,1.5,2.5,3.5 --cols=4        (full 1080x1920 PNGs land in out/stills/)
// Light: one warm low sun from the left (shadows), a deep blue sky fill, so every shadow goes blue.
import * as THREE from 'three';
import { Blocky, AVATARS, brick, blockTree, blockHouse, skyDome, blockCloud, studTex } from '/engine/src/blocky.js';
import { blinkAt } from '/engine/src/toon.js';
import { CamPath } from '/engine/src/camera.js';
import { rng } from '/engine/src/paint.js';

export const NAME = 'blok-meydan';
export const FPS = 30;
export const DUR = 4;
export const CUES = [];
export const CARD = 'blocky';
export const LOOK = { noob: AVATARS.noob, bacon: AVATARS.bacon, admin: AVATARS.admin, capB: AVATARS.capB, hoodie: AVATARS.hoodie, bomber: AVATARS.bomber };

const V = (...a) => new THREE.Vector3(...a);
const SUN = V(-.62, -.55, -.56).normalize();
const SKIN = [1, 1.05, 1];
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
// where everyone stands, their pose, and the shot that features them
const CAST = {
  noob:   { at: [-3, -.5],  pose: { expr: 'surprised', look: .35, armL: [4], armR: [118], sweat: .9 } },
  bacon:  { at: [3.2, .6],  pose: { expr: 'smug', look: -.45, armL: [28], armR: [6] } },
  admin:  { at: [-1.2, -4], pose: { expr: 'angry', look: .25, armL: [4], armR: [4] } },
  capB:   { at: [1.6, -1.6], pose: { expr: 'grin', look: -.3, armL: [6], armR: [150] } },
  hoodie: { at: [-6.5, -6], pose: { expr: 'smile', look: .6, armL: [10], armR: [40] } },
  bomber: { at: [6.8, -6.5], pose: { expr: 'laugh', look: -.6, armL: [140], armR: [12] } },
};
const SHOTS = ['noob', 'bacon', 'admin', 'capB'];
let cast = {}, cam;

export async function setup(ctx) {
  const { scene } = ctx, R = rng(7);
  scene.background = new THREE.Color('#9cc8f0');
  scene.add(skyDome({ top: '#2a78e4', horizon: '#cde8ff' }));
  const base = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshLambertMaterial({ map: studTex({ base: '#58ad40', rep: [320, 320] }) }));
  base.rotation.x = -Math.PI / 2; scene.add(base);
  // the square: 4 m studded tiles in two greys
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 3; j++) scene.add(brick(4, .08, 4, (i + j) % 2 ? '#dfe3ea' : '#c6ccd6', { x: i * 4, z: j * 4, studs: true }));
  // fountain: a square rim, blue water, a pillar and a bowl
  const F = [0, -8];
  for (const [w, d, x, z] of [[6, .6, 0, -2.7], [6, .6, 0, 2.7], [.6, 4.8, -2.7, 0], [.6, 4.8, 2.7, 0]]) scene.add(brick(w, .7, d, '#eef2f8', { x: F[0] + x, z: F[1] + z, studs: true }));
  const water = brick(4.8, .45, 4.8, '#3fb0f0', { x: F[0], z: F[1] }); water.material.forEach(m => { m.emissive = new THREE.Color('#1a5aa0'); }); scene.add(water);
  scene.add(brick(.8, 2.2, .8, '#eef2f8', { x: F[0], z: F[1] }), brick(2.2, .4, 2.2, '#eef2f8', { x: F[0], y: 2.2, z: F[1], studs: true }));
  // lamp posts: a dark pole, a glowing cube (an HDR colour: it blooms)
  for (const [x, z] of [[-7, -2], [7, -2], [-7, -12], [7, -12], [-7, 6], [7, 6]]) {
    scene.add(brick(.25, 3.2, .25, '#2c2c36', { x, z }), brick(.7, .15, .7, '#2c2c36', { x, y: 3.2, z }));
    const l = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), new THREE.MeshBasicMaterial({ color: HDR(2.4, 1.9, 1.1) })); l.position.set(x, 3.6, z); scene.add(l);
  }
  // benches and planters
  for (const [x, z, r] of [[-4.5, -9, 0], [4.5, -9, 0], [-9, -4, 1.57]]) { const b = new THREE.Group(); b.add(brick(2.4, .5, .8, '#3a6fc8', { y: 0 }), brick(2.4, .7, .2, '#3a6fc8', { y: .5, z: -.3 })); b.position.set(x, 0, z); b.rotation.y = r; scene.add(b); }
  for (const [x, z] of [[-9.5, -9], [9.5, -9], [-9.5, 2], [9.5, 2]]) { scene.add(brick(1.6, .8, 1.6, '#a3412e', { x, z })); const t = blockTree({ s: .7, seed: x * 3 + z }); t.position.set(x, .8, z); scene.add(t); }
  // shops round the square
  const cols = [['#f2e6c8', '#d0413a'], ['#9fd0ff', '#f0a020'], ['#ffd0e0', '#7a4ad0'], ['#d8f0b0', '#2f7fd0'], ['#ffe08a', '#c03040'], ['#e0e0f0', '#30a060']];
  let k = 0;
  for (const x of [-15, -7.5, 0, 7.5, 15]) { const [w, r] = cols[k++ % cols.length]; const h = blockHouse({ wall: w, roof: r, w: 6.5, d: 5, h: 3.2 + (k % 3) * 1.4, seed: k }); h.position.set(x, 0, -21); scene.add(h); }
  for (const z of [-12, -4, 4]) for (const s of [-1, 1]) { const [w, r] = cols[k++ % cols.length]; const h = blockHouse({ wall: w, roof: r, w: 6, d: 5, h: 3 + (k % 2) * 1.6, seed: k }); h.position.set(s * 20, 0, z); h.rotation.y = -s * Math.PI / 2; scene.add(h); }
  for (let i = 0; i < 16; i++) { const t = blockTree({ s: .9 + R() * .6, seed: i + 40 }); const a = R() * 6.28; t.position.set(Math.cos(a) * (26 + R() * 10), 0, Math.sin(a) * (26 + R() * 10) - 6); scene.add(t); }
  for (let i = 0; i < 9; i++) { const c = blockCloud({ s: 1 + R() * .6, seed: i + 9 }); c.position.set(-60 + i * 15 + R() * 6, 12 + R() * 8, -50 - R() * 25); c.rotation.y = (R() - .5) * .5; scene.add(c); }
  for (let i = 0; i < 5; i++) { const c = blockCloud({ s: 1.2, seed: i + 30 }); c.position.set(-40 + i * 20, 15 + R() * 5, 45 + R() * 10); scene.add(c); }
  scene.traverse(o => { if (o.isMesh && o.material.isMeshLambertMaterial !== undefined) o.receiveShadow = true; });
  base.receiveShadow = true;
  // light
  const sun = new THREE.SpotLight('#ffe4b0', 3.3,   // yellow, not orange: a warm key over a blue fill turns greys pink
    0, .55, .3, 0);
  sun.position.copy(SUN.clone().multiplyScalar(-70)); sun.target.position.set(0, 0, -4); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.camera.near = 40; sun.shadow.camera.far = 120; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#5f8eff', '#3f5a36', .8));
  for (const k of Object.keys(CAST)) cast[k] = new Blocky(LOOK[k], scene);
  // one shot per hero: 5.3 m in front, a little to the side, eye height; hard cuts (test frames only)
  cam = new CamPath(SHOTS.map((n, i) => {
    const [x, z] = CAST[n].at, side = i % 2 ? -1 : 1;
    return { t: i, move: 'cut', pos: [x + side * .8, 1.5, z + 5.3], look: [x + side * .05, 1.38, z], fov: 40, creep: .15 };   // far enough that raised arms stay in the frame
  }), { fps: FPS });
}

export function frame(t, ctx) {
  cam.apply(ctx.cam, t);
  const c = ctx.cam, i = Math.min(SHOTS.length - 1, Math.floor(t)), hero = CAST[SHOTS[i]];
  let n = 0;
  for (const [k, o] of Object.entries(CAST)) {
    cast[k].place(o.at[0], 0, o.at[1], c, SKIN); cast[k].castFrom(SUN, true);
    cast[k].draw({ ...o.pose, blink: blinkAt(t, ++n), lit: -1 });
  }
  return { captions: false, focus: c.position.distanceTo(V(hero.at[0], 1.2, hero.at[1])), coc: 7, range: 2.2,
    sat: 1.22, lift: [.045, .06, .13], bloom: .75, vignette: .16, contrast: 1.1 };
}
