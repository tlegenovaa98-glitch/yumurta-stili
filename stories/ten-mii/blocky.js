// blocky.js — classic 6-part blocky avatar, matched to the reference:
//   sharp-edged boxes (torso 2x2x1, arms/legs 1x2x1), a cylinder head with rounded rims, a face decal drawn
//   with thick black lines, clothes painted ON the blocks (plaid, star pyjamas with piping, stripes, jeans),
//   no separate shoes, and sculpted hair accessories (messy blond, long, bowl cut, buns, cap).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const gc = {};
const rbox = (w, h, d, r = .015) => gc[[w, h, d, r]] ||= new RoundedBoxGeometry(w, h, d, 2, r);
const mat = (color, map) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: .72, metalness: 0, envMapIntensity: .3 });

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const grain = (g, w, h, n = 3000, a = .06) => { for (let i = 0; i < n; i++) { const v = (rnd() - .5) * a; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } };
const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };

// ---------- clothing: painted on each block like the reference's clothing textures ----------
// Baked look: knit / weave grain, folds and creases as soft shadows, darker edges, lighter top, cuffs and hems,
// pockets, buttons, stitching, frayed (saw-tooth) hems, torn holes that show the skin, shoes painted on the legs.
const FAB = {
  plaid: (g, w, h, c) => { g.fillStyle = c.a; g.fillRect(0, 0, w, h); const s = w / 4.2;
    g.fillStyle = 'rgba(0,0,0,.30)'; for (let x = -s; x < w; x += s) g.fillRect(x + s * .55, 0, s * .3, h); for (let y = 0; y < h; y += s) g.fillRect(0, y + s * .55, w, s * .3);
    g.fillStyle = 'rgba(15,0,0,.55)'; for (let x = 0; x < w; x += s) g.fillRect(x + s * .15, 0, 4, h); for (let y = 0; y < h; y += s) g.fillRect(0, y + s * .15, w, 4);
    g.fillStyle = 'rgba(255,230,230,.16)'; for (let x = 0; x < w; x += s) g.fillRect(x + s * .92, 0, 3, h); for (let y = 0; y < h; y += s) g.fillRect(0, y + s * .92, w, 3); },
  stripes: (g, w, h, c) => { g.fillStyle = c.a; g.fillRect(0, 0, w, h); g.fillStyle = c.b; const n = c.n || 7; for (let y = 0; y < h; y += h / n) g.fillRect(0, y + h / n / 2, w, h / n / 2); },
  stars: (g, w, h, c) => { g.fillStyle = c.a; g.fillRect(0, 0, w, h); g.fillStyle = c.b;
    for (let i = 0; i < 11; i++) star(g, ((i * 167) % (w - 60)) + 30, ((i * 113 + 40) % (h - 60)) + 30, w * .05); },
  knit: (g, w, h, c) => { g.fillStyle = c.a; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 7) for (let x = (y / 7 % 2) * 4; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y, 3, 5); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 4, y + 1, 2, 4); } },
  plain: (g, w, h, c) => { g.fillStyle = c.a; g.fillRect(0, 0, w, h); },
  jeans: (g, w, h, c) => { g.fillStyle = c.a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 1, 3); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,30,${rnd() * .08})`; g.fillRect(rnd() * w, rnd() * h, 1, 3); } },
};
function weave(g, w, h) { for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${.025 + (y % 6 ? 0 : .02)})`; g.fillRect(0, y, w, 1); } for (let i = 0; i < 6000; i++) { const v = (rnd() - .5) * .08; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }
function shade(g, w, h) {                       // baked light: lighter top, darker bottom, dark inner edges
  let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.save(); g.filter = 'blur(14px)'; g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = 34; g.strokeRect(0, 0, w, h); g.restore();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
}
function folds(g, w, h, list) {                 // creases: soft dark strokes with a light edge
  g.save(); g.filter = 'blur(5px)';
  for (const [x0, y0, x1, y1, cx, cy] of list) { g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 12; g.beginPath(); g.moveTo(x0 * w, y0 * h); g.quadraticCurveTo(cx * w, cy * h, x1 * w, y1 * h); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0 * w + 7, y0 * h - 6); g.quadraticCurveTo(cx * w + 7, cy * h - 6, x1 * w + 7, y1 * h - 6); g.stroke(); }
  g.restore();
}
function stitch(g, x0, y0, x1, y1, col = 'rgba(255,255,255,.45)') { g.save(); g.setLineDash([7, 6]); g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); }
function fray(g, w, y, col, up = true) { g.fillStyle = col; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 22) { g.lineTo(x + 11, y + (up ? -1 : 1) * (14 + rnd() * 14)); g.lineTo(x + 22, y); } g.lineTo(w, up ? y + 40 : y - 40); g.lineTo(0, up ? y + 40 : y - 40); g.fill(); }
function hole(g, x, y, r, skin) { g.fillStyle = skin; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, rr = r * (.75 + rnd() * .5); g.lineTo(x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr); } g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.stroke(); }
function paintPart(o, part) {
  return canvasTex(512, 512, (g, w, h) => {
    const k = part.startsWith('leg') ? 'pants' : 'shirt', cl = o[k];
    FAB[cl.fab](g, w, h, cl); weave(g, w, h);
    const ink = 'rgba(0,0,0,.6)';
    if (k === 'shirt') {
      if (part === 'arm') {
        folds(g, w, h, [[.1, .45, .9, .55, .5, .4], [.2, .62, .8, .66, .5, .7]]);
        if (cl.cuff) { g.fillStyle = cl.cuff; g.fillRect(0, h - 60, w, 60); for (let x = 0; x < w; x += 10) { g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x, h - 60, 4, 60); } }
        if (cl.piping) { g.fillStyle = cl.piping; g.fillRect(0, h - 34, w, 34); }
        if (cl.fray) fray(g, w, h - 30, o.skin, true);
        if (cl.holes?.includes('arm')) hole(g, w * .45, h * .32, 40, o.skin);
      } else {
        folds(g, w, h, [[.15, .78, .45, .7, .3, .8], [.6, .72, .88, .8, .74, .7]]);
        if (part === 'torsoF') {
          if (cl.open) { g.fillStyle = cl.open; g.beginPath(); g.moveTo(w * .36, 0); g.lineTo(w * .64, 0); g.lineTo(w * .6, h); g.lineTo(w * .4, h); g.fill(); weave(g, w, h);
            g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(w * .36, 0, 6, h); g.fillRect(w * .6, 0, 6, h); }
          if (cl.collar) { g.fillStyle = cl.collar; for (const sgn of [-1, 1]) { g.beginPath(); g.moveTo(w * .5 + sgn * w * .06, 0); g.lineTo(w * .5 + sgn * w * .22, 0); g.lineTo(w * .5 + sgn * w * .12, h * .2); g.closePath(); g.fill(); g.strokeStyle = ink; g.lineWidth = 3; g.stroke(); } }
          if (cl.placket) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(w * .5 - 2, h * .15, 4, h * .85); for (let y = h * .25; y < h * .95; y += h * .16) { g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(w * .54, y, 7, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(w * .535, y - 2, 2.5, 0, 7); g.fill(); } }
          if (cl.pocket) { const px = cl.open ? w * .7 : w * .64; g.strokeStyle = cl.pocket; g.lineWidth = 5; g.strokeRect(px, h * .3, w * .19, h * .17); stitch(g, px, h * .35, px + w * .19, h * .35); }
          if (cl.hood) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * .42, 0); g.lineTo(w * .42, h * .3); g.moveTo(w * .58, 0); g.lineTo(w * .58, h * .3); g.stroke();
            g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(w * .2, h * .58, w * .6, h * .26); stitch(g, w * .2, h * .58, w * .8, h * .58, 'rgba(0,0,0,.35)'); }
          if (cl.holes?.includes('torso')) hole(g, w * .55, h * .62, 46, o.skin);
        }
        if (cl.hem) { g.fillStyle = cl.hem; g.fillRect(0, h - 40, w, 40); for (let x = 0; x < w; x += 10) { g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x, h - 40, 4, 40); } }
        if (cl.piping) { g.fillStyle = cl.piping; g.fillRect(0, h - 26, w, 26); }
        if (cl.fray) fray(g, w, h - 22, 'rgba(0,0,0,0)', true);
      }
    } else {
      folds(g, w, h, [[.15, .4, .85, .46, .5, .36], [.2, .58, .8, .6, .5, .66]]);
      stitch(g, w * .08, 0, w * .08, h * .85, 'rgba(255,220,150,.35)');
      if (cl.patch && part === 'legR') { g.fillStyle = cl.patch; g.fillRect(w * .3, h * .45, w * .36, h * .22); stitch(g, w * .3, h * .45, w * .66, h * .45, '#ddd'); stitch(g, w * .3, h * .67, w * .66, h * .67, '#ddd'); }
      if (cl.holes && part === 'legL') hole(g, w * .45, h * .5, 42, o.skin);
      if (cl.piping) { g.fillStyle = cl.piping; g.fillRect(0, h - 110, w, 26); }
      const sh = cl.shoes || '#2a2a2e';                       // shoes painted on the bottom of the leg
      g.fillStyle = sh; g.fillRect(0, h - 84, w, 84);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, h - 84, w, 5); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h - 18, w, 18);
      if (cl.laces) for (let x = w * .3; x < w * .7; x += 24) { g.fillStyle = cl.laces; g.fillRect(x, h - 76, 14, 5); }
      if (cl.fray) fray(g, w, h - 84, cl.a, false);
    }
    shade(g, w, h);
  });
}

