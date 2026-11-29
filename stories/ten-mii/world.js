// world.js — suburban street matched to the reference town:
//   clapboard houses (pale blue / yellow / white / mint / pink / navy) with thick white trim, 6-pane windows,
//   dark shutters, porch with square white columns + baluster railing + brown wooden steps, black wall lanterns,
//   dark slate roofs with white soffits; lawns with round trimmed bushes, round stepping stones, white picket
//   fences; dark asphalt with thick yellow dashes; grey slab sidewalks; black lantern street lamps;
//   a dense wall of smooth, puffy pines behind everything.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './blocky.js';
import { T } from './tex.js';

const std = (color, map, rough = .8) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: rough, metalness: 0, envMapIntensity: .3 });
const MC = {};
const M = (k, f) => MC[k] ||= f();
function box(parent, w, h, d, m, x, y, z, { cast = true, recv = true, r = 0 } = {}) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = recv; parent.add(b); return b;
}
let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

export function buildStreet(scene, { len = 160 } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    map: canvasTex(8, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f7fd6'); gr.addColorStop(.36, '#7fb3ea'); gr.addColorStop(.5, '#cfe2f2'); gr.addColorStop(1, '#cfe2f2'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) }));
  g.add(sky);
  box(g, 400, .1, 400, std('#ffffff', T.grass(130, 130), .95), 0, -.05, 0, { cast: false });
  box(g, 9, .04, len, std('#ffffff', T.asphalt(1.8, len / 5), .85), 0, .02, 0, { cast: false });
  const yellow = std('#f0c419', null, .6);
  for (let z = -len / 2; z < len / 2; z += 5) box(g, .28, .012, 2.6, yellow, 0, .045, z, { cast: false });
  const curb = std('#ffffff', T.concrete(10, .12), .8);
  for (const s of [-1, 1]) {
    box(g, .35, .16, len, curb, s * 4.68, .08, 0);
    box(g, 3, .12, len, std('#ffffff', T.concrete(1, len / 3), .85), s * 6.35, .06, 0, { cast: false });
  }
  const look = [['#b9cde3', '#7a1f1f', '#1f3b2c'], ['#efe19c', '#1d3a5c', '#1c3a2a'], ['#f2f2ee', '#2c6046', '#22252c'], ['#cfe3d2', '#8b2a22', '#1f2a3a'], ['#ecd3d8', '#2a4466', '#3a2a2a'], ['#2f4566', '#f2f2ee', '#1a2333']];
  let k = 0;
  for (let z = -len / 2 + 8; z < len / 2; z += 17) for (const s of [-1, 1]) {
    const [sid, door, shut] = look[(k * 7 + (s > 0 ? 0 : 3)) % look.length];
    const zz = z + (s > 0 ? 0 : 8.5);
    house(g, s * 17.5, zz, s > 0 ? -Math.PI / 2 : Math.PI / 2, sid, door, shut, k % 3 === 1);
    for (let i = 0; i < 4; i++) stone(g, s * (8.6 + i * 1.25), zz + (i % 2 ? .25 : -.2));
    for (const dz of [-4.5, -3.3, 3.3, 4.5, 5.7]) bush(g, s * 12.0, zz + dz, .55 + rnd() * .15);
    fence(g, s * 8.2, zz + 8.4, s * 20, zz + 8.4);
    k++;
  }
  for (let z = -len / 2 + 4; z < len / 2; z += 16) for (const s of [-1, 1]) lamp(g, s * 5.15, z + (s > 0 ? 8 : 0));
  for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let z = -len / 2; z < len / 2; z += 3.4 + rnd() * 1.4)
    pine(g, s * (30 + row * 5 + rnd() * 2.5), z + rnd() * 2, 1.3 + rnd() * .5);
  for (let z = -len / 2; z < len / 2; z += 17) for (const s of [-1, 1]) pine(g, s * (22 + rnd() * 2), z + 12 + rnd() * 2, .9 + rnd() * .3);
  for (let z = -60; z < 60; z += 3.5) pine(g, (rnd() - .5) * 60, -len / 2 - 6 - rnd() * 8, 1.4 + rnd() * .4);
  return g;
}

