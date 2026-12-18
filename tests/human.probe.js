// Sonda "humana": bot con tiempo de reacción (~250 ms) y error de puntería realista.
// Objetivo de diseño: ~75 % en Cantera, ~55 % a mitad de carrera, ~40-45 % en Primera.
// Ejecutar: node tests/human.probe.js
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('file://' + path.join(__dirname, '..', 'www', 'index.html'));
  const out = await page.evaluate(() => {
    const cv = document.getElementById('povc');
    document.getElementById('pov').classList.add('on');
    const R = cv.getBoundingClientRect(), W = R.width, H = R.height, F = Math.min(W * 1.35, H * 0.75), DT = 1 / 60;
    const rnd = FC.U.makeRng(1234);
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 0.5;
    const REACT = () => 0.22 + rnd() * 0.12;

    function run(mode, skill, diff, N, bot) {
      FC.POV.start(cv, { mode, attempts: 9999, skill, diff, no3d: true, kit: { c1: '#f00', c2: '#fff' }, opp: { c1: '#00f', c2: '#fff' } }, () => {});
      FC.POV.stop();
      const d = FC.POV._debug(); let ok = 0, n = 0;
      if (mode === 'dribble') { d.cfg.attempts = N; d.game.reset(0); }
      d.setJoy(0, 0);
      for (let i = 0; i < N; i++) {
        const g = d.game, before = d.result.list.length;
        if (mode !== 'dribble') g.reset(i);
        const ctx = { t: 0, queue: [] };
        bot.start && bot.start(g, ctx, i);
        for (let s = 0; s < 1200 && d.result.list.length === before; s++) {
          ctx.t += DT;
          bot.tick && bot.tick(g, ctx, d);
          ctx.queue = ctx.queue.filter(q => { if (ctx.t >= q.at) { q.fn(); return false; } return true; });
          g.update(DT);
        }
        if (d.result.list.length > before) { n++; if (d.result.list[before]) ok++; }
      }
      return Math.round(ok / Math.max(1, n) * 100);
    }
    // Tiro: apunta a una esquina con error humano de ±0.7 m
    const shotBot = { start(g, c, i) {
      const tx = (i % 2 ? 1 : -1) * 2.6 + gauss() * 0.7, ty = (i % 3 ? 0.6 : 1.6) + gauss() * 0.35;
      const dz = g.goalZ - g.ball.z, lift = (ty + 0.25) / 2.7, dy = -lift * H * 0.5;
      const curve = g.wall && g.wall.length ? (g.wall[0].x > g.ball.x ? 0.12 : -0.12) * (rnd() < 0.6 ? 1 : 0) : 0;
      c.queue.push({ at: 0.4, fn: () => g.onSwipe({ dx: (tx - g.ball.x) / (dz * 0.55) * -dy, dy, len: -dy, speed: 0.9 + rnd() * 0.8, curve }) });
    } };
    // Pase: estima el adelanto con ±25 % de error
    const passBot = { start(g, c) {
      c.queue.push({ at: 0.5 + rnd() * 0.5, fn: () => {
        const m = g.mate, t = 1.1 * (1 + gauss() * 0.25), x = m.x + m.vx * t, z = m.z + m.vz * t;
        const dist = Math.hypot(x, z), ang = Math.atan2(x, z) + gauss() * 0.04, len = dist / 32 * H * 0.55;
        g.onSwipe({ dx: Math.sin(ang) * len, dy: -Math.cos(ang) * len, len, speed: 0.8 + rnd() * 0.6, curve: 0 });
      } });
    } };
    // Entrada (joystick): sigue el balón con retraso de reacción; entra al ver el recorte (a veces pica en el amago)
    const tackleBot = { start(g, c) { c.hist = []; c.pressed = false; c.bite = rnd() < 0.25; },
      tick(g, c, d) {
        c.hist.push({ t: c.t, x: g.ball.x });
        const lag = c.hist.find(h => h.t >= c.t - 0.25) || c.hist[0];
        d.setJoy(Math.max(-1, Math.min(1, (lag.x + gauss() * 0.15 - g.px) * 1.6)), 0);
        const a = g.att, dist = a.z - g.pz;
        if (c.pressed || g.phase !== 'duel') return;
        if ((a.st === 'cut' || (c.bite && a.st === 'tell')) && dist < 4.5) { c.pressed = true; c.queue.push({ at: c.t + REACT(), fn: () => d.press('tackle') }); }
        else if (dist < 1.4) { c.pressed = true; d.press('tackle'); }
      } };
    // Paradas: tras ver el disparo, extrapola el destino con error y se tira tras la reacción
    const saveBot = { start(g, c) { c.done = false; },
      tick(g, c) {
        if (!c.done && g.phase === 'fly' && g.ball.z < g.shooter.z - 3) {
          c.done = true; const tx = g.tg.x + gauss() * 0.9, ty = g.tg.y + gauss() * 0.45;
          c.queue.push({ at: c.t + REACT(), fn: () => g.onSwipe({ dx: tx / 9 * W, dy: -((ty - 0.4) / 5) * H, len: 100, speed: 1 }) });
        }
      } };
    // Regate (joystick): se abre hacia el lado libre y pulsa REGATE al ver la señal de entrada (con reacción humana)
    const dribBot = { start(g, c) { c.seen = {}; c.steer = 0; c.next = 0; },
      tick(g, c, d) {
        const df = g.active();
        if (c.t >= c.next) { // decide la dirección cada ~reacción
          c.next = c.t + REACT();
          if (!df || df.z - g.ball.z > 11) c.steer = -g.x * 0.3;
          else { const side = Math.sign(g.ball.x - df.x) || (rnd() < 0.5 ? -1 : 1); c.steer = Math.max(-1, Math.min(1, (df.x + side * 2.2 - g.x) * 0.8 + gauss() * 0.2)); }
        }
        d.setJoy(c.steer, 0);
        if (df && df.st === 'wind' && !c.seen[g.defs.indexOf(df)]) {
          c.seen[g.defs.indexOf(df)] = true;
          if (rnd() < 0.9) c.queue.push({ at: c.t + REACT() + Math.abs(gauss()) * 0.06, fn: () => d.press('skill') });
        }
      } };
    const res = {};
    for (const [label, skill, diff] of [['Cantera', 0.42, 0.15], ['Filial', 0.5, 0.32], ['Segunda', 0.58, 0.5], ['Primera', 0.68, 0.68]]) {
      res[label] = {
        shot: run('shot', skill, diff, 300, shotBot), freekick: run('freekick', skill, diff, 300, shotBot),
        penalty: run('penalty', skill, diff, 300, shotBot), pass: run('pass', skill, diff, 300, passBot),
        tackle: run('tackle', skill, diff, 300, tackleBot), save: run('save', skill, diff, 300, saveBot),
        dribble: run('dribble', skill, diff, 300, dribBot)
      };
    }
    return res;
  });
  console.table(out);
  await browser.close();
})();