// ---------- face decal: big, thick-lined, expressive (fills most of the head front) ----------
export function drawFace(g, W, H, expr = 'smile') {
  g.clearRect(0, 0, W, H);
  const ink = '#0b0a0c', cx = W / 2, ey = H * .42, ex = H * .2; W = H;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink; g.fillStyle = ink;
  const eye = (x, y, rx, ry) => { g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - rx * .28, y - ry * .38, rx * .34, ry * .24, 0, 0, 7); g.fill(); g.fillStyle = ink; };
  const brow = (x, y, ang, len = W * .15, th = W * .035) => { g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.roundRect(-len / 2, -th / 2, len, th, th / 2); g.fill(); g.restore(); };
  const lw = f => g.lineWidth = W * f;
  if (expr === 'joy') {
    lw(.045); for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex, ey + H * .05, W * .075, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
    g.beginPath(); g.moveTo(cx - W * .2, H * .6); g.quadraticCurveTo(cx, H * .64, cx + W * .2, H * .6); g.quadraticCurveTo(cx + W * .15, H * .9, cx, H * .9); g.quadraticCurveTo(cx - W * .15, H * .9, cx - W * .2, H * .6); g.fill();
    g.fillStyle = '#fff'; g.fillRect(cx - W * .15, H * .615, W * .3, H * .05); g.fillStyle = '#d8545e'; g.beginPath(); g.ellipse(cx, H * .84, W * .08, H * .04, 0, 0, 7); g.fill();
  } else if (expr === 'happy') {
    eye(cx - ex, ey, W * .06, H * .085); eye(cx + ex, ey, W * .06, H * .085);
    brow(cx - ex, ey - H * .15, -.12); brow(cx + ex, ey - H * .15, .12);
    g.beginPath(); g.moveTo(cx - W * .2, H * .62); g.quadraticCurveTo(cx, H * .86, cx + W * .2, H * .62); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - W * .17, H * .635); g.quadraticCurveTo(cx, H * .69, cx + W * .17, H * .635); g.lineTo(cx + W * .16, H * .62); g.lineTo(cx - W * .16, H * .62); g.fill();
  } else if (expr === 'sad') {
    eye(cx - ex, ey + H * .03, W * .055, H * .075); eye(cx + ex, ey + H * .03, W * .055, H * .075);
    brow(cx - ex, ey - H * .1, .35); brow(cx + ex, ey - H * .1, -.35);
    lw(.04); g.beginPath(); g.arc(cx, H * .84, W * .13, Math.PI * 1.17, Math.PI * 1.83); g.stroke();
  } else if (expr === 'cry') {
    lw(.04); for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex, ey + H * .06, W * .07, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    brow(cx - ex, ey - H * .1, .35); brow(cx + ex, ey - H * .1, -.35);
    g.fillStyle = '#5bc0ff'; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(cx + s * ex - W * .03, ey + H * .07, W * .06, H * .34, W * .03); g.fill(); } g.fillStyle = ink;
    g.beginPath(); g.ellipse(cx, H * .82, W * .1, H * .07, 0, Math.PI, 0); g.fill(); g.fillStyle = '#d8545e'; g.beginPath(); g.ellipse(cx, H * .81, W * .05, H * .025, 0, Math.PI, 0); g.fill();
  } else if (expr === 'shock') {
    for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx + s * ex, ey, W * .09, H * .12, 0, 0, 7); g.fill(); lw(.03); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(cx + s * ex, ey + H * .02, W * .035, 0, 7); g.fill(); }
    brow(cx - ex, ey - H * .2, -.2); brow(cx + ex, ey - H * .2, .2);
    g.beginPath(); g.ellipse(cx, H * .78, W * .08, H * .1, 0, 0, 7); g.fill();
  } else if (expr === 'angry') {
    eye(cx - ex, ey + H * .03, W * .055, H * .07); eye(cx + ex, ey + H * .03, W * .055, H * .07);
    brow(cx - ex, ey - H * .08, .45, W * .17, W * .045); brow(cx + ex, ey - H * .08, -.45, W * .17, W * .045);
    lw(.04); g.beginPath(); g.arc(cx, H * .86, W * .12, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
  } else {
    eye(cx - ex, ey, W * .055, H * .08); eye(cx + ex, ey, W * .055, H * .08);
    lw(.04); g.beginPath(); g.arc(cx, H * .5, W * .2, Math.PI * .22, Math.PI * .78); g.stroke();
  }
}

