// Verifica que todos los niveles tengan solución y muestra el número mínimo de acciones.
import { parseLevel, solve } from '../www/js/engine.js';
import { CHAPTERS } from '../www/js/levels.js';

const fmt = (a) => a.type === 'rotate' ? `R(${a.r},${a.c})` : a.type === 'swap' ? `S(${a.a}|${a.b})` : a.type === 'gravity' ? `G:${a.dir}` : a.type === 'persp' ? 'P' : 'T';
let bad = 0;
const only = process.argv[2];
for (const ch of CHAPTERS) for (const lv of ch.levels) {
  if (only && lv.id !== only) continue;
  const sol = solve(parseLevel(lv), lv.rules, 2000000);
  if (!sol || sol.length === 0) bad++;
  console.log(`${lv.id.padEnd(5)} ${lv.name.padEnd(26)} par=${sol ? sol.length : 'SIN SOLUCIÓN'}  ${sol && only ? sol.map(fmt).join(' ') : ''}`);
}
process.exit(bad ? 1 : 0);
