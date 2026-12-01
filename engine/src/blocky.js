// blocky.js — the "brick avatar" variant of the style: R6-proportioned plastic figures on camera-facing cards
// (same card, shadow caster, place() / castFrom() / hand() as Toon) and a bright toy-brick world.
// Design space as in toon.js: y from 0 (above the head) to 1000 (the soles), x from the card's centre line.
//   figure  head 1.2 x 1.15 units (a rounded square), torso 2 x 2, arms 1 x 2, legs 1 x 2   (1 unit = U design units)
//   line    near-black ink (world ink #0b0a0c, never pure black), look.line design units (7 ≈ 3 px in a full-body shot)
//   face    a flat decal: big eyes + heavy brows. Swap expr 0-3 frames BEFORE the hit word: exprAt(t, [[time, expr]...])
import * as THREE from 'three';
import { Toon } from './toon.js';
import { shade, rng } from './paint.js';

export const INK = '#0b0a0c';
const U = 165, SOLE = 1000, LEG = SOLE - 2 * U, TORSO = LEG - 2 * U;      // legs 670..1000, torso 340..670
// R15 body (the default; body: 'r6' keeps the old square one): rounded shoulders, a torso that narrows to the waist,
// a lower torso in the trouser colour with a belt, upper arm + forearm + hand, thigh + shin + shoe. Lengths in units of U.
const A1 = 1.0, A2 = .95, AH = .4, AW = .62, LT = 1.1, LS = 1.0, LSH = .28, BELT = 1.42;
// R6 Blocky (the default): proportions as sliders — prop: { w: width, legs: leg length, torso: torso height } (1 = standard).
// The default is the short, wide build: legs 0.8, torso 0.92, width 1.12; the head keeps its size, so it reads bigger.
function r6dims(L) {
  const P = L.prop || {}, w = P.w ?? 1.12, LW = U * w, LH = 2 * U * (P.legs ?? .8), TH = 2 * U * (P.torso ?? .92), legTop = SOLE - LH;
  return { LW, LH, TW: 2 * LW, TH, legTop, ty: legTop - TH, AW: LW, AL: TH };
}
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Ready-made looks. Every colour can be overridden per character.
export const AVATARS = {
  noob:  { skin: '#f5cd30', torso: '#0d69ac', arms: '#f5cd30', legs: '#a4bd47', height: 1.75 },
  bacon: { skin: '#f5cd30', torso: '#1d1c24', shirt: '#e9e6ef', arms: '#1d1c24', hands: '#f5cd30', legs: '#3b4a7a', hair: 'bacon', hairColor: '#8a4a22', edge: '#5d5a6a', height: 1.75 },
  // townsfolk: a cap with a glowing letter, hoodies, bombers, hair in any colour
  capB:   { skin: '#f5cd30', torso: '#2b6cd8', top: 'hoodie', arms: '#2b6cd8', hands: '#f5cd30', legs: '#2a2d3a', hat: 'cap', capColor: '#1a1a20', logo: 'B', logoColor: '#3dff6e', edge: '#6c95e6', height: 1.75 },
  hoodie: { skin: '#f5cd30', torso: '#e0465a', top: 'hoodie', arms: '#e0465a', hands: '#f5cd30', legs: '#3a3f5c', hair: 'short', hairColor: '#ff7ac8', height: 1.75 },
  bomber: { skin: '#f5cd30', torso: '#4e6b34', top: 'bomber', trim: '#e86a2a', arms: '#4e6b34', hands: '#f5cd30', legs: '#23242c', hair: 'short', hairColor: '#f2d36b', height: 1.75 },
  admin: { skin: '#f5cd30', torso: '#17161d', shirt: '#f2f0f6', tie: '#c8202c', arms: '#17161d', hands: '#f5cd30', cuffs: '#ffffff', lapels: '#8a8796', legs: '#17161d', eye: '#e0102a', hat: 'crown', edge: '#5d5a6a', height: 1.75 },
};

// Decal faces. eye: 'oval' | 'round' (white eye + pupil) | 'happy' (^ arcs) ; lid: share of the eye cut off from the top,
// lt: lid tilt (+ = inner end down: angry) ; by/bt: brow height (× head h) and tilt (+ = inner end down) ; mouth kind.
const EXPR = {
  neutral:   { eye: 'oval',  lid: 0,   lt: 0,   by: -.25, bt: 0,    mouth: 'smile' },
  smile:     { eye: 'oval',  lid: 0,   lt: 0,   by: -.28, bt: -.12, mouth: 'big' },
  smug:      { eye: 'oval',  lid: .45, lt: -.1, by: -.25, bt: -.05, mouth: 'smirk', browUp: 1 },
  focused:   { eye: 'oval',  lid: .35, lt: .15, by: -.2,  bt: .2,   mouth: 'flat' },
  angry:     { eye: 'oval',  lid: .42, lt: .38, by: -.18, bt: .45,  mouth: 'teeth' },
  proud:     { eye: 'happy', by: -.28, bt: -.1, mouth: 'big' },
  surprised: { eye: 'round', r: 1.25, by: -.36, bt: -.1, mouth: 'o' },
  worried:   { eye: 'round', r: 1,    by: -.3,  bt: -.4, mouth: 'wavy' },
  laugh:     { eye: 'happy', by: -.3,  bt: -.12, mouth: 'open' },
  grin:      { eye: 'oval',  lid: 0,   lt: 0,   by: -.29, bt: -.08, mouth: 'teeth' },
};
export const EXPRESSIONS = Object.keys(EXPR);

// expression track pinned to words: keys = [[t, expr], ...] (t = the word's start); the swap lands `lead` frames early
export function exprAt(t, keys, lead = 2, fps = 30) {
  let e = keys[0][1]; for (const [k, x] of keys) if (t >= k - lead / fps) e = x; return e;
}