// ---------- head: cylinder with rounded rims (lathe), face decal wrapped on the front ----------
function headGeo() {
  if (gc.head) return gc.head;
  const r = .74, h = .68, c = .24, pts = [new THREE.Vector2(0, -h)];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r - c + Math.cos(a) * c, -h + c + Math.sin(a) * c)); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r - c + Math.cos(a) * c, h - c + Math.sin(a) * c)); }
  pts.push(new THREE.Vector2(0, h));
  return gc.head = new THREE.LatheGeometry(pts, 40);
}

// ---------- hair ----------
function addHair(headRoot, style, color) {
  const head = new THREE.Group(); head.scale.set(1.19, 1.08, 1.19); headRoot.add(head);
  const m = mat(color); m.roughness = .55; m.flatShading = false;
  const add = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sc = [1, 1, 1]) => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); b.scale.set(...sc); b.castShadow = true; head.add(b); return b; };
  const shell = (cover, sy = 1) => new THREE.SphereGeometry(.7, 32, 18, 0, Math.PI * 2, 0, Math.PI * cover);
  const lock = (r, l) => { const g = new THREE.ConeGeometry(r, l, 6, 1); g.scale(1, 1, .45); return g; };
  if (style === 'messy') {                      // blond mop: chunky locks hanging down and out, fringe over the brow
    add(shell(.42), 0, .2, -.04, 0, 0, 0, [1.08, 1.1, 1.1]);
    add(shell(.62), 0, .2, -.1, 0, Math.PI, 0, [1.08, 1.06, .95]);
    const up = new THREE.Vector3(0, 1, 0);
    const put = (x, y, z, dx, dy, dz, r, l) => { const b = add(lock(r, l), x, y, z); b.quaternion.setFromUnitVectors(up, new THREE.Vector3(dx, dy, dz).normalize()); b.position.addScaledVector(new THREE.Vector3(dx, dy, dz).normalize(), l * .45); };
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + rnd() * .2, front = Math.sin(a) > .55;   // a = 90° is the face
      if (front) continue;
      put(Math.cos(a) * .62, .28 + rnd() * .2, Math.sin(a) * .62 - .04, Math.cos(a) * .9, -.55 - rnd() * .4, Math.sin(a) * .9, .2, .72 + rnd() * .3); }
    for (let i = 0; i < 6; i++) put(-.42 + i * .17, .62, .45, (i - 2.5) * .2, -.5, .85, .17, .42 + rnd() * .1);        // fringe
    for (let i = 0; i < 8; i++) { const a = rnd() * Math.PI * 2; put(Math.cos(a) * .3, .72, Math.sin(a) * .3 - .08, Math.cos(a) * .8 + .4, .55, Math.sin(a) * .8 - .3, .22, .62); }
  } else if (style === 'bowl') {                // smooth helmet down over the ears with the face cut out, thick fringe
    const S = [1.07, 1.08, 1.09];
    add(new THREE.SphereGeometry(.7, 32, 10, 0, Math.PI * 2, 0, Math.PI * .3), 0, .12, -.03, 0, 0, 0, S);
    add(new THREE.SphereGeometry(.7, 32, 10, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0, Math.PI * .3, Math.PI * .36), 0, .12, -.03, 0, 0, 0, S);
    add(new THREE.SphereGeometry(.72, 24, 4, Math.PI / 2 - 1.05, 2.1, Math.PI * .29, Math.PI * .1), 0, .12, -.01, 0, 0, -.06, [1.08, 1.08, 1.12]);
  } else if (style === 'long') {
    add(shell(.55), 0, .18, -.03, 0, 0, 0, [1.06, 1, 1.08]);
    add(rbox(1.36, 1.8, .4, .16), 0, -.38, -.5);
    for (const sx of [-1, 1]) add(rbox(.26, 1.6, .9, .12), sx * .68, -.3, -.08);
    add(new THREE.SphereGeometry(.72, 24, 4, Math.PI / 2 - 1.05, 2.1, Math.PI * .26, Math.PI * .1), 0, .18, -.02, 0, 0, 0, [1.08, 1.04, 1.12]);
  } else if (style === 'buns') {
    add(shell(.58), 0, .16, -.03, 0, 0, 0, [1.05, 1, 1.07]);
    for (const sx of [-1, 1]) { add(new THREE.TorusGeometry(.2, .1, 10, 18), sx * .4, .88, -.05, 0, 0, 0); add(new THREE.SphereGeometry(.2, 16, 10), sx * .4, .82, -.05); }
    for (const sx of [-1, 1]) add(rbox(.24, 1.0, .7, .1), sx * .66, -.12, -.05);
    add(rbox(1.3, 1.1, .34, .14), 0, -.15, -.55);
  } else if (style === 'cap') {
    const c = new THREE.Mesh(shell(.5), m); c.position.y = .22; c.scale.set(1.04, .9, 1.06); head.add(c);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .05, 24, 1, false, -Math.PI / 2, Math.PI), m); v.position.set(0, .26, .55); v.scale.set(1.05, 1, 1.25); head.add(v);
  }
}

