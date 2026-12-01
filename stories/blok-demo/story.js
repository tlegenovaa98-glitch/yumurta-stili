// Блок-демо — a test scene for the brick-avatar variant (engine/src/blocky.js). Placeholder words (voice/words.json is
// hand-timed, there is no voice yet): swap in a real take and re-run kelime_saat.py, every event follows its word.
// Set: a studded green baseplate, block houses and square trees, a red button on a pedestal. Key: a warm low sun from
// the left (in the picture's light: long shadows), a blue sky fill, so shadows go blue.
import * as THREE from 'three';
import { Blocky, AVATARS, exprAt, brick, blockTree, blockHouse, skyDome, blockCloud, studTex } from '/engine/src/blocky.js';
import { blinkAt } from '/engine/src/toon.js';
import { CamPath } from '/engine/src/camera.js';
import { rng } from '/engine/src/paint.js';

export const NAME = 'blok-demo';
export const FPS = 30;
export let DUR = 7.5;
export const CUES = [];
export const CARD = 'blocky';
export const LOOK = { noob: AVATARS.noob, bacon: AVATARS.bacon, admin: AVATARS.admin };

const V = (...a) => new THREE.Vector3(...a);
const SKIN = [1, 1.05, 1];                          // card tint: the grade's warmth pushes the yellow toward orange, this pulls it back
const SUN = V(-.55, -.62, -.56).normalize();       // the direction the sunlight travels
let W, cast = {}, cam, btn;
const wordTimes = words => { const n = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return (w, k = 1) => { let i = 0; for (const x of words) if (n(x.word) === n(w) && ++i === k) return x.start; throw new Error('word not found: ' + w); }; };

export async function setup(ctx) {
  W = wordTimes(ctx.words);
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .6) * FPS) / FPS;
  const { scene } = ctx;
  scene.background = new THREE.Color('#9cc8f0');
  scene.add(skyDome({ top: '#2f7fe6', horizon: '#cfe9ff' }));
  const base = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshLambertMaterial({ map: studTex({ base: '#5bb043', rep: [240, 240] }) }));
  base.rotation.x = -Math.PI / 2; base.receiveShadow = true; scene.add(base);
  const path = brick(2.4, .06, 40, '#c9c3b6', { z: -8, studs: true }); path.receiveShadow = true; scene.add(path);
  const h1 = blockHouse({ wall: '#f2e6c8', roof: '#d0413a' }); h1.position.set(-6, 0, -9); h1.rotation.y = .35; scene.add(h1);
  const h2 = blockHouse({ wall: '#9fd0ff', roof: '#f0a020', w: 5, d: 4.5, h: 2.8, seed: 7 }); h2.position.set(6.5, 0, -11); h2.rotation.y = -.4; scene.add(h2);
  const R = rng(4);
  for (let i = 0; i < 14; i++) { const t = blockTree({ s: .8 + R() * .6, seed: i + 2 }); const a = R() * 6.28, r = 9 + R() * 14; t.position.set(Math.cos(a) * r, 0, -Math.abs(Math.sin(a)) * r - 3); t.rotation.y = R(); scene.add(t); }
  for (let i = 0; i < 7; i++) { const c = blockCloud({ s: 1 + R() * .5, seed: i + 9 }); c.position.set(-48 + i * 16 + R() * 6, 11 + R() * 7, -45 - R() * 25); c.rotation.y = (R() - .5) * .5; scene.add(c); }
  for (let i = 0; i < 4; i++) { const c = blockCloud({ s: 1.2, seed: i + 30 }); c.position.set(-30 + i * 20, 14 + R() * 5, 40 + R() * 10); scene.add(c); }   // behind the camera: the reverse shots see sky too
  // the key object: a red button on a grey pedestal
  scene.add(brick(.8, .9, .8, '#a3a2a5', { x: .3, z: -.6, studs: true }));
  btn = brick(.5, .14, .5, '#e0202c', { x: .3, y: .9, z: -.6 }); btn.material = btn.material.map(m => m.clone()); btn.material.forEach(m => m.emissive = new THREE.Color('#ff2030')); scene.add(btn);
  // light: warm sun (decay 0, shadows) + blue sky fill
  const sun = new THREE.SpotLight('#ffd89a', 3.2, 0, .5, .3, 0);
  sun.position.copy(SUN.clone().multiplyScalar(-60)); sun.target.position.set(0, 0, -4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 30; sun.shadow.camera.far = 100; sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#7fb0ff', '#5a7a4a', 1.1));
  for (const k of Object.keys(LOOK)) cast[k] = new Blocky(LOOK[k], scene);
  cam = new CamPath([
    { t: 0, pos: [.2, 1.35, 2.9], look: [-.1, 1.05, -.6], fov: 50, creep: .3 },                                       // hook: the hand over the button
    { t: W('Бэкон'), dur: .3, move: 'whip', pos: [1.6, 1.5, 3.4], look: [1.5, 1.3, -.4], fov: 46, creep: .25 },
    { t: W('Но'), dur: 1.0, pos: [-.4, 1.9, 6.4], look: [.2, 1.3, -1.2], fov: 52, creep: .25 },
    { t: W('здесь.'), dur: .2, move: 'cut', pos: [-1.5, 1.69, 2.6], look: [-2.4, 1.55, -1.6], fov: 44, creep: .15 },   // far enough that both arms stay inside the frame to the end of the hold
  ], { fps: FPS });
  cam.kick(W('здесь.'), .8);
  CUES.push({ t: W('Бэкон') - .12, type: 'whoosh' }, { t: W('здесь.'), type: 'boom' });
}

