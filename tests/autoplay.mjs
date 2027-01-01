// El modo prueba debe terminar el juego solo. node tests/autoplay.mjs [minutosDeJuegoMax]
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const maxMin = +(process.argv[2] || 120);
const b = await chromium.launch(); const page = await b.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message + '\n' + e.stack));
await page.goto('file://' + path.join(root, 'tests/build/prueba.html')); await page.waitForFunction(() => window.G && G.__ready);
const before = await page.evaluate(() => localStorage.getItem('ecodesal_v1'));
await page.evaluate(() => G.Auto.start());
let simT = 0, lastLog = -1, res;
while (simT < maxMin * 60) {
  res = await page.evaluate(() => {
    const g = G.game; for (let i = 0; i < 60 * 20; i++) { if (!G.Auto.on) break; g.update(1 / 60); }
    const s = g.save || {}; const bosses = G.world.list.filter(r => (r.o.boss || r.o.mini) && s.flags && s.flags['b:' + r.id]).map(r => r.id);
    return { on: G.Auto.on, state: g.state, room: g.room && g.room.id, goal: G.Auto.goal && G.Auto.goal.id, bosses, echoes: Object.keys(s.echoes || {}).length, ab: Object.keys(s.ab || {}), st: G.Auto.stats, end: g.endKind };
  });
  simT += 20;
  await page.waitForTimeout(30); // deja correr los setTimeout del juego
  const m = Math.floor(simT / 60);
  if (m !== lastLog && m % 2 === 0) { lastLog = m; console.log(m + 'min', res.state, res.room, '→', res.goal, 'jefes', res.bosses.length + '/12', 'ecos', res.echoes, 'planeos', res.st.glides, 'salas', res.st.rooms); }
  if (!res.on || res.state === 'credits' || res.state === 'ending') break;
}
const after = await page.evaluate(() => localStorage.getItem('ecodesal_v1'));
console.log('FINAL', JSON.stringify(res), 'tiempo simulado', (simT / 60).toFixed(1) + ' min');
console.log('partida guardada intacta:', before === after);
console.log(errs.length ? 'ERRORES:\n' + errs.slice(0, 5).join('\n') : 'sin errores JS');
await b.close(); process.exit(res.end && before === after && !errs.length ? 0 : 1);
