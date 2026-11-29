// sets.js — the places of "The Last Keeper", drawn flat. Every set is fn(g, t, o):
//   g = { ctx, lang, mouth(who) -> 0..1, mark(name) -> local seconds, dur }, t = seconds since the shot began, o = options.
// The world is 1080 × 1920; the camera transform is applied outside.
import { Flat, blinkAt, ease, rgb, hex } from './flat.js';
import { CAST } from './cast.js';

export const C = Object.fromEntries(Object.entries(CAST).map(([k, v]) => [k, new Flat(v)]));
const W = 1080, H = 1920;
const rnd = s => { const x = Math.sin(s * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- helpers
export function glow(ctx, x, y, r, col, a = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r), c = hex(col);
  g.addColorStop(0, rgb(c, .55 * a)); g.addColorStop(.22, rgb(c, .3 * a)); g.addColorStop(.55, rgb(c, .1 * a)); g.addColorStop(1, rgb(c, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
}
function cone(ctx, x, y, w0, w1, len, col, a, ang = 0) {
  if (a <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 0, 0, len), c = hex(col);
  g.addColorStop(0, rgb(c, a)); g.addColorStop(1, rgb(c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w0 / 2, 0); ctx.lineTo(w0 / 2, 0); ctx.lineTo(w1 / 2, len); ctx.lineTo(-w1 / 2, len); ctx.closePath(); ctx.fill(); ctx.restore();
}
function dust(ctx, t, x, y, w, h, n, seed, a = .6) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const px = x + (((rnd(i + seed) * w + Math.sin(t * .5 + i) * 18 + t * 5) % w) + w) % w;
    const py = y + (((rnd(i * 3.1 + seed) * h - t * 12 * (.4 + rnd(i))) % h) + h) % h;
    ctx.fillStyle = `rgba(255,236,210,${a * (.3 + .7 * rnd(i * 7.7)) * (.6 + .4 * Math.sin(t * 2 + i))})`;
    ctx.beginPath(); ctx.arc(px, py, 1.5 + rnd(i * 5.3) * 2.5, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function vgrad(ctx, stops, x = -1500, y = -1500, w = W + 3000, h = H + 3000, y0 = 0, y1 = H) {
  const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function rain(ctx, t, a = .35, n = 120, slant = -14, seed = 1) {
  ctx.save(); ctx.strokeStyle = `rgba(175,200,235,${a})`; ctx.lineWidth = 2.2; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = ((rnd(i + seed) * 1700 + t * 300) % 1700) - 300, y = ((rnd(i * 2.3 + seed) * 2600 + t * 1700) % 2600) - 400;
    ctx.moveTo(x, y); ctx.lineTo(x + slant, y + 46);
  }
  ctx.stroke(); ctx.restore();
}
function lightning(t, at) { if (at == null) return 0; const d = t - at; return d < 0 || d > .5 ? 0 : (d < .06 ? 1 : d < .12 ? .25 : d < .2 ? .85 : Math.exp(-(d - .2) * 10) * .6); }
function flashFill(ctx, a) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(190,205,255,${a * .45})`; ctx.fillRect(-1500, -1500, W + 3000, H + 3000); ctx.restore(); }
function clouds(ctx, t, col, y, n = 7, seed = 2) {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = ((rnd(i + seed) * 1900 + t * 12 * (1 + rnd(i))) % 1900) - 400, yy = y + rnd(i * 4 + seed) * 260, r = 90 + rnd(i * 9) * 120;
    ctx.beginPath(); ctx.ellipse(x, yy, r * 2.2, r * .55, 0, 0, 7); ctx.ellipse(x + r * .6, yy - r * .3, r * 1.2, r * .5, 0, 0, 7); ctx.fill();
  }
}
function sea(ctx, t, y, top, bot, rough = 1, seed = 0) {
  vgrad(ctx, [[0, top], [1, bot]], -1500, y, W + 3000, 3000, y, y + 900);
  // rows of flat wave crests
  for (let r = 0; r < 9; r++) {
    const yy = y + 30 + r * r * 14, amp = (6 + r * 4) * rough, a = .12 + r * .02;
    ctx.fillStyle = `rgba(150,185,225,${a})`;
    for (let i = -3; i < 14; i++) {
      const x = i * (150 + r * 30) + ((t * (20 + r * 6) * rough + r * 77 + seed) % (150 + r * 30));
      ctx.beginPath(); ctx.ellipse(x, yy + Math.sin(t * 1.6 + i + r) * amp * .5, 40 + r * 14, 3 + r * 1.2, 0, 0, 7); ctx.fill();
    }
  }
}
function rock(ctx, x, y, w, h, col, sh) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * .38, y - h * .7); ctx.lineTo(x - w * .1, y - h); ctx.lineTo(x + w * .2, y - h * .85); ctx.lineTo(x + w * .45, y - h * .4); ctx.lineTo(x + w / 2, y); ctx.fill();
  ctx.fillStyle = sh; ctx.beginPath(); ctx.moveTo(x + w * .2, y - h * .85); ctx.lineTo(x + w * .45, y - h * .4); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w * .05, y); ctx.lineTo(x - w * .02, y - h * .5); ctx.fill();
}
const LIGHT = {
  warmR: { dir: [.85, -.3], shadow: [.5, .52, .75], skin: [.7, .56, .66], d: .5 },
  warmL: { dir: [-.85, -.3], shadow: [.5, .52, .75], skin: [.7, .56, .66], d: .5 },
  top: { dir: [-.25, -1], shadow: [.55, .55, .76], skin: [.76, .64, .7], d: .32 },
  dark: { dir: [-.7, -.6], shadow: [.42, .44, .62], skin: [.58, .5, .62], d: .55 },
  green: { dir: [0, .9], shadow: [.45, .55, .55], skin: [.6, .66, .62], d: .5 },
  back: { dir: [-.4, -1], shadow: [.34, .36, .52], skin: [.48, .42, .52], d: .4 },
};

// ---------------------------------------------------------------- lighthouse exterior
// o: { beam: 'on'|'off'|'die', dieAt, lightning: [t...], answer: true (a light blinks at sea), storm }
export function exterior(g, t, o = {}) {
  const ctx = g.ctx;
  if (o.sepia) { ctx.save(); ctx.filter = 'sepia(.75) contrast(1.05)'; exterior(g, t, Object.assign({}, o, { sepia: false })); ctx.restore(); return; }
  const fl = Math.max(0, ...(o.lightning || []).map(a => lightning(t, a)));
  vgrad(ctx, [[0, '#0d1428'], [.6, '#1d2c4c'], [1, '#2a3d62']], -1500, -1500, W + 3000, 3000, 0, 1150);
  clouds(ctx, t, 'rgba(20,28,50,.75)', 120, 8, 4);
  clouds(ctx, t * 1.6, 'rgba(36,48,80,.6)', 380, 6, 9);
  // lightning bolt
  if (fl > .5) { ctx.strokeStyle = '#e8eeff'; ctx.lineWidth = 6; ctx.beginPath(); let x = 220, y = 0; ctx.moveTo(x, y); for (let i = 0; i < 7; i++) { x += (rnd(i + (o.lightning?.[0] || 0)) - .5) * 120; y += 140; ctx.lineTo(x, y); } ctx.stroke(); }
  sea(ctx, t, 1150, '#16294a', '#0a1428', o.storm ? 1.8 : 1);
  // island and tower
  rock(ctx, 560, 1330, 900, 330, '#1c2233', '#141826');
  const tx = 600, base = 1080, top = 420;
  ctx.fillStyle = '#d9d4cc'; ctx.beginPath(); ctx.moveTo(tx - 110, base); ctx.lineTo(tx - 70, top); ctx.lineTo(tx + 70, top); ctx.lineTo(tx + 110, base); ctx.fill();
  ctx.fillStyle = '#b4413c';
  for (let i = 0; i < 3; i++) { const y0 = top + 60 + i * 200, y1 = y0 + 100, w0 = 70 + (y0 - top) / (base - top) * 40, w1 = 70 + (y1 - top) / (base - top) * 40; ctx.beginPath(); ctx.moveTo(tx - w0, y0); ctx.lineTo(tx + w0, y0); ctx.lineTo(tx + w1, y1); ctx.lineTo(tx - w1, y1); ctx.fill(); }
  // shade side
  ctx.fillStyle = 'rgba(15,20,45,.42)'; ctx.beginPath(); ctx.moveTo(tx + 10, base); ctx.lineTo(tx + 5, top); ctx.lineTo(tx + 70, top); ctx.lineTo(tx + 110, base); ctx.fill();
  // lantern room
  ctx.fillStyle = '#2a2e3e'; ctx.fillRect(tx - 95, top - 18, 190, 22);
  let on = o.beam === 'on' ? 1 : o.beam === 'die' ? (t < o.dieAt ? 1 : t < o.dieAt + .12 ? .3 : t < o.dieAt + .2 ? .8 : 0) : 0;
  if (o.beam === 'ignite') on = t < o.at ? 0 : clamp((t - o.at) / .3);
  ctx.fillStyle = on > .1 ? '#fff1c4' : '#3a4560'; ctx.fillRect(tx - 60, top - 120, 120, 102);
  ctx.strokeStyle = '#2a2e3e'; ctx.lineWidth = 8; for (const x of [-30, 0, 30]) { ctx.beginPath(); ctx.moveTo(tx + x, top - 120); ctx.lineTo(tx + x, top - 18); ctx.stroke(); }
  ctx.fillStyle = '#2a2e3e'; ctx.beginPath(); ctx.moveTo(tx - 75, top - 118); ctx.lineTo(tx, top - 190); ctx.lineTo(tx + 75, top - 118); ctx.fill();
  if (on > 0) {
    const sw = Math.sin(t * 1.3);
    cone(ctx, tx, top - 70, 40, 520, 1400, '#ffe9b0', .32 * on, -Math.PI / 2 + sw * .35 + Math.PI);
    cone(ctx, tx, top - 70, 40, 520, 1400, '#ffe9b0', .32 * on, Math.PI / 2 + sw * .35 + Math.PI);
    glow(ctx, tx, top - 70, 500, '#ffcf7a', on); glow(ctx, tx, top - 70, 140, '#fff6dc', on);
  }
  // a small light answering at sea
  if (o.answer && t > (o.answerAt || 0)) { const b = (Math.sin((t - (o.answerAt || 0)) * 9) > 0 ? 1 : .15); glow(ctx, 160, 1210, 70, '#ffe0a0', b); ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(160, 1210, 6 * b, 0, 7); ctx.fill(); }
  // tiny house windows
  ctx.fillStyle = '#efe7da'; ctx.fillRect(360, 1050, 130, 80); ctx.fillStyle = '#2a2236'; ctx.beginPath(); ctx.moveTo(345, 1052); ctx.lineTo(425, 995); ctx.lineTo(505, 1052); ctx.fill();
  ctx.fillStyle = on > .1 ? '#ffc870' : '#4a5270'; ctx.fillRect(395, 1072, 30, 30);
  if (o.storm) rain(ctx, t, .38, 160, -22, 3);
  flashFill(ctx, fl);
}

// ---------------------------------------------------------------- lamp room (top of the lighthouse)
// o: { lamp: 'on'|'off'|'ignite'|'die', at, who: [{c, x, y, sc, pose}], binoc, storm }
export function lampRoom(g, t, o = {}) {
  const ctx = g.ctx;
  let on = o.lamp === 'on' ? 1 : 0;
  if (o.lamp === 'ignite') on = t < o.at ? 0 : clamp((t - o.at) / .25) * (1 + Math.sin((t - o.at) * 30) * .1 * Math.exp(-(t - o.at) * 3));
  if (o.lamp === 'die') on = t < o.at ? 1 : t < o.at + .1 ? .2 : t < o.at + .22 ? .7 : 0;
  // windows (storm outside)
  vgrad(ctx, [[0, '#121b33'], [1, '#1d2b4a']]);
  const fl = Math.max(0, ...(o.lightning || []).map(a => lightning(t, a)));
  ctx.fillStyle = `rgba(150,170,230,${.08 + fl * .5})`; ctx.fillRect(-500, 300, W + 1000, 950);
  sea(ctx, t, 1050, '#14243f', '#0d182c', 1.4, 5);
  rain(ctx, t, .3, 90, -18, 8);
  // window frames
  ctx.fillStyle = '#24283a';
  for (let x = -480; x < W + 500; x += 300) ctx.fillRect(x, 280, 26, 1000);
  ctx.fillRect(-500, 270, W + 1000, 40); ctx.fillRect(-500, 1240, W + 1000, 60);
  // floor + wall below windows
  vgrad(ctx, [[0, '#2b2d40'], [1, '#1b1c2a']], -500, 1300, W + 1000, 1200, 1300, 1920);
  ctx.fillStyle = '#3a3048'; ctx.fillRect(-500, 1520, W + 1000, 900);
  // the lens: stacked amber prisms
  const lx = o.lensX ?? 540, ly = 820;
  ctx.fillStyle = '#2a2236'; ctx.fillRect(lx - 120, ly + 330, 240, 200);
  for (let i = 0; i < 9; i++) {
    const y = ly - 300 + i * 70, w = 220 - Math.abs(i - 4) * 18;
    ctx.fillStyle = on > .3 ? `rgba(255,${200 + i * 4},${120 + i * 6},.9)` : `rgba(${90 + i * 4},${110 + i * 4},${140 + i * 3},.85)`;
    ctx.beginPath(); ctx.roundRect(lx - w, y, w * 2, 58, 22); ctx.fill();
    ctx.fillStyle = on > .3 ? 'rgba(255,255,240,.5)' : 'rgba(200,215,240,.25)'; ctx.fillRect(lx - w + 20, y + 8, w * 2 - 40, 8);
  }
  if (on > 0) {
    ctx.fillStyle = `rgba(255,250,230,${on})`; ctx.beginPath(); ctx.ellipse(lx, ly, 70, 110, 0, 0, 7); ctx.fill();
    glow(ctx, lx, ly, 1100, '#ffb050', .9 * on); glow(ctx, lx, ly, 300, '#fff0c0', on);
  }
  const L = on > .3 ? (o.lensX > 540 ? LIGHT.warmR : LIGHT.warmL) : LIGHT.dark;
  for (const w of o.who || []) drawWho(g, t, w, L);
  if (o.flashlight) { const f = o.flashlight; cone(ctx, f.x, f.y, 20, 600, 900, '#e8f0ff', .25, f.ang); glow(ctx, f.x, f.y, 120, '#e8f0ff', .8); }
  dust(ctx, t, 100, 300, 880, 1300, 50, 3, .5 * (on + .3));
  flashFill(ctx, fl * .5);
}

// a hand lantern hanging from a hand: bail handle, cap, glass with a flame, base; glow around the glass
export function lantern(ctx, h, s = 1, t = 0) {
  if (!h) return;
  ctx.save(); ctx.translate(h[0], h[1]); ctx.scale(s, s); ctx.rotate(Math.sin(t * 3) * .06);
  ctx.strokeStyle = '#2a2026'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 18, 20, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#2a2026'; ctx.beginPath(); ctx.moveTo(-26, 34); ctx.lineTo(26, 34); ctx.lineTo(16, 18); ctx.lineTo(-16, 18); ctx.fill();
  ctx.fillStyle = 'rgba(255,226,160,.9)'; ctx.beginPath(); ctx.roundRect(-20, 34, 40, 52, 8); ctx.fill();
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.ellipse(0, 62 - Math.sin(t * 13) * 2, 7, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2a2026'; ctx.lineWidth = 4; for (const x of [-20, 20]) { ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, 86); ctx.stroke(); }
  ctx.fillStyle = '#2a2026'; ctx.fillRect(-26, 86, 52, 12);
  ctx.restore();
  glow(ctx, h[0], h[1] + 60 * s, 520 * s, '#ffb860', .9 * (1 + Math.sin(t * 11) * .04));
}

function drawWho(g, t, w, L) {
  const pose = Object.assign({ blink: blinkAt(t + (w.seed || 1) * .37, w.seed || 1) }, typeof w.pose === 'function' ? w.pose(t) : w.pose);
  if (w.talk) {
    pose.mouth = g.mouth(w.talk);
    if (g.inQuote && g.inQuote(w.talk) && w.gesture !== false) { // talking hands and a small head tilt
      const a = pose.armR || [10, 6], q = Math.sin(t * 3.1) * .5 + Math.sin(t * 1.7) * .5;
      pose.armR = [a[0] + 35 + q * 18, a[1] + 55 + q * 25]; pose.tilt = (pose.tilt || 0) + Math.sin(t * 2.2) * .05;
    }
  }
  if (w.filter) { g.ctx.save(); g.ctx.filter = w.filter; }
  C[w.c].draw(g.ctx, typeof w.x === 'function' ? w.x(t) : w.x, typeof w.y === 'function' ? w.y(t) : w.y, w.sc, pose, w.L || L);
  if (w.filter) g.ctx.restore();
  if (w.binoc) { const hd = C[w.c].head(), sc = w.sc, ctx = g.ctx; if (hd) { const bx = hd[0] + (pose.look || 0) * .3 * sc, by = hd[1] + .1 * sc;
    ctx.fillStyle = '#e8b48e'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + k * .55 * sc, by + .18 * sc, .2 * sc, .24 * sc, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#1e1e28'; ctx.beginPath(); ctx.roundRect(bx - .62 * sc, by - .2 * sc, 1.24 * sc, .42 * sc, .12 * sc); ctx.fill();
    ctx.fillStyle = '#5a6a8a'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(bx + k * .3 * sc, by, .14 * sc, 0, 7); ctx.fill(); } } }
  if (w.lantern) lantern(g.ctx, C[w.c].hand(w.lantern), w.sc / 150, t);
}

// ---------------------------------------------------------------- spiral stairs (side view)
// o: { c, lantern, run }
export function stairs(g, t, o = {}) {
  const ctx = g.ctx;
  vgrad(ctx, [[0, '#1a2236'], [1, '#12182a']]);
  // the camera follows the climber: shift the world so he stays near (520, 1450)
  const sp = o.run ? 260 : 120, cx0 = 120 + t * sp * .55, cst = (cx0 + 200) / 70, csy = 1700 - Math.floor(cst) * 64 - (cst % 1) * 30;
  ctx.save(); ctx.translate(520 - cx0, 1450 - csy);
  // curved brick wall
  ctx.fillStyle = 'rgba(10,14,26,.35)';
  for (let y = -1800; y < 3000; y += 70) for (let x = -1200 + ((y / 70) % 2) * 60; x < 2400; x += 120) ctx.fillRect(x, y, 112, 62);
  // stairs going up to the right
  const speed = o.run ? 260 : 120, x0 = 120 + t * speed * .55, y0 = 1500 - t * speed;
  for (let i = -10; i < 40; i++) {
    const sx = -200 + i * 70, sy = 1700 - i * 64;
    ctx.fillStyle = '#3b3a4c'; ctx.fillRect(sx, sy, 120, 22); ctx.fillStyle = '#2a2a3a'; ctx.fillRect(sx, sy + 22, 120, 60);
  }
  // railing
  ctx.strokeStyle = '#4a3a3a'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-1200, 1340 + 1000 * 64 / 70); ctx.lineTo(2800, 1340 - 3000 * 64 / 70); ctx.stroke();
  // small window with lightning
  ctx.fillStyle = '#2a3a60'; ctx.beginPath(); ctx.roundRect(900, 900, 140, 220, 70); ctx.fill(); ctx.fillStyle = '#ffffff22'; ctx.fillRect(916, 990, 108, 10);
  // the climber: feet on the steps
  const step = (x0 + 200) / 70, sy = 1700 - Math.floor(step) * 64 - 4 - (step % 1) * 30;
  const L = o.lantern ? LIGHT.warmR : LIGHT.dark;
  const pose = { look: .6, legs: 'walk', walk: t * (o.run ? 11 : 6.5), expr: o.expr || 'focused', lean: -.1, armL: [12, 20], armR: [18, 14], blink: blinkAt(t, 4) };
  if (o.follow) { const fx = x0 - 230, fs = (fx + 200) / 70, fy = 1700 - Math.floor(fs) * 64 - 4 - (fs % 1) * 30; C[o.follow].draw(ctx, fx, fy, 140, Object.assign({}, pose, { expr: 'scared', walk: pose.walk + 1.5, blink: blinkAt(t, 9) }), L); }
  if (o.c !== 'none') C[o.c || 'stepanych'].draw(ctx, x0, sy, 150, pose, L);
  if (o.lantern) lantern(ctx, C[o.c || 'stepanych'].hand('R'), 1, t);
  if (o.shadow) { // a shadow climbing on the wall
    const sx = x0 - 120, ss = (sx + 200) / 70, syy = 1700 - Math.floor(ss) * 64 - 4 - (ss % 1) * 30;
    ctx.save(); ctx.globalAlpha = .8; ctx.filter = 'brightness(0.08)'; C.sergeant.draw(ctx, sx, syy, 150, { look: .5, legs: 'walk', walk: t * 6, armL: [12, 20], armR: [12, 20] }); ctx.restore();
    cone(ctx, 1000, 1900, 30, 700, 1300, '#dfe8ff', .18, Math.PI * .85);
  }
  ctx.restore();
  dust(ctx, t, 0, 300, 1080, 1500, 40, 9, .4);
}

// ---------------------------------------------------------------- open sea scenes
// o: { mood: 'dusk'|'night', buoy, darkBoat: {x}, reef, patrol, waves, storm, lightning }
export function seaView(g, t, o = {}) {
  const ctx = g.ctx, dusk = o.mood === 'dusk';
  if (o.mood === 'morning') { beach(ctx, t); return; }
  const fl = Math.max(0, ...(o.lightning || []).map(a => lightning(t, a)));
  vgrad(ctx, dusk ? [[0, '#2a3460'], [.5, '#7a5a8a'], [.8, '#e8946a'], [1, '#f3b77a']] : [[0, '#0b1226'], [1, '#1d2b4a']], -1500, -1500, W + 3000, 3000, 0, 1000);
  if (dusk) { ctx.fillStyle = '#ffd7a0'; ctx.beginPath(); ctx.arc(760, 960, 90, Math.PI, 0); ctx.fill(); glow(ctx, 760, 940, 600, '#ff9a5a', .6); }
  clouds(ctx, t, dusk ? 'rgba(90,70,110,.55)' : 'rgba(18,26,48,.8)', 150, 7, 6);
  sea(ctx, t, 960, dusk ? '#3a4a78' : '#122240', dusk ? '#1a2444' : '#08101f', o.storm ? 2 : .8, 11);
  if (o.lighthouseFar) { // tiny lighthouse on the horizon with a beam
    ctx.fillStyle = '#c9c2bc'; ctx.fillRect(o.lighthouseFar - 10, 880, 20, 80); ctx.fillStyle = '#fff0c0'; ctx.fillRect(o.lighthouseFar - 8, 868, 16, 14);
    if (o.farBeam !== false) { cone(ctx, o.lighthouseFar, 875, 6, 260, 900, '#ffe9b0', .22, Math.PI / 2 + Math.sin(t) * .3 + Math.PI); glow(ctx, o.lighthouseFar, 875, 160, '#ffd080', .9); }
  }
  if (o.buoy) { const by = 1220 + Math.sin(t * 2) * 12, a = Math.sin(t * 2) * .08; ctx.save(); ctx.translate(380, by); ctx.rotate(a); ctx.fillStyle = '#b4413c'; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-30, -200); ctx.lineTo(30, -200); ctx.lineTo(60, 0); ctx.fill(); ctx.fillStyle = 'rgba(20,20,40,.35)'; ctx.fillRect(0, -200, 50, 200); ctx.fillStyle = '#e9e2d4'; ctx.fillRect(-48, -110, 96, 30); ctx.fillStyle = '#5a5a6a'; ctx.fillRect(-12, -260, 24, 60); ctx.restore(); }
  if (o.reef) { for (const [x, w, h] of [[200, 260, 150], [520, 200, 110], [880, 300, 180]]) rock(ctx, x, 1330, w, h, '#151a28', '#0e121e'); }
  if (o.darkBoat) boat(ctx, t, o.darkBoat.x + (o.darkBoat.v || 0) * t, o.darkBoat.y || 1250, o.darkBoat.s || 1, { lights: false, crew: o.darkBoat.crew, crates: true });
  if (o.patrol) { const px = 1100 - t * 40; boat(ctx, t, px, 1050, .55, { patrol: true }); cone(ctx, px - 40, 1000, 10, 420, 1100, '#e8f2ff', .3, Math.PI / 2 + .25 + Math.sin(t * .8) * .25); glow(ctx, px - 40, 1000, 160, '#e8f2ff', 1); }
  if (o.splash) { ctx.fillStyle = 'rgba(220,235,255,.75)'; for (let i = 0; i < 26; i++) { const k = ((t * 1.2 + rnd(i)) % 1), x = 300 + rnd(i * 3) * 500 + k * 80 * (rnd(i * 5) - .5), y = 1300 - k * 380 * rnd(i * 7) + k * k * 300; ctx.beginPath(); ctx.arc(x, y, 6 + rnd(i) * 12 * (1 - k), 0, 7); ctx.fill(); } }
  if (o.storm) rain(ctx, t, .35, 150, -24, 5);
  flashFill(ctx, fl);
}
function boat(ctx, t, x, y, s, o = {}) {
  const rk = Math.sin(t * 1.8) * .05, by = y + Math.sin(t * 2.2) * 10 * s;
  ctx.save(); ctx.translate(x, by); ctx.rotate(rk); ctx.scale(s, s);
  for (const cw of o.crew || []) { const c = C[cw.c]; c.draw(ctx, cw.x, cw.y ?? -30, cw.sc || 110, Object.assign({ blink: blinkAt(t, cw.seed || 2) }, cw.pose || {}), cw.L || LIGHT.dark); }
  ctx.fillStyle = o.patrol ? '#d9dde6' : '#3a2c30'; ctx.beginPath(); ctx.moveTo(-320, -90); ctx.lineTo(320, -90); ctx.lineTo(250, 30); ctx.lineTo(-270, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = o.patrol ? '#3a5a9a' : '#2a1f24'; ctx.fillRect(-300, -90, 610, 22);
  if (o.patrol) { ctx.fillStyle = '#d9dde6'; ctx.fillRect(-120, -220, 220, 130); ctx.fillStyle = '#7fb0e8'; ctx.fillRect(-100, -200, 180, 50); }
  if (o.crates) { ctx.fillStyle = '#6a5038'; ctx.fillRect(60, -170, 110, 80); ctx.fillRect(170, -140, 90, 50); ctx.strokeStyle = '#4a3828'; ctx.lineWidth = 6; ctx.strokeRect(60, -170, 110, 80); }
  if (o.lights) { glow(ctx, 300, -100, 120, '#ffd890', 1); }
  ctx.restore();
}

// ---------------------------------------------------------------- pier with the boat (dusk)
export function pier(g, t, o = {}) {
  const ctx = g.ctx;
  seaView(g, t, { mood: 'dusk', lighthouseFar: 880, farBeam: false });
  // the island with the lighthouse, closer
  rock(ctx, 860, 990, 520, 140, '#3a3050', '#2a2440');
  ctx.fillStyle = '#e9e2d8'; ctx.fillRect(845, 760, 30, 160); ctx.fillStyle = '#b4413c'; ctx.fillRect(845, 800, 30, 30); ctx.fillRect(845, 870, 30, 30);
  // boat with Gosha and Marina
  boat(ctx, t, 520 - (o.arrive ? 160 * (1 - ease(t / 3)) : 0), 1460, 1.25, { crew: [
    { c: 'gosha', x: -180, sc: 85, pose: { look: .3, expr: 'smile', armR: [40, 50] }, L: { dir: [.6, -.8], shadow: [.6, .55, .75], skin: [.8, .65, .7], d: .4 } },
    { c: 'marina', x: 120, sc: 80, pose: { look: -.2, expr: 'neutral' }, L: { dir: [.6, -.8], shadow: [.6, .55, .75], skin: [.8, .65, .7], d: .4 } },
  ] });
  // pier planks in front
  ctx.fillStyle = '#4a3434'; ctx.fillRect(-400, 1760, W + 800, 50); ctx.fillStyle = '#3a2828'; ctx.fillRect(-400, 1810, W + 800, 400);
  ctx.fillStyle = '#2a1e22'; for (let x = -300; x < W + 400; x += 160) ctx.fillRect(x, 1760, 10, 50);
}

// ---------------------------------------------------------------- generic close-up / medium shot over a backdrop
// o: { bg: 'boat'|'kitchen'|'night'|'police'|'shop'|'dark'|'radio', who: [...], L, extra(fn) }
export function room(g, t, o = {}) {
  const ctx = g.ctx;
  const bg = o.bg;
  if (bg === 'kitchen') {
    vgrad(ctx, [[0, '#2a3550'], [1, '#171d2e']]);
    ctx.fillStyle = '#233049'; ctx.fillRect(-500, 1180, W + 1000, 900);
    ctx.fillStyle = '#e9e2d4'; ctx.fillRect(100, 520, 170, 220); ctx.fillStyle = '#b8434a'; ctx.fillRect(100, 520, 170, 52);
    ctx.fillStyle = '#4a4458'; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) ctx.fillRect(116 + c * 30, 592 + r * 34, 18, 18);
    const lx = 540, ly = 330;
    ctx.strokeStyle = '#141824'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(lx, -700); ctx.lineTo(lx, ly - 60); ctx.stroke();
    cone(ctx, lx, ly + 10, 200, 1100, 1400, '#ffcf8a', .2);
    ctx.fillStyle = '#2b3a33'; ctx.beginPath(); ctx.moveTo(lx - 40, ly - 70); ctx.lineTo(lx + 40, ly - 70); ctx.lineTo(lx + 120, ly + 10); ctx.lineTo(lx - 120, ly + 10); ctx.fill();
    glow(ctx, lx, ly + 14, 700, '#ffb560', .8); glow(ctx, lx, ly + 14, 140, '#fff0c8', 1);
  } else if (bg === 'police') {
    vgrad(ctx, [[0, '#3a4660'], [1, '#232a3c']]);
    ctx.fillStyle = '#2c3650'; ctx.fillRect(-500, 1150, W + 1000, 900);
    // window with blinds, daylight
    ctx.fillStyle = '#c9d8ea'; ctx.fillRect(620, 300, 360, 460); ctx.fillStyle = '#8aa0bc'; for (let y = 310; y < 760; y += 36) ctx.fillRect(620, y, 360, 14);
    cone(ctx, 800, 520, 300, 900, 1200, '#dfeaff', .12, -.5);
    // wanted poster + map
    ctx.fillStyle = '#e8dfcc'; ctx.fillRect(140, 380, 200, 260); ctx.fillStyle = '#4a4458'; ctx.fillRect(180, 420, 120, 120); ctx.fillRect(170, 570, 140, 16); ctx.fillRect(170, 600, 100, 12);
  } else if (bg === 'shop') {
    vgrad(ctx, [[0, '#3a2a3a'], [1, '#22182a']]);
    // shelves with jars
    for (let r = 0; r < 4; r++) { ctx.fillStyle = '#5a3a34'; ctx.fillRect(-200, 400 + r * 230, 1500, 20); for (let i = 0; i < 12; i++) { ctx.fillStyle = ['#c86a4a', '#e0b24f', '#6aa08a', '#e8e2da', '#8a6ab0'][(i + r) % 5]; ctx.fillRect(-160 + i * 120, 400 + r * 230 - 90 - (i % 3) * 14, 70, 90 + (i % 3) * 14); } }
    glow(ctx, 860, 260, 600, '#ffc070', .7); glow(ctx, 860, 260, 90, '#fff0c8', 1);
  } else if (bg === 'night') {
    vgrad(ctx, [[0, '#0e1528'], [1, '#1a2440']]);
    clouds(ctx, t, 'rgba(20,28,50,.8)', 120, 7, 3);
    if (o.storm !== false) rain(ctx, t, .3, 110, -20, 2);
  } else if (bg === 'boat') {
    vgrad(ctx, [[0, '#2a3460'], [.55, '#8a5a7a'], [1, '#f0a070']], -1500, -1500, W + 3000, 3000, 0, 1300);
    sea(ctx, t, 1250, '#3a4a78', '#1a2444', .9, 3);
    glow(ctx, 900, 1150, 700, '#ff9a5a', .5);
  } else if (bg === 'radio' || bg === 'dark') {
    vgrad(ctx, [[0, '#12182a'], [1, '#0c111e']]);
    ctx.fillStyle = 'rgba(30,40,64,.5)'; for (let x = -500; x < 1600; x += 160) ctx.fillRect(x, -500, 6, 3000);
  } else if (bg === 'corridor') {
    corridorBg(ctx, t, o.door ?? 1);
  }
  if (o.pre) o.pre(ctx, t);
  for (const w of o.who || []) drawWho(g, t, w, o.L || LIGHT.top);
  if (o.extra) o.extra(ctx, t);
  if (o.dust !== false) dust(ctx, t, 100, 200, 880, 1500, 40, 5, .45);
}

function corridorBg(ctx, t, open) {
  ctx.fillStyle = '#0f1320'; ctx.fillRect(-2000, -2000, W + 4000, H + 4000);
  const vx = 540, vy = 900;
  ctx.fillStyle = '#1a2133'; ctx.beginPath(); ctx.moveTo(-600, -400); ctx.lineTo(vx - 230, vy - 420); ctx.lineTo(vx - 230, vy + 300); ctx.lineTo(-600, 2600); ctx.fill();
  ctx.fillStyle = '#151b2b'; ctx.beginPath(); ctx.moveTo(1680, -400); ctx.lineTo(vx + 230, vy - 420); ctx.lineTo(vx + 230, vy + 300); ctx.lineTo(1680, 2600); ctx.fill();
  ctx.fillStyle = '#fff4dc'; ctx.fillRect(vx - 170, vy - 330, 340 * open, 630);
  glow(ctx, vx, vy, 1100, '#ffe2a8', .55 * open + .1);
  ctx.fillStyle = '#1d1a22'; ctx.beginPath(); ctx.moveTo(vx - 230, vy + 300); ctx.lineTo(vx + 230, vy + 300); ctx.lineTo(1680, 2600); ctx.lineTo(-600, 2600); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { const s = -170 + i * 110; ctx.fillStyle = `rgba(255,230,180,${.16 * open})`; ctx.beginPath(); ctx.moveTo(vx + s, vy + 300); ctx.lineTo(vx + s + 60, vy + 300); ctx.lineTo(vx + (s + 60) * 6, 2600); ctx.lineTo(vx + s * 6, 2600); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- props / inserts
export function table(ctx, y = 1380, col = '#6b3f36') {
  ctx.fillStyle = col; ctx.fillRect(-500, y, W + 1000, 40); ctx.fillStyle = '#4b2b2a'; ctx.fillRect(-500, y + 40, W + 1000, 900);
  ctx.fillStyle = 'rgba(255,200,140,.16)'; ctx.fillRect(-500, y, W + 1000, 10);
}
export function radio(ctx, t, x, y, s, talk = 0, on = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#5a3a2e'; ctx.beginPath(); ctx.roundRect(-300, -200, 600, 400, 40); ctx.fill();
  ctx.fillStyle = 'rgba(20,10,20,.3)'; ctx.beginPath(); ctx.roundRect(60, -200, 240, 400, 40); ctx.fill();
  // speaker cloth
  ctx.fillStyle = '#c9b48a'; ctx.beginPath(); ctx.roundRect(-260, -160, 280, 300, 30); ctx.fill();
  ctx.strokeStyle = '#8a7656'; ctx.lineWidth = 5; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(-250, -140 + i * 32); ctx.lineTo(10, -140 + i * 32); ctx.stroke(); }
  // talking pulse rings
  if (talk > .05) { ctx.strokeStyle = `rgba(170,255,200,${talk * .8})`; ctx.lineWidth = 6; for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.arc(-120, -10, 160 + r * 40 + talk * 30, -.6, .6); ctx.stroke(); } }
  // dial
  ctx.fillStyle = on ? '#bff5c8' : '#3a4a40'; ctx.beginPath(); ctx.roundRect(60, -150, 200, 110, 14); ctx.fill();
  ctx.strokeStyle = '#3a5a44'; ctx.lineWidth = 3; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(75 + i * 21, -120); ctx.lineTo(75 + i * 21, -100); ctx.stroke(); }
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 6; const nx = 120 + Math.sin(t * .7) * 30; ctx.beginPath(); ctx.moveTo(nx, -140); ctx.lineTo(nx, -50); ctx.stroke();
  for (const [kx, ky] of [[105, 60], [215, 60]]) { ctx.fillStyle = '#2a1e22'; ctx.beginPath(); ctx.arc(kx, ky, 46, 0, 7); ctx.fill(); ctx.fillStyle = '#4a3a3e'; ctx.beginPath(); ctx.arc(kx - 8, ky - 8, 30, 0, 7); ctx.fill(); }
  ctx.restore();
  if (on) glow(ctx, x + 160 * s, y - 95 * s, 420 * s, '#7cf0a8', .55 + talk * .4);
}
export function cableShot(g, t, o = {}) {
  const ctx = g.ctx, cut = g.markIn('cut');
  vgrad(ctx, [[0, '#1d2438'], [1, '#121827']]);
  ctx.fillStyle = 'rgba(8,12,24,.35)'; for (let y = -500; y < 2500; y += 90) for (let x = -500 + ((y / 90) % 2) * 80; x < 1700; x += 160) ctx.fillRect(x, y, 152, 82);
  // the cable comes down the wall and is cut
  const gap = 60 + (cut != null && t > cut ? 40 : 0);
  ctx.strokeStyle = '#2a7ac8'; ctx.lineWidth = 34; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(560, -400); ctx.quadraticCurveTo(520, 500, 560, 900 - gap); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(575, 900 + gap); ctx.quadraticCurveTo(640, 1300, 600, 2300); ctx.stroke();
  // copper ends, cut clean
  ctx.fillStyle = '#e0904a'; ctx.fillRect(545, 880 - gap, 30, 26); ctx.fillRect(560, 894 + gap, 30, 26);
  if (cut != null && t > cut) { for (let i = 0; i < 12; i++) { const a = rnd(i + Math.floor(t * 12)) * 6.28, r = 20 + rnd(i * 3 + Math.floor(t * 12)) * 70; ctx.fillStyle = '#fff2b0'; ctx.fillRect(570 + Math.cos(a) * r, 900 + Math.sin(a) * r, 5, 5); } glow(ctx, 570, 900, 200, '#ffe08a', .6 * (Math.sin(t * 40) > 0 ? 1 : .4)); }
  // Marina's flashlight from the lower left
  // Marina, half in frame, the flashlight in her hand pointed at the cut
  C.marina.draw(ctx, 140, 2600, 260, { look: .55, expr: cut != null && t > cut ? 'surprised' : 'focused', blink: blinkAt(t, 6), armR: [120, -20] }, LIGHT.warmR);
  const fh = C.marina.hand('R');
  if (fh) {
    const ang = Math.atan2(900 - fh[1], 565 - fh[0]);
    ctx.save(); ctx.translate(fh[0], fh[1]); ctx.rotate(ang); ctx.fillStyle = '#2a2e3e'; ctx.beginPath(); ctx.roundRect(-30, -18, 110, 36, 10); ctx.fill(); ctx.fillStyle = '#dfe8ff'; ctx.fillRect(76, -20, 10, 40); ctx.restore();
    cone(ctx, fh[0] + Math.cos(ang) * 85, fh[1] + Math.sin(ang) * 85, 30, 380, 900, '#e8f0ff', .2, ang - Math.PI / 2);
  }
  glow(ctx, 560, 900, 420, '#d8e6ff', .45);
}
export function knife(g, t) {
  const ctx = g.ctx;
  vgrad(ctx, [[0, '#4a3a34'], [1, '#2a201e']]);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < 2000; y += 140) ctx.fillRect(-500, y, 2100, 6);
  // papers
  ctx.save(); ctx.translate(300, 700); ctx.rotate(-.12); ctx.fillStyle = '#e8e2d6'; ctx.fillRect(-180, -240, 360, 480); ctx.fillStyle = '#b9b2a4'; for (let i = 0; i < 9; i++) ctx.fillRect(-140, -190 + i * 46, 280 - (i % 3) * 50, 14); ctx.restore();
  // the knife
  ctx.save(); ctx.translate(560, 1100); ctx.rotate(-.35);
  ctx.fillStyle = 'rgba(10,8,12,.35)'; ctx.beginPath(); ctx.ellipse(30, 30, 380, 50, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d4dbe6'; ctx.beginPath(); ctx.moveTo(-40, -36); ctx.lineTo(300, -20); ctx.lineTo(360, 0); ctx.lineTo(-40, 30); ctx.fill();
  ctx.fillStyle = '#9aa4b8'; ctx.beginPath(); ctx.moveTo(-40, 6); ctx.lineTo(360, 0); ctx.lineTo(-40, 30); ctx.fill();
  ctx.fillStyle = '#2a1e22'; ctx.beginPath(); ctx.roundRect(-300, -40, 270, 80, 30); ctx.fill();
  ctx.restore();
  // scrap of blue cable
  ctx.strokeStyle = '#2a7ac8'; ctx.lineWidth = 30; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(620, 1280); ctx.quadraticCurveTo(720, 1340, 800, 1260); ctx.stroke();
  ctx.fillStyle = '#e0904a'; ctx.fillRect(805, 1240, 26, 26);
  glow(ctx, 760, 1180, 500, '#ffd6a0', .35);
}
const NEWS = {
  ru: { name: 'ВЕСТИ ОСТРОВА', date: '14 ноября 1994', head: ['ШТОРМ УНЁС ЛОДКУ', 'ПРОПАЛ СЫН СМОТРИТЕЛЯ'], cap: 'Алексей, 12 лет' },
  en: { name: 'ISLAND NEWS', date: 'November 14, 1994', head: ['STORM TAKES A BOAT', "KEEPER'S SON MISSING"], cap: 'Alexei, age 12' },
};
export function newspaper(g, t, o = {}) {
  const ctx = g.ctx, N = NEWS[g.lang];
  vgrad(ctx, [[0, '#2a2030'], [1, '#1a1420']]);
  ctx.save(); ctx.translate(540, 980); ctx.rotate(-.05);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-400, -560, 820, 1180);
  ctx.fillStyle = '#e6dcc6'; ctx.fillRect(-410, -580, 820, 1160);
  ctx.fillStyle = '#2a2428'; ctx.textAlign = 'center';
  ctx.font = '900 74px "DejaVu Serif", serif'; ctx.fillText(N.name, 0, -480);
  ctx.fillRect(-370, -455, 740, 6); ctx.font = '600 30px "DejaVu Serif", serif'; ctx.fillText(N.date, 0, -415); ctx.fillRect(-370, -395, 740, 3);
  ctx.font = '900 46px "DejaVu Sans", sans-serif'; ctx.fillText(N.head[0], 0, -320); ctx.fillText(N.head[1], 0, -258);
  // photo: father and boy by a boat
  ctx.save(); ctx.beginPath(); ctx.rect(-330, -200, 660, 520); ctx.clip();
  ctx.filter = 'sepia(.85) contrast(.9) brightness(1.05)';
  vgrad(ctx, [[0, '#9ab0c8'], [1, '#e0d0b0']], -330, -200, 660, 520, -200, 320);
  ctx.fillStyle = '#5a6a80'; ctx.fillRect(-330, 120, 660, 200);
  C.young.draw(ctx, -100, 330, 70, { look: .3, expr: 'smile', armR: [40, 40] }, LIGHT.top);
  C.boy.draw(ctx, 110, 330, 70, { look: -.3, expr: 'happy', armL: [60, 60] }, LIGHT.top);
  ctx.filter = 'none'; ctx.restore();
  ctx.strokeStyle = '#2a2428'; ctx.lineWidth = 4; ctx.strokeRect(-330, -200, 660, 520);
  ctx.fillStyle = '#2a2428'; ctx.font = 'italic 600 30px "DejaVu Serif", serif'; ctx.fillText(N.cap, 0, 370);
  ctx.fillStyle = '#9a9080'; for (let i = 0; i < 4; i++) ctx.fillRect(-370, 410 + i * 34, 740 - (i % 2) * 140, 12);
  ctx.restore();
  if (o.note != null && t > o.note) {
    const k = clamp((t - o.note) / .9), txt = g.lang === 'ru' ? '«Он не утонул»' : '"He didn\'t drown"';
    ctx.save(); ctx.translate(560, 1420); ctx.rotate(-.06); ctx.font = 'italic 700 64px "DejaVu Serif", serif'; ctx.textAlign = 'center';
    ctx.beginPath(); ctx.rect(-400, -80, 800 * k, 160); ctx.clip(); ctx.fillStyle = '#1e3a8a'; ctx.fillText(txt, 0, 20); ctx.restore();
  }
  if (o.circle) { const k = ease((t - o.circle) / .5); if (k > 0) { ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(650, 1110, 140, 170, 0, -1.6, -1.6 + k * 6.3); ctx.stroke(); } }
  glow(ctx, 540, 700, 900, '#ffcf90', .25);
}
export function lever(g, t, o = {}) {
  const ctx = g.ctx;
  vgrad(ctx, [[0, '#1a2034'], [1, '#10141f']]);
  // panel
  ctx.fillStyle = '#3a4256'; ctx.beginPath(); ctx.roundRect(260, 500, 560, 1000, 30); ctx.fill();
  ctx.fillStyle = '#2a3040'; ctx.beginPath(); ctx.roundRect(300, 540, 480, 920, 20); ctx.fill();
  for (const [x, c] of [[380, '#c0392b'], [700, '#3ac07a']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, 620, 26, 0, 7); ctx.fill(); }
  glow(ctx, 380, 620, 160, '#ff5040', .6);
  // lever slot and handle
  ctx.fillStyle = '#12151e'; ctx.fillRect(520, 760, 40, 520);
  const k = o.pull ? ease((t - o.pull) / .3) : 0, hy = 1180 - k * 380;
  ctx.fillStyle = '#9aa4b8'; ctx.fillRect(525, hy, 30, 1280 - hy);
  ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.roundRect(440, hy - 70, 200, 90, 40); ctx.fill();
  // the old hand on it (skin + yellow sleeve)
  ctx.fillStyle = '#e9b43a'; ctx.beginPath(); ctx.moveTo(1200, hy + 400); ctx.lineTo(1250, hy + 150); ctx.lineTo(640, hy - 60); ctx.lineTo(600, hy + 60); ctx.fill();
  ctx.fillStyle = '#e8b48e'; ctx.beginPath(); ctx.ellipse(560, hy - 25, 110, 70, -.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9906e'; for (let i = 0; i < 3; i++) { ctx.fillRect(470 + i * 50, hy - 60, 8, 50); }
  ctx.fillStyle = '#e8b48e'; ctx.beginPath(); ctx.ellipse(470, hy + 10, 40, 26, .5, 0, 7); ctx.fill();
  if (o.tremble) ctx.translate(Math.sin(t * 50) * 2, 0);
  glow(ctx, 540, 400, 700, '#8ab0ff', .25);
}

// ---------------------------------------------------------------- choice cards (end of every episode)
const ICON = {
  fire(ctx, s) { ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.moveTo(0, -40 * s); ctx.quadraticCurveTo(34 * s, 0, 22 * s, 26 * s); ctx.quadraticCurveTo(0, 46 * s, -22 * s, 26 * s); ctx.quadraticCurveTo(-34 * s, 0, 0, -40 * s); ctx.fill(); ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.ellipse(0, 16 * s, 11 * s, 18 * s, 0, 0, 7); ctx.fill(); },
  radio(ctx, s) { ctx.fillStyle = '#7cf0a8'; ctx.beginPath(); ctx.roundRect(-36 * s, -22 * s, 72 * s, 48 * s, 8 * s); ctx.fill(); ctx.fillStyle = '#1e2a24'; ctx.beginPath(); ctx.arc(-12 * s, 2 * s, 12 * s, 0, 7); ctx.fill(); ctx.fillRect(10 * s, -8 * s, 18 * s, 6 * s); ctx.strokeStyle = '#7cf0a8'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(20 * s, -22 * s); ctx.lineTo(34 * s, -44 * s); ctx.stroke(); },
  stop(ctx, s) { ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; ctx.lineTo(Math.cos(a) * 40 * s, Math.sin(a) * 40 * s); } ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-22 * s, -6 * s, 44 * s, 12 * s); },
  run(ctx, s) { ctx.strokeStyle = '#8ad0ff'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-26 * s, -8 * s); ctx.lineTo(22 * s, -8 * s); ctx.lineTo(8 * s, -24 * s); ctx.moveTo(22 * s, -8 * s); ctx.lineTo(8 * s, 8 * s); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-30 * s, 18 * s); ctx.lineTo(18 * s, 18 * s); ctx.stroke(); },
  heart(ctx, s) { ctx.fillStyle = '#ff5a6a'; ctx.beginPath(); ctx.moveTo(0, 34 * s); ctx.bezierCurveTo(-60 * s, -4 * s, -24 * s, -46 * s, 0, -16 * s); ctx.bezierCurveTo(24 * s, -46 * s, 60 * s, -4 * s, 0, 34 * s); ctx.fill(); },
  moon(ctx, s) { ctx.fillStyle = '#c8d4ff'; ctx.beginPath(); ctx.arc(0, 0, 34 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#1a2036'; ctx.beginPath(); ctx.arc(16 * s, -10 * s, 30 * s, 0, 7); ctx.fill(); },
};
export function choiceCards(ctx, t, A, B, tA, tB) {
  const W2 = 900;
  const card = (k, y, letter, text, icon, col) => {
    if (k <= 0) return;
    const x = 540 + (1 - k) * (letter === 'A' ? -900 : 900);
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = clamp(k * 1.5);
    ctx.fillStyle = 'rgba(12,12,22,.82)'; ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect(-W2 / 2, -95, W2, 190, 34); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-W2 / 2 + 95, 0, 58, 0, 7); ctx.fill();
    ctx.fillStyle = '#14141e'; ctx.font = '900 64px Montserrat, "DejaVu Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, -W2 / 2 + 95, 4);
    ctx.save(); ctx.translate(W2 / 2 - 90, 0); ICON[icon](ctx, 1.2); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '800 46px Montserrat, "DejaVu Sans", sans-serif';
    const lines = text.split('\n'); lines.forEach((l, i) => ctx.fillText(l, -W2 / 2 + 180, (i - (lines.length - 1) / 2) * 54 + 2));
    ctx.restore();
  };
  card(ease((t - tA) / .35), 1180, 'A', A.text, A.icon, '#ff9a3c');
  card(ease((t - tB) / .35), 1420, 'B', B.text, B.icon, '#6ab8ff');
}


function beach(ctx, t) {
  vgrad(ctx, [[0, '#8aa0c0'], [.6, '#d8c8c0'], [1, '#f0d8b8']], -1500, -1500, W + 3000, 3000, 0, 900);
  glow(ctx, 300, 700, 700, '#fff0d0', .5);
  sea(ctx, t, 850, '#6a88b0', '#4a6890', .6, 2);
  // sand
  ctx.fillStyle = '#c9b48e'; ctx.beginPath(); ctx.moveTo(-500, 1250); ctx.quadraticCurveTo(540, 1150 + Math.sin(t) * 6, 1600, 1250); ctx.lineTo(1600, 2500); ctx.lineTo(-500, 2500); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(-500, 1250); ctx.quadraticCurveTo(540, 1150 + Math.sin(t) * 6, 1600, 1250); ctx.lineTo(1600, 1275); ctx.quadraticCurveTo(540, 1185 + Math.sin(t) * 6, -500, 1275); ctx.fill();
  // the crate, half buried, no markings
  ctx.save(); ctx.translate(540, 1500); ctx.rotate(-.08);
  ctx.fillStyle = 'rgba(60,40,40,.25)'; ctx.beginPath(); ctx.ellipse(40, 120, 320, 50, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a5a3e'; ctx.fillRect(-240, -140, 480, 260); ctx.fillStyle = '#5e432e'; ctx.fillRect(60, -140, 180, 260);
  ctx.strokeStyle = '#4a3424'; ctx.lineWidth = 10; ctx.strokeRect(-240, -140, 480, 260); ctx.beginPath(); ctx.moveTo(-240, -10); ctx.lineTo(240, -10); ctx.stroke();
  ctx.fillStyle = '#8a6a4e'; ctx.fillRect(-300, -200, 420, 40); // lid lying open
  ctx.restore();
  // gulls
  ctx.strokeStyle = '#3a4050'; ctx.lineWidth = 6; for (let i = 0; i < 3; i++) { const x = (200 + i * 250 + t * 40) % 1200, y = 380 + i * 60 + Math.sin(t * 3 + i) * 10; ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.quadraticCurveTo(x - 15, y - 15 - Math.sin(t * 8 + i) * 8, x, y); ctx.quadraticCurveTo(x + 15, y - 15 - Math.sin(t * 8 + i) * 8, x + 30, y); ctx.stroke(); }
}

// a wall full of tally marks, a hand adding one more
export function tally(g, t, o = {}) {
  const ctx = g.ctx;
  vgrad(ctx, [[0, '#2a3048'], [1, '#1a2034']]);
  ctx.strokeStyle = 'rgba(230,225,210,.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let r = 0; r < 26; r++) for (let c = 0; c < 9; c++) {
    const x = 60 + c * 115 + (r % 2) * 20, y = 120 + r * 66;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * 16, y); ctx.lineTo(x + i * 16 + 3, y + 46); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 8, y + 36); ctx.lineTo(x + 64, y + 8); ctx.stroke();
  }
  glow(ctx, 760, 1150, 800, '#ffb860', .75);
  // the new mark being drawn
  const k = clamp((t - .6) / .8), mx = 720, my = 1080;
  ctx.strokeStyle = '#fff6e6'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 3, my + 60 * k); ctx.stroke();
  // hand with chalk (yellow sleeve)
  const hx = mx + 3, hy = my + 60 * k;
  ctx.fillStyle = '#e9b43a'; ctx.beginPath(); ctx.moveTo(1300, hy + 500); ctx.lineTo(1300, hy + 250); ctx.lineTo(hx + 60, hy - 10); ctx.lineTo(hx + 20, hy + 90); ctx.fill();
  ctx.fillStyle = '#e8b48e'; ctx.beginPath(); ctx.ellipse(hx + 40, hy + 30, 60, 44, -.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4f0e8'; ctx.fillRect(hx - 6, hy - 8, 14, 40);
}

// village street at night: the sergeant on the phone under a streetlamp, Marina watching from the corner
export function street(g, t, o = {}) {
  const ctx = g.ctx;
  vgrad(ctx, [[0, '#121a30'], [1, '#1e2844']]);
  // houses
  for (const [x, w, h, c] of [[-100, 380, 700, '#232c48'], [300, 360, 600, '#1e2640'], [680, 420, 760, '#262f4c']]) { ctx.fillStyle = c; ctx.fillRect(x, 1500 - h, w, h + 600); ctx.fillStyle = '#ffd27a'; ctx.fillRect(x + 60, 1500 - h + 120, 70, 90); glow(ctx, x + 95, 1500 - h + 165, 120, '#ffc060', .5); }
  ctx.fillStyle = '#2a2a38'; ctx.fillRect(-500, 1500, 2100, 800);
  // streetlamp
  ctx.fillStyle = '#14161e'; ctx.fillRect(640, 560, 18, 960); ctx.fillRect(560, 560, 100, 14);
  ctx.fillStyle = '#fff0c0'; ctx.fillRect(560, 574, 60, 20);
  S_cone(ctx, 590, 590, 60, 700, 950, '#ffd890', .25); glow(ctx, 590, 590, 400, '#ffc870', .8);
  const L = { dir: [-.3, -1], shadow: [.45, .45, .65], skin: [.62, .52, .6], d: .35 };
  C.sergeant.draw(ctx, 560, 1560, 140, { look: -.3, expr: 'focused', armR: [140, -150], armL: [20, 60 * Math.max(0, Math.sin(t * 2))], blink: blinkAt(t, 3) }, L);
  const h = C.sergeant.hand('R'); if (h) { ctx.fillStyle = '#20222c'; ctx.fillRect(h[0] - 14, h[1] - 50, 28, 70); ctx.fillStyle = '#7cf0a8'; ctx.fillRect(h[0] - 10, h[1] - 44, 20, 26); }
  // Marina peeking from behind the corner in the foreground
  ctx.fillStyle = '#10141f'; ctx.fillRect(-200, -200, 360, 2400);
  C.marina.draw(ctx, 210, 2500, 260, { look: .7, expr: 'worried', blink: blinkAt(t, 5), armL: [150, 20] }, LIGHT.dark);
  rain(ctx, t, .2, 70, -10, 4);
}
const S_cone = cone;

// the 1994 photo, close
export function photo(g, t) {
  const ctx = g.ctx;
  vgrad(ctx, [[0, '#2a2030'], [1, '#1a1420']]);
  ctx.save(); ctx.translate(540, 960); ctx.rotate(.04);
  ctx.fillStyle = '#efe6d2'; ctx.fillRect(-440, -560, 880, 1120);
  ctx.beginPath(); ctx.rect(-400, -520, 800, 960); ctx.clip();
  ctx.filter = 'sepia(.85) contrast(.9) brightness(1.05)';
  vgrad(ctx, [[0, '#9ab0c8'], [1, '#e0d0b0']], -400, -520, 800, 960, -520, 440);
  ctx.fillStyle = '#5a6a80'; ctx.fillRect(-400, 140, 800, 300);
  C.young.draw(ctx, -140, 440, 140, { look: .3, expr: 'happy', armR: [40, 40] }, LIGHT.top);
  C.boy.draw(ctx, 170, 440, 140, { look: -.3, expr: 'happy', armL: [60, 60] }, LIGHT.top);
  ctx.restore();
  glow(ctx, 540, 700, 900, '#ffcf90', .25);
}

// the pier at night: the sergeant signalling with a flashlight
export function pierNight(g, t) {
  const ctx = g.ctx;
  seaView(g, t, { mood: 'night', storm: true });
  ctx.fillStyle = '#2a2026'; ctx.fillRect(-400, 1500, 1300, 50); ctx.fillStyle = '#1e161c'; ctx.fillRect(-400, 1550, 1300, 800);
  for (const x of [-100, 300, 700]) { ctx.fillStyle = '#1e161c'; ctx.fillRect(x, 1400, 40, 200); }
  C.sergeant.draw(ctx, 520, 1520, 140, { look: .6, expr: 'focused', armR: [100, -10], blink: blinkAt(t, 7) }, LIGHT.dark);
  const h = C.sergeant.hand('R'), on = Math.sin(t * 7) > 0;
  if (h && on) { cone(ctx, h[0], h[1], 10, 260, 900, '#eaf2ff', .3, -Math.PI / 2 - .25); glow(ctx, h[0], h[1], 120, '#eaf2ff', 1); }
  boat(ctx, t, 1050, 1250, .55, { crates: true });
}

// final choice: the hero in the dark, two cards slide in on the option words
export function choice(g, t, o = {}) {
  const ctx = g.ctx;
  if (o.bg === 'corridor') corridorBg(ctx, t, 1); else { vgrad(ctx, [[0, '#121a2e'], [1, '#0c111e']]); }
  const L = o.bg === 'corridor' ? LIGHT.back : LIGHT.warmR;
  C[o.c].draw(ctx, 540, 2300, 250, { look: 0, expr: o.expr, blink: blinkAt(t, 2), armR: [30, 60] }, L);
  if (o.bg !== 'corridor') lantern(ctx, C[o.c].hand('R'), 1.5, t);
  ctx.fillStyle = 'rgba(8,8,18,.45)'; ctx.fillRect(-500, -500, W + 1000, H + 1000);
  const A = { text: o.A[g.lang], icon: o.A.icon }, B = { text: o.B[g.lang], icon: o.B.icon };
  choiceCards(ctx, t, A, B, g.markIn('optA') ?? 1, g.markIn('optB') ?? 2);
}

export { LIGHT, boat, corridorBg, rain, sea, vgrad, cone, dust, clouds, rock };
