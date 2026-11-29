// world.js — cozy suburban street (road along Z, houses on both sides), sky, sun, and the "future shadows".
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from './blocky.js';

const std = (color, map, rough = .8) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: rough, metalness: 0, envMapIntensity: .4 });
const noise = (g, w, h, base, amt, n = 4000, s = 3) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = (Math.random() - .5) * amt; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
const rep = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
function box(parent, w, h, d, m, x, y, z, { cast = true, recv = true, r = 0 } = {}) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = recv; parent.add(b); return b;
}

export function buildStreet(scene, { len = 140 } = {}) {
  const g = new THREE.Group(); scene.add(g);
  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    map: canvasTex(8, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f86d8'); gr.addColorStop(.42, '#8cc3f2'); gr.addColorStop(.5, '#d9ecfb'); gr.addColorStop(1, '#d9ecfb'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) }));
  g.add(sky);
  // ground
  const grass = std('#ffffff', rep(canvasTex(256, 256, (c, w, h) => noise(c, w, h, '#5f9b45', .12, 5000, 2)), 60, 60), .95);
  box(g, 200, .1, 200, grass, 0, -.05, 0, { cast: false });
  const asphalt = std('#ffffff', rep(canvasTex(256, 256, (c, w, h) => noise(c, w, h, '#4a4d55', .1, 6000, 2)), 2, 30), .9);
  box(g, 8, .04, len, asphalt, 0, .02, 0, { cast: false });
  const yellow = std('#e9c23c', null, .7);
  for (let z = -len / 2; z < len / 2; z += 6) box(g, .22, .01, 2.6, yellow, 0, .045, z, { cast: false });
  const walkTex = rep(canvasTex(256, 256, (c, w, h) => { noise(c, w, h, '#a29e96', .1, 3000, 2); c.fillStyle = 'rgba(80,80,90,.35)'; c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 3, h); }), 1, len / 3);
  const curb = std('#d8d6d0', null, .8);
  for (const s of [-1, 1]) {
    box(g, .3, .18, len, curb, s * 4.15, .09, 0);
    box(g, 3, .12, len, std('#ffffff', walkTex, .85), s * 5.8, .06, 0, { cast: false });
  }
  // houses
  const sidings = ['#cfe0ee', '#f1e3a6', '#f4f4f0', '#b8c9d9', '#e7d1b5'];
  const doors = ['#b53a3a', '#2f6b4f', '#2c4a7a', '#7a3b2c'];
  let k = 0;
  for (let z = -len / 2 + 6; z < len / 2; z += 15) for (const s of [-1, 1]) {
    house(g, s * 15.5, z + (s > 0 ? 0 : 7), s > 0 ? -Math.PI / 2 : Math.PI / 2, sidings[k % sidings.length], doors[k % doors.length]); k++;
    tree(g, s * 10.5, z + 7.5 + (s > 0 ? 0 : -7), .9 + (k % 3) * .15);
    bush(g, s * 9.6, z + 2.5); bush(g, s * 9.6, z - 2.4);
  }
  for (let z = -len / 2 + 3; z < len / 2; z += 13) for (const s of [-1, 1]) lamp(g, s * 7.6, z + (s > 0 ? 6 : 0));
  return g;
}

