// flat.js — flat 2D vector characters (no outlines, two-tone cel shading, dot eyes) drawn with Canvas 2D.
// A character is a spec (look) + a pose per frame. Units: head radius R = 1; feet at y ≈ 6.1, head centre at 0.
//   const c = new Flat(spec);  c.draw(ctx, x, y, scale, pose, light)
//   pose: { look -1..1, blink 0..1, mouth 0..1, expr, armL/armR [shoulder°, elbow°], legs 'stand'|'sit'|'walk', walk phase,
//           lean (rad), tilt (rad), sweat, shadeK }
//   light: { dir: [lx, ly] toward the light, shadow: [r,g,b] multiplier for the shaded side, d: shade width }

// ---------- colour helpers ----------
export const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
export const rgb = (c, a = 1) => `rgba(${c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join(',')},${a})`;
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const mul = (a, m) => a.map((v, i) => v * m[i]);
const C = c => (typeof c === 'string' ? hex(c) : c);

export const DEFAULT_LIGHT = { dir: [-0.8, -0.6], shadow: [0.62, 0.6, 0.78], skin: [0.8, 0.68, 0.72], d: 0.55 };

// Fill a path, then the cel shadow: clip to the path, paint it shaded, paint the path again shifted TOWARD the light in
// the base colour. What the shifted copy leaves uncovered is the crescent on the far side.
export function cel(ctx, path, base, L, dk = 1, sm = null) {
  base = C(base); const shadowMul = sm || L.shadow;
  ctx.fillStyle = rgb(base); path(); ctx.fill();
  ctx.save(); path(); ctx.clip();
  ctx.fillStyle = rgb(mul(base, shadowMul)); ctx.fillRect(-50, -50, 100, 100);
  ctx.translate(L.dir[0] * L.d * dk, L.dir[1] * L.d * dk);
  ctx.fillStyle = rgb(base); path(); ctx.fill();
  ctx.restore();
}

// ---------- path builders ----------
export const P = {
  circle: (ctx, x, y, r) => () => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); },
  ellipse: (ctx, x, y, rx, ry, rot = 0) => () => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); },
  // a capsule (tube) from a to b with radius r (and r2 at b)
  capsule: (ctx, a, b, r, r2 = r) => () => {
    const dx = b[0] - a[0], dy = b[1] - a[1], ang = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.arc(a[0], a[1], r, ang + Math.PI / 2, ang - Math.PI / 2);
    ctx.arc(b[0], b[1], r2, ang - Math.PI / 2, ang + Math.PI / 2);
    ctx.closePath();
  },
  // a rounded trapezoid: top width tw, bottom width bw, from y0 to y1, corner radius r
  trap: (ctx, cx, y0, y1, tw, bw, r = .3, skew = 0) => () => {
    const pts = [[cx - tw / 2 + skew, y0], [cx + tw / 2 + skew, y0], [cx + bw / 2, y1], [cx - bw / 2, y1]];
    ctx.beginPath();
    ctx.moveTo((pts[3][0] + pts[0][0]) / 2, (pts[3][1] + pts[0][1]) / 2);
    for (let i = 0; i < 4; i++) ctx.arcTo(pts[i][0], pts[i][1], pts[(i + 1) % 4][0], pts[(i + 1) % 4][1], r);
    ctx.closePath();
  },
  poly: (ctx, pts) => () => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); },
};

const D2R = Math.PI / 180;
const limb = (o, len, deg) => [o[0] + Math.sin(deg * D2R) * len, o[1] + Math.cos(deg * D2R) * len];

// ---------- expressions: brow angle / height, eye kind, mouth kind ----------
const EXPR = {
  neutral: { bA: 0, bY: 0, eye: 'dot', mouth: 'flat' },
  smile: { bA: -4, bY: -.04, eye: 'dot', mouth: 'smile' },
  happy: { bA: -6, bY: -.08, eye: 'arc', mouth: 'grin' },
  sad: { bA: 16, bY: -.02, eye: 'dot', mouth: 'frown' },
  worried: { bA: 18, bY: -.08, eye: 'dot', mouth: 'wobble' },
  angry: { bA: -20, bY: .06, eye: 'dot', mouth: 'frown' },
  surprised: { bA: 0, bY: -.16, eye: 'big', mouth: 'o' },
  smug: { bA: -8, bY: .02, eye: 'lid', mouth: 'smirk', asym: true },
  tired: { bA: 8, bY: .04, eye: 'lid', mouth: 'flat' },
  scared: { bA: 22, bY: -.14, eye: 'big', mouth: 'wobble' },
};
export const EXPRESSIONS = Object.keys(EXPR);