export class Blocky extends Toon {
  constructor(look, scene) { super({ cw: 1400, ...look }, scene); this.blocky = true; }
  shoulder(side) { const d = r6dims(this.look); return this.look.body !== 'r15' ? this.toWorld(side * d.TW / 2, d.ty) : this.toWorld(side * U * .86, TORSO + U * .22); }
  // Put a hand ON a world point: returns the arm angle and where to place the figure (x, z) so that the end of the
  // hand block lands on `target` (e.g. the top of a button). The arm hangs from the top outer corner of the torso.
  reach(side, target, cam, scale = 1) {
    const px = this.px * scale, want = SOLE - target.y / px;            // the hand's design y
    let best = 0, err = 1e9;
    const d = r6dims(this.look), end = this.look.body !== 'r15' ? a => armEnd(side, a, 0, d.ty, d) : a => r15Arm(side, a, 6, 0, TORSO).end;   // a reaching arm stays almost straight
    for (let a = 0; a <= 180; a += .25) { const [, hy] = end(a); if (Math.abs(hy - want) < err) { err = Math.abs(hy - want); best = a; } }
    const [hx] = end(best), ry = Math.atan2(cam.position.x - target.x, cam.position.z - target.z);
    return { a: best, b: 6, x: target.x - Math.cos(ry) * hx * px, z: target.z + Math.sin(ry) * hx * px };
  }
  // p: same keys as Toon.draw where they make sense — mouth, blink, expr, look, lookY, gazeX, gazeY, brow, lean, bob, tilt,
  //    armL/armR ([deg from straight down, + = away from the body]), legL/legR (deg), lit, shade, rim, sweat, flip
  draw(p = {}) {
    const key = JSON.stringify(p, (k, v) => typeof v === 'number' ? Math.round(v * 40) / 40 : v);
    if (key === this.key) return; this.key = key;
    const g = this.g, L = this.look, R = this.c.width / this.cw, cx = this.cw / 2, lit = p.lit ?? -1;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(R, 0, 0, R, 0, 160 * R);
    g.translate(cx, SOLE); if (p.flip) g.scale(-1, 1); g.rotate((p.lean || 0) * D2R); g.translate(-cx, -SOLE);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const turn = clamp(p.look || 0, -1, 1), bob = p.bob || 0, lw = L.line === 0 ? .001 : (L.line ?? 7);   // line 0: no outline at all (canvas ignores a width of 0)
    const part = (x, y, w, h, col, r, side = 0) => block(g, x, y, w, h, col, { r, lit, side, lw, dark: p.shade, rim: p.rim });
    const r15 = L.body === 'r15', sh = { lit, lw, dark: p.shade, rim: p.rim }, Dm = r6dims(L);
    const ty = (r15 ? TORSO : Dm.ty) + bob, ex = L.edge, hT = r15 ? U : Dm.TW / 2;
    if (r15) {
      // legs: thigh, shin, shoe, swinging from the hip (legL / legR deg, legBendL / legBendR at the knee)
      for (const s of [-1, 1]) {
        const k = s < 0 ? 'L' : 'R', a = (p['leg' + k] || 0) * D2R * -s, b = (p['legBend' + k] || 0) * D2R * s;
        g.save(); g.translate(cx + s * U * .43, ty + U * 1.62); g.rotate(a);
        limbSeg(g, U * .78, U * LT, L.legs, { ...sh, edge: ex });
        g.translate(0, U * (LT - .08)); g.rotate(b);
        limbSeg(g, U * .72, U * (LS + .08), L.legs, { ...sh, edge: ex });
        g.translate(0, U * (LS + .02)); const shoe = L.shoes || mix(shade(L.legs, .55), '#2a2633', .4);
        shape(g, () => { g.beginPath(); g.roundRect(-U * .46 + s * U * .04, 0, U * .92, U * LSH, [U * .1, U * .1, U * .12, U * .12]); }, { x: -U * .46, y: 0, w: U * .92, h: U * LSH }, shoe, sh);
        g.restore();
      }
    } else for (const s of [-1, 1]) {
      g.save(); g.translate(cx + s * Dm.LW / 2, Dm.legTop + bob * .5); g.rotate(-s * (p[s < 0 ? 'legL' : 'legR'] || 0) * D2R);
      part(-Dm.LW / 2 + s * 1, 0, Dm.LW - 2, Dm.LH - 2 - bob * .5, L.legs, 10); g.restore();
    }
    // torso: R15 = shoulders, waist, a lower torso in the trouser colour under a belt; R6 = a block (+ a side face when turned)
    const bot = r15 ? ty + U * BELT : ty + Dm.TH;
    const torsoPath = () => { const X = k => cx + k * U, Y = k => ty + k * U; g.beginPath();
      g.moveTo(X(-.55), Y(0)); g.lineTo(X(.55), Y(0)); g.quadraticCurveTo(X(1.02), Y(0), X(1.0), Y(.4));
      g.quadraticCurveTo(X(.97), Y(.95), X(.82), Y(1.3)); g.quadraticCurveTo(X(.9), Y(1.5), X(.9), Y(1.8)); g.quadraticCurveTo(X(.9), Y(2), X(.68), Y(2));
      g.lineTo(X(-.68), Y(2)); g.quadraticCurveTo(X(-.9), Y(2), X(-.9), Y(1.8)); g.quadraticCurveTo(X(-.9), Y(1.5), X(-.82), Y(1.3));
      g.quadraticCurveTo(X(-.97), Y(.95), X(-1.0), Y(.4)); g.quadraticCurveTo(X(-1.02), Y(0), X(-.55), Y(0)); g.closePath(); };
    if (L.top === 'hoodie') {                                   // the hood, bunched behind the neck
      g.beginPath(); g.moveTo(cx - U * .62, ty + 6); g.quadraticCurveTo(cx - U * .7, ty - U * .34, cx, ty - U * .36); g.quadraticCurveTo(cx + U * .7, ty - U * .34, cx + U * .62, ty + 6); g.closePath();
      g.fillStyle = shade(L.torso, .8); g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
    }
    if (r15) {
      shape(g, torsoPath, { x: cx - U, y: ty, w: 2 * U, h: 2 * U }, L.torso, { ...sh, edge: ex, ink: false }, () => {
        g.fillStyle = L.legs; g.fillRect(cx - U * 1.1, bot, U * 2.2, U);                                       // trousers from the belt down
        g.fillStyle = hexA(mix(shade(L.legs, .7), '#3c3f9a', .16), .6); g.fillRect(cx + (lit < 0 ? U * .2 : -U * 1.1), bot, U * .9, U);
        g.fillStyle = L.belt || '#2a2633'; g.fillRect(cx - U * 1.1, bot - U * .03, U * 2.2, U * .1);
        g.fillStyle = '#c9c6d2'; g.fillRect(cx - U * .09, bot - U * .02, U * .18, U * .08);                     // the buckle
      });
      g.save(); torsoPath(); g.clip();                                                                            // the clothes stay inside the torso
    } else { block(g, cx - Dm.TW / 2, ty, Dm.TW, Dm.TH, L.torso, { r: 14, lit, side: -turn * .16, lw, dark: p.shade, rim: p.rim, edge: ex }); g.save(); }
    if (L.top === 'hoodie') {                                   // a kangaroo pocket, two strings
      g.beginPath(); g.moveTo(cx - U * .55, bot - U * .03); g.lineTo(cx - U * .45, bot - U * .58); g.lineTo(cx + U * .45, bot - U * .58); g.lineTo(cx + U * .55, bot - U * .03);
      g.fillStyle = shade(L.torso, .9); g.fill(); g.strokeStyle = ex || shade(L.torso, .55); g.lineWidth = lw * .6; g.stroke();
      g.strokeStyle = '#f4f2f8'; g.lineWidth = lw * .9; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * U * .16, ty + 10); g.lineTo(cx + s * U * .2, ty + U * .62); g.stroke(); }
      g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * U * .2, ty + U * .66, 7, 0, 6.29); g.fill(); }
    } else if (L.top === 'bomber') {                            // ribbed collar and hem in the trim colour, a zip, a sleeve-pocket patch
      const rib = (y, h) => { block(g, cx - hT + 3, y, 2 * hT - 6, h, L.trim, { r: 6, lit, lw: lw * .8, dark: p.shade }); g.strokeStyle = shade(L.trim, .6); g.lineWidth = 3; for (let x = cx - hT + 20; x < cx + hT - 10; x += 18) { g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x, y + h - 6); g.stroke(); } };
      rib(bot - U * .22, U * .22);
      g.beginPath(); g.roundRect(cx - U * .5, ty - 8, U, U * .26, 14); g.fillStyle = L.trim; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * .8; g.stroke();
      g.strokeStyle = '#c8c6d0'; g.lineWidth = lw * .6; g.beginPath(); g.moveTo(cx + 6, ty + U * .2); g.lineTo(cx + 6, ty + U * 1.78); g.stroke();
      g.fillStyle = '#e6e2ee'; g.beginPath(); g.roundRect(cx - U * .7, ty + U * .45, U * .38, U * .26, 6); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * .5; g.stroke();
    }
    if (L.shirt) {                                              // an open jacket: a shirt strip, maybe a tie
      g.save(); g.beginPath(); g.moveTo(cx - U * .36, ty + 4); g.lineTo(cx + U * .36, ty + 4); g.lineTo(cx + U * .22, bot - 4); g.lineTo(cx - U * .22, bot - 4); g.closePath();
      g.fillStyle = L.shirt; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * .6; g.stroke();
      if (L.tie) { g.beginPath(); g.moveTo(cx - 18, ty + 6); g.lineTo(cx + 18, ty + 6); g.lineTo(cx + 26, ty + U * 1.1); g.lineTo(cx, ty + U * 1.35); g.lineTo(cx - 26, ty + U * 1.1); g.closePath(); g.fillStyle = L.tie; g.fill(); g.stroke(); }
      if (L.lapels) for (const s of [-1, 1]) {                  // lapels: a lighter fold with a grey edge, so the jacket reads
        g.beginPath(); g.moveTo(cx + s * U * .36, ty + 4); g.lineTo(cx + s * U * .78, ty + 4); g.lineTo(cx + s * U * .42, ty + U * .55); g.lineTo(cx + s * U * .3, ty + U * 1.15); g.closePath();
        g.fillStyle = shade(L.torso, 1.9); g.fill(); g.strokeStyle = L.lapels; g.lineWidth = lw * .7; g.stroke();
      }
      g.restore();
    }
    g.restore();
    if (r15) { torsoPath(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
    // arms: one block each, hung from the top outer corner of the torso (the shoulder joint); hands in skin colour, white cuffs
    const hands = {};
    if (r15) for (const s of [-1, 1]) {
      // upper arm from the round shoulder, forearm from the elbow (arm[1] = elbow bend), cuff, a rounded hand
      const arm = p[s < 0 ? 'armL' : 'armR'] || [4], a = arm[0], b = arm[1] ?? (a > 60 ? 22 : 8), J = r15Arm(s, a, b, cx, ty);
      g.save(); g.translate(...J.sh); g.rotate(-s * a * D2R);
      limbSeg(g, U * AW, U * (A1 + .1), L.arms, { ...sh, edge: ex });
      g.translate(0, U * A1); g.rotate(-s * b * D2R);
      limbSeg(g, U * AW * .92, U * A2, L.arms, { ...sh, edge: ex });
      if (L.cuffs) shape(g, () => { g.beginPath(); g.roundRect(-U * AW * .5, U * (A2 - .14), U * AW, U * .14, 6); }, { x: -U * AW * .5, y: U * (A2 - .14), w: U * AW, h: U * .14 }, L.cuffs, { ...sh, lw: lw * .8 });
      const hc = L.hands || L.arms;
      shape(g, () => { g.beginPath(); g.roundRect(-U * .3, U * (A2 - .04), U * .6, U * AH, U * .2); }, { x: -U * .3, y: U * A2, w: U * .6, h: U * AH }, hc, sh);
      g.restore();
      hands[s < 0 ? 'L' : 'R'] = J.end;
    } else for (const s of [-1, 1]) {
      const a = (p[s < 0 ? 'armL' : 'armR'] || [4])[0], ang = -s * a * D2R;
      const { AW: aw, AL: al } = Dm;
      g.save(); g.translate(cx + s * Dm.TW / 2, ty); g.rotate(ang);
      const x0 = s < 0 ? -aw : 0;
      block(g, x0, 0, aw, al, L.arms, { r: 12, lit, lw, dark: p.shade, rim: p.rim, edge: ex });
      if (L.cuffs) block(g, x0 - 3, al * .74, aw + 6, al * .075, L.cuffs, { r: 6, lit, lw: lw * .8, dark: p.shade });
      if (L.hands && L.hands !== L.arms) block(g, x0 + 4, al * .81, aw - 8, al * .19, L.hands, { r: 14, lit, lw, dark: p.shade, rim: p.rim });
      g.restore();
      hands[s < 0 ? 'L' : 'R'] = armEnd(s, a, cx, ty, Dm);
    }
    this.hands = hands; this.shY = r15 ? ty + U * .22 : ty;
    // head: a rounded square with a side face toward the turn, the decal slid toward the look
    const hw = U * 1.2, hh = U * 1.15, hx = cx, hy = ty - hh / 2 - 4;
    g.save(); g.translate(hx, hy); g.rotate((p.tilt || 0) * D2R);
    if (L.hair === 'bacon') bacon(g, hw, hh, L.hairColor, turn, lw, 'back');
    head(g, hw, hh, L.skin, { lit, lw, dark: p.shade, rim: p.rim, turn });
    if (L.hair === 'bacon') bacon(g, hw, hh, L.hairColor, turn, lw, 'front');
    if (L.hair === 'short') shortHair(g, hw, hh, L.hairColor, turn, lw);
    if (L.hat === 'crown') crown(g, hw, hh, lw, lit);
    if (L.hat === 'cap') cap(g, hw, hh, L, turn, lw, lit);
    face(g, hw, hh, p, L, turn, lw);
    if (p.sweat) { g.globalAlpha = Math.min(1, p.sweat); g.fillStyle = '#8fd0ff'; g.strokeStyle = INK; g.lineWidth = lw * .7;
      g.beginPath(); g.moveTo(hw * .44, -hh * .36); g.quadraticCurveTo(hw * .6, -hh * .12, hw * .47, -hh * .06); g.quadraticCurveTo(hw * .34, -hh * .12, hw * .44, -hh * .36); g.fill(); g.stroke(); g.globalAlpha = 1; }
    g.restore();
    this.tex.needsUpdate = true;
  }
}

