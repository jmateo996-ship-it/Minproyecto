// Ningún enemigo de suelo se queda parado o atrapado (solo, tras golpes o persiguiendo) ni aparece dentro de la roca. node tests/enemigos.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), b = await chromium.launch(), page = await b.newPage(); let bad = 0; const errs = []; page.on('pageerror', e => errs.push(e.message));
const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
const out = await page.evaluate(() => {
  const g = G.game, P = G.Phys, T = G.TILE, res = { n: 0, solos: [], golpes: [], persecucion: [], roca: [], fuera: [], moves: 0 };
  let moves = 0; const mv = P.move; P.move = function (...a) { moves++; return mv.apply(P, a); };
  g.newGame(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.menu = null; g.dialog = null; g.state = 'menu';
  let sd = 7; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const ghost = (x, y) => ({ x, y, w: 16, h: 40, vx: 0, center() { return { x: this.x + 8, y: this.y + 20 }; }, hurt() { return false; } });
  for (const mode of ['solos', 'golpes', 'persecucion']) for (const def of G.world.list) {
    if (def.o.safe || def.o.boss || def.o.mini) continue; g.loadRoom(def.id); const room = g.room, H = room.gen.H * T;
    for (const e of g.enemies) {
      if (e.c.fly) { if (mode === 'solos' && !e.c.noclip && P.solid(room, Math.floor((e.x + e.w / 2) / T), Math.floor((e.y + e.h / 2) / T))) res.roca.push(def.id + ' ' + e.type); continue; }
      if (mode === 'solos') res.n++; e.hp = e.maxHp = 1e9; let mn = 1e9, mx = -1e9; const far = ghost(-9999, -9999), near = ghost(e.x, e.y - 20), hx = e.x;
      for (let i = 0; i < 60 * 30; i++) {
        if (mode === 'golpes' && i < 600 && i % 40 === 0) e.takeHit(1, i < 300 ? 1 : -1, { x: e.x, y: e.y, center: () => ({ x: e.x - e.face * 50, y: e.y }) });
        let p = far; if (mode === 'persecucion' && i < 900) { p = near; p.x = hx + Math.sin(i / 90) * 200; } // va y viene alrededor y luego se marcha
        moves = 0; e.update(1 / 60, room, p); res.moves = Math.max(res.moves, moves); g.shots = [];
        if (i > 1000) { mn = Math.min(mn, e.x); mx = Math.max(mx, e.x); }
      }
      const id = def.id + ' ' + e.type + ' ' + Math.round(mx - mn); if (mx - mn < 40) res[mode].push(id); if (e.y > H || e.x < -T || e.x > room.gen.W * T) res.fuera.push(id);
    }
  }
  return res;
});
chk(`hay enemigos (${out.n} de suelo)`, out.n > 120); chk('solos: todos patrullan', !out.solos.length, out.solos); chk('tras golpes: ninguno queda atrapado', !out.golpes.length, out.golpes);
chk('tras perseguir: ninguno queda atrapado', !out.persecucion.length, out.persecucion); chk('ninguno aparece dentro de la roca', !out.roca.length, out.roca); chk('ninguno sale de la sala', !out.fuera.length, out.fuera);
chk('buscar salida reparte el trabajo (un salto por fotograma)', out.moves <= 82, out.moves); chk('sin errores JS', !errs.length, errs);
await b.close(); process.exit(bad ? 1 : 0);
