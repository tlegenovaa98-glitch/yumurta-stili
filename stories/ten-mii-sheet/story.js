// Лист персонажей «Тень Мии»: трое детей крупно на фоне дома; t<1 — анфас, t>=1 — три четверти.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeAvatar } from '../ten-mii/blocky.js';
import { buildStreet, addLights } from '../ten-mii/world.js';
import { makeLook } from '../ten-mii/look.js';
import { KIDS } from '../ten-mii/story.js';
export const NAME = 'sheet'; export const FPS = 30; export const DUR = 2; export const RAW = true;
export const makePost = ctx => makeLook(ctx);
let kids;
export async function setup({ scene, renderer }) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.background = new THREE.Color('#9fc4ea');
  buildStreet(scene);
  const { sun } = addLights(scene); sun.position.set(-10, 25, 30); sun.target.position.set(10, 0, 9);
  kids = KIDS.map((k, i) => { const a = makeAvatar(k.o); a.root.position.set(10.2, 0, 7.35 + i * 1.6); a.root.rotation.y = -Math.PI / 2; scene.add(a.root); return a; });
}
export function frame(t, { cam }) {
  const q = t >= 1; for (const a of kids) a.root.rotation.y = -Math.PI / 2 + (q ? .6 : 0);
  cam.position.set(-3.2, 1.0, 8.95); cam.lookAt(10.2, .85, 8.95); cam.fov = 34; cam.updateProjectionMatrix();
  return { captions: false };
}