// One plastic block seen from the front: flat colour, a cool shaded band on the side away from the light, a hard
// specular strip on the lit top corner (shiny plastic), an optional side face (side: share of w, sign = which side),
// and the ink outline.
// the end of an arm hung from the torso corner (cx ± U, top) and swung by a degrees: the middle of the hand's bottom face
function armEnd(s, a, cx, top, d) { const ang = -s * a * D2R, lx = s * d.AW / 2, ly = d.AL; return [cx + s * d.TW / 2 + Math.cos(ang) * lx - Math.sin(ang) * ly, top + Math.sin(ang) * lx + Math.cos(ang) * ly]; }
// R15 arm joints: shoulder, and the end of the hand (for hand() and reach())
function r15Arm(s, a, b, cx, ty) {
  const sh = [cx + s * U * .86, ty + U * .22], t1 = -s * a * D2R, t2 = -s * (a + b) * D2R;
  const el = [sh[0] - Math.sin(t1) * U * A1, sh[1] + Math.cos(t1) * U * A1], L2 = U * (A2 + AH - .06);
  return { sh, end: [el[0] - Math.sin(t2) * L2, el[1] + Math.cos(t2) * L2] };
}
// one limb segment along +y from the joint: a long rounded block (radius ~45 % of its width)
function limbSeg(g, w, len, col, o) { shape(g, () => { g.beginPath(); g.roundRect(-w / 2, 0, w, len, w * .32); }, { x: -w / 2, y: 0, w, h: len }, col, { ...o, shine: .12 }); }   // a thin shine: a fat one makes limbs look inflated
// Plastic shading for any outline: flat colour, a hard cel edge into a cool shade away from the light, a shine strip,
// lamp rim, a grey inner seam (edge) for dark parts, the ink outline. extra() paints inside the clip (e.g. trousers).
function shape(g, path, b, col, { lit = -1, lw = 7, dark, rim, edge, ink = true, shine = .24 } = {}, extra) {
  const cool = dark ? mix(shade(col, .74), dark, .25) : mix(shade(col, .72), '#3c3f9a', .16);
  path(); g.fillStyle = col; g.fill();
  g.save(); path(); g.clip();
  extra && extra();
  const gr = g.createLinearGradient(lit < 0 ? b.x : b.x + b.w, b.y, lit < 0 ? b.x + b.w : b.x, b.y + b.h * .5);
  if (lw < .01) { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,0)'); gr.addColorStop(1, hexA(cool, .55)); }
  else { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.66, 'rgba(255,255,255,0)'); gr.addColorStop(.67, hexA(cool, .42)); gr.addColorStop(1, hexA(cool, .68)); }
  g.fillStyle = gr; g.fillRect(b.x - 20, b.y - 20, b.w + 40, b.h + 40);
  g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.roundRect(b.x + (lit < 0 ? b.w * .16 : b.w * (.84 - shine)), b.y + Math.min(b.h * .08, 14), b.w * shine, b.h * .5, b.w * shine / 2); g.fill();   // a vertical shine: round plastic
  if (rim && rim.a) { const g2 = g.createLinearGradient(lit < 0 ? b.x : b.x + b.w, 0, b.x + b.w / 2, 0); g2.addColorStop(0, rim.color); g2.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = rim.a; g.fillStyle = g2; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1; }
  if (edge) { path(); g.strokeStyle = edge; g.lineWidth = lw * 2; g.stroke(); }
  g.restore();
  if (ink) { path(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
}
function block(g, x, y, w, h, col, { r = 10, lit = -1, side = 0, lw = 7, dark, rim, edge } = {}) {
  const sw = Math.abs(side) * w, sx = side < 0 ? x - sw : x + w;
  const cool = dark ? mix(shade(col, .74), dark, .25) : mix(shade(col, .72), '#3c3f9a', .16);   // shadows keep the hue and go cooler
  if (sw > 2) {                                                // the side of the block: darker, a little shorter (perspective)
    g.beginPath(); g.moveTo(side < 0 ? x : x + w, y); g.lineTo(side < 0 ? sx : sx + sw, y + h * .05); g.lineTo(side < 0 ? sx : sx + sw, y + h * .95); g.lineTo(side < 0 ? x : x + w, y + h); g.closePath();
    g.fillStyle = cool; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  }
  const path = () => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  path(); g.fillStyle = col; g.fill();
  g.save(); path(); g.clip();
  const gr = g.createLinearGradient(lit < 0 ? x : x + w, y, lit < 0 ? x + w : x, y + h * .6);
  if (lw < .01) { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,0)'); gr.addColorStop(1, hexA(cool, .55)); }   // no outline: soft engine-like shading
  else { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.7, 'rgba(255,255,255,0)'); gr.addColorStop(.71, hexA(cool, .45)); gr.addColorStop(1, hexA(cool, .7)); }   // a hard cel edge, then a cool shade
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.32)';                       // plastic shine: a hard strip near the lit top edge
  g.beginPath(); g.roundRect(lit < 0 ? x + w * .1 : x + w * .45, y + h * .06, w * .45, Math.min(h * .07, 16), 8); g.fill();
  if (rim && rim.a) { const gr2 = g.createLinearGradient(lit < 0 ? x : x + w, 0, lit < 0 ? x + w * .4 : x + w * .6, 0); gr2.addColorStop(0, rim.color); gr2.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = rim.a; g.fillStyle = gr2; g.fillRect(x, y, w, h); g.globalAlpha = 1; }
  if (edge) { g.strokeStyle = edge; g.lineWidth = lw * .55; g.beginPath(); g.roundRect(x + lw * 1.1, y + lw * 1.1, w - lw * 2.2, h - lw * 2.2, Math.max(2, r - lw)); g.stroke(); }   // a grey seam: dark parts stay apart
  g.restore();
  path(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}