export class Flat {
  constructor(spec) {
    this.s = Object.assign({
      skin: '#f2c9a0', hair: { style: 'short', color: '#3a2a28' }, beard: null, brow: null,
      top: { kind: 'shirt', color: '#5d6b8a' }, bottom: { color: '#3b3f52' }, shoes: '#2a2530',
      hat: null, glasses: null, build: 1, height: 1, belly: 0, badge: null,
    }, spec);
    this.s.browColor = this.s.brow || this.s.hair.color;
  }

  // world-space position of a hand (for props): call after draw()
  hand(side) { return this._hands?.[side]; }
  head() { return this._headW; }

  draw(ctx, x, y, sc, pose = {}, L = DEFAULT_LIGHT) {
    const s = this.s, p = Object.assign({ look: 0, blink: 0, mouth: 0, expr: 'neutral', armL: [10, 6], armR: [10, 6], legs: 'stand', lean: 0, tilt: 0 }, pose);
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    // feet at origin: local units have feet at y = 6.1 * height
    const H = s.height, B = s.build, FEET = p.legs === "sit" ? 3.55 * H + 2.3 * H : 3.55 * H + .1 + 2.05 * H + .1;
    ctx.translate(0, -FEET);
    const lean = p.lean;
    const hip = [0, 3.55 * H], sh = 1.25 * H;
    const torsoW = 1.25 * B, hipW = 1.35 * B + s.belly * .3;
    // ---- legs ----
    const legR = .27 * B, shoe = C(s.shoes), bot = C(s.bottom.color);
    const legs = []; let bob = 0;
    if (p.legs === 'sit') {
      // thighs forward toward the side the character faces, shins down
      const f = p.look >= 0 ? 1 : -1;
      for (const k of [-1, 1]) {
        const h0 = [hip[0] + k * .35 * B, hip[1] + .2], knee = [h0[0] + f * 1.5, h0[1] + .05], foot = [knee[0] + f * .15, knee[1] + 1.95 * H];
        legs.push({ h0, knee, foot, far: k * f < 0 });
      }
    } else {
      // walk: legs swing forward/back toward the side the character faces; the passing leg lifts its knee
      const w = p.legs === 'walk', ph = w ? p.walk || 0 : 0, f = p.look >= 0 ? 1 : -1;
      for (const k of [-1, 1]) {
        const h0 = [hip[0] + k * .3 * B, hip[1] + .1];
        const s = w ? Math.sin(ph + (k > 0 ? Math.PI : 0)) : 0, lift = w ? Math.max(0, Math.cos(ph + (k > 0 ? Math.PI : 0))) : 0;
        const sw = f * s * 24, bend = f * lift * 38;
        const knee = limb(h0, 1.0 * H, sw + bend * .6), foot = limb(knee, 1.05 * H, sw - bend * .6);
        legs.push({ h0, knee, foot, far: k > 0 });
      }
      if (w) { // keep the planted foot on the ground: the body bobs instead
        const low = Math.max(...legs.map(l => l.foot[1])), want = hip[1] + .1 + 2.05 * H;
        bob = want - low; ctx.translate(0, bob);
      }
      if (w && p.armSwing !== false) { const a = Math.sin(ph) * 22; p.armL = [p.armL[0] + a, p.armL[1]]; p.armR = [p.armR[0] - a, p.armR[1]]; }
    }
    const drawLeg = lg => {
      cel(ctx, P.capsule(ctx, lg.h0, lg.knee, legR), mul(bot, lg.far ? [.9, .9, .93] : [1, 1, 1]), L, .5);
      cel(ctx, P.capsule(ctx, lg.knee, lg.foot, legR * .95), mul(bot, lg.far ? [.9, .9, .93] : [1, 1, 1]), L, .5);
      const f = p.look >= 0 ? 1 : -1;
      cel(ctx, P.ellipse(ctx, lg.foot[0] + f * .18, lg.foot[1] + .08, .42, .2), shoe, L, .3);
    };
    legs.filter(l => l.far).forEach(drawLeg);
    legs.filter(l => !l.far).forEach(drawLeg);

    // ---- body (leans as a whole above the hips) ----
    ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.translate(-hip[0], -hip[1]);
    const shL = [-torsoW / 2 - .02, sh + .3], shR = [torsoW / 2 + .02, sh + .3];
    const armOf = (side, a) => {
      const o = side < 0 ? shL : shR;
      // angles are measured outward from hanging straight down: positive lifts the arm away from the body
      const el = limb(o, 1.05 * H, side * a[0]), hd = limb(el, .95 * H, side * (a[0] + a[1]));
      return { o, el, hd };
    };
    const arms = { L: armOf(-1, p.armL), R: armOf(1, p.armR) };
    const top = C(s.top.color);
    const sleeve = C(s.top.sleeve || s.top.color);
    const armR = .23 * B;
    const drawArm = (A, far) => {
      const col = far ? mul(sleeve, [.88, .88, .92]) : sleeve;
      cel(ctx, P.capsule(ctx, A.o, A.el, armR), col, L, .4);
      cel(ctx, P.capsule(ctx, A.el, A.hd, armR * .92), col, L, .4);
      if (s.top.cuff) { ctx.fillStyle = s.top.cuff; P.capsule(ctx, limb(A.hd, -.32, Math.atan2(A.hd[0] - A.el[0], A.hd[1] - A.el[1]) / D2R), A.hd, armR * .95)(); ctx.fill(); }
      // mitten hand with a thumb
      const sk = C(s.skin), ang = Math.atan2(A.hd[0] - A.el[0], A.hd[1] - A.el[1]);
      const hc = [A.hd[0] + Math.sin(ang) * .12, A.hd[1] + Math.cos(ang) * .12];
      cel(ctx, P.ellipse(ctx, hc[0], hc[1], .22, .26, -ang), sk, L, .25, L.skin);
      const th = [hc[0] + Math.cos(ang) * .2 * (A.o[0] < 0 ? 1 : -1), hc[1] - Math.sin(ang) * .2 * (A.o[0] < 0 ? 1 : -1)];
      cel(ctx, P.ellipse(ctx, th[0], th[1] - .02, .08, .14, -ang + (A.o[0] < 0 ? .6 : -.6)), sk, L, .2, L.skin);
      return hc;
    };
    // the arm on the far side (away from where the character looks) goes behind the body
    const farSide = p.look > .15 ? 'L' : p.look < -.15 ? 'R' : null;
    this._hands = {};
    const toWorld = q => [x + (q[0] * Math.cos(lean) - (q[1] - hip[1]) * Math.sin(lean) + hip[0]) * sc, y + ((q[0] - hip[0]) * Math.sin(lean) + (q[1] - hip[1]) * Math.cos(lean) + hip[1] - FEET + bob) * sc];
    if (farSide) this._hands[farSide] = toWorld(drawArm(arms[farSide], true));
    this._headW = toWorld([p.look * .08, 0]); this._sc = sc;

    // torso
    const torso = P.trap(ctx, 0, sh, hip[1] + .35, torsoW + .1, hipW, .45);
    cel(ctx, torso, top, L, .7);
    this._torsoDetail(ctx, s, sh, hip, torsoW, hipW, L, p);
    // neck + head
    ctx.save();
    const hc = [p.look * .08, 0];
    ctx.translate(hc[0], hc[1] + .02); ctx.rotate(p.tilt);
    this._head(ctx, s, p, L);
    ctx.restore();
    for (const k of ['L', 'R']) if (k !== farSide) this._hands[k] = toWorld(drawArm(arms[k], false));
    ctx.restore();
    ctx.restore();
  }

