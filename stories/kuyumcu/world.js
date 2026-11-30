// world.js — the street, the jeweller's shop, the dome, the news van and the glass cross-section of "kuyumcu".
// One continuous world (x = 0 is the shop window; the glass cut-away is a separate little set at x = 100).
// Light: a low warm sun from the front left (the key: it throws the awning, the window frame and every figure on the
// facade) against a cool blue sky fill. Inside the shop a weak lamp, strong at the end.
import * as THREE from 'three';
import { stoneTex, woodTex, painted, flat, rng, D } from '/engine/src/paint.js';
import { glow, addBlend } from '/engine/src/fx.js';

export const V = (...a) => new THREE.Vector3(...a);
export const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
export const FONT = '900 {S}px "Segoe UI Black","Inter Black","Inter","Arial Black",sans-serif';
export const SUN = V(.5, -.62, -.6).normalize();      // the direction the sunlight travels in
export const DOME = V(0, 0, 1.35);                    // where the ring lies / the dome stands
export const WIN = { x0: -1.8, x1: 1.0, y0: .9, y1: 2.6 };
export const DOOR = { x0: 1.6, x1: 2.7, h: 2.4 };
const font = s => FONT.replace('{S}', s);

export function shadows(g) {
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (o.material.isMeshLambertMaterial) o.receiveShadow = true;
    if (/Box|Cylinder|Extrude|Lathe|Torus|Sphere|Octa/.test(o.geometry.type) && !o.userData.noShadow && o.material.isMeshLambertMaterial) o.castShadow = true;
  });
}
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const card = (scene, w, h, map, { layer = 1, add = false, order = 20 } = {}) => {
  let m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  if (add) addBlend(m);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.layers.set(layer); o.renderOrder = order; scene.add(o); return o;
};
function tiled(t, w, h, mw, mh) { const c = t.clone(); c.repeat.set(w / mw, h / mh); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; return painted(c); }
// a building front painted flat: brick courses with thin joints, a grid of windows with sills
function facadeTex(base, win, trim, rows = 2) {
  return tex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const R = rng(7); const bh = 32;
    for (let y = 0; y < h; y += bh) { for (let x = (y / bh) % 2 ? 0 : -32; x < w; x += 64) { g.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '40,30,70'},${.03 + R() * .05})`; g.fillRect(x + 2, y + 2, 60, bh - 4); } g.fillStyle = 'rgba(60,40,70,.2)'; g.fillRect(0, y, w, 2); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
      const x = 56 + c * 256, y = 40 + r * (h / rows);
      g.fillStyle = trim; g.fillRect(x - 14, y - 14, 172, 190 + 14); g.fillStyle = win; g.fillRect(x, y, 144, 176);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(x + 10, y + 10); g.lineTo(x + 70, y + 10); g.lineTo(x + 10, y + 100); g.fill();
      g.strokeStyle = trim; g.lineWidth = 8; g.beginPath(); g.moveTo(x + 72, y); g.lineTo(x + 72, y + 176); g.moveTo(x, y + 88); g.lineTo(x + 144, y + 88); g.stroke();
      g.fillStyle = trim; g.fillRect(x - 20, y + 176, 184, 16);
    }
  });
}
function skyTex() {
  return tex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, D('#3f6fd8')); gr.addColorStop(.42, D('#7fb2f4')); gr.addColorStop(.5, D('#d6e6ff')); gr.addColorStop(.56, D('#ffdca8')); gr.addColorStop(1, D('#ffdca8')); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
export function signTex(lines, { bg = '#ffd23a', fg = '#d8283a', w = 1024, h = 768, border = '#d8283a' } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = D(bg); g.fillRect(0, 0, w, h);
    g.strokeStyle = D(border); g.lineWidth = 26; g.strokeRect(22, 22, w - 44, h - 44);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const [txt, y, size, col] of lines) { g.font = font(size); g.lineWidth = size * .14; g.strokeStyle = D('#2a1a2c'); g.strokeText(txt, w / 2, y); g.fillStyle = D(col || fg); g.fillText(txt, w / 2, y); }
  });
}

const EN = /-en$/.test(new URLSearchParams(location.search).get('story') || '');
export const S = {};       // everything the story animates

export function build(scene, H) {
  const root = new THREE.Group(); scene.add(root); S.street = root;
  const box = (g, sx, sy, sz, x, y, z, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); b.position.set(x, y, z); g.add(b); return b; };
  // ---- sky (unlit) and ground
  S.sky = new THREE.Mesh(new THREE.SphereGeometry(160, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false })); scene.add(S.sky);
  const pav = painted(stoneTex({ base: '#d9d0e6', bw: 96, bh: 96, seed: 5, rep: [24, 1.3] }));
  const sw = new THREE.Mesh(new THREE.PlaneGeometry(120, 2.6), pav); sw.rotation.x = -Math.PI / 2; sw.position.set(10, 0, 1.3); root.add(sw);
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(160, 20), painted(stoneTex({ base: '#6a6688', seam: '#4e4a6c', bw: 256, bh: 256, seed: 8, rep: [24, 3] }))); asphalt.rotation.x = -Math.PI / 2; asphalt.position.set(10, -.003, 12.6); root.add(asphalt);
  const curb = box(root, 120, .16, .22, 10, .08, 2.7, flat('#c8c0d8'));
  for (let x = -20; x < 40; x += 3) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .16), new THREE.MeshBasicMaterial({ color: HDR(.95, .9, .68) })); d.rotation.x = -Math.PI / 2; d.position.set(x, .004, 10.6); root.add(d); }
  // ---- buildings along the street (cool and warm shares the frame)
  const bld = (x0, x1, h, base, win, trim, z = 0, flip = false) => {
    const w = x1 - x0, b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), tiled(facadeTex(base, win, trim, 2), w, h, 4, 4)); b.position.set((x0 + x1) / 2, h / 2, z + (flip ? 3 : -3)); root.add(b);
    box(root, w + .3, .35, .5, (x0 + x1) / 2, h + .1, z + (flip ? .2 : -.2), flat(trim)); return b;
  };
  bld(-18, -4, 8.5, '#8fb4ea', '#3a4c8c', '#f2e6c8'); bld(4, 14, 9.5, '#f0c870', '#3f5ca8', '#c84a3a'); bld(14, 26, 8, '#8ad6b8', '#2f4a82', '#f4ecd8'); bld(-32, -18, 10, '#c4a4e8', '#44408c', '#f4e4c4'); bld(26, 44, 9, '#f4a888', '#3a4c8c', '#f2e6c8');
  for (const [a, b, h, c1, c2] of [[-26, -8, 9, '#e8b4c8', '#f2e6c8'], [-8, 8, 10.5, '#9ac4f0', '#c84a3a'], [8, 30, 8.5, '#f0d27a', '#3a4c8c']]) {          // across the street
    const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, h, 6), tiled(facadeTex(c1, '#34428a', c2, 2), b - a, h, 4, 4)); m.position.set((a + b) / 2, h / 2, 29); root.add(m);
  }
  // ---- the shop front: pieces around the window and the door, none of them in one plane
  const stone = stoneTex({ base: '#f6cdb0', bw: 128, bh: 64, seed: 3 });
  const piece = (x0, x1, y0, y1, mat) => { const w = x1 - x0, h = y1 - y0, b = box(root, w, h, .5, (x0 + x1) / 2, (y0 + y1) / 2, -.25, mat || tiled(stone, w, h, 1.5, 1.5)); return b; };
  const T = 4.6;
  piece(-4, WIN.x0, 0, T); piece(WIN.x0, WIN.x1, 0, WIN.y0); piece(WIN.x0, WIN.x1, WIN.y1, T); piece(WIN.x1, DOOR.x0, 0, T); piece(DOOR.x0, DOOR.x1, DOOR.h, T); piece(DOOR.x1, 4, 0, T);
  const wood = painted(woodTex({ base: '#8a5230', plank: 64 }));
  const frame = (x, y, w, h) => box(root, w, h, .14, x, y, .12, wood);                              // proud of the wall
  frame((WIN.x0 + WIN.x1) / 2, WIN.y1 + .06, WIN.x1 - WIN.x0 + .28, .14); frame((WIN.x0 + WIN.x1) / 2, WIN.y0 - .06, WIN.x1 - WIN.x0 + .28, .14);
  frame(WIN.x0 - .07, 1.75, .14, WIN.y1 - WIN.y0); frame(WIN.x1 + .07, 1.75, .14, WIN.y1 - WIN.y0);
  box(root, WIN.x1 - WIN.x0 + .5, .08, .5, (WIN.x0 + WIN.x1) / 2, WIN.y0 - .02, .3, flat('#f2e6c8'));      // the sill
  // signboard and awning
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, .62, .12), new THREE.MeshBasicMaterial({ map: signTex([['ЮВЕЛИР', 384, 300, '#ffe9a8']], { bg: '#2c3f8c', border: '#e8b84a', w: 1024, h: 330 }) })); board.position.set(-.4, 3.5, .1); root.add(board);
  board.material.map = tex(1024, 200, (g, w, h) => { g.fillStyle = D('#2c3f8c'); g.fillRect(0, 0, w, h); g.strokeStyle = D('#e8b84a'); g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20); g.font = font(120); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = D('#ffe08a'); g.fillText(EN ? 'JEWELER' : 'ЮВЕЛИР', w / 2, h / 2 + 8); });
  const aw = tex(512, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f6f0ea' : '#d8483a'; g.fillRect(i * 64, 0, 64, h); } });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, .08, 1.3), new THREE.MeshLambertMaterial({ map: aw })); awning.position.set(-.4, 2.95, .65); awning.rotation.x = .22; root.add(awning);
  // door (a pivot, so it can open) with the red sign
  S.doorPivot = new THREE.Group(); S.doorPivot.position.set(DOOR.x0 + .02, 0, .16); root.add(S.doorPivot);
  const door = box(S.doorPivot, DOOR.x1 - DOOR.x0 - .06, DOOR.h - .02, .08, (DOOR.x1 - DOOR.x0) / 2 - .02, DOOR.h / 2, 0, wood);
  box(S.doorPivot, .6, .9, .05, .55, 1.6, .06, painted(woodTex({ base: '#6e4024', plank: 128 })));
  S.sign = new THREE.Mesh(new THREE.PlaneGeometry(.78, .5), new THREE.MeshBasicMaterial({ map: signTex([[EN ? 'BANKRUPT' : 'БАНКРОТ', 384, EN ? 100 : 150, '#ffffff']], { bg: '#d8283a', border: '#ffffff', w: 512, h: 330 }) })); S.sign.position.set(.55, 1.55, .13); S.signRot = S.sign; S.doorPivot.add(S.sign);
  S.signOpen = signTex([[EN ? 'OPEN' : 'ОТКРЫТО', 165, EN ? 130 : 100, '#ffffff']], { bg: '#2fa860', border: '#ffffff', w: 512, h: 330 });
  S.signClosed = S.sign.material.map;
  box(S.doorPivot, .04, .04, .0, .55, 1.84, .13, flat('#f2e6c8'));
  // ---- the shop's inside: dark violet, warm only where the lamp is
  const inn = new THREE.Group(); root.add(inn); S.inn = inn;
  const dark = c => flat(c);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.8), painted(woodTex({ base: '#7a5a78', plank: 64, rep: [3, 2] }))); fl.rotation.x = -Math.PI / 2; fl.position.set(0, .01, -1.9); inn.add(fl);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.6), painted(stoneTex({ base: '#6a6aa8', seam: '#4a4a82', bw: 96, bh: 96, rep: [3, 2] }))); back.position.set(0, 2.3, -3.8); inn.add(back);
  for (const s of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.6), painted(stoneTex({ base: '#5f5c9a', seam: '#44407a', bw: 96, bh: 96, rep: [2, 2] }))); sd.position.set(s * 4, 2.3, -1.9); sd.rotation.y = -s * Math.PI / 2; inn.add(sd); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.8), flat('#5a548e')); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, T - .01, -1.9); inn.add(ceil);
  for (let k = 0; k < 3; k++) { box(inn, 3.0, .08, .5, k * 2.6 - 2.6, 1.7 + k % 2 * .9, -3.55, painted(woodTex({ base: '#9a6a3a' }))); }
  for (let k = 0; k < 14; k++) box(inn, .28, .2, .22, -3.4 + k * .52, 1.84 + (k % 2) * .9 + .1, -3.55, flat(['#e8453a', '#3d6ac8', '#f2c23a', '#2fa8a0', '#c070d8'][k % 5]));
  box(inn, 3.3, 1.0, .7, -.2, .5, -2.1, painted(woodTex({ base: '#8a5a34' }))); box(inn, 3.4, .07, .8, -.2, 1.035, -2.1, flat('#e0d0aa'));
  box(inn, .5, .34, .4, .7, 1.26, -2.1, flat('#8c98b0')); box(inn, .46, .16, .05, .7, 1.52, -2.2, flat('#4a5a82')); S.register = V(.7, 1.6, -2.1);
  for (let k = 0; k < 5; k++) box(inn, .3, .08, .06, .56 + (k % 3) * .12, 1.44, -1.9, flat('#cfd6e8'));
  box(inn, .5, .4, .4, -1.2, 1.28, -2.1, flat('#f2c23a'));      // a till drawer, open and empty
  // cobwebs of an empty shop: a few pale lines in the upper corners (drawn, unlit)
  const web = tex(256, 256, (g, w, h) => { g.strokeStyle = 'rgba(240,240,255,.7)'; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(w * Math.cos(k * .3), h * Math.sin(k * .3)); g.stroke(); } for (let r = 50; r < 240; r += 46) { g.beginPath(); g.arc(0, 0, r, 0, 1.57); g.stroke(); } });
  S.web = card(inn, 1.1, 1.1, web, { order: 3 }); S.web.position.set(-3.8, 4.0, -3.7); S.web.rotation.z = -Math.PI / 2 * 0; S.web.visible = true;
  S.lamp = new THREE.PointLight('#ffcf90', 3, 14, 1.3); S.lamp.position.set(-.5, 3.4, -1.9); inn.add(S.lamp);
  S.lampBulb = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), new THREE.MeshBasicMaterial({ color: HDR(2.8, 2.0, .8) })); S.lampBulb.position.copy(S.lamp.position); S.lampBulb.position.y += .15; inn.add(S.lampBulb);
  box(inn, .02, .5, .02, -.5, 3.95, -1.9, flat('#5a4a6a'));
  S.lampGlow = glow(scene, [-.5, 3.5, -1.9], '#ffc070', 1.2, .5);
  // money sacks and customers' side are placed by the story; the sacks are here
  S.sacks = new THREE.Group(); inn.add(S.sacks); S.sacks.visible = false;
  const sackT = tex(256, 256, (g) => { g.fillStyle = '#c9a15a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#7a5a28'; g.font = font(150); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 128, 150); });
  sackT.colorSpace = THREE.SRGBColorSpace;
  for (const [x, z, s] of [[-2.9, -2.4, 1.2], [-2.3, -3.0, 1.0], [-3.2, -3.1, 1.0], [-1.8, -2.4, .8], [1.7, -3.0, 1.15], [2.4, -3.0, 1.0], [2.1, -2.3, .9]]) {
    const sk = new THREE.Mesh(new THREE.SphereGeometry(.34 * s, 18, 14), new THREE.MeshLambertMaterial({ map: sackT })); sk.scale.y = 1.15; sk.position.set(x, .34 * s * 1.1, z); S.sacks.add(sk);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(.09 * s, .12 * s, .14 * s, 10), flat('#7a5a28')); nk.position.set(x, .34 * s * 2.2, z); S.sacks.add(nk);
  }
  for (const [x, y] of [[-.2, 1.2], [.2, 1.2]]) { const sk = new THREE.Mesh(new THREE.SphereGeometry(.26, 16, 12), new THREE.MeshLambertMaterial({ map: sackT })); sk.scale.y = 1.1; sk.position.set(x - .8, 1.07 + .28, -2.1); S.sacks.add(sk); }
  // ---- street furniture
  const post = new THREE.Group(); root.add(post); post.position.set(-6.2, 0, 2.35);
  box(post, .1, 3.6, .1, 0, 1.8, 0, flat('#4a4a72')); box(post, .8, .08, .08, .35, 3.6, 0, flat('#4a4a72')); box(post, .3, .36, .3, .75, 3.4, 0, flat('#d8d0ff'));
  box(root, .4, .62, .4, 5.4, .31, 2.1, flat('#e03a3a')); const bin = new THREE.Mesh(new THREE.CylinderGeometry(.28, .24, .8, 14), flat('#3f9a78')); bin.position.set(6.4, .4, 2.15); root.add(bin);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.3, .24, .5, 14), flat('#c8663a')); pot.position.set(-2.6, .25, 2.2); root.add(pot);
  const bush = new THREE.Mesh(new THREE.SphereGeometry(.38, 14, 10), flat('#3fa86a')); bush.position.set(-2.6, .72, 2.2); root.add(bush);
  // ---- shards (flying glass), the broken pane, the intact pane
  S.glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0), new THREE.MeshBasicMaterial({ map: tex(256, 256, (g, w, h) => { g.fillStyle = 'rgba(190,225,255,.2)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(70, 0); g.lineTo(0, 90); g.lineTo(0, 50); g.fill(); g.beginPath(); g.moveTo(110, 0); g.lineTo(130, 0); g.lineTo(0, 190); g.lineTo(0, 170); g.fill(); }), transparent: true, depthWrite: false }));
  S.glass.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, .06); S.glass.layers.set(1); S.glass.renderOrder = 6; root.add(S.glass);
  const gw = WIN.x1 - WIN.x0, gh = WIN.y1 - WIN.y0;
  S.broken = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({ map: tex(512, 320, (g, w, h) => {
    const R = rng(4); g.fillStyle = 'rgba(190,225,255,.5)'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3;
    const teeth = (n, along, fixed, depth, vert) => { for (let i = 0; i < n; i++) { const a = along * i / n, b = along * (i + 1) / n, d = depth * (.4 + R() * .9); g.beginPath();
      if (vert) { g.moveTo(fixed, a); g.lineTo(fixed + d * (fixed ? -1 : 1), (a + b) / 2); g.lineTo(fixed, b); } else { g.moveTo(a, fixed); g.lineTo((a + b) / 2, fixed + d * (fixed ? -1 : 1)); g.lineTo(b, fixed); } g.closePath(); g.fill(); g.stroke(); } };
    teeth(9, w, 0, 70, false); teeth(9, w, h, 70, false); teeth(6, h, 0, 60, true); teeth(6, h, w, 60, true);
    g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h); g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
  }), transparent: true, depthWrite: false }));
  S.broken.position.copy(S.glass.position); S.broken.layers.set(1); S.broken.renderOrder = 6; S.broken.visible = false; root.add(S.broken);
  const R = rng(17); S.shards = [];
  const sm = new THREE.MeshBasicMaterial({ color: HDR(1.1, 1.35, 1.6), side: THREE.DoubleSide });
  for (let i = 0; i < 70; i++) {
    const s = .04 + R() * .09, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, s, 0, 0, s * (.2 + R() * .6), s * (1 + R()), 0]), 3));
    const m = new THREE.Mesh(geo, sm); m.layers.set(1); m.renderOrder = 8; root.add(m);
    const p0 = V(WIN.x0 + .2 + R() * (gw - .4), WIN.y0 + .1 + R() * (gh - .2), .1), v = V((R() - .5) * 3.0, 1.2 + R() * 2.4, 1.1 + R() * 1.8);
    S.shards.push({ m, p0, v, spin: V(R() * 14 - 7, R() * 14 - 7, R() * 14 - 7), lag: Math.hypot(p0.x + .5, p0.y - 1.6) * .06 });
  }
  // ---- the ring (loose on the pavement, later on a velvet cushion) with its glints
  S.ring = new THREE.Group(); root.add(S.ring);
  const gold = new THREE.MeshLambertMaterial({ color: '#f2b83a', emissive: '#6a4a0a' });
  const band = new THREE.Mesh(new THREE.TorusGeometry(.085, .02, 10, 28), gold); band.position.y = .1; S.ring.add(band);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.062), new THREE.MeshBasicMaterial({ color: HDR(1.5, 1.8, 2.2) })); gem.position.y = .215; gem.scale.y = 1.15; gem.userData.noShadow = true; S.ring.add(gem); S.gem = gem;
  const star = tex(256, 256, (g, w) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.14, 'rgba(210,240,255,.7)'); gr.addColorStop(1, 'rgba(210,240,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(255,255,255,.95)'; for (const [a, l, wd] of [[0, 126, 7], [Math.PI / 2, 126, 7], [Math.PI / 4, 70, 4], [-Math.PI / 4, 70, 4]]) { g.save(); g.translate(128, 128); g.rotate(a); g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, -wd); g.lineTo(l, 0); g.lineTo(0, wd); g.closePath(); g.fill(); g.restore(); } });
  S.flare = card(scene, 1, 1, star, { add: true, order: 30 }); S.flare2 = card(scene, 1, 1, star, { add: true, order: 30 });
  // ---- the dome: thick bulletproof glass, bolted to the pavement (a cushion, a steel base, eight bolts, a rim)
  S.dome = new THREE.Group(); S.dome.position.copy(DOME); root.add(S.dome);
  const steel = new THREE.MeshLambertMaterial({ color: '#8e9ab4' });
  const baseP = new THREE.Mesh(new THREE.CylinderGeometry(.46, .5, .05, 32), steel); baseP.position.y = .025; S.dome.add(baseP);
  const cush = new THREE.Mesh(new THREE.CylinderGeometry(.18, .2, .06, 20), new THREE.MeshLambertMaterial({ color: '#d8283a' })); cush.position.y = .08; S.dome.add(cush); S.cushion = cush;
  S.bolts = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .05, 6), new THREE.MeshLambertMaterial({ color: '#f0d890' })); b.position.set(Math.cos(a) * .41, .07, Math.sin(a) * .41); S.dome.add(b); S.bolts.push(b); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.34, .03, 8, 40), new THREE.MeshLambertMaterial({ color: '#cfe4f6' })); rim.rotation.x = Math.PI / 2; rim.position.y = .06; S.dome.add(rim);
  const shell = (r, op, col) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); m.layers.set(1); m.renderOrder = 7; m.position.y = .06; S.dome.add(m); return m; };
  S.shells = [shell(.34, .16, HDR(.75, 1.0, 1.25)), shell(.28, .12, HDR(.8, 1.05, 1.3))];
  S.hl = new THREE.Mesh(new THREE.TorusGeometry(.27, .008, 6, 24, 1.1), new THREE.MeshBasicMaterial({ color: HDR(2, 2, 2), transparent: true, opacity: .6, depthWrite: false })); S.hl.position.set(-.04, .2, .06); S.hl.rotation.set(0, -.5, 1.9); S.hl.layers.set(1); S.hl.renderOrder = 9; S.dome.add(S.hl);
  // ---- the sledgehammer: origin = the grip (handle's end), +y along the handle
  S.sledge = new THREE.Group(); scene.add(S.sledge);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(.018, .02, 1.05, 10), painted(woodTex({ base: '#c28a4a', plank: 256 }))); hd.position.y = .52; S.sledge.add(hd);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .16), new THREE.MeshLambertMaterial({ color: '#7e8aa8' })); head.position.y = 1.03; S.sledge.add(head);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.03, .19, .19), new THREE.MeshLambertMaterial({ color: '#aeb8d0' })); f.position.set(s * .17, 1.03, 0); S.sledge.add(f); }
  S.sledge.visible = false;
  // ---- a signboard for the offer (its own post), behind the dome
  const sg = tex(1024, 820, (g, w, h) => {
    g.fillStyle = D('#ffd23a'); g.fillRect(0, 0, w, h); g.strokeStyle = D('#d8283a'); g.lineWidth = 30; g.strokeRect(24, 24, w - 48, h - 48);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const line = (t, y, s, c) => { g.font = font(s); g.lineWidth = s * .13; g.strokeStyle = D('#2a1a2c'); g.strokeText(t, w / 2, y); g.fillStyle = D(c); g.fillText(t, w / 2, y); };
    if (EN) { line('SMASH IT', 130, 128, '#d8283a'); line('= THE RING', 262, 110, '#2a1a2c'); line('WORTH $50,000', 394, 96, '#d8283a'); line('FREE!', 528, 130, '#1f9a5a'); } else { line('РАЗБЕЙ', 130, 128, '#d8283a'); line('= КОЛЬЦО', 262, 110, '#2a1a2c'); line('ЗА $50,000', 394, 118, '#d8283a'); line('БЕСПЛАТНО', 528, 112, '#1f9a5a'); }
    g.fillStyle = D('#d8283a'); g.strokeStyle = D('#2a1a2c'); g.lineWidth = 12; g.beginPath(); g.moveTo(w / 2 - 70, 590); g.lineTo(w / 2 + 70, 590); g.lineTo(w / 2 + 70, 668); g.lineTo(w / 2 + 130, 668); g.lineTo(w / 2, 790); g.lineTo(w / 2 - 130, 668); g.lineTo(w / 2 - 70, 668); g.closePath(); g.fill(); g.stroke();
  });
  S.offer = new THREE.Group(); S.offer.position.set(DOME.x, 0, DOME.z - .5); root.add(S.offer);
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .8), new THREE.MeshBasicMaterial({ map: sg })); bd.position.y = 1.2; S.offer.add(bd); S.offerBoard = bd;
  box(S.offer, 1.06, .86, .05, 0, 1.2, -.04, flat('#7a4a2a'));
  for (const s of [-1, 1]) box(S.offer, .06, 1.0, .06, s * .38, .5, -.04, flat('#7a4a2a'));
  S.offer.visible = false;
  // ---- the news van: white and blue, a dish on the roof, LIVE on the side
  S.van = new THREE.Group(); root.add(S.van); S.van.position.set(7.0, 0, 7.4); S.van.rotation.y = .45;
  const vside = tex(512, 256, (g, w, h) => { g.fillStyle = D('#f4f2fa'); g.fillRect(0, 0, w, h); g.fillStyle = D('#2c5fd8'); g.fillRect(0, h * .62, w, h * .38); g.fillStyle = D('#e8283a'); g.beginPath(); g.roundRect(30, 30, 170, 80, 18); g.fill(); g.fillStyle = '#ffffff'; g.font = font(64); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LIVE', 115, 72); g.fillStyle = D('#2c5fd8'); g.font = font(44); g.fillText(EN ? 'NEWS' : 'НОВОСТИ', 350, 60); });
  const vm = [flat('#f4f2fa'), flat('#f4f2fa'), flat('#f4f2fa'), flat('#f4f2fa'), new THREE.MeshLambertMaterial({ map: vside }), new THREE.MeshLambertMaterial({ map: vside })];
  const vb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.9, 1.9), vm); vb.position.y = 1.35; S.van.add(vb);
  box(S.van, 1.3, 1.2, 1.88, 2.5, .95, 0, flat('#e8eef8')); box(S.van, .06, .7, 1.5, 3.17, 1.15, 0, flat('#7fb8e8'));
  for (const [x, z] of [[-1.3, .95], [1.4, .95], [-1.3, -.95], [1.4, -.95]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .3, 18), flat('#3a3650')); w.rotation.x = Math.PI / 2; w.position.set(x, .38, z); S.van.add(w); }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(.55, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshLambertMaterial({ color: '#f4f2fa', side: THREE.DoubleSide })); dish.position.set(-.8, 2.6, 0); dish.rotation.x = -1.0; S.van.add(dish);
  box(S.van, .08, .6, .08, -.8, 2.35, 0, flat('#6a6a88'));
  S.vanLamp = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .5), new THREE.MeshBasicMaterial({ color: HDR(2.4, .4, .3) })); S.vanLamp.position.set(1.4, 2.35, 0); S.van.add(S.vanLamp);
  S.van.visible = false;
  // ---- lights: sun (the key, with shadows), sky fill
  S.hemi = new THREE.HemisphereLight('#a9c6ff', '#85709e', 2.1); root.add(S.hemi);
  S.sunL = new THREE.DirectionalLight('#ffd49a', 3.5); S.sunL.position.copy(V(2, 1.5, 1).addScaledVector(SUN, -22)); S.sunL.target.position.set(2, 1.5, 1);
  S.sunL.castShadow = true; S.sunL.shadow.mapSize.set(3072, 3072); Object.assign(S.sunL.shadow.camera, { left: -16, right: 16, top: 11, bottom: -11, near: 1, far: 60 });
  S.sunL.shadow.bias = -.0005; S.sunL.shadow.normalBias = .03; S.sunL.shadow.radius = 3; root.add(S.sunL); root.add(S.sunL.target);
  shadows(root);
  // ================= the cut-away set (x = 100): layers of armoured glass seen in section
  const cut = new THREE.Group(); cut.position.set(100, 0, 0); scene.add(cut); S.cut = cut;
  const back2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({ map: tex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, D('#3a3f9a')); gr.addColorStop(1, D('#8a6ac8')); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) })); back2.position.set(0, 1.2, -1.2); cut.add(back2);
  const layers = [['#8fe0f0', .105], ['#f2fbff', .07], ['#74c4e6', .135], ['#f2fbff', .07], ['#8fe0f0', .12], ['#f2fbff', .07], ['#74c4e6', .105]];
  S.layerX = []; let lx = -.35;
  for (const [c, w] of layers) { const b = box(cut, w, 1.9, .5, lx + w / 2, 1.0, 0, flat(c)); b.userData.noShadow = false; S.layerX.push([lx, lx + w]); lx += w; }
  S.wallX0 = -.35; S.wallX1 = lx;
  const floorC = box(cut, 4, .12, .8, 0, .02, 0, flat('#9aa6c8'));
  S.cutRing = new THREE.Group(); cut.add(S.cutRing); S.cutRing.position.set(lx + .3, .08, 0);
  const cb = new THREE.Mesh(new THREE.TorusGeometry(.12, .028, 10, 28), gold); cb.position.y = .14; S.cutRing.add(cb);
  const cg = new THREE.Mesh(new THREE.OctahedronGeometry(.09), new THREE.MeshBasicMaterial({ color: HDR(1.5, 1.8, 2.2) })); cg.position.y = .3; S.cutRing.add(cg); S.cutGem = cg;
  const cc = new THREE.Mesh(new THREE.CylinderGeometry(.26, .28, .08, 20), new THREE.MeshLambertMaterial({ color: '#d8283a' })); cc.position.y = .05; S.cutRing.add(cc);
  S.cutFlare = card(scene, 1.0, 1.0, star, { add: true, order: 30 });
  // the bullet: brass, flies along +x
  S.bullet = new THREE.Group(); cut.add(S.bullet);
  const bb = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .15, 12), new THREE.MeshLambertMaterial({ color: '#e0a83c', emissive: '#6a4a0a' })); bb.rotation.z = -Math.PI / 2; S.bullet.add(bb);
  const bt = new THREE.Mesh(new THREE.ConeGeometry(.045, .1, 12), new THREE.MeshLambertMaterial({ color: '#c8c0d0' })); bt.rotation.z = -Math.PI / 2; bt.position.x = .125; S.bullet.add(bt);
  S.cracks = [0, 1, 2].map(i => {
    const R2 = rng(40 + i), m = card(cut, .9, .9, tex(256, 256, (g, w) => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 4; g.lineCap = 'round';
      for (let k = 0; k < 11; k++) { const a = R2() * 6.28, l = (30 + R2() * (80 - i * 18)); g.beginPath(); g.moveTo(128, 128); let x = 128, y = 128; for (let s = 0; s < 3; s++) { x += Math.cos(a + (R2() - .5) * .6) * l / 3; y += Math.sin(a + (R2() - .5) * .6) * l / 3; g.lineTo(x, y); } g.stroke(); } }), { order: 12 });
    m.position.set(S.layerX[0][0] + .12 + i * .13, 1.0, .262); m.scale.setScalar(.75 - i * .12); m.visible = false; return m; });
  S.cutKey = new THREE.PointLight('#ffd49a', 6, 10, 1.2); S.cutKey.position.set(-.9, 2.6, 1.8); cut.add(S.cutKey);
  S.cutHemi = new THREE.HemisphereLight('#9ab8ff', '#8a6ac8', 1.9); cut.add(S.cutHemi);
  shadows(cut); cut.visible = false;
  return S;
}
