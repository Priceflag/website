// Renders experiments/film/film.html to uploads/film/ frame by frame.
//   node experiments/film/render.mjs            full film
//   node experiments/film/render.mjs --stills   one still per shot, to check the look
// Needs Playwright and ffmpeg on the machine. Serve the repo root on :8123 first
// (python3 -m http.server 8123).
import { createRequire } from 'module';
import { spawn } from 'child_process';
import { mkdirSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const FPS = 30, SECS = 40, OUT = 'uploads/film';
const stills = process.argv.includes('--stills');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto('http://localhost:8123/experiments/film/film.html');
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(1200);
if (stills) {
  const dir = process.argv[process.argv.indexOf('--stills') + 1] || '.';
  mkdirSync(dir, { recursive: true });
  for (const t of [2.5, 7.5, 11.0, 14.5, 19, 21.5, 25.5, 30, 33, 36, 39]) { await p.evaluate(t => window.renderFilm(t), t); await p.screenshot({ path: `${dir}/f-${String(t).padStart(4, '0')}.png` }); }
} else {
  mkdirSync(OUT, { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${OUT}/priceflag-film.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < FPS * SECS; f++) {
    await p.evaluate(t => window.renderFilm(t), f / FPS);
    ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 95 }));
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await p.evaluate(() => window.renderFilm(2.6));
  await p.screenshot({ path: `${OUT}/poster.png` });
}
await b.close();
