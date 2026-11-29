// blocky.js — blocky toy-avatar characters (square-ish head, rigid limbs, smooth plastic), built from rounded boxes.
// Units: the figure is built in "blocks" (legs 2, torso 2, head ~1.2) and scaled so a kid is ~1.3 m tall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { T } from './tex.js';

const geoCache = {};
const rbox = (w, h, d, r = .08) => {
  const k = [w, h, d, r].join();
  return geoCache[k] ||= new RoundedBoxGeometry(w, h, d, 3, r);
};
const plastic = (color, map) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: .62, metalness: 0, envMapIntensity: .35 });

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---- faces: classic toy-avatar face (two tall oval eyes, simple mouth) ----
export function drawFace(g, W, H, expr = 'smile') {
  g.clearRect(0, 0, W, H);
  const ink = '#1c1720', cx = W / 2;
  const eye = (x, y, rx, ry, lid = 0) => {
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - rx * .3, y - ry * .38, rx * .32, ry * .22, 0, 0, Math.PI * 2); g.fill();
    if (lid) { g.fillStyle = ink; g.fillRect(x - rx * 1.3, y - ry - 2, rx * 2.6, ry * 2 * lid); }
  };
  const brow = (x, y, ang) => { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = ink; g.beginPath(); g.roundRect(-W * .07, -H * .012, W * .14, H * .024, H * .012); g.fill(); g.restore(); };
  const ey = H * .44, ex = W * .15;
  g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = W * .028;
  if (expr === 'shock') {
    eye(cx - ex, ey, W * .065, H * .1); eye(cx + ex, ey, W * .065, H * .1);
    brow(cx - ex, ey - H * .17, -.15); brow(cx + ex, ey - H * .17, .15);
    g.fillStyle = ink; g.beginPath(); g.ellipse(cx, H * .7, W * .06, H * .075, 0, 0, Math.PI * 2); g.fill();
  } else if (expr === 'sad') {
    eye(cx - ex, ey + H * .02, W * .045, H * .07); eye(cx + ex, ey + H * .02, W * .045, H * .07);
    brow(cx - ex, ey - H * .1, .3); brow(cx + ex, ey - H * .1, -.3);
    g.beginPath(); g.arc(cx, H * .76, W * .1, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  } else if (expr === 'happy') {
    eye(cx - ex, ey, W * .05, H * .075); eye(cx + ex, ey, W * .05, H * .075);
    g.fillStyle = ink; g.beginPath(); g.moveTo(cx - W * .14, H * .6); g.quadraticCurveTo(cx, H * .62, cx + W * .14, H * .6);
    g.quadraticCurveTo(cx + W * .1, H * .8, cx, H * .8); g.quadraticCurveTo(cx - W * .1, H * .8, cx - W * .14, H * .6); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.rect(cx - W * .1, H * .61, W * .2, H * .035); g.fill();
  } else { // smile
    eye(cx - ex, ey, W * .045, H * .07); eye(cx + ex, ey, W * .045, H * .07);
    g.beginPath(); g.arc(cx, H * .55, W * .13, Math.PI * .2, Math.PI * .8); g.stroke();
  }
}

// ---- clothes patterns ----
export const PATTERN = {
  plain: (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); },
  stripes: (g, w, h, c, c2 = '#1d1d22') => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = c2; for (let y = 0; y < h; y += h / 8) g.fillRect(0, y, w, h / 16); },
  stars: (g, w, h, c, c2 = '#f3c64a') => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = c2;
    for (let i = 0; i < 14; i++) { const x = (i * 97 % w), y = (i * 53 % h); star(g, x, y, w * .07); } },
  hoodie: (g, w, h, c, c2 = '#ffffff') => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = c2; g.lineWidth = w * .02;
    g.beginPath(); g.moveTo(w * .42, 0); g.lineTo(w * .42, h * .35); g.moveTo(w * .58, 0); g.lineTo(w * .58, h * .35); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(w * .22, h * .62, w * .56, h * .22); },
};
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }

// ---- hair styles (built on the head; head is 1.2 wide, top at +0.6) ----
function addHair(head, style, color) {
  const m = plastic(color), add = (w, h, d, x, y, z, r = .12, rx = 0) => { const b = new THREE.Mesh(rbox(w, h, d, r), m); b.position.set(x, y, z); b.rotation.x = rx; b.castShadow = true; head.add(b); return b; };
  if (style === 'buns') {            // black hair with two buns, fringe
    add(1.3, .42, 1.3, 0, .48, -.02, .18); add(1.32, .9, .4, 0, .05, -.5, .15);
    add(.36, .6, .3, -.52, .12, .45, .12); add(.36, .6, .3, .52, .12, .45, .12);
    const bun = new THREE.SphereGeometry(.26, 18, 12);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(bun, m); b.position.set(s * .45, .78, -.1); head.add(b); }
  } else if (style === 'messy') {    // blond spiky
    add(1.3, .4, 1.3, 0, .5, 0, .14);
    for (let i = 0; i < 7; i++) { const b = add(.36, .38, .36, -.45 + (i % 4) * .3, .72, -.3 + Math.floor(i / 4) * .5, .08); b.rotation.z = (i % 2 ? .4 : -.3); }
    add(1.1, .25, .3, 0, .38, .55, .1, .3);
  } else if (style === 'long') {     // long hair to the shoulders
    add(1.32, .4, 1.32, 0, .5, 0, .18); add(1.36, 1.5, .45, 0, -.2, -.48, .16);
    add(.3, 1.3, .9, -.62, -.15, -.1, .12); add(.3, 1.3, .9, .62, -.15, -.1, .12);
    add(1.15, .26, .3, -.05, .38, .56, .1, .2);
  } else if (style === 'cap') {      // baseball cap
    const cm = plastic(color);
    const c = new THREE.Mesh(rbox(1.34, .45, 1.34, .2), cm); c.position.set(0, .5, 0); head.add(c);
    const v = new THREE.Mesh(rbox(1.1, .08, .6, .04), cm); v.position.set(0, .34, .85); head.add(v);
  } else if (style === 'bob') {
    add(1.32, .42, 1.32, 0, .5, 0, .18); add(1.36, .9, .45, 0, .05, -.48, .16);
    add(.3, .9, 1.1, -.62, .02, 0, .12); add(.3, .9, 1.1, .62, .02, 0, .12); add(1.1, .24, .3, 0, .4, .56, .1, .2);
  }
}

// opts: { skin, shirt, shirtPattern, shirt2, pants, shoes, hair, hairStyle, height (m), expr }
export function makeAvatar(o) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skinM = plastic(o.skin || '#f1c27d');
  const shirtTex = T.fabric((g, w, h) => (PATTERN[o.shirtPattern || 'plain'])(g, w, h, o.shirt, o.shirt2), [o.shirtPattern, o.shirt, o.shirt2].join());
  const shirtM = plastic('#ffffff', shirtTex);
  const sleeveM = o.shortSleeves ? skinM : shirtM;
  const pantsM = o.pantsPattern ? plastic('#ffffff', T.fabric((g, w, h) => PATTERN[o.pantsPattern](g, w, h, o.pants, o.shirt2), 'p' + o.pantsPattern + o.pants)) : plastic('#ffffff', T.fabric((g, w, h) => PATTERN.plain(g, w, h, o.pants), 'p' + o.pants));
  const shoeM = plastic(o.shoes || '#2b2b33');
  const mesh = (geo, m, parent, x, y, z) => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; };

  // legs (pivot at hip, y = 2)
  const legs = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * .5, 2, 0); body.add(p);
    mesh(rbox(.99, 1.7, .99, .02), pantsM, p, 0, -.85, 0);
    mesh(rbox(.99, .3, 1.02, .03), shoeM, p, 0, -1.84, .03);
    return p;
  });
  mesh(rbox(2, 2, 1, .025), shirtM, body, 0, 3, 0);                                   // torso
  const arms = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 1.5, 3.85, 0); body.add(p);
    mesh(rbox(.98, 1.35, .98, .02), shirtM, p, 0, -.55, 0);
    mesh(rbox(.97, .68, .97, .02), o.shortSleeves ? skinM : skinM, p, 0, -1.55, 0);  // hand
    if (!o.shortSleeves) { /* sleeve covers the upper part */ }
    return p;
  });
  const head = new THREE.Group(); head.position.set(0, 4.66, 0); body.add(head);
  mesh(rbox(1.22, 1.18, 1.18, .26), skinM, head, 0, 0, 0);
  mesh(new THREE.CylinderGeometry(.3, .3, .2, 16), skinM, head, 0, -.62, 0);          // neck
  const faceCan = document.createElement('canvas'); faceCan.width = 256; faceCan.height = 256;
  const faceTex = new THREE.CanvasTexture(faceCan); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.0), new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
  face.position.set(0, -.02, .585); head.add(face);
  if (o.hairStyle) addHair(head, o.hairStyle, o.hair);

  const S = (o.height || 1.3) / 5.3;
  root.scale.setScalar(S);
  let curExpr = null;
  const api = {
    root, body, head, arms, legs, height: o.height || 1.3,
    setExpr(e) { if (e === curExpr) return; curExpr = e; drawFace(faceCan.getContext('2d'), 256, 256, e); faceTex.needsUpdate = true; },
    // walk cycle: phase in cycles; amp in radians
    walk(phase, amp = .55) {
      const s = Math.sin(phase * Math.PI * 2);
      legs[0].rotation.x = s * amp; legs[1].rotation.x = -s * amp;
      arms[0].rotation.x = -s * amp * .9; arms[1].rotation.x = s * amp * .9;
      body.position.y = Math.abs(Math.cos(phase * Math.PI * 2)) * .08;
    },
    still() { for (const l of [...legs, ...arms]) l.rotation.set(0, 0, 0); body.position.y = 0; },
  };
  api.setExpr(o.expr || 'smile');
  return api;
}