function house(parent, x, z, rotY, siding, doorCol, shutCol, twoStory) {
  const h = new THREE.Group(); h.position.set(x, 0, z); h.rotation.y = rotY; parent.add(h);
  const W = 11, D = 9, H = twoStory ? 6.6 : 3.4, base = .55;
  const white = M('white', () => std('#f4f4f1', null, .55));
  const sid = std('#ffffff', T.siding(siding, 3.5, twoStory ? 3.4 : 1.7), .8);
  box(h, W, H, D, sid, 0, H / 2 + base, 0);
  box(h, W + .2, base, D + .2, M('found', () => std('#ffffff', T.concrete(5, .3))), 0, base / 2, 0);
  for (const sx of [-1, 1]) box(h, .3, H, .3, white, sx * (W / 2 - .05), H / 2 + base, D / 2 - .05);
  const top = H + base, ov = .7, rh = 2.4;
  const roofM = M('roof', () => std('#ffffff', T.shingles(2.2, 1.2), .9));
  const half = D / 2 + ov, slope = Math.hypot(half, rh), ang = Math.atan2(rh, half);
  for (const sgn of [-1, 1]) { const r = box(h, W + 2 * ov, .22, slope, roofM, 0, top + .12 + rh / 2, sgn * half / 2); r.rotation.x = sgn * ang; }
  const gs = new THREE.Shape(); gs.moveTo(-D / 2, 0); gs.lineTo(D / 2, 0); gs.lineTo(0, rh * D / 2 / half); gs.closePath();
  const gab = new THREE.ShapeGeometry(gs);
  for (const sgn of [-1, 1]) { const gm = new THREE.Mesh(gab, sid); gm.rotation.y = sgn * Math.PI / 2; gm.position.set(sgn * W / 2, top + .12, 0); gm.receiveShadow = true; h.add(gm); }
  box(h, W + 2 * ov, .25, D + 2 * ov, white, 0, top, 0);
  const fz = D / 2 + .02;
  const glass = M('glass', () => new THREE.MeshStandardMaterial({ color: '#41506a', roughness: .08, metalness: .2, envMapIntensity: 1.4 }));
  const shut = std(shutCol, null, .6);
  const win = (wx, wy, ww = 1.6, wh = 1.8) => {
    box(h, ww + .4, wh + .4, .16, white, wx, wy, fz);
    box(h, ww, wh, .1, glass, wx, wy, fz + .05, { cast: false });
    box(h, ww + .7, .16, .4, white, wx, wy - wh / 2 - .2, fz + .12);
    box(h, .09, wh, .16, white, wx, wy, fz + .09); for (const f of [-1 / 6, 1 / 6]) box(h, ww, .09, .16, white, wx, wy + f * wh, fz + .09);
    if (shutCol) for (const s of [-1, 1]) { box(h, .55, wh + .3, .1, shut, wx + s * (ww / 2 + .55), wy, fz + .04);
      for (let i = 0; i < 6; i++) box(h, .45, .04, .03, M('shl', () => std('#000000', null, .6)), wx + s * (ww / 2 + .55), wy - wh / 2 + .15 + i * wh / 5.6, fz + .1, { cast: false }); }
  };
  win(-3.4, base + 1.9); win(3.4, base + 1.9);
  if (twoStory) { win(-3.4, base + 5.0, 1.5, 1.5); win(0, base + 5.0, 1.5, 1.5); win(3.4, base + 5.0, 1.5, 1.5); }
  box(h, 1.6, 2.7, .16, white, 0, base + 1.3, fz);
  const dm = std(doorCol, null, .45); box(h, 1.2, 2.45, .12, dm, 0, base + 1.22, fz + .06);
  for (const py of [.7, 1.75]) for (const px of [-.25, .25]) box(h, .38, .75, .04, std(doorCol, null, .35), px, base + py, fz + .14, { cast: false });
  const brass = M('brass', () => std('#d8b04a', null, .25)); const kn = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), brass); kn.position.set(.42, base + 1.2, fz + .2); h.add(kn);
  wallLantern(h, 1.15, base + 2.0, fz + .1);
  const wood = M('deck', () => std('#ffffff', T.planks('#7b5638', 1.5, 1), .75));
  const pd = 2.4;
  box(h, 5, .45, pd, wood, 0, base, fz + pd / 2);
  for (let i = 0; i < 3; i++) box(h, 1.9, .2, .45, wood, 0, (2 - i) * .18 + .09, fz + pd + .22 + i * .45);
  for (const px of [-2.3, 2.3, -1.1, 1.1]) box(h, .3, 2.6, .3, white, px, base + 1.3, fz + pd - .2);
  const rail = (x0, x1) => { box(h, x1 - x0, .1, .12, white, (x0 + x1) / 2, base + .9, fz + pd - .2); box(h, x1 - x0, .08, .1, white, (x0 + x1) / 2, base + .15, fz + pd - .2);
    for (let rx = x0 + .12; rx < x1 - .05; rx += .2) box(h, .06, .75, .06, white, rx, base + .52, fz + pd - .2); };
  rail(-2.15, -1.25); rail(1.25, 2.15);
  box(h, 5.6, .18, pd + .6, M('roof2', () => std('#ffffff', T.shingles(.5, .5), .9)), 0, base + 2.75, fz + pd / 2 + .1);
  box(h, 5.6, .22, .12, white, 0, base + 2.62, fz + pd + .35);
  const mb = new THREE.Group(); mb.position.set(3.6, 0, D / 2 + 3.9); h.add(mb);
  box(mb, .1, 1.1, .1, std('#3a2a20'), 0, .55, 0); box(mb, .3, .3, .55, M('mbox', () => std('#1b1d22', null, .5)), 0, 1.2, 0, { r: .05 });
}

