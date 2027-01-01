// Jugador aleatorio por todas las salas: busca errores, valores rotos, atascos y capas estiradas. node tests/azar.mjs [segundos por sala]
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), SEC = +(process.argv[2] || 40), SEED = +(process.argv[3] || 0), b = await chromium.launch(); let bad = 0;
const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i).slice(0, 900)); };
const parts = await Promise.all([0, 1, 2].map(async part => {
  const page = await b.newPage({ viewport: { width: 844, height: 390 } }), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
  const r = await page.evaluate(([part, SEC, SEED]) => {
    const g = G.game, I = G.Input, P = G.Phys, T = 32, ctx = G.canvas.getContext('2d'), bad = {}, add = (k, v) => { (bad[k] = bad[k] || []).length < 6 && bad[k].push(v); };
    let sd = 99 + part * 7 + SEED * 1000; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const R = Math.random;
    g.newGame(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.menu = g.dialog = null; g.state = 'play'; g.writeSave = () => { }; I.pollPad = () => { }; G.Audio.sfx = () => { };
    const ids = G.world.list.map(r => r.id).filter((_, i) => i % 3 === part); let maxCape = 0, visits = 0, shots = 0;
    for (const full of [0, 1]) for (const id of ids) {
      g.save.ab = full ? { dash: 1, djump: 1, slam: 1, hook: 1, deep: 1, key: 1 } : { dash: 1 }; for (const r of G.world.list) if (r.o.boss || r.o.mini) { if (full) g.save.flags['b:' + r.id] = 1; else delete g.save.flags['b:' + r.id]; }
      if (full && g.save.clap !== undefined) g.save.clap = R() < 0.5 ? 'pesado' : 'cantor';
      const def = G.world.rooms[id]; g.timers = []; g.dialog = null; g.cutscene = false; g.loadRoom(id); const st = def.gen.stand[Math.floor(R() * def.gen.stand.length)]; g.player.place(st.x * T + 8, st.y * T - 41); g.player.vx = g.player.vy = 0; g.player.dead = false; g.player.hp = g.save.maxHp; g.state = 'play';
      let hold = {}, still = 0, px = 0, py = 0, prev = g.room.id;
      for (let i = 0; i < SEC * 60; i++) {
        if (i % 14 === 0) { hold = {}; const d = R(); if (d < 0.42) hold.right = 1; else if (d < 0.84) hold.left = 1; for (const [a, k] of [['jump', 0.5], ['attack', 0.4], ['dash', 0.25], ['parry', 0.2], ['down', 0.15], ['up', 0.1], ['hook', 0.15], ['echo', 0.08], ['heal', 0.05]]) if (R() < k) hold[a] = 1; }
        if (i % 14 === 9) { delete hold.jump; delete hold.attack; }
        I.keys = Object.assign({}, hold); if (g.state === 'dialog' && i % 6 === 0) I.keys.ok = 1; if (g.state === 'menu') { g.menu = null; g.state = 'play'; } if (g.state === 'ending' || g.state === 'credits') break;
        try { g.update(1 / 60); if (i % 90 === 0) g.render(ctx); } catch (e) { add('excepción', g.room.id + ' ' + e.stack.slice(0, 200)); break; }
        const p = g.player, W = g.room.gen.W * T, H = g.room.gen.H * T; p.res = Math.max(p.res, 40); if (p.hp < 3 && g.state === 'play') p.hp = g.save.maxHp;
        if (g.room.id !== prev) { visits++; prev = g.room.id; still = 0; if (!g.fade) add('cambio de sala sin fundido', prev); }
        for (const v of [p.x, p.y, p.vx, p.vy, g.cam.x, g.cam.y, p.res, p.hp]) if (!Number.isFinite(v)) { add('valor roto', g.room.id); break; }
        if (g.state !== 'play') continue;
        const c = Math.max(...[...p.cape, ...p.scarf].map(q => Math.hypot(q.x - p.x - 8, q.y - p.y - 16))); maxCape = Math.max(maxCape, c); if (c > 110) add('capa estirada', g.room.id + ' ' + Math.round(c));
        if (P.solid(g.room, Math.floor((p.x + 8) / T), Math.floor((p.y + 20) / T)) && !p.hook && !p.hang) add('jugadora dentro de la roca', g.room.id + ' ' + Math.round(p.x) + ',' + Math.round(p.y));
        if (p.x < -40 || p.x > W + 40 || p.y > H + 60 || p.y < -90) add('jugadora fuera de la sala', g.room.id + ' ' + Math.round(p.x) + ',' + Math.round(p.y));
        still = Math.hypot(p.x - px, p.y - py) < 0.5 ? still + 1 : 0; px = p.x; py = p.y; if (still === 900) add('quieta 15 s', g.room.id + ' ' + Math.round(p.x) + ',' + Math.round(p.y));
        if (g.shots.length > 80 || g.pickups.length > 200) add('se acumulan objetos', g.room.id);
        for (const e of g.enemies) if (!Number.isFinite(e.x + e.y) || e.y > H + 40 || e.y < -260) add('enemigo fuera', g.room.id + ' ' + e.type + ' ' + Math.round(e.x) + ',' + Math.round(e.y));
        const bo = g.boss; if (bo && bo.alive && (!Number.isFinite(bo.x + bo.y) || bo.y > H + 80 || bo.x < -60 || bo.x > W + 60)) add('jefe fuera', bo.kind + ' ' + Math.round(bo.x) + ',' + Math.round(bo.y));
      }
    }
    return { bad, maxCape: Math.round(maxCape), visits };
  }, [part, SEC, SEED]);
  await page.close(); return { ...r, errs };
}));
const all = {}; for (const p of parts) for (const k in p.bad) (all[k] = all[k] || []).push(...p.bad[k]);
chk(`${parts.reduce((a, p) => a + p.visits, 0)} cambios de sala`, parts.reduce((a, p) => a + p.visits, 0) > 100);
for (const k of ['excepción', 'valor roto', 'capa estirada', 'jugadora dentro de la roca', 'jugadora fuera de la sala', 'quieta 15 s', 'se acumulan objetos', 'enemigo fuera', 'jefe fuera', 'cambio de sala sin fundido']) chk('sin ' + k, !all[k], all[k]);
chk('capa siempre corta (máx ' + Math.max(...parts.map(p => p.maxCape)) + ')', Math.max(...parts.map(p => p.maxCape)) < 110); chk('sin errores JS', !parts.some(p => p.errs.length), parts.flatMap(p => p.errs).slice(0, 3));
await b.close(); process.exit(bad ? 1 : 0);