  _torsoDetail(ctx, s, sh, hip, tw, hw, L, p) {
    const t = s.top, top = C(t.color), dark = mul(top, [.8, .8, .86]);
    const yb = hip[1] + .35;
    ctx.save(); P.trap(ctx, 0, sh, yb, tw + .1, hw, .45)(); ctx.clip();
    if (t.kind === 'hoodie') {
      ctx.fillStyle = rgb(dark); P.ellipse(ctx, 0, sh + .05, .78 * s.build, .32)(); ctx.fill();
      ctx.strokeStyle = rgb(mix(top, [255, 255, 255], .7)); ctx.lineWidth = .06; ctx.lineCap = 'round';
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * .22, sh + .3); ctx.lineTo(k * .25, sh + 1.15); ctx.stroke(); ctx.fillStyle = ctx.strokeStyle; P.circle(ctx, k * .25, sh + 1.2, .06)(); ctx.fill(); }
      ctx.fillStyle = rgb(dark); P.trap(ctx, 0, hip[1] - .55, hip[1] - .05, .9, 1.05, .12)(); ctx.fill();
    } else if (t.kind === 'coat' || t.kind === 'jacket' || t.kind === 'uniform') {
      // shirt V and lapels
      const shirt = C(t.shirt || '#e9e4dc');
      ctx.fillStyle = rgb(shirt); P.poly(ctx, [[-.32, sh], [.32, sh], [0, sh + 1.0]])(); ctx.fill();
      if (t.tie) { ctx.fillStyle = t.tie; P.poly(ctx, [[-.07, sh + .12], [.07, sh + .12], [.1, sh + .95], [0, sh + 1.05], [-.1, sh + .95]])(); ctx.fill(); }
      ctx.fillStyle = rgb(mul(top, [.86, .86, .9]));
      for (const k of [-1, 1]) { P.poly(ctx, [[k * .34, sh - .02], [k * .62, sh + .1], [k * .3, sh + .7], [0, sh + 1.02]])(); ctx.fill(); }
      ctx.strokeStyle = rgb(mul(top, [.72, .72, .8])); ctx.lineWidth = .04; ctx.beginPath(); ctx.moveTo(0, sh + 1.0); ctx.lineTo(0, yb); ctx.stroke();
      ctx.fillStyle = t.buttons || rgb(mul(top, [.65, .65, .72]));
      for (let i = 0; i < 3; i++) { P.circle(ctx, .1, sh + 1.25 + i * .45, .055)(); ctx.fill(); }
      if (t.kind === 'coat') { ctx.fillStyle = rgb(mul(top, [.9, .9, .94])); for (const k of [-1, 1]) { P.trap(ctx, k * .42, hip[1] - .35, hip[1] + .05, .36, .38, .06)(); ctx.fill(); } }
      if (t.kind === 'uniform') { ctx.fillStyle = '#d8b25a'; P.circle(ctx, -.38, sh + .55, .07)(); ctx.fill(); ctx.fillStyle = rgb(mul(top, [.7, .7, .75])); ctx.fillRect(-1, hip[1] - .05, 2, .2); }
    } else if (t.kind === 'sweater') {
      ctx.fillStyle = t.stripe; for (let i = 0; i < 3; i++) ctx.fillRect(-2, sh + .75 + i * .55, 4, .2);
      ctx.fillStyle = rgb(dark); P.ellipse(ctx, 0, sh, .4, .16)(); ctx.fill();
    } else if (t.kind === 'overalls') {
      const ov = C(t.bib);
      ctx.fillStyle = rgb(ov); P.trap(ctx, 0, sh + .85, yb + .1, .95, hw + .2, .1)(); ctx.fill();
      ctx.fillRect(-.42, sh, .16, 1); ctx.fillRect(.26, sh, .16, 1);
      ctx.fillStyle = '#d9c27a'; P.circle(ctx, -.34, sh + .9, .06)(); ctx.fill(); P.circle(ctx, .34, sh + .9, .06)(); ctx.fill();
      ctx.fillStyle = rgb(mul(ov, [.82, .82, .88])); P.trap(ctx, 0, sh + 1.2, sh + 1.6, .4, .4, .05)(); ctx.fill();
    } else if (t.kind === 'raincoat') {
      ctx.strokeStyle = rgb(mul(top, [.75, .72, .7])); ctx.lineWidth = .05; ctx.beginPath(); ctx.moveTo(0, sh + .2); ctx.lineTo(0, yb); ctx.stroke();
      ctx.fillStyle = rgb(mul(top, [.8, .78, .75])); for (let i = 0; i < 4; i++) { P.ellipse(ctx, .12, sh + .5 + i * .5, .07, .045)(); ctx.fill(); }
      ctx.fillStyle = rgb(mul(top, [.87, .85, .83])); P.ellipse(ctx, 0, sh + .02, .75, .22)(); ctx.fill();
    } else if (t.kind === 'dress') {
      ctx.fillStyle = t.collar || '#f3efe8'; P.ellipse(ctx, 0, sh + .02, .45, .2)(); ctx.fill();
      ctx.fillStyle = rgb(dark); ctx.fillRect(-2, hip[1] - .2, 4, .15);
    }
    if (s.badge) {
      ctx.fillStyle = 'rgba(245,240,232,.95)'; ctx.fillRect(.12, sh + .55, .42, .26);
      ctx.fillStyle = '#2a2530'; ctx.font = 'bold 0.17px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.badge, .33, sh + .69);
    }
    ctx.restore();
  }

  _head(ctx, s, p, L) {
    const sk = C(s.skin), lk = p.look, e = EXPR[p.expr] || EXPR.neutral;
    // neck
    cel(ctx, P.trap(ctx, lk * .05, .6, 1.4, .42, .48, .1), mul(sk, [.9, .88, .9]), L, .25, L.skin);
    // hair behind the head (long hair, ponytail, bun)
    const hair = C(s.hair.color), hs = s.hair.style;
    if (hs === 'long') cel(ctx, P.trap(ctx, -lk * .1, -.6, 1.75, 2.15, 2.25, .6), hair, L, .5);
    if (hs === 'ponytail') cel(ctx, P.ellipse(ctx, -Math.sign(lk || 1) * 1.0, .35, .32, .75, Math.sign(lk || 1) * .35), hair, L, .3);
    if (hs === 'bun') cel(ctx, P.circle(ctx, -lk * .2, -1.02, .42), hair, L, .3);
    // ears: the one on the far side hides behind the head when it turns
    for (const k of [-1, 1]) {
      const vis = 1 - Math.max(0, -k * lk) * .9;
      if (vis < .2) continue;
      cel(ctx, P.ellipse(ctx, k * (.98 - Math.max(0, k * lk) * .05) - lk * .1, .12, .2 * vis, .25), mul(sk, [.95, .9, .9]), L, .15, L.skin);
    }
    // head: a circle, slightly wider at the jaw
    const head = () => { ctx.beginPath(); ctx.ellipse(0, 0, 1, 1, 0, Math.PI, 0); ctx.bezierCurveTo(1, .62, .62, 1.02, 0, 1.02); ctx.bezierCurveTo(-.62, 1.02, -1, .62, -1, 0); ctx.closePath(); };
    cel(ctx, head, sk, L, .75, L.skin);
    ctx.save(); head(); ctx.clip();
    const fx = lk * .26, fy = (p.lookY || 0) * .12;
    // stubble / short beard: darker skin on the lower face
    if (s.beard && (s.beard.style === 'stubble' || s.beard.style === 'full')) {
      const bc = s.beard.style === 'stubble' ? mix(sk, mul(C(s.beard.color), [1, 1, 1]), .35) : C(s.beard.color);
      ctx.fillStyle = rgb(bc);
      ctx.beginPath(); ctx.moveTo(-1.1, .1); ctx.bezierCurveTo(-.8, .35, -.55 + fx, .3 + fy, -.3 + fx, .58 + fy);
      ctx.quadraticCurveTo(fx, .5 + fy, .3 + fx, .58 + fy); ctx.bezierCurveTo(.55 + fx, .3 + fy, .8, .35, 1.1, .1); ctx.lineTo(1.2, 1.3); ctx.lineTo(-1.2, 1.3); ctx.closePath(); ctx.fill();
      // keep the mouth area skin coloured for a moustache-less stubble
      if (s.beard.style === 'stubble') { ctx.fillStyle = rgb(mix(sk, bc, .45)); P.ellipse(ctx, fx, .62 + fy, .22, .1)(); ctx.fill(); }
    }
    // hair cap
    this._hairCap(ctx, s, p, hair, L);
    ctx.restore();

    if (s.beard?.style === 'long') this._longBeard(ctx, s, p, fx, fy);
    if (s.beard?.style === 'mustache' || s.beard?.mustache) {
      ctx.fillStyle = rgb(C(s.beard.color));
      for (const k of [-1, 1]) { P.ellipse(ctx, fx + k * .14, .5 + fy, .17, .075, k * -.25)(); ctx.fill(); }
    }

    // ---- face ----
    const ink = '#2b2230', ex = .34, ey = .12 + fy;
    const eyeX = k => fx + k * ex * (1 - Math.max(0, -k * lk) * .25);
    const blink = p.blink || 0;
    for (const k of [-1, 1]) {
      const cx = eyeX(k), gx = (p.gazeX || 0) * .04;
      ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineCap = 'round';
      if (blink > .5) { ctx.lineWidth = .06; ctx.beginPath(); ctx.moveTo(cx - .1, ey + .02); ctx.quadraticCurveTo(cx, ey + .07, cx + .1, ey + .02); ctx.stroke(); continue; }
      if (e.eye === 'arc') { ctx.lineWidth = .07; ctx.beginPath(); ctx.arc(cx, ey + .06, .1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); continue; }
      const r = e.eye === 'big' ? .14 : .11;
      const sy = blink > .1 ? .45 : 1;
      if (e.eye === 'big') { ctx.fillStyle = '#fbf7f2'; P.ellipse(ctx, cx, ey, .2, .2 * sy)(); ctx.fill(); ctx.fillStyle = ink; P.circle(ctx, cx + gx, ey, .075)(); ctx.fill(); }
      else {
        P.ellipse(ctx, cx + gx, ey, r, r * 1.08 * sy)(); ctx.fill();
        if (e.eye === 'lid' || (e.asym && k > 0)) { ctx.fillStyle = rgb(sk); ctx.fillRect(cx - .2, ey - .2, .4, .17); }
      }
    }
    // brows
    ctx.strokeStyle = rgb(C(s.browColor)); ctx.lineWidth = s.browW || .085; ctx.lineCap = 'round';
    for (const k of [-1, 1]) {
      const cx = eyeX(k), by = ey - .3 + e.bY + (p.brow || 0) * -.1 + (e.asym && k < 0 ? .05 : 0);
      const a = e.bA * D2R * k;
      ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * .15, by - Math.sin(a) * .15); ctx.lineTo(cx + Math.cos(a) * .15, by + Math.sin(a) * .15); ctx.stroke();
    }
    // nose: a tiny shade under the eyes toward the look side
    ctx.fillStyle = rgb(mul(sk, [.86, .78, .78])); P.ellipse(ctx, fx + lk * .06, ey + .24, .075, .045)(); ctx.fill();
    // mouth
    const my = .55 + fy, mx = fx, open = Math.max(0, Math.min(1, p.mouth || 0));
    ctx.strokeStyle = ink; ctx.fillStyle = '#3a1f2a'; ctx.lineWidth = .055;
    if (open > .08) {
      const w = e.mouth === 'grin' || e.mouth === 'smile' ? .17 : .12;
      ctx.beginPath(); ctx.ellipse(mx, my + .02, w, .04 + open * .11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c86a6a'; ctx.beginPath(); ctx.ellipse(mx, my + .04 + open * .07, w * .6, .03 + open * .03, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath();
      switch (e.mouth) {
        case 'smile': ctx.moveTo(mx - .13, my - .02); ctx.quadraticCurveTo(mx, my + .1, mx + .13, my - .02); ctx.stroke(); break;
        case 'grin': ctx.moveTo(mx - .2, my - .04); ctx.quadraticCurveTo(mx, my + .22, mx + .2, my - .04); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fbf7f2'; ctx.fillRect(mx - .14, my - .02, .28, .05); break;
        case 'frown': ctx.moveTo(mx - .12, my + .05); ctx.quadraticCurveTo(mx, my - .05, mx + .12, my + .05); ctx.stroke(); break;
        case 'o': ctx.ellipse(mx, my + .02, .07, .09, 0, 0, Math.PI * 2); ctx.fill(); break;
        case 'wobble': ctx.moveTo(mx - .15, my + .02); ctx.bezierCurveTo(mx - .08, my - .05, mx - .04, my + .07, mx, my + .01); ctx.bezierCurveTo(mx + .04, my - .05, mx + .08, my + .07, mx + .15, my); ctx.stroke(); break;
        case 'smirk': ctx.moveTo(mx - .12, my + .02); ctx.quadraticCurveTo(mx + .04, my + .05, mx + .14, my - .05); ctx.stroke(); break;
        default: ctx.moveTo(mx - .1, my + .01); ctx.lineTo(mx + .1, my); ctx.stroke();
      }
    }
    if (p.sweat) { ctx.fillStyle = 'rgba(190,225,245,.95)'; ctx.beginPath(); const sx = fx + .62, sy = -.15; ctx.moveTo(sx, sy - .14); ctx.quadraticCurveTo(sx + .09, sy, sx, sy + .06); ctx.quadraticCurveTo(sx - .09, sy, sx, sy - .14); ctx.fill(); }
    if (s.glasses) {
      ctx.strokeStyle = s.glasses; ctx.lineWidth = .06;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(eyeX(k), ey, .2, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(eyeX(-1) + .2, ey); ctx.lineTo(eyeX(1) - .2, ey); ctx.stroke();
    }
    this._hat(ctx, s, p, L);
  }

  _hairCap(ctx, s, p, hair, L) {
    const hs = s.hair.style, lk = p.look, sh = mul(hair, L.shadow);
    if (hs === 'bald') return;
    ctx.fillStyle = rgb(hair);
    const fringe = (pts) => { ctx.beginPath(); ctx.moveTo(-1.3, -1.4); ctx.lineTo(1.3, -1.4); ctx.lineTo(1.3, pts[0]); pts.slice(1).forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(-1.3, pts[pts.length - 1][1] ?? .2); ctx.closePath(); };
    if (hs === 'sides') { // bald on top, grey sides
      for (const k of [-1, 1]) { P.ellipse(ctx, k * .95 - lk * .1, .02, .22, .42)(); ctx.fill(); }
      return;
    }
    if (hs === 'curly') {
      for (let i = 0; i < 11; i++) { const a = Math.PI * (1.0 + i / 10); P.circle(ctx, Math.cos(a) * .9 - lk * .05, Math.sin(a) * .85 - .1, .3)(); ctx.fill(); }
      P.ellipse(ctx, -lk * .05, -.55, .95, .5)(); ctx.fill();
    } else {
      // a cap whose lower edge is the fringe line, slid toward the look side
      const o = lk * .22;
      ctx.beginPath(); ctx.moveTo(-1.3, -1.3); ctx.lineTo(1.3, -1.3);
      if (hs === 'side') { ctx.lineTo(1.3, .05); ctx.lineTo(.9, -.05); ctx.quadraticCurveTo(.4 + o, -.55, -.3 + o, -.42); ctx.quadraticCurveTo(-.7 + o, -.32, -.92, -.02); ctx.lineTo(-1.3, .1); }
      else if (hs === 'long' || hs === 'ponytail' || hs === 'bun') { ctx.lineTo(1.3, .3); ctx.lineTo(.95, .2); ctx.quadraticCurveTo(.7 + o, -.62, o + .05, -.55); ctx.quadraticCurveTo(-.6 + o, -.6, -.95, .2); ctx.lineTo(-1.3, .3); }
      else if (hs === 'buzz') { ctx.lineTo(1.3, -.15); ctx.lineTo(.95, -.2); ctx.quadraticCurveTo(o, -.75, -.95, -.2); ctx.lineTo(-1.3, -.15); }
      else { ctx.lineTo(1.3, .0); ctx.lineTo(.93, -.05); ctx.lineTo(.7 + o, -.38); ctx.lineTo(.35 + o, -.44); ctx.lineTo(.15 + o, -.36); ctx.lineTo(-.15 + o, -.47); ctx.lineTo(-.55 + o, -.4); ctx.lineTo(-.93, -.05); ctx.lineTo(-1.3, 0); }
      ctx.closePath(); ctx.fill();
      // shade on the hair: the far side of the cap
      ctx.save(); ctx.clip(); ctx.fillStyle = rgb(sh); ctx.translate(L.dir[0] * .35, L.dir[1] * .35);
      ctx.beginPath(); ctx.rect(-3, -3, 6, 6); ctx.arc(0, 0, 1.02, 0, Math.PI * 2, true); ctx.fill(); ctx.restore();
      if (hs === 'buzz') { ctx.fillStyle = rgb(mix(hair, C(s.skin), .4)); }
    }
  }

  _longBeard(ctx, s, p, fx, fy) {
    const bc = C(s.beard.color);
    ctx.fillStyle = rgb(bc);
    ctx.beginPath(); ctx.moveTo(-.85 + fx * .4, .2); ctx.quadraticCurveTo(-.4 + fx, .42 + fy, fx, .44 + fy); ctx.quadraticCurveTo(.4 + fx, .42 + fy, .85 + fx * .4, .2);
    ctx.quadraticCurveTo(.8, 1.4, fx * .5, 2.0); ctx.quadraticCurveTo(-.8, 1.4, -.85 + fx * .4, .2); ctx.fill();
    ctx.strokeStyle = rgb(mul(bc, [.82, .8, .84])); ctx.lineWidth = .03;
    for (let i = 0; i < 9; i++) { const x0 = -.55 + i * .14 + fx * .5; ctx.beginPath(); ctx.moveTo(x0, .7); ctx.quadraticCurveTo(x0 + .05, 1.2, x0 * .6 + fx * .3, 1.7); ctx.stroke(); }
    // keep the mouth visible
    ctx.fillStyle = rgb(mul(bc, [.88, .86, .9])); P.ellipse(ctx, fx, .55 + fy, .2, .09)(); ctx.fill();
  }

  _hat(ctx, s, p, L) {
    const h = s.hat; if (!h) return;
    const lk = p.look, col = C(h.color);
    if (h.kind === 'cap') { // peaked uniform cap
      cel(ctx, P.ellipse(ctx, -lk * .05, -.72, 1.12, .42), col, L, .35);
      cel(ctx, P.trap(ctx, -lk * .03, -.62, -.3, 1.9, 2.0, .08), mul(col, [.85, .85, .9]), L, .2);
      ctx.fillStyle = '#20202a'; P.ellipse(ctx, lk * .25, -.28, .75, .14)(); ctx.fill();
      ctx.fillStyle = h.badge || '#e0b24f'; P.circle(ctx, lk * .3, -.62, .1)(); ctx.fill();
    } else if (h.kind === 'beanie') {
      cel(ctx, () => { ctx.beginPath(); ctx.ellipse(0, -.3, 1.04, 1.0, 0, Math.PI, 0); ctx.closePath(); }, col, L, .4);
      ctx.fillStyle = rgb(mul(col, [.82, .82, .88])); P.trap(ctx, 0, -.5, -.18, 2.12, 2.12, .1)(); ctx.fill();
      ctx.fillStyle = h.pom || rgb(mix(col, [255, 255, 255], .6)); P.circle(ctx, 0, -1.33, .2)(); ctx.fill();
    } else if (h.kind === 'hardhat') {
      cel(ctx, () => { ctx.beginPath(); ctx.ellipse(0, -.42, .98, .78, 0, Math.PI, 0); ctx.closePath(); }, col, L, .4);
      cel(ctx, P.ellipse(ctx, 0, -.42, 1.3, .16), mul(col, [.9, .88, .86]), L, .2);
      ctx.fillStyle = rgb(mul(col, [.85, .83, .8])); ctx.fillRect(-.1, -1.18, .2, .76);
    } else if (h.kind === 'hood') {
      ctx.save(); ctx.globalCompositeOperation = 'destination-over';
      ctx.restore();
      ctx.fillStyle = rgb(col);
      ctx.beginPath(); ctx.arc(0, .05, 1.28, Math.PI * .92, Math.PI * 2.08); ctx.arc(0, .1, 1.0, Math.PI * 2.05, Math.PI * .95, true); ctx.closePath(); ctx.fill();
    } else if (h.kind === 'scarf') {
      ctx.fillStyle = rgb(col); P.trap(ctx, 0, .78, 1.25, 1.35, 1.25, .25)(); ctx.fill();
    }
  }
}

// ---------- blink: 4 frames every 0.9-2.4 s, deterministic by seed ----------
export function blinkAt(t, seed = 1, fps = 24) {
  let x = seed * 9.73, at = .4 + (seed % 7) * .13;
  while (at < t + 1) {
    const f = (t - at) * fps;
    if (f >= 0 && f < 4) return f < 1 || f >= 3 ? .3 : 1;
    x = (x * 16807 + 11) % 2147483647; at += .9 + (x % 1000) / 1000 * 1.5;
  }
  return 0;
}

// lip flap without audio: syllable-like open/close while talking
export const flapFake = (t, on = true) => on ? Math.max(0, Math.sin(t * 17) * .6 + Math.sin(t * 7.3) * .4) : 0;

export const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