function stone(parent, x, z) {
  const m = M('stone', () => std('#ffffff', T.concrete(.5, .5), .9));
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.42, .44, .06, 24), m); s.position.set(x, .03, z); s.receiveShadow = true; parent.add(s);
}
function bush(parent, x, z, r = .6) {
  const m = M('bush', () => std('#ffffff', T.leaves(2, 2), .85));
  const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); b.position.set(x, r * .85, z); b.castShadow = b.receiveShadow = true; parent.add(b);
}
function fence(parent, x0, z0, x1, z1) {
  const white = M('white', () => std('#f4f4f1', null, .55));
  const len = Math.hypot(x1 - x0, z1 - z0), f = new THREE.Group(); f.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); f.rotation.y = -Math.atan2(z1 - z0, x1 - x0); parent.add(f);
  for (const y of [.35, .8]) box(f, len, .08, .05, white, 0, y, 0);
  for (let i = -len / 2; i <= len / 2; i += .24) box(f, .1, 1.05, .04, white, i, .52, .04);
}
function wallLantern(h, x, y, z) {
  const blk = M('blk', () => std('#17181c', null, .45)), lit = M('lit', () => new THREE.MeshStandardMaterial({ color: '#f6f1e2', emissive: '#ffe9b8', emissiveIntensity: .35 }));
  box(h, .12, .5, .12, blk, x, y, z); box(h, .34, .45, .34, lit, x, y + .05, z + .25); box(h, .42, .1, .42, blk, x, y + .32, z + .25); box(h, .4, .06, .4, blk, x, y - .2, z + .25);
}
function lamp(parent, x, z) {
  const l = new THREE.Group(); l.position.set(x, 0, z); parent.add(l);
  const blk = M('blk', () => std('#17181c', null, .45)), lit = M('lampglass', () => new THREE.MeshStandardMaterial({ color: '#f8f6ee', emissive: '#fff3cf', emissiveIntensity: .45, roughness: .3 }));
  box(l, .14, 3.4, .14, blk, 0, 1.7, 0); box(l, .34, .3, .34, blk, 0, .15, 0);
  box(l, .3, .1, .3, blk, 0, 3.45, 0);
  box(l, .44, .58, .44, lit, 0, 3.8, 0);
  for (const [dx, dz] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) box(l, .05, .6, .05, blk, dx, 3.8, dz);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.42, .3, 4), blk); cap.rotation.y = Math.PI / 4; cap.position.y = 4.24; cap.castShadow = true; l.add(cap);
  box(l, .08, .12, .08, blk, 0, 4.42, 0);
}
const pineTiers = [];
function pineTier(i) {
  if (pineTiers[i]) return pineTiers[i];
  const r = 2.4 - i * .48, hgt = 1.9 - i * .15, pts = [new THREE.Vector2(0, hgt)];
  for (let k = 1; k <= 14; k++) { const t = k / 14; pts.push(new THREE.Vector2(t * r, hgt * (1 - t) - Math.sin(t * Math.PI) * .12)); }
  pts.push(new THREE.Vector2(r * .97, -.18)); pts.push(new THREE.Vector2(r * .85, -.3)); pts.push(new THREE.Vector2(r * .5, -.34)); pts.push(new THREE.Vector2(0, -.3));
  const g = new THREE.LatheGeometry(pts.reverse(), 18);
  const pos = g.attributes.position; for (let j = 0; j < pos.count; j++) { const x = pos.getX(j), z = pos.getZ(j), a = Math.atan2(z, x); const k = 1 + .07 * Math.sin(a * 7 + i); pos.setX(j, x * k); pos.setZ(j, z * k); }
  g.computeVertexNormals();
  return pineTiers[i] = g;
}
function pine(parent, x, z, s = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = rnd() * 6; parent.add(t);
  box(t, .35, 1.2, .35, M('trunk', () => std('#5a3e2b')), 0, .6, 0);
  const m = M('pine', () => std('#ffffff', T.leaves(3, 3, '#2d5a35'), .85));
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(pineTier(i), m); c.position.y = 1.2 + i * 1.25; c.castShadow = c.receiveShadow = true; t.add(c); }
}

