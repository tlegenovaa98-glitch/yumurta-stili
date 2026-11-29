// kit.js — small helpers shared by stories: painted canvases, signs, tiles, wallpaper, skies, light rigs, box/plane/cylinder shortcuts.
// (First written for stories/ruki; the per-story code keeps only its sets, cast, camera and frame().)
import * as THREE from 'three';
import { stoneTex, woodTex, painted, flat, rng, D, shade } from './paint.js';
const V = (...a) => new THREE.Vector3(...a);
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
export { V, HDR };
export function shadows(g) {
  g.traverse(o => {
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m.isMeshLambertMaterial) o.receiveShadow = true;
    if (/Box|Cylinder|Extrude|Lathe|Torus|Tube|Cone|Sphere|Capsule/.test(o.geometry.type) && !o.userData.noShadow) o.castShadow = true;
  });
}
export function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  t.userData = { c, g: c.getContext('2d') }; return t;
}
let _soft;
export const softTex = () => _soft ||= canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
export function orb(scene, pos, color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, depthWrite: false, fog: false }));
  s.position.copy(pos); s.scale.setScalar(size); s.layers.set(1); scene.add(s); return s;
}
export function dirLight(color, k, target, dir, half, { far = 60, size = 2048 } = {}) {
  const l = new THREE.DirectionalLight(color, k); l.position.copy(target).addScaledVector(dir, -30); l.target.position.copy(target);
  l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far });
  l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3; return l;
}
export function spotKey(color, k, pos, target, angle, { map, near = .5, far = 30, penumbra = .3, size = 2048 } = {}) {
  const l = new THREE.SpotLight(color, k, 0, angle, penumbra, 0); l.position.copy(pos); l.target.position.copy(target); l.castShadow = true;
  l.shadow.mapSize.set(size, size); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3;
  if (map) l.map = map; return l;
}
export function gobo(draw, s = 512) { const t = canvasTex(s, s, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); draw(g, s); }); return t; }
export function pointKey(color, k, pos, range = 8, decay = 1.3) {
  const p = new THREE.PointLight(color, k, range, decay); p.position.copy(pos); p.castShadow = true; p.shadow.mapSize.set(1024, 1024);
  p.shadow.camera.near = .08; p.shadow.camera.far = range + 2; p.shadow.bias = -.003; p.shadow.normalBias = .04; p.shadow.radius = 4; return p;
}
export const B = (g, sx, sy, sz, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); return b; };
export const P = (g, w, h, x, y, z, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p; };
export const Cy = (g, r0, r1, h, x, y, z, m, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); g.add(c); return c; };
export const flame = (g, x, y, z, s = 1) => { const f = new THREE.Mesh(new THREE.SphereGeometry(.022 * s, 10, 8), new THREE.MeshBasicMaterial({ color: HDR(3.4, 2.2, .7) })); f.scale.set(1, 1.9, 1); f.position.set(x, y, z); f.userData.noShadow = true; g.add(f); return f; };
// a painted plate with text (signs, readable props)
export function signMat(w, h, lines, { bg = '#f4ead2', ink = '#2a1a2c', frame = '#8a5a2a', size = .5 } = {}) {
  return new THREE.MeshLambertMaterial({ map: canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = frame; g.lineWidth = h * .08; g.strokeRect(0, 0, w, h);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = `900 ${h * size / lines.length}px "CapFont", sans-serif`; g.fillText(l, w / 2, h * (i + .5) / lines.length + h * .02); });
  }) });
}
// tiles: light glazed squares with thin darker joints and a painted motif every other tile
export function tileTex({ a = '#e8eef6', b = '#c4d4ec', joint = '#8a9ab8', motif = '#4a6ab0', rep = [4, 4] } = {}) {
  return canvasTex(512, 512, (g, w) => {
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s);
      if ((i + j) % 2 === 0) { g.strokeStyle = motif; g.lineWidth = 5; g.beginPath(); for (let k = 0; k < 4; k++) { const an = k * Math.PI / 2 + Math.PI / 4; g.moveTo(i * s + s / 2, j * s + s / 2); g.quadraticCurveTo(i * s + s / 2 + Math.cos(an - .5) * s * .3, j * s + s / 2 + Math.sin(an - .5) * s * .3, i * s + s / 2 + Math.cos(an) * s * .36, j * s + s / 2 + Math.sin(an) * s * .36); } g.stroke(); g.fillStyle = motif; g.beginPath(); g.arc(i * s + s / 2, j * s + s / 2, 7, 0, 6.29); g.fill(); }
    }
    g.fillStyle = joint; for (let k = 0; k <= n; k++) { g.fillRect(k * s - 2, 0, 4, w); g.fillRect(0, k * s - 2, w, 4); }
  }, rep);
}
export function wallpaper({ base = '#3f6a6a', stripe = '#356060', dot = '#d8b25a', rep = [3, 1] } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = stripe; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 26, h);
    g.fillStyle = dot; for (let x = 45; x < w; x += 64) for (let y = 20; y < h; y += 64) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.closePath(); g.fill(); }
  }, rep);
}
// the night sky (scene.background, equirect)
export function nightSky({ stars = 1500, roofs = true } = {}) {
  const t = canvasTex(4096, 2048, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, D('#0d1034')); gr.addColorStop(.7, D('#2a2a6a')); gr.addColorStop(1, D('#55489a'));
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = D('#1a1838'); g.fillRect(0, h / 2, w, h / 2);
    const R = rng(3); for (let i = 0; i < stars; i++) { g.fillStyle = D('#ffffff', .4 + R() * .55); g.beginPath(); g.arc(R() * w, R() * h * .46, R() < .07 ? 2.4 : 1.2, 0, 6.29); g.fill(); }
    if (roofs) {                                         // the roofs and spires of the city on the horizon
      g.fillStyle = D('#1c1a40'); g.beginPath(); g.moveTo(0, h / 2);
      for (let x = 0; x <= w; x += 40) { const k = Math.floor(x / 40); const y = h / 2 - 30 - (k * 37 % 50) - (k % 23 === 0 ? 140 : 0); g.lineTo(x, y); g.lineTo(x + 40, y); }
      g.lineTo(w, h / 2); g.closePath(); g.fill();
      g.fillStyle = D('#ffcf7a', .8); for (let i = 0; i < 160; i++) g.fillRect(R() * w, h / 2 - 10 - R() * 60, 5, 7);
    }
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
export function daySky() {
  const t = canvasTex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, D('#4a7ed8')); gr.addColorStop(1, D('#dfe8f4')); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const R = rng(9); for (let i = 0; i < 22; i++) { const x = R() * w, y = h * (.25 + R() * .2), s = 30 + R() * 60; g.fillStyle = D('#c8c4e8'); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * s * .5, y + 6 - Math.sin(k) * s * .3, s * .5, s * .3, 0, 0, 6.29); g.fill(); } g.fillStyle = D('#ffffff'); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * s * .5, y - Math.sin(k) * s * .3, s * .5, s * .3, 0, 0, 6.29); g.fill(); } }
  });
  t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

