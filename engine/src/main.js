// main.js — loads a story, exposes window.render(t) for frame-exact capture (no Remotion, no realtime clock).
// URL: /engine/index.html?story=is-odasi[&scale=0.5][&nocap=1]
import * as THREE from 'three';
import { Post } from './post.js';
import { groupWords, drawCaption } from './captions.js';

const q = new URLSearchParams(location.search);
const STORY = q.get('story') || 'is-odasi';
const SCALE = parseFloat(q.get('scale') || '1');
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);

const glc = document.getElementById('gl'), out = document.getElementById('out');
glc.width = W; glc.height = H; out.width = W; out.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;        // post.js refreshes the shadow maps once per frame, in the world pass
const g = out.getContext('2d');
const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;

const base = `/stories/${STORY}/`;
const story = await import(base + 'story.js');
const words = await (await fetch(base + (story.WORDS || 'voice/words.json'))).json();
const env = await (await fetch(base + (story.ENV || 'voice/env.json'))).json().catch(() => []);
const groups = groupWords(words.words, story.CAPTION?.single);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, W / H, .1, 400);
const ctx = { THREE, scene, cam, renderer, W, H, words: words.words, env, fps: story.FPS || 30 };
await story.setup(ctx);
const post = new Post(renderer, W, H);

function one(t) {
  const look = story.frame(t, ctx) || {};
  post.render(scene, cam, look);
  return look;
}
window.render = (t) => {
  const look = story.frame(t, ctx) || {};
  const n = look.blur ? Math.max(2, Math.round(look.blur)) : 1;
  if (n === 1) { post.render(scene, cam, look); g.globalAlpha = 1; g.drawImage(glc, 0, 0); }
  else {
    // motion blur: average sub-frames across the shutter (180°)
    for (let k = 0; k < n; k++) {
      const tk = t + ((k + .5) / n - .5) * (.5 / ctx.fps);
      one(tk); g.globalAlpha = 1 / (k + 1); g.drawImage(glc, 0, 0);
    }
    g.globalAlpha = 1;
  }
  if (look.frame) {                    // look.frame = aspect (e.g. .75): a 3:4 picture in the middle, a blurred copy of it fills the bands
    const ch = Math.min(H, W / look.frame), y0 = (H - ch) / 2;
    tmp.getContext('2d').drawImage(out, 0, 0);
    g.filter = `blur(${Math.round(W * .03)}px) brightness(.8)`; g.drawImage(tmp, 0, y0, W, ch, -W * .15, -H * .05, W * 1.3, H * 1.1);
    g.filter = 'none'; g.drawImage(tmp, 0, y0, W, ch, 0, y0, W, ch);
  }
  if (!q.has('nocap') && look.captions !== false) drawCaption(g, groups, t, W, H, story.CAPTION);
  if (story.overlay) story.overlay(g, t, ctx);
};
window.__meta = { DUR: story.DUR, FPS: story.FPS || 30, NAME: story.NAME || STORY, W, H, CUES: story.CUES || [] };
window.__ready = true;
if (!q.has('capture')) { const t0 = performance.now(); const loop = () => { window.render(((performance.now() - t0) / 1000) % story.DUR); requestAnimationFrame(loop); }; loop(); }
