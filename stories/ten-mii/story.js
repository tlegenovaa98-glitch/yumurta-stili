// «Тень Мии» — сцена 1 (черновик для утверждения стиля).
// Блочные игрушечные персонажи на солнечной улице пригорода; тени детей — силуэты взрослых, кем они станут.
//   кадр A (0 – 2.0 с): сверху — по тротуару скользят три тени взрослых (врач, повар, космонавт)
//   кадр B (2.0 – 4.2 с): низкий план — оказывается, это тени маленьких детей, идущих к камере
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CamPath } from '/engine/src/camera.js';
import { makeAvatar } from './blocky.js';
import { buildStreet, addLights, futureShadow } from './world.js';
import { makeLook } from './look.js';

export const NAME = 'ten-mii_scene1';
export const FPS = 30;
export const DUR = 4.2;
export const RAW = true;
export const makePost = ctx => makeLook(ctx);

const SPEED = 1.05, STEP = 1.55;       // m/s, walk cycles per second
export const KIDS = [
  { x: 5.65, z0: -1.6, fut: 'doctor', o: { skin: '#f6ede2', hair: '#6a3f22', hairStyle: 'long', expr: 'joy', height: 1.45,
      shirt: { fab: 'knit', a: '#e892b6', collar: '#ffffff', hem: '#d97fa4', cuff: '#d97fa4', pocket: 'rgba(0,0,0,.3)' },
      pants: { fab: 'plain', a: '#c8a77a', shoes: '#7a4a2a', laces: '#e8d7b8' } } },
  { x: 6.6, z0: -1.0, fut: 'chef', o: { skin: '#c9874d', hair: '#f4d63a', hairStyle: 'messy', expr: 'happy', height: 1.5,
      shirt: { fab: 'stripes', a: '#f5d21c', b: '#141418', n: 6 }, pants: { fab: 'plain', a: '#18181d', shoes: '#0b0b0e' } } },
  { x: 7.5, z0: -2.0, fut: 'astronaut', o: { skin: '#f1e6da', hair: '#6b3d1f', hairStyle: 'bowl', expr: 'smile', height: 1.45,
      shirt: { fab: 'plaid', a: '#c8242a', open: '#b9c3cc', pocket: 'rgba(0,0,0,.55)', placket: true, fray: true, holes: ['torso'] },
      pants: { fab: 'jeans', a: '#3a5b92', shoes: '#5a3a22', holes: true, patch: '#2d466f', fray: true } } },
];
let kids, cam1, sunDir;

export async function setup(ctx) {
  const { scene, renderer, cam } = ctx;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82;
  for (const f of ['cyrillic', 'latin']) { const ff = new FontFace('Rubik', `url(/stories/ten-mii/fonts/rubik-${f}-900-normal.woff2)`, { weight: '900', unicodeRange: f === 'cyrillic' ? 'U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' : 'U+0000-00FF,U+2000-206F' }); await ff.load(); document.fonts.add(ff); }
  renderer.shadowMap.autoUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.fog = new THREE.Fog('#c3d8ec', 60, 190);
  scene.background = new THREE.Color('#9fc4ea');

  buildStreet(scene);
  const { sun } = addLights(scene, renderer);
  sunDir = new THREE.Vector3(1.6, 5.2, -10).normalize();          // sun behind the kids: long shadows toward the camera
  sun.position.copy(new THREE.Vector3(6.5, 0, 2).addScaledVector(sunDir, 40)); sun.target.position.set(6.5, 0, 2);
  const shadowAng = Math.atan2(sunDir.x, sunDir.z);               // shadow direction = -sunDir (horizontal)

  kids = KIDS.map((k, i) => {
    const a = makeAvatar(k.o); scene.add(a.root);
    a.root.traverse(m => { if (m.isMesh) m.castShadow = false; });   // their real shadow is replaced by the future one
    const len = 1.9 / Math.tan(Math.asin(sunDir.y));
    const sh = futureShadow(k.fut, len); sh.rotation.y = shadowAng; scene.add(sh);
    return { ...k, a, sh, ph: i * .31 };
  });

  cam1 = new CamPath([
    { t: 0, pos: [-.6, 3.0, -8.5], look: [8.2, 1.2, 1.2], fov: 46, drift: .3, creep: .2 },
    { t: 2.0, pos: [3.6, 1.35, 11.2], look: [6.7, 1.1, 1.6], fov: 42, move: 'cut', drift: -.18, creep: .22 },
  ], { fps: FPS });
}

export function frame(t, ctx) {
  for (const k of kids) {
    const z = k.z0 + SPEED * t, ph = t * STEP + k.ph;
    k.a.root.position.set(k.x, 0, z); k.a.walk(ph, .5);
    k.sh.position.set(k.x, .125, z + .1); k.sh.draw(ph);
    // in the reveal shot the kids look proud of their shadows
    
  }
  cam1.apply(ctx.cam, t);
  return { blur: 0 };
}

// captions: one word at a time, heavy, colour changes per word (reference look)
const COLS = ['#ffffff', '#2ee6f0', '#ffe81a', '#22e04a', '#ffffff', '#ffe81a'];
export function drawCaption(g, groups, t, W, H) {
  const i = groups.findIndex(c => t >= c.start - .02 && t < c.until); if (i < 0) return;
  const c = groups[i], text = c.text.replace(/[.,!?…]+$/g, '').toUpperCase();
  const age = t - c.start, pop = age < .08 ? .82 + age / .08 * .18 : 1;
  let s = 78 * W / 1080 * pop;
  g.save(); g.font = `900 ${s}px "Rubik", sans-serif`;
  const mw = g.measureText(text).width; if (mw > W * .86) { s *= W * .86 / mw; g.font = `900 ${s}px "Rubik", sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const y = H * .66;
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = s * .3; g.shadowOffsetY = s * .05;
  g.strokeStyle = '#000000'; g.lineWidth = s * .14; g.strokeText(text, W / 2, y);
  g.shadowColor = 'transparent'; g.fillStyle = COLS[i % COLS.length]; g.fillText(text, W / 2, y);
  g.restore();
}