function house(parent, x, z, rotY, siding, doorCol) {
  const h = new THREE.Group(); h.position.set(x, 0, z); h.rotation.y = rotY; parent.add(h);
  const sid = std('#ffffff', canvasTex(256, 256, (c, w, hh) => { c.fillStyle = siding; c.fillRect(0, 0, w, hh); for (let y = 0; y < hh; y += 16) { c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(0, y + 13, w, 3); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, y, w, 2); } }), .85);
  sid.map.wrapS = sid.map.wrapT = THREE.RepeatWrapping; sid.map.repeat.set(3, 1.4);
  const W = 10, D = 8, H = 3.6;
  box(h, W, H, D, sid, 0, H / 2 + .3, 0);
  box(h, W + .3, .4, D + .3, std('#9c9a94'), 0, .2, 0);                                 // foundation
  // gable roof
  const sh = new THREE.Shape(); sh.moveTo(-D / 2 - .6, 0); sh.lineTo(0, 2.6); sh.lineTo(D / 2 + .6, 0); sh.lineTo(-D / 2 - .6, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: W + .8, bevelEnabled: false }), std('#56627a', null, .7));
  roof.rotation.y = Math.PI / 2; roof.position.set(-(W + .8) / 2, H + .3, 0); roof.castShadow = roof.receiveShadow = true; h.add(roof);
  const white = std('#f7f7f4', null, .6), glass = new THREE.MeshStandardMaterial({ color: '#2a3c5c', roughness: .15, metalness: .1, envMapIntensity: 1.2 });
  const fz = D / 2 + .02;
  for (const wx of [-3.2, 3.2]) { box(h, 1.7, 1.6, .16, white, wx, 2.2, fz); box(h, 1.4, 1.3, .1, glass, wx, 2.2, fz + .05, { cast: false });
    box(h, .08, 1.3, .14, white, wx, 2.2, fz + .07); box(h, 1.4, .08, .14, white, wx, 2.2, fz + .07); }
  box(h, 1.3, 2.3, .14, white, 0, 1.45, fz); box(h, 1.05, 2.1, .14, std(doorCol, null, .45), 0, 1.4, fz + .04);
  box(h, .12, .12, .14, std('#d9b44a', null, .3), .35, 1.4, fz + .12);
  // porch: floor, steps, posts, little roof
  box(h, 4, .3, 2, white, 0, .45, fz + 1); box(h, 1.6, .15, .5, white, 0, .2, fz + 2.2);
  for (const px of [-1.8, 1.8]) box(h, .18, 2.6, .18, white, px, 1.8, fz + 1.85);
  box(h, 4.4, .2, 2.4, std('#56627a', null, .7), 0, 3.15, fz + 1.05);
  for (let rx = -1.7; rx <= -0.8; rx += .22) box(h, .07, .8, .07, white, rx, 1, fz + 1.85);
  for (let rx = .8; rx <= 1.7; rx += .22) box(h, .07, .8, .07, white, rx, 1, fz + 1.85);
  box(h, 1, .08, .08, white, -1.25, 1.4, fz + 1.85); box(h, 1, .08, .08, white, 1.25, 1.4, fz + 1.85);
}