// The head: a barrel (a short upright cylinder) seen from the front: straight-ish sides that bulge a little, corners
// rounded by ~30 % of the width. Cylinder shading runs across (lit side bright, a soft vertical highlight strip, the far
// side cool), with a darker underside where the head curves away.
function head(g, w, h, col, { lit = -1, lw = 7, dark, rim, turn = 0 } = {}) {
  const r = w * .3, b = w * .035, x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  const path = () => { g.beginPath(); g.moveTo(x0 + r, y0); g.quadraticCurveTo(0, y0 - b * .6, x1 - r, y0); g.quadraticCurveTo(x1, y0, x1 + b * .2, y0 + r);
    g.quadraticCurveTo(x1 + b, 0, x1 + b * .2, y1 - r); g.quadraticCurveTo(x1, y1, x1 - r, y1); g.quadraticCurveTo(0, y1 + b * .6, x0 + r, y1);
    g.quadraticCurveTo(x0, y1, x0 - b * .2, y1 - r); g.quadraticCurveTo(x0 - b, 0, x0 - b * .2, y0 + r); g.quadraticCurveTo(x0, y0, x0 + r, y0); g.closePath(); };
  const cool = dark ? mix(shade(col, .74), dark, .25) : mix(shade(col, .7), '#3c3f9a', .18);
  path(); g.fillStyle = col; g.fill();
  g.save(); path(); g.clip();
  const ls = lit - turn * .4;                                    // turning slides the light across the cylinder
  let gr = g.createLinearGradient(ls < 0 ? x0 : x1, 0, ls < 0 ? x1 : x0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.58, 'rgba(255,255,255,0)'); gr.addColorStop(.8, hexA(cool, .5)); gr.addColorStop(1, hexA(cool, .85));
  g.fillStyle = gr; g.fillRect(x0 - b, y0 - b, w + 2 * b, h + 2 * b);
  gr = g.createLinearGradient(0, y1 - h * .22, 0, y1); gr.addColorStop(0, hexA(cool, 0)); gr.addColorStop(1, hexA(cool, .55));
  g.fillStyle = gr; g.fillRect(x0 - b, y0, w + 2 * b, h + b);
  const hx = (ls < 0 ? -1 : 1) * w * .3;                         // the side highlight: a soft wide band and a crisp core
  g.filter = `blur(${w * .03}px)`; g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(hx - w * .07, y0 + h * .16, w * .14, h * .62, w * .07); g.fill();
  g.filter = 'none'; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.roundRect(hx - w * .025, y0 + h * .22, w * .05, h * .36, w * .025); g.fill();
  if (rim && rim.a) { gr = g.createLinearGradient(lit < 0 ? x0 : x1, 0, 0, 0); gr.addColorStop(0, rim.color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = rim.a; g.fillStyle = gr; g.fillRect(x0 - b, y0 - b, w + 2 * b, h + 2 * b); g.globalAlpha = 1; }
  g.restore();
  path(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}
function mix(a, b, k) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(); }
function hexA(hex, a) { const c = new THREE.Color(hex); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; }

function face(g, w, h, f, L, turn, lw) {
  const K = L.faceK ?? 1, E2 = L.eyeK ?? 1, E = EXPR[f.expr] || EXPR.neutral, tv = clamp(f.lookY || 0, -1, 1);
  const fx = turn * w * .12, fy = tv * h * .06 + h * (L.hat === 'cap' ? .08 : .02);   // under a cap the decal sits lower: brows stay below the brim
  const gx = (f.gazeX ?? turn) * w * .025, gy = (f.gazeY ?? tv) * w * .02;
  const bk = f.blink || 0, shut = bk > .75, half = bk > .25 && !shut, eyeC = L.eye || INK;
  const ey = fy - h * .06;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const far = Math.max(0, s * turn), q = 1 - .25 * far, x = fx + s * w * .2 * (1 - .15 * far);
    // brow: a heavy bar, tilted per expression (the eyebrows carry the emotion)
    const up = E.browUp && s === (turn < 0 ? -1 : 1) ? 1 : 0, bt = E.bt * (up ? -.6 : 1);
    const by = fy + h * (E.by - .07 * up) - (f.brow || 0) * h * .05, bl = w * .13 * q;
    g.strokeStyle = INK; g.lineWidth = K * w * .065;
    g.beginPath(); g.moveTo(x - s * bl, by + bt * bl); g.lineTo(x + s * bl, by - bt * bl * .4); g.stroke();
    // eye
    const rx = w * .075 * q * E2, ry = w * .115 * E2;
    if (shut) { g.lineWidth = K * w * .04; g.beginPath(); g.moveTo(x - rx, ey + ry * .2); g.quadraticCurveTo(x, ey + ry * .5, x + rx, ey + ry * .2); g.stroke(); continue; }
    if (E.eye === 'happy') { g.lineWidth = K * w * .05; g.beginPath(); g.moveTo(x - rx * 1.1, ey + ry * .3); g.quadraticCurveTo(x, ey - ry * .9, x + rx * 1.1, ey + ry * .3); g.stroke(); continue; }
    if (E.eye === 'round') {
      const r = w * .1 * E.r * q * E2;
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, ey, r, r * 1.1, 0, 0, 6.29); g.fill(); g.lineWidth = K * w * .03; g.stroke();
      g.fillStyle = eyeC; g.beginPath(); g.arc(x + gx * 1.5, ey + gy * 1.5, r * .38, 0, 6.29); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + gx * 1.5 - r * .12, ey + gy * 1.5 - r * .14, r * .12, 0, 6.29); g.fill();
      continue;
    }
    const lid = clamp((E.lid || 0) + (half ? .5 : 0) + (f.lid || 0), 0, .9), lt = E.lt || 0;
    g.save();
    if (lid > 0) {                                               // clip away the top of the eye along a tilted lid line
      const y0 = ey - ry + 2 * ry * lid;
      g.beginPath(); g.moveTo(x - s * rx * 1.6, y0 + lt * rx * 1.6); g.lineTo(x + s * rx * 1.6, y0 - lt * rx * 1.6); g.lineTo(x + s * rx * 1.6, ey + ry * 2); g.lineTo(x - s * rx * 1.6, ey + ry * 2); g.closePath(); g.clip();
    }
    g.fillStyle = eyeC; g.beginPath(); g.ellipse(x + gx, ey + gy, rx, ry, 0, 0, 6.29); g.fill();
    if (L.glint !== false) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + gx - rx * .3, ey + gy - ry * .38, rx * .3, ry * .22, 0, 0, 6.29); g.fill(); }   // the glint
    g.restore();
    if (lid > 0) { const y0 = ey - ry + 2 * ry * lid; g.strokeStyle = INK; g.lineWidth = K * w * .035; g.beginPath(); g.moveTo(x - s * rx * 1.15, y0 + lt * rx * 1.15); g.lineTo(x + s * rx * 1.15, y0 - lt * rx * 1.15); g.stroke(); }
  }
  // mouth
  const mx = fx + turn * w * .03, my = fy + h * .2, m = clamp(f.mouth || 0, 0, 1), sg = turn < 0 ? -1 : 1, mw = w * .16;
  g.strokeStyle = INK; g.lineWidth = K * w * .035; g.fillStyle = '#2a0c14';
  const k = E.mouth;
  if (m > .08 || k === 'o' || k === 'open') {
    const o = k === 'o' ? Math.max(.7, m) : k === 'open' ? Math.max(.8, m) : m, ow = k === 'open' ? mw : w * (.06 + o * .04);
    g.beginPath();
    if (k === 'open' || k === 'big') { g.moveTo(mx - ow, my - w * .02); g.lineTo(mx + ow, my - w * .02); g.quadraticCurveTo(mx + ow, my + w * .14 * o, mx, my + w * .14 * o); g.quadraticCurveTo(mx - ow, my + w * .14 * o, mx - ow, my - w * .02); }
    else g.ellipse(mx, my + w * .02, ow, w * (.025 + o * .06), 0, 0, 6.29);
    g.fill(); g.stroke();
    g.save(); g.clip(); g.fillStyle = '#e0505e'; g.beginPath(); g.ellipse(mx, my + w * .12 * o, w * .07, w * .04, 0, 0, 6.29); g.fill(); g.restore();
  } else if (k === 'teeth') {
    g.beginPath(); g.roundRect(mx - mw, my - w * .04, mw * 2, w * .1, w * .03); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
    g.lineWidth = K * w * .018; g.beginPath(); g.moveTo(mx - mw, my + w * .01); g.lineTo(mx + mw, my + w * .01);
    for (let i = -2; i <= 2; i++) { g.moveTo(mx + i * mw * .38, my - w * .04); g.lineTo(mx + i * mw * .38, my + w * .06); } g.stroke();
  } else {
    g.beginPath();
    if (k === 'big') { g.moveTo(mx - mw, my - w * .02); g.quadraticCurveTo(mx, my + w * .16, mx + mw, my - w * .02); g.closePath(); g.fill(); g.stroke(); return; }
    if (k === 'smile') { g.moveTo(mx - mw * .7, my - w * .01); g.quadraticCurveTo(mx, my + w * .08, mx + mw * .7, my - w * .01); }
    else if (k === 'smirk') { g.moveTo(mx - sg * mw * .5, my + w * .02); g.quadraticCurveTo(mx + sg * mw * .3, my + w * .05, mx + sg * mw * .75, my - w * .04); }
    else if (k === 'wavy') { g.moveTo(mx - mw * .6, my); g.quadraticCurveTo(mx - mw * .3, my - w * .04, mx, my); g.quadraticCurveTo(mx + mw * .3, my + w * .04, mx + mw * .6, my); }
    else g.moveTo(mx - mw * .5, my + w * .01), g.lineTo(mx + mw * .5, my + w * .01);
    g.stroke();
  }
}

