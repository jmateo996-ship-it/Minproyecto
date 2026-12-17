// Sonda de equilibrio: tasa de acierto de cada minijuego con gestos sintéticos "bien apuntados".
// Ejecutar: node tests/balance.probe.js
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('file://' + path.join(__dirname, '..', 'www', 'index.html'));
  const out = await page.evaluate(() => {
    const cv = document.getElementById('povc');
    document.getElementById('pov').classList.add('on');
    const H = cv.getBoundingClientRect().height, W = cv.getBoundingClientRect().width;
    function run(mode, skill, diff, N, act) {
      FC.POV.start(cv, { mode, attempts: 999, skill, diff, kit: { c1: '#f00', c2: '#fff' }, opp: { c1: '#00f', c2: '#fff' } }, () => {});
      FC.POV.stop();
      const d = FC.POV._debug(); let ok = 0;
      for (let i = 0; i < N; i++) {
        const g = d.game, before = d.result.list.length;
        if (mode !== 'dribble') g.reset(i);
        act(g, i, W, H);
        for (let s = 0; s < 900 && d.result.list.length === before; s++) { g.update(1 / 60); if (g.pending) g.pending(); }
        if (d.result.list[before]) ok++;
      }
      return Math.round(ok / N * 100);
    }
    const shotAct = (g, i, W, H) => {
      const tx = (i % 2 ? 1 : -1) * 2.9, ty = i % 3 ? 0.6 : 1.7;
      const dz = g.goalZ - g.ball.z, lift = (ty + 0.25) / 2.7, dy = -lift * H * 0.5;
      g.onSwipe({ dx: (tx - g.ball.x) / (dz * 0.55) * -dy, dy, len: -dy, speed: 1.3, curve: 0 });
    };
    const passAct = (g, i, W, H) => {
      // pase al punto donde estará el compañero en ~1.2 s
      const m = g.mate, t = 1.2, x = m.x + m.vx * t, z = m.z + m.vz * t;
      const dist = Math.hypot(x, z), ang = Math.atan2(x, z), len = dist / 32 * H * 0.55;
      g.onSwipe({ dx: Math.sin(ang) * len, dy: -Math.cos(ang) * len, len, speed: 1.0, curve: 0 });
    };
    const tackleAct = (g) => {
      g.pending = () => { if (g.phase === 'wait' && g.ball.z - 0 < 2.6) { g.pending = null; const cam = FC.POV._debug().cam, F = Math.min(W * 1.35, H * 0.75), ex = W / 2 + (g.ball.x - cam.x) * F / (g.ball.z - cam.z); g.onSwipe({ dx: 0, ex, dy: -100, len: 100, speed: 1 }); } };
    };
    const saveAct = (g) => {
      g.pending = () => { if (g.phase === 'fly' && g.ball.z < 6) { g.pending = null; g.onSwipe({ dx: g.tg.x / 9 * W, dy: -((g.tg.y - 0.4) / 5) * H, len: 100, speed: 1 }); } };
    };
    const dribAct = (g, i) => {
      g.pending = () => {
        const next = g.defs.find(d => !d.done);
        if (next && next.z - g.ball.z < 3.2 && !next._dodged) {
          next._dodged = true; const lanes = [0, 1, 2].filter(l => l !== next.lane);
          const target = lanes.sort((a, b) => Math.abs(a - g.lane) - Math.abs(b - g.lane))[0];
          while (g.lane !== target) g.onSwipe({ dx: target > g.lane ? 100 : -100, dy: 0, len: 100 });
        }
      };
    };
    const res = {};
    for (const [skill, diff] of [[0.45, 0.15], [0.6, 0.5], [0.8, 0.68]]) {
      const k = `skill ${skill} diff ${diff}`;
      res[k] = {
        shot: run('shot', skill, diff, 200, shotAct),
        freekick: run('freekick', skill, diff, 200, shotAct),
        penalty: run('penalty', skill, diff, 200, shotAct),
        pass: run('pass', skill, diff, 200, passAct),
        tackle: run('tackle', skill, diff, 200, tackleAct),
        save: run('save', skill, diff, 200, saveAct),
        dribble: run('dribble', skill, diff, 200, dribAct),
      };
    }
    return res;
  });
  console.table(out);
  await browser.close();
})();