function tree(parent, x, z, s = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); parent.add(t);
  box(t, .4, 1.4, .4, std('#6b4a32'), 0, .7, 0);
  const m = std('#2f6a3a', null, .8); m.flatShading = true;
  [[2.6, 2.4, 2], [2.1, 2.1, 3.3], [1.5, 1.9, 4.5]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), m); c.position.y = y; c.castShadow = c.receiveShadow = true; t.add(c); });
}
function bush(parent, x, z) {
  const m = std('#3d7d3f', null, .85); m.flatShading = true;
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.75, 1), m); b.position.set(x, .5, z); b.scale.set(1.2, .8, 1); b.castShadow = b.receiveShadow = true; parent.add(b);
}
function lamp(parent, x, z) {
  const l = new THREE.Group(); l.position.set(x, 0, z); parent.add(l);
  const black = std('#1e2026', null, .5);
  box(l, .16, 3.2, .16, black, 0, 1.6, 0); box(l, .5, .2, .5, black, 0, .1, 0);
  box(l, .55, .1, .55, black, 0, 3.25, 0); box(l, .42, .55, .42, new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#fff1c4', emissiveIntensity: .6 }), 0, 3.55, 0);
  box(l, .6, .12, .6, black, 0, 3.88, 0);
}

export function addLights(scene, renderer, THREE_) {
  const hemi = new THREE.HemisphereLight('#cfe6ff', '#6f8a55', .75); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d6', 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  const c = sun.shadow.camera; c.left = -22; c.right = 22; c.top = 22; c.bottom = -22; c.near = 1; c.far = 120;
  scene.add(sun, sun.target);
  return { sun, hemi };
}

// ---- "future shadows": the adult a kid will become, drawn as a flat silhouette on the ground ----
// kind: 'doctor' | 'chef' | 'astronaut' | 'firefighter' | 'none'
export function futureShadow(kind, length = 4) {
  const W = 512, H = 1024;
  const can = document.createElement('canvas'); can.width = W; can.height = H;
  const tex = new THREE.CanvasTexture(can);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#0e1630', transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const geo = new THREE.PlaneGeometry(length * W / H, length); geo.translate(0, length / 2, 0);  // feet at local y=0
  const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2;
  const grp = new THREE.Group(); grp.add(mesh);
  let last = null;
  // draw: feet at the bottom of the canvas, the head toward the top. phase = walk phase.
  grp.draw = (phase = 0) => {
    const key = kind + Math.round(phase * 40); if (key === last) return; last = key;
    const g = can.getContext('2d'); g.clearRect(0, 0, W, H);
    if (kind === 'none') { tex.needsUpdate = true; return; }
    g.filter = 'blur(4px)'; g.fillStyle = '#fff'; g.save(); g.translate(W / 2, 0); g.scale(.92, 1); g.translate(-W / 2, 0);
    const s = Math.sin(phase * Math.PI * 2), u = H / 6.4;    // one block = u px (adult is 6 blocks tall)
    const cx = W / 2, foot = H - 18, R = (x, y, w, h) => { g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); };
    // legs swing = their shadows shorten / shift
    const legH = 2.3 * u;
    R(cx - .5 * u - 2, foot - legH * (1 - Math.max(0, s) * .25), .5 * u, legH * (1 - Math.max(0, s) * .25));
    R(cx + 2, foot - legH * (1 - Math.max(0, -s) * .25), .5 * u, legH * (1 - Math.max(0, -s) * .25));
    const hip = foot - legH, tor = 2 * u;
    R(cx - .5 * u * 1.05, hip - tor, u * 1.05, tor + 6);                                         // torso
    R(cx - u * .95, hip - tor + 4 + s * 10, .42 * u, 1.9 * u); R(cx + u * .53, hip - tor + 4 - s * 10, .42 * u, 1.9 * u);   // arms
    const hy = hip - tor - .62 * u; R(cx - .32 * u, hy, .64 * u, .66 * u);                        // head
    if (kind === 'doctor') {                                                                     // long coat + bag
      g.beginPath(); g.moveTo(cx - .62 * u, hip - tor + 10); g.lineTo(cx + .62 * u, hip - tor + 10); g.lineTo(cx + .78 * u, hip + 1.1 * u); g.lineTo(cx - .78 * u, hip + 1.1 * u); g.fill();
      R(cx + u * .45, hip - tor + 1.9 * u - s * 10, .6 * u, .45 * u);
    } else if (kind === 'chef') {                                                                // tall puffy hat
      R(cx - .36 * u, hy - .5 * u, .72 * u, .55 * u);
      for (const dx of [-.3, 0, .3]) { g.beginPath(); g.arc(cx + dx * u, hy - .62 * u, .3 * u, 0, Math.PI * 2); g.fill(); }
      R(cx - u * .95 - 10, hip - tor + 1.8 * u + s * 10, .2 * u, .9 * u);                       // ladle
    } else if (kind === 'astronaut') {                                                           // round helmet + backpack + antenna
      g.beginPath(); g.arc(cx, hy + .3 * u, .55 * u, 0, Math.PI * 2); g.fill();
      R(cx - .72 * u, hip - tor + 8, 1.44 * u, 1.3 * u); R(cx + .08 * u, hy - .7 * u, .06 * u, .5 * u);
      g.beginPath(); g.arc(cx + .11 * u, hy - .72 * u, .09 * u, 0, Math.PI * 2); g.fill();
    } else if (kind === 'firefighter') {                                                         // brimmed helmet + axe
      g.beginPath(); g.ellipse(cx, hy + .2 * u, .6 * u, .3 * u, 0, 0, Math.PI * 2); g.fill();
      R(cx - .4 * u, hy - .15 * u, .8 * u, .5 * u);
      R(cx + u * .6, hip - tor - .4 * u - s * 10, .1 * u, 2.4 * u); R(cx + u * .45, hip - tor - .4 * u - s * 10, .45 * u, .35 * u);
    }
    g.restore(); g.filter = 'none'; tex.needsUpdate = true;
  };
  grp.draw(0);
  return grp;
}