// Bacon hair: wavy brown strands ("rashers"), each a ribbon with a lighter fat stripe down its middle and an ink edge.
// 'back' = the long strands that hang beside the head (drawn behind it), 'front' = the cap and the fringe over the forehead
// (its tips stop above the brows).
function strand(g, pts, wid, col, lw, wave = 1) {
  // pts: centre line [[x,y]...]; the ribbon wobbles (wave) like a bacon rasher and tapers to a rounded tip
  const n = 24, P = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, k = u * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(k)), f = k - j;
    const a = pts[j], c = pts[j + 1]; P.push([a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, u]);
  }
  const L = [], Rr = [];
  for (let i = 0; i <= n; i++) {
    const p = P[i], q = P[Math.min(n, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d, wv = Math.sin(p[2] * Math.PI * 3) * wid * .22 * wave, hw = wid / 2 * (1 - .55 * p[2] ** 2);
    L.push([p[0] + nx * (hw + wv), p[1] + ny * (hw + wv)]); Rr.push([p[0] - nx * (hw - wv), p[1] - ny * (hw - wv)]);
  }
  const ribbon = () => { g.beginPath(); L.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); for (let i = n; i >= 0; i--) g.lineTo(...Rr[i]); g.closePath(); };
  ribbon(); g.fillStyle = col; g.fill();
  g.save(); ribbon(); g.clip(); g.strokeStyle = shade(col, 1.45); g.lineWidth = wid * .18;          // the fat stripe
  g.beginPath(); P.forEach(([x, y, u], i) => { const w = Math.sin(u * Math.PI * 3) * wid * .12; i ? g.lineTo(x + w, y) : g.moveTo(x + w, y); }); g.stroke();
  g.strokeStyle = shade(col, .66); g.lineWidth = wid * .08; g.beginPath(); L.forEach(([x, y], i) => { const m = [(x + P[i][0]) / 2, (y + P[i][1]) / 2]; i ? g.lineTo(...m) : g.moveTo(...m); }); g.stroke();
  g.restore();
  ribbon(); g.strokeStyle = INK; g.lineWidth = lw * .8; g.stroke();
}
function bacon(g, w, h, col = '#8a4a22', turn, lw, layer) {
  const sg = turn < 0 ? -1 : 1, X = k => k * w, Y = k => k * h, ws = w * .2;
  if (layer === 'back') {
    for (const s of [-1, 1]) {
      strand(g, [[X(s * .3), Y(-.5)], [X(s * .56), Y(-.3)], [X(s * .62), Y(-.02)], [X(s * .58), Y(.22)]], ws * 1.05, shade(col, .86), lw);
      strand(g, [[X(s * .12), Y(-.56)], [X(s * .5), Y(-.42)], [X(s * .66), Y(-.18)], [X(s * .66), Y(.08)]], ws, col, lw);
    }
    return;
  }
  // the cap: a wavy dome over the crown
  g.beginPath(); g.moveTo(X(-.56), Y(-.18));
  g.bezierCurveTo(X(-.62), Y(-.62), X(-.3), Y(-.76), X(0), Y(-.72)); g.bezierCurveTo(X(.3), Y(-.76), X(.62), Y(-.62), X(.56), Y(-.18));
  g.bezierCurveTo(X(.4), Y(-.36), X(-.4), Y(-.36), X(-.56), Y(-.18)); g.closePath();
  g.fillStyle = shade(col, .92); g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  // rashers across the top, then the fringe sweeping onto the forehead toward the look side
  for (const [x0, x1, y1] of [[-.4, -.56, -.2], [-.15, -.42, -.32], [.12, .45, -.3], [.36, .58, -.16]])
    strand(g, [[X(x0 * .6), Y(-.7)], [X((x0 + x1) / 2), Y(-.58)], [X(x1), Y(y1)]], ws * .9, col, lw);
  for (const [x0, dx, y1, k] of [[-.28, .2, -.31, .95], [-.04, .22, -.32, 1], [.2, .18, -.34, .85]])
    strand(g, [[X(x0), Y(-.66)], [X(x0 + sg * dx * .5), Y(-.5)], [X(x0 + sg * dx), Y(y1)]], ws * k, col, lw);
}
// Short hair in any colour: a cap of hair with a jagged fringe swept toward the look side.
function shortHair(g, w, h, col = '#3a2a24', turn, lw) {
  const sg = turn < 0 ? -1 : 1, X = k => k * w, Y = k => k * h;
  g.beginPath(); g.moveTo(X(-.54), Y(-.12));
  g.bezierCurveTo(X(-.6), Y(-.66), X(-.2), Y(-.74), X(.06), Y(-.7)); g.bezierCurveTo(X(.4), Y(-.68), X(.62), Y(-.5), X(.54), Y(-.12));
  for (let i = 0; i <= 6; i++) { const u = i / 6, x = .48 - u * .96; g.lineTo(X(x + sg * .04), Y(i % 2 ? -.36 : -.29)); }
  g.closePath(); const gr = g.createLinearGradient(0, Y(-.72), 0, Y(-.12)); gr.addColorStop(0, shade(col, 1.12)); gr.addColorStop(1, shade(col, .78));
  g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  g.strokeStyle = shade(col, .6); g.lineWidth = lw * .5; for (const x of [-.25, 0, .25]) { g.beginPath(); g.moveTo(X(x), Y(-.66)); g.quadraticCurveTo(X(x + sg * .08), Y(-.52), X(x + sg * .1), Y(-.38)); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(X(-.18), Y(-.6), X(.16), Y(.04), -.2, 0, 6.29); g.fill();
}
// A baseball cap seen from the front: a dome with panel seams and a button, the brim as a wide flat band over the brows,
// and a glowing letter on the front (a soft halo painted around it: the card cannot bloom).
function cap(g, w, h, L, turn, lw, lit) {
  const col = L.capColor || '#1a1a20', X = k => k * w, Y = k => k * h, sg = turn < 0 ? -1 : 1;
  const dome = () => { g.beginPath(); g.moveTo(X(-.56), Y(-.26)); g.bezierCurveTo(X(-.6), Y(-.82), X(.6), Y(-.82), X(.56), Y(-.26)); g.closePath(); };
  dome(); let gr = g.createLinearGradient(X(lit < 0 ? -.5 : .5), 0, X(lit < 0 ? .5 : -.5), 0); gr.addColorStop(0, shade(col, 1.9)); gr.addColorStop(.5, col); gr.addColorStop(1, shade(col, .8));
  g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  g.save(); dome(); g.clip(); g.strokeStyle = shade(col, 2.4); g.lineWidth = lw * .45;
  for (const x of [-.24, .24]) { g.beginPath(); g.moveTo(X(0), Y(-.64)); g.quadraticCurveTo(X(x * 1.1), Y(-.5), X(x * 1.2), Y(-.26)); g.stroke(); } g.restore();
  g.fillStyle = shade(col, 1.6); g.beginPath(); g.ellipse(0, Y(-.68), X(.05), Y(.025), 0, 0, 6.29); g.fill(); g.strokeStyle = INK; g.lineWidth = lw * .5; g.stroke();
  // the letter with its glow
  const lc = L.logoColor || '#3dff6e', ly = Y(-.47);
  g.font = `900 ${h * .25}px "Segoe UI Black", "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.shadowColor = lc; g.fillStyle = lc; for (const bl of [.3, .18, .08]) { g.shadowBlur = h * bl; g.fillText(L.logo || 'B', turn * X(.05), ly); } g.restore();   // three halos: a wide soft one and a tight bright one
  g.fillStyle = '#e8ffee'; g.fillText(L.logo || 'B', turn * X(.05), ly); g.lineWidth = lw * .35; g.strokeStyle = shade(lc, .5); g.strokeText(L.logo || 'B', turn * X(.05), ly);
  // the brim: wide, flat, shaded underneath, pushed toward where the face looks
  const bx = sg * Math.abs(turn) * X(.08);
  g.beginPath(); g.moveTo(bx + X(-.6), Y(-.27)); g.quadraticCurveTo(bx, Y(-.36), bx + X(.6), Y(-.27)); g.quadraticCurveTo(bx + X(.64), Y(-.2), bx + X(.5), Y(-.18)); g.quadraticCurveTo(bx, Y(-.23), bx + X(-.5), Y(-.18)); g.quadraticCurveTo(bx + X(-.64), Y(-.2), bx + X(-.6), Y(-.27)); g.closePath();
  gr = g.createLinearGradient(0, Y(-.34), 0, Y(-.18)); gr.addColorStop(0, shade(col, 2.2)); gr.addColorStop(1, shade(col, .7)); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}
// A gold crown with volume: a band (lit top lip, shaded bottom), five spikes split into a lit and a shaded half,
// balls on the tips, cut gems in the band (a dark facet, a light facet, a glint).
function crown(g, w, h, lw, lit = -1) {
  const y = -h * .47, cw = w * .78, bh = h * .2, top = y - bh, G = '#f4c430', GL = '#ffe27a', GD = '#c08a12', GDD = '#8a5e0c';
  const spikes = 5;
  for (let i = 0; i < spikes; i++) {
    const xc = -cw / 2 + cw * (i + .5) / spikes, hw2 = cw / spikes * .55, tip = top - h * (i % 2 ? .2 : .32), lsd = lit < 0 ? -1 : 1;
    g.beginPath(); g.moveTo(xc - hw2, top + 2); g.lineTo(xc, tip); g.lineTo(xc, top + 2); g.closePath(); g.fillStyle = lsd < 0 ? GL : GD; g.fill();
    g.beginPath(); g.moveTo(xc + hw2, top + 2); g.lineTo(xc, tip); g.lineTo(xc, top + 2); g.closePath(); g.fillStyle = lsd < 0 ? GD : GL; g.fill();
    g.beginPath(); g.moveTo(xc - hw2, top + 2); g.lineTo(xc, tip); g.lineTo(xc + hw2, top + 2); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
    g.strokeStyle = GDD; g.lineWidth = lw * .35; g.beginPath(); g.moveTo(xc, tip + 6); g.lineTo(xc, top); g.stroke();
    g.beginPath(); g.arc(xc, tip - 9, 11, 0, 6.29); g.fillStyle = G; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * .8; g.stroke();
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(xc + lit * 4, tip - 13, 3.5, 0, 6.29); g.fill();
  }
  const band = () => { g.beginPath(); g.moveTo(-cw / 2, top); g.quadraticCurveTo(0, top + 8, cw / 2, top); g.lineTo(cw / 2 + 4, y); g.quadraticCurveTo(0, y + 10, -cw / 2 - 4, y); g.closePath(); };
  band(); let gr = g.createLinearGradient(0, top, 0, y); gr.addColorStop(0, GL); gr.addColorStop(.35, G); gr.addColorStop(1, GD); g.fillStyle = gr; g.fill();
  g.save(); band(); g.clip(); gr = g.createLinearGradient(lit < 0 ? -cw / 2 : cw / 2, 0, lit < 0 ? cw / 2 : -cw / 2, 0); gr.addColorStop(.55, 'rgba(138,94,12,0)'); gr.addColorStop(1, 'rgba(138,94,12,.55)'); g.fillStyle = gr; g.fillRect(-cw, top - 10, cw * 2, bh + 30);
  g.fillStyle = 'rgba(255,250,220,.7)'; g.fillRect(-cw / 2, top + 6, cw, 5); g.restore();
  band(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  for (const [x, c] of [[-.3, '#e0102a'], [0, '#2f7fff'], [.3, '#1fb85a']]) {
    const gx = x * cw, gy = (top + y) / 2 + 3, r = bh * .32;
    g.beginPath(); g.moveTo(gx, gy - r); g.lineTo(gx + r * .85, gy); g.lineTo(gx, gy + r); g.lineTo(gx - r * .85, gy); g.closePath();
    g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * .6; g.stroke();
    g.fillStyle = shade(c, .55); g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + r * .85 * -lit, gy); g.lineTo(gx, gy + r); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(gx + lit * r * .3, gy - r * .45); g.lineTo(gx + lit * r * .55, gy - r * .1); g.lineTo(gx + lit * r * .2, gy - r * .1); g.closePath(); g.fill();
  }
}

// ------------------------------------------------------------------ the brick world
function canvas(s) { const c = document.createElement('canvas'); c.width = c.height = s; return [c, c.getContext('2d')]; }
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t; }

// Smooth plastic: flat colour, a faint lit bevel and a thin dark-tint seam at the edge of every tile (lighter than ink).
export function plasticTex({ base = '#a4bd47', rep = [1, 1], seed = 1 } = {}) {
  const [c, g] = canvas(256), R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) { g.fillStyle = shade(base, .97 + R() * .06); g.globalAlpha = .5; g.fillRect(R() * 256, R() * 256, 30 + R() * 50, 20 + R() * 30); }
  g.globalAlpha = .55; g.fillStyle = shade(base, 1.12); g.fillRect(4, 4, 248, 6); g.fillRect(4, 4, 6, 248);
  g.fillStyle = shade(base, .82); g.fillRect(4, 246, 248, 6); g.fillRect(246, 4, 6, 248);
  g.globalAlpha = .9; g.strokeStyle = shade(base, .55); g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253);
  g.globalAlpha = 1; return tex(c, rep);
}
// The studded baseplate: one stud per repeat (rep = metres / stud size). Each stud: a lit rim, a shaded rim, a thin seam.
export function studTex({ base = '#4fa83a', rep = [1, 1] } = {}) {
  const [c, g] = canvas(128); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  g.fillStyle = shade(base, .8); g.beginPath(); g.arc(68, 70, 38, 0, 6.29); g.fill();          // the stud's shadow, down-right
  g.fillStyle = shade(base, 1.14); g.beginPath(); g.arc(64, 64, 38, 0, 6.29); g.fill();
  g.fillStyle = base; g.beginPath(); g.arc(66, 66, 30, 0, 6.29); g.fill();
  g.strokeStyle = shade(base, .52); g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 38, 0, 6.29); g.stroke();
  g.strokeStyle = shade(base, .78); g.lineWidth = 2; g.strokeRect(1, 1, 126, 126);
  return tex(c, rep);
}
const mat = (base, rep, seed) => new THREE.MeshLambertMaterial({ map: plasticTex({ base, rep, seed }) });

// A box of plastic, sitting on y = 0 at (x, z). studs: a studded top face.
export function brick(w, h, d, color, { x = 0, y = 0, z = 0, studs = false, seed = 1 } = {}) {
  const side = mat(color, [Math.max(1, w / 2), Math.max(1, h / 2)], seed), top = studs ? new THREE.MeshLambertMaterial({ map: studTex({ base: color, rep: [w / .5, d / .5] }) }) : mat(color, [Math.max(1, w / 2), Math.max(1, d / 2)], seed);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m;
}
// A square tree: a brown trunk and two or three green cubes.
export function blockTree({ s = 1, seed = 1, leaves = '#3f9e3a', trunk = '#7a4a26' } = {}) {
  const g = new THREE.Group(), R = rng(seed);
  g.add(brick(.5 * s, 1.6 * s, .5 * s, trunk, { seed }));
  const lv = shade(leaves, .9 + R() * .2);
  g.add(brick(2.2 * s, 1.6 * s, 2.2 * s, lv, { y: 1.4 * s, seed }));
  g.add(brick(1.4 * s, 1.0 * s, 1.4 * s, shade(lv, 1.08), { y: 2.9 * s, x: (R() - .5) * .3 * s, seed: seed + 1 }));
  return g;
}
// A block house: walls, a stepped roof, a door and windows that stand 5 cm PROUD of the wall (no two faces in one plane).
export function blockHouse({ w = 6, d = 5, h = 3.2, wall = '#f2e6c8', roof = '#d0413a', door = '#8a4f2a', glass = '#8fd3ff', trim = '#ffffff', seed = 3 } = {}) {
  const g = new THREE.Group();
  g.add(brick(w, h, d, wall, { seed }));
  for (let i = 0; i < 3; i++) g.add(brick(w + .4 - i * w * .3, .5, d + .4 - i * d * .3, shade(roof, 1 - i * .06), { y: h + i * .5, seed: seed + i, studs: true }));
  const front = (bw, bh, by, bx, col, depth = .12) => { const m = brick(bw, bh, depth, col, { x: bx, y: by, z: d / 2 + depth / 2 + .05 }); g.add(m); return m; };
  front(1.1, 2.0, 0, 0, door, .14);
  for (const sx of [-1, 1]) { front(1.3, 1.1, 1.4, sx * w * .3, trim, .1); front(1.06, .86, 1.52, sx * w * .3, glass, .16); }
  return g;
}
// A painted sky (unlit): deep blue at the top, pale at the horizon. top / horizon are DISPLAY colours (D() applied inside).
export function skyDome({ top = '#3d8ff0', horizon = '#cfeaff', r = 180 } = {}) {
  const [c, g] = canvas(512), D = hex => { const n = new THREE.Color(hex); return `rgb(${Math.round(255 * n.r ** (1 / 2.2))},${Math.round(255 * n.g ** (1 / 2.2))},${Math.round(255 * n.b ** (1 / 2.2))})`; };
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, D(top)); gr.addColorStop(.5, D(horizon)); gr.addColorStop(1, D(horizon));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10; return m;
}
// A block cloud: a cluster of chunky white boxes (a big core, smaller puffs on top and at the ends). Lit by the sun,
// painted with their own light (unlit): white tops, pale blue sides, a deeper blue underside, so they stay white in any sun.
export function blockCloud({ s = 1, seed = 1 } = {}) {
  const c = (r, gg, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, gg, b) });   // linear = displayed (no sRGB encode)
  const side = c(.86, .91, 1), m = [side, c(.8, .87, .99), c(1, 1, 1), c(.66, .76, .95), c(.93, .96, 1), side];
  const g = new THREE.Group(), R = rng(seed);
  const box = (w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, d * s), m); b.position.set(x * s, y * s, z * s); g.add(b); };
  box(9 + R() * 3, 2.2, 5, 0, 0, 0);
  box(5 + R() * 2, 2.0, 4, -1 + R() * 2, 2, .3); box(3, 1.6, 3.4, 2.5 + R(), 3.4, 0);
  box(4, 1.6, 3.6, -5.4, -.2, .4); box(4, 1.4, 3.2, 5.6, -.3, -.3);
  return g;
}
