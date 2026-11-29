// flat/render.mjs — capture a flat-style page frame by frame (the page exports window.render(t) and window.__meta).
//   node flat/render.mjs <page.html> --still=1.5 --out=file.png
//   node flat/render.mjs <page.html> --out=file.mp4 [--from --to --crf]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs'; import { spawn } from 'node:child_process';
import { startServer } from '../serve.mjs';
import { findChrome } from '../chrome.mjs';

const pageName = process.argv[2];
const args = Object.fromEntries(process.argv.slice(3).map(a => a.replace(/^--/, '').split(/=(.*)/s)).map(([k, v]) => [k, v ?? '1']));
const { server, port } = await startServer();
const browser = await puppeteer.launch({ executablePath: findChrome(), headless: 'new', protocolTimeout: 0, args: ['--hide-scrollbars', '--force-device-scale-factor=1', '--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${port}/engine/flat/${pageName}${args.q ? '?' + args.q : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready, { timeout: 60000 });
const meta = await page.evaluate(() => window.__meta);
if (args.meta) { fs.writeFileSync(args.meta, JSON.stringify(meta)); console.log('meta ->', args.meta); await browser.close(); server.close(); process.exit(0); }
const grab = async t => {
  const url = await page.evaluate(t => { window.render(t); return document.getElementById('out').toDataURL('image/png'); }, t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};
if (args.still !== undefined) {
  for (const [i, t] of args.still.split(',').map(Number).entries()) {
    const f = args.still.includes(',') ? args.out.replace(/\.png$/, `_${i}.png`) : args.out;
    fs.writeFileSync(f, await grab(t)); console.log('->', f);
  }
} else {
  const FPS = meta.FPS, from = +(args.from || 0), to = +(args.to || meta.DUR), N = Math.round((to - from) * FPS);
  const audio = args.audio ? ['-i', args.audio, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : [];
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', ...audio,
    '-c:v', 'libx264', '-preset', args.preset || 'medium', '-crf', String(args.crf || 18), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', args.out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    const buf = await grab(from + i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 24 === 0) process.stdout.write(`frame ${i}/${N}\r`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log('\n->', args.out);
}
await browser.close(); server.close();
