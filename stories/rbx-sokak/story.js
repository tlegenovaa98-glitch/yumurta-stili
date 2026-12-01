// RBX Sokak — the blok-sokak town in the look of an engine-rendered Roblox story (no outlines anywhere, soft light,
// smooth parts, beige skin, thin-line decal faces, a 3:4 picture with blurred bands, one coloured word in the middle).
// A street along x: houses on both sides behind picket fences, lamps, benches, hydrants, tiered trees, a hazy city and
// hills on the horizon. Three hard-cut shots, one second each:
//   node render.mjs rbx-sokak --stills=0.5,1.5,2.5 --cols=3       (full 1080x1920 PNGs land in out/stills/)
import * as THREE from 'three';
import { Blocky, AVATARS, skyDome, blockCloud, studTex } from '/engine/src/blocky.js';
import { WORLD, house, street, streetLamp, bench, picketFence, bush, hydrant, tieredTree, skyline } from '/engine/src/world.js';
import { blinkAt } from '/engine/src/toon.js';
import { CamPath } from '/engine/src/camera.js';
import { rng } from '/engine/src/paint.js';

export const NAME = 'rbx-sokak';
export const FPS = 30;
export const DUR = 3;
export const CUES = [];
export const CARD = 'blocky';
// engine look: no outline, thin face lines, smaller plain eyes, beige skin (the noob stays yellow: that is who he is)
const RBX = (l, skin = '#f0d0ad') => ({ ...l, line: 0, faceK: .55, eyeK: .72, glint: false, skin, hands: l.hands && skin, arms: l.arms === l.skin ? skin : l.arms });
export const LOOK = { noob: RBX(AVATARS.noob, AVATARS.noob.skin), bacon: RBX(AVATARS.bacon), admin: RBX(AVATARS.admin, '#f4f1ee'), capB: RBX(AVATARS.capB, '#d9a77c'), hoodie: RBX(AVATARS.hoodie), bomber: RBX(AVATARS.bomber, '#f6dcc0') };
export const CAPTION = { font: '"Lilita One", "Inter Black", "Inter", sans-serif', size: 100, y: .5, colors: ['#ffffff', '#ffe23a', '#3ee8ff', '#5dff6a'], stroke: .26, single: true };

const V = (...a) => new THREE.Vector3(...a);
const SUN = V(-.5, -.7, -.52).normalize();        // high, from the front-right: the house fronts (+z) are lit
const SKIN = [1, 1.05, 1], WALK = .16;          // the sidewalk's top
const CAST = {
  noob:   { at: [-1.0, -6.2], pose: { expr: 'grin', look: .4, armL: [6], armR: [130] } },
  bacon:  { at: [1.2, -6.5],  pose: { expr: 'smug', look: -.5, armL: [24], armR: [6] } },
  admin:  { at: [12.3, -6.9], pose: { expr: 'proud', look: .3, armL: [4], armR: [4] } },
  capB:   { at: [-20.5, -5.6], pose: { expr: 'smile', look: .6, armL: [4], armR: [60] } },
  hoodie: { at: [-7.5, 5.8],  pose: { expr: 'smile', look: -.4, armL: [10], armR: [30] } },
  bomber: { at: [24, -6.4],   pose: { expr: 'laugh', look: -.6, armL: [140], armR: [12] } },
};
const SHOTS = [
  { pos: [.1, 1.5, 1.2], look: [0, 1.25, -12], fov: 46, focus: [0, 1.1, -6.4], coc: 2 },          // across the street
  { pos: [12.6, 1.35, -4.8], look: [12.3, 1.12, -6.9], fov: 40, focus: [12.3, 1.2, -6.9], coc: 6 },   // a close-up: head to waist   // the admin at a porch
  { pos: [-11.6, 1.4, -1.6], look: [-30, 2.2, -6.9], fov: 52, focus: [-20.5, 1.2, -5.6], coc: 2.5 }, // down the street
];
let cast = {}, cam;

