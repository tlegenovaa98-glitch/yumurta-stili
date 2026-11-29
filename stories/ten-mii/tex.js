// tex.js — procedural surface textures in the reference's "game-render" manner:
// real-looking materials (grainy asphalt, grass blades, concrete slabs, clapboard siding, shingles, planks) on simple blocks.
import * as THREE from 'three';

const cache = {};
function make(key, w, h, draw, rx = 1, ry = 1) {
  if (!cache[key]) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; cache[key] = t;
  }
  const t = cache[key].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const speckle = (g, w, h, n, amt, s = 2) => { for (let i = 0; i < n; i++) { const v = (rnd() - .5) * amt; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const blotch = (g, w, h, n, col, r0, r1) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * (r1 - r0); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } };

export const T = {
  asphalt: (rx, ry) => make('asphalt', 512, 512, (g, w, h) => { g.fillStyle = '#353946'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 30, 'rgba(10,12,20,.18)', 30, 90); blotch(g, w, h, 20, 'rgba(120,125,140,.08)', 20, 70); speckle(g, w, h, 26000, .22, 2); speckle(g, w, h, 3000, .3, 3); }, rx, ry),
  grass: (rx, ry) => make('grass', 512, 512, (g, w, h) => { g.fillStyle = '#4c6a33'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 40, 'rgba(30,50,15,.25)', 30, 100); blotch(g, w, h, 30, 'rgba(140,160,70,.12)', 30, 80);
    for (let i = 0; i < 22000; i++) { const x = rnd() * w, y = rnd() * h, l = 3 + rnd() * 6, a = -Math.PI / 2 + (rnd() - .5) * .9;
      const k = rnd(); g.strokeStyle = k < .33 ? 'rgba(110,150,60,.55)' : k < .66 ? 'rgba(45,75,25,.55)' : 'rgba(150,170,90,.35)';
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }, rx, ry),
  concrete: (rx, ry) => make('concrete', 512, 512, (g, w, h) => { g.fillStyle = '#9a9994'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 25, 'rgba(70,70,75,.10)', 30, 110); speckle(g, w, h, 18000, .14, 2);
    g.fillStyle = 'rgba(60,60,68,.55)'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 4, w, 2); }, rx, ry),
  siding: (base, rx, ry) => make('siding' + base, 512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = 12, bh = h / n;
    for (let i = 0; i < n; i++) { const y = i * bh; const gr = g.createLinearGradient(0, y, 0, y + bh);
      gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(.75, 'rgba(0,0,0,0)'); gr.addColorStop(.86, 'rgba(0,0,0,.12)'); gr.addColorStop(.9, 'rgba(0,0,0,.38)'); gr.addColorStop(1, 'rgba(255,255,255,.06)');
      g.fillStyle = gr; g.fillRect(0, y, w, bh); }
    speckle(g, w, h, 6000, .05, 2); }, rx, ry),
  shingles: (rx, ry) => make('shingles', 512, 512, (g, w, h) => { g.fillStyle = '#454b62'; g.fillRect(0, 0, w, h);
    const rows = 16, rh = h / rows, tw = w / 8;
    for (let r = 0; r < rows; r++) for (let i = -1; i < 9; i++) { const x = i * tw + (r % 2) * tw / 2, y = r * rh;
      g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * .07})`; g.fillRect(x + 1, y + 1, tw - 2, rh - 2);
      g.fillStyle = 'rgba(15,15,25,.45)'; g.fillRect(x, y + rh - 3, tw, 3); g.fillRect(x, y, 2, rh); }
    speckle(g, w, h, 12000, .16, 2); blotch(g, w, h, 12, 'rgba(10,10,20,.2)', 40, 120); }, rx, ry),
  planks: (base, rx, ry) => make('planks' + base, 512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    const n = 6, pw = w / n;
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * .08})`; g.fillRect(i * pw, 0, pw, h);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(0,0,0,${.04 + rnd() * .06})`; g.lineWidth = 1; const x = i * pw + rnd() * pw; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 4, h * .3, x - 4, h * .6, x + 2, h); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(i * pw, 0, 3, h); }
    for (let i = 0; i < n; i++) { const y = rnd() * h; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * pw, y, pw, 3); } }, rx, ry),
  // foliage: soft lumpy leaf clusters (smooth puffy pines / trimmed bushes of the reference)
  leaves: (rx, ry, base = '#3a6b3a') => make('leaves' + base, 512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 16; const gr = g.createRadialGradient(x, y - r * .3, 0, x, y, r);
      gr.addColorStop(0, `rgba(170,210,120,${.10 + rnd() * .12})`); gr.addColorStop(.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,20,0,.12)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    speckle(g, w, h, 8000, .1, 2); }, rx, ry),
  // fabric: flat colour with weave grain, slightly darker toward the seams
  fabric: (draw, key) => make('fab' + key, 256, 256, (g, w, h) => { draw(g, w, h); speckle(g, w, h, 5000, .07, 1);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }),
};