export function frame(t, ctx) {
  const s = cam.apply(ctx.cam, t), c = ctx.cam, env = ctx.env;
  const pressed = t > W('кнопку.') - .1 && t < W('кнопку.') + .3;
  btn.position.y = .9 + .07 - (pressed ? .05 : 0);
  // noob: reaches for the button, shocked when the admin arrives
  // the hand lands ON the button's red top while pressing (reach() solves the arm angle and where the figure stands)
  const press = t < W('здесь.'), btnTop = V(.3, btn.position.y + .07, -.47), rc = cast.noob.reach(1, btnTop, c);   // the front half of the red top: the pedestal must not hide the hand
  cast.noob.place(rc.x, 0, rc.z, c, SKIN); cast.noob.castFrom(SUN, true);
  cast.noob.draw({ expr: exprAt(t, [[0, 'focused'], [W('кнопку.'), 'grin'], [W('здесь.'), 'surprised']]), look: .7, lookY: t < W('Бэкон') ? .5 : 0,
    blink: blinkAt(t, 1, [W('кнопку.'), W('здесь.')]), armR: press ? [rc.a, rc.b] : [150], armL: [6], sweat: t > W('здесь.') ? 1 : 0 });
  // bacon: laughs, then warns
  cast.bacon.place(1.6, 0, -.9, c, SKIN); cast.bacon.castFrom(SUN, true);
  const talk = t > W('Не') - .05 && t < W('Но');
  cast.bacon.draw({ expr: exprAt(t, [[0, 'smug'], [W('смеётся:'), 'laugh'], [W('Не'), 'worried'], [W('здесь.'), 'surprised']]), look: -.6,
    mouth: talk ? .5 + .5 * Math.abs(Math.sin(t * 14)) : 0, blink: blinkAt(t, 2, [W('смеётся:'), W('Не')]), armL: [talk ? 40 : 8], armR: [8], bob: 0 });
  // admin: behind them, angry, red eyes
  cast.admin.place(-2.4, 0, -1.6, c, SKIN); cast.admin.castFrom(SUN, true);
  cast.admin.draw({ expr: exprAt(t, [[0, 'neutral'], [W('админ'), 'angry']]), look: .5, blink: blinkAt(t, 3, [W('админ')]), armL: [4], armR: [4], lit: -1 });
  return { focus: c.position.distanceTo(V(0, 1.2, -.6)), coc: 2, range: 6, sat: 1.25, lift: [.06, .07, .13], bloom: .7, vignette: .15, contrast: 1.08, blur: s.moving > .15 ? 16 : 0 };
}