export async function setup(ctx) {
  const { scene } = ctx, R = rng(3);
  WORLD.studs = false;
  scene.background = new THREE.Color('#9cc8f0');
  scene.fog = new THREE.Fog('#d6e7f8', 35, 210);                                    // the air: far things go pale blue
  scene.add(skyDome({ top: '#3f8ff0', horizon: '#dcedff', r: 320 }));
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ color: '#5aa845' }));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -.01; grass.receiveShadow = true; scene.add(grass);
  scene.add(street({ len: 400 }));
  const pal = [['#f2e6c8', '#c8423a', '#8a4f2a'], ['#a8d4ff', '#e08a20', '#2f5fa8'], ['#ffd6e4', '#7a4ad0', '#ffffff'], ['#d8f0b0', '#2f7fd0', '#c8423a'],
    ['#ffe48a', '#3a8a4a', '#6a3a8a'], ['#e8e8f4', '#b03050', '#2a8a7a'], ['#f6c8a0', '#4a5a8a', '#f2f2f2']];
  let k = 0;
  for (const side of [-1, 1]) for (let x = -48; x <= 48; x += 12) {
    const [wall, roof, door] = pal[k++ % pal.length], floors = (k % 3 === 0) ? 2 : 1, w = 8 + (k % 2), d = 6;
    const g = new THREE.Group(); g.position.set(x, 0, side * 14); g.rotation.y = side < 0 ? 0 : Math.PI; scene.add(g);
    g.add(house({ w, d, h: 3.2, floors, wall, roof, door, seed: k }));
    const fz = 5.85;                                                                  // the picket fence along the sidewalk, a gate at the path
    const fe = picketFence({ len: 11.6, gap: 2.8 }); fe.position.z = fz; g.add(fe);
    for (const sx of [-1, 1]) { const b = bush({ s: .8 + R() * .3, seed: k * 2 + sx }); b.position.set(sx * 2.7, 0, 3.6); g.add(b); }
    const t = tieredTree({ s: .8 + R() * .3, seed: k + 20 }); t.position.set((k % 2 ? 1 : -1) * 5.2, 0, 2.6); g.add(t);
  }
  // sidewalk props: lamps facing the road, benches against the fences, hydrants at the curb
  for (const side of [-1, 1]) for (let x = -42; x <= 42; x += 12) {
    const l = streetLamp(); l.position.set(x + side * 2, WALK, side * 4.75); l.rotation.y = -side * Math.PI / 2; scene.add(l);
    if ((x / 12 + (side > 0 ? 1 : 0)) % 2 === 0) { const b = bench(); b.position.set(x + 4.5, WALK, side * 7.35); if (side > 0) b.rotation.y = Math.PI; scene.add(b); }
  }
  for (const [x, z] of [[-18.3, -4.95], [6.6, -4.95], [-30, 4.95]]) { const h = hydrant(); h.position.set(x, WALK, z); scene.add(h); }
  // the horizon: a far city north and west, hills behind; clouds
  scene.add(skyline({ z: -115 }));
  const west = skyline({ z: -120, seed: 9 }); west.rotation.y = Math.PI / 2; scene.add(west);
  const south = skyline({ z: -115, seed: 13 }); south.rotation.y = Math.PI; scene.add(south);
  for (let i = 0; i < 26; i++) { const c = blockCloud({ s: 1.3 + R() * .7, seed: i + 9 }); const a = Math.PI * (.45 + i / 26 * 1.1) + (R() - .5) * .2, r = 75 + R() * 45; c.position.set(Math.cos(a) * r, 18 + R() * 16, -Math.abs(Math.sin(a)) * r - 10); c.rotation.y = -a; scene.add(c); }   // north and west: where the three shots look
  // light: a warm sun (shadows), a blue sky fill
  const sun = new THREE.SpotLight('#fff0d4', 2.7, 0, .62, .3, 0);
  sun.position.copy(SUN.clone().multiplyScalar(-80)); sun.target.position.set(-4, 0, -4); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.camera.near = 40; sun.shadow.camera.far = 140; sun.shadow.bias = -.002; sun.shadow.normalBias = .06; sun.shadow.radius = 6;   // a big map over a long street: a smaller bias let the walls shadow themselves
  scene.add(sun, sun.target, new THREE.HemisphereLight('#a9c8ff', '#6a7a5a', 1.25));
  for (const n of Object.keys(CAST)) cast[n] = new Blocky(LOOK[n], scene);
  cam = new CamPath(SHOTS.map((s, i) => ({ t: i, move: 'cut', pos: s.pos, look: s.look, fov: s.fov, creep: .1 })), { fps: FPS });
}

export function frame(t, ctx) {
  cam.apply(ctx.cam, t);
  const c = ctx.cam, s = SHOTS[Math.min(SHOTS.length - 1, Math.floor(t))];
  let n = 0;
  for (const [k, o] of Object.entries(CAST)) {
    cast[k].place(o.at[0], WALK, o.at[1], c, SKIN); cast[k].castFrom(SUN, true);
    cast[k].draw({ ...o.pose, blink: blinkAt(t, ++n), lit: 1 });
  }
  return { ink: 0, frame: .75, focus: c.position.distanceTo(V(...s.focus)), coc: s.coc, range: 4,
    sat: 1.12, lift: [.06, .07, .1], bloom: .5, vignette: .08, contrast: 1.02 };
}