// o: { skin, shirt:{fab,a,b,piping,collar}, pants:{fab,a,shoes,rips}, hair, hairStyle, height, expr }
export function makeAvatar(o) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = mat(o.skin);
  const M = p => mat('#ffffff', paintPart(o, p));
  const top = mat(o.shirt.a), pantsTop = mat(o.pants.a);
  const six = (side, front, back) => [side, side, top, top, front, back];     // box material order: +x -x +y -y +z -z
  const mesh = (geo, m, parent, x, y, z) => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; };
  const legs = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * .5, 2, 0); body.add(p);
    const lm = M(s < 0 ? 'legL' : 'legR'); mesh(rbox(1, 2, 1), [lm, lm, pantsTop, mat(o.pants.shoes || '#333'), lm, lm], p, 0, -1, 0);
    return p;
  });
  const tS = M('torsoS'); mesh(rbox(2, 2, 1), [tS, tS, top, pantsTop, M('torsoF'), M('torsoB')], body, 0, 3, 0);
  const arms = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 1.5, 3.8, 0); body.add(p);
    const am = o.shortSleeves ? skin : M('arm');
    mesh(rbox(1, 2, 1), [am, am, top, skin, am, am], p, 0, -.8, 0);
    return p;
  });
  const head = new THREE.Group(); head.position.set(0, 4.7, 0); body.add(head);
  mesh(headGeo(), skin, head, 0, 0, 0);
  const faceCan = document.createElement('canvas'); faceCan.width = 768; faceCan.height = 512;
  const faceTex = new THREE.CanvasTexture(faceCan); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
  const fg = new THREE.CylinderGeometry(.744, .744, .98, 24, 1, true, -Math.PI * .33, Math.PI * .66);
  const face = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }));
  face.position.y = -.02; head.add(face);
  if (o.hairStyle) addHair(head, o.hairStyle, o.hair);

  root.scale.setScalar((o.height || 1.5) / 5.3);
  let cur = null;
  const api = {
    root, body, head, arms, legs, height: o.height || 1.5,
    setExpr(e) { if (e === cur) return; cur = e; drawFace(faceCan.getContext('2d'), 768, 512, e); faceTex.needsUpdate = true; },
    // stiff blocky walk: legs and arms swing from the joints, no knees, no elbows
    walk(ph, amp = .6) { const s = Math.sin(ph * Math.PI * 2);
      legs[0].rotation.x = s * amp; legs[1].rotation.x = -s * amp; arms[0].rotation.x = -s * amp; arms[1].rotation.x = s * amp; body.position.y = 0; },
    still() { for (const l of [...legs, ...arms]) l.rotation.set(0, 0, 0); },
  };
  api.setExpr(o.expr || 'smile');
  return api;
}
