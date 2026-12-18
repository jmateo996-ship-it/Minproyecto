// Graba el reel vertical (1080×1920, 30 fps) con el motor real del juego y lo pasa a ffmpeg.
//   node marketing/reel/capture.mjs                → out/video.mp4 (sin audio)
//   node marketing/reel/capture.mjs --stills 1,7,19 → out/still_<t>.jpg para revisar
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { spawn } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '../..');
const TL = JSON.parse(fs.readFileSync(path.join(here, 'timeline.json'), 'utf8'));
const outDir = path.join(here, 'out'); fs.mkdirSync(outDir, { recursive: true });
const si = process.argv.indexOf('--stills'); const stills = si > 0 ? process.argv[si + 1].split(',').map(Number) : null;

const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1080, height: 810 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
await page.addScriptTag({ path: path.join(here, 'reel_page.js') });
await page.evaluate(() => document.fonts.load('900 80px Inter'));
console.log('motor', await page.evaluate(() => R.init()));

let ff = null;
if (!stills) {
  ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(TL.fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(TL.fps), path.join(outDir, 'video.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
}
const write = buf => new Promise(res => ff.stdin.write(buf) ? res() : ff.stdin.once('drain', res));

const total = Math.round(TL.duration * TL.fps); let f = 0;
for (const shot of TL.shots) {
  const f1 = Math.round(shot.t1 * TL.fps);
  const want = stills ? stills.filter(t => t >= shot.t0 && t < shot.t1) : null;
  if (stills && !want.length) { f = f1; continue; }
  const info = await page.evaluate(s => R.setup(s), shot);
  console.log(shot.id.padEnd(9), shot.t0.toFixed(1) + 's', JSON.stringify(info));
  for (; f < f1 && f < total; f++) {
    const t = f / TL.fps, lt = t - shot.t0;
    const url = await page.evaluate(([t, lt]) => R.frame(t, lt), [t, lt]);
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (stills) { const hit = want.find(w => Math.abs(w - t) < 0.5 / TL.fps); if (hit !== undefined) fs.writeFileSync(path.join(outDir, 'still_' + hit + '.jpg'), buf); }
    else await write(buf);
  }
  const after = await page.evaluate(() => ({ boss: !!(G.game.boss && G.game.boss.alive), room: G.game.room && G.game.room.id, st: G.game.state }));
  if (shot.scene === 'boss' && !after.boss) console.log('  ⚠ el jefe no sigue vivo al final de la toma');
}
if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); }
console.log(errs.length ? 'ERRORES JS:\n' + errs.slice(0, 5).join('\n') : 'sin errores JS');
await b.close();