export function addLights(scene) {
  const hemi = new THREE.HemisphereLight('#c8daf0', '#4f5e3c', .7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe8c8', 2.7);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  const c = sun.shadow.camera; c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 140;
  scene.add(sun, sun.target);
  return { sun, hemi };
}

// ---- "future shadows": the adult a kid will become, drawn as a flat silhouette on the ground ----
export function futureShadow(kind, length = 4) {
  const W = 512, H = 1024;
  const can = document.createElement('canvas'); can.width = W; can.height = H;
  const tex = new THREE.CanvasTexture(can);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#0a1028', transparent: true, opacity: .74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const geo = new THREE.PlaneGeometry(length * W / H, length); geo.translate(0, length / 2, 0);
  const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2;
  const grp = new THREE.Group(); grp.add(mesh);
  let last = null;
  grp.draw = (phase = 0) => {
    const key = kind + Math.round(phase * 40); if (key === last) return; last = key;
    const g = can.getContext('2d'); g.clearRect(0, 0, W, H);
    if (kind === 'none') { tex.needsUpdate = true; return; }
    g.filter = 'blur(4px)'; g.fillStyle = '#fff'; g.save(); g.translate(W / 2, 0); g.scale(.92, 1); g.translate(-W / 2, 0);
    const s = Math.sin(phase * Math.PI * 2), u = H / 6.4;
    const cx = W / 2, foot = H - 18, R = (x, y, w, h) => { g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill(); };
    const legH = 2.3 * u;
    R(cx - .5 * u - 2, foot - legH * (1 - Math.max(0, s) * .25), .5 * u, legH * (1 - Math.max(0, s) * .25));
    R(cx + 2, foot - legH * (1 - Math.max(0, -s) * .25), .5 * u, legH * (1 - Math.max(0, -s) * .25));
    const hip = foot - legH, tor = 2 * u;
    R(cx - .5 * u * 1.05, hip - tor, u * 1.05, tor + 6);
    R(cx - u * .95, hip - tor + 4 + s * 10, .42 * u, 1.9 * u); R(cx + u * .53, hip - tor + 4 - s * 10, .42 * u, 1.9 * u);
    const hy = hip - tor - .62 * u; R(cx - .32 * u, hy, .64 * u, .66 * u);
    if (kind === 'doctor') {
      g.beginPath(); g.moveTo(cx - .62 * u, hip - tor + 10); g.lineTo(cx + .62 * u, hip - tor + 10); g.lineTo(cx + .78 * u, hip + 1.1 * u); g.lineTo(cx - .78 * u, hip + 1.1 * u); g.fill();
      R(cx + u * .45, hip - tor + 1.9 * u - s * 10, .6 * u, .45 * u);
    } else if (kind === 'chef') {
      R(cx - .36 * u, hy - .5 * u, .72 * u, .55 * u);
      for (const dx of [-.3, 0, .3]) { g.beginPath(); g.arc(cx + dx * u, hy - .62 * u, .3 * u, 0, Math.PI * 2); g.fill(); }
      R(cx - u * .95 - 10, hip - tor + 1.8 * u + s * 10, .2 * u, .9 * u);
    } else if (kind === 'astronaut') {
      g.beginPath(); g.arc(cx, hy + .3 * u, .55 * u, 0, Math.PI * 2); g.fill();
      R(cx - .72 * u, hip - tor + 8, 1.44 * u, 1.3 * u); R(cx + .08 * u, hy - .7 * u, .06 * u, .5 * u);
      g.beginPath(); g.arc(cx + .11 * u, hy - .72 * u, .09 * u, 0, Math.PI * 2); g.fill();
    } else if (kind === 'firefighter') {
      g.beginPath(); g.ellipse(cx, hy + .2 * u, .6 * u, .3 * u, 0, 0, Math.PI * 2); g.fill();
      R(cx - .4 * u, hy - .15 * u, .8 * u, .5 * u);
      R(cx + u * .6, hip - tor - .4 * u - s * 10, .1 * u, 2.4 * u); R(cx + u * .45, hip - tor - .4 * u - s * 10, .45 * u, .35 * u);
    }
    g.restore(); g.filter = 'none'; tex.needsUpdate = true;
  };
  grp.draw(0);
  return grp;
}
