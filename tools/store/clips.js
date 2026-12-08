// Mini vídeos de 15 s para redes y la ficha de tienda (juego real, 30 fps, 1080 × 1920).
// Uso: node tools/store/clips.js <es|en>   ->  store/tmp/clip_<nombre>_<idioma>/00001.jpg …
// Después: tools/store/make_clips.sh los monta con la música.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const LANG = process.argv[2] || 'es';
const ROOT = path.join(__dirname, '..', '..');
const TX = {
  es: { barrier: '¡ATRAVIESA LA BARRERA CON LA FASE!', waves: 'OLEADAS SIN DESCANSO', ordo: 'ORDO, EL JEFE FINAL', powers: 'CUATRO PILOTOS, CUATRO ARMAS',
    logo: 'ÉXODO', tag: 'Una familia. Un universo que no les deja ir.', cta: 'PRUEBA GRATIS EL ACTO I' },
  en: { barrier: 'PHASE THROUGH THE BARRIER!', waves: 'RELENTLESS WAVES', ordo: 'ORDO, THE FINAL BOSS', powers: 'FOUR PILOTS, FOUR WEAPONS',
    logo: 'EXODUS', tag: "A family. A universe that won't let them go.", cta: 'PLAY ACT I FREE' },
}[LANG];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: LANG === 'es' ? 'es-ES' : 'en-US' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR ' + e.message));
  let OUT = '', frame = 0;
  const start = name => { OUT = path.join(ROOT, 'store', 'tmp', `clip_${name}_${LANG}`); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); frame = 0; };
  const snap = async () => { frame++; await page.screenshot({ path: path.join(OUT, String(frame).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 }); };
  const card = async (n, params) => {
    const q = new URLSearchParams(Object.assign({ mode: 'logo' }, params)).toString();
    await page.goto('file://' + path.join(__dirname, 'card.html') + '?' + q); await page.waitForTimeout(200);
    for (let i = 0; i < n; i++) { await page.evaluate(t => window.render(t), i / 30 + 1); await snap(); }
  };
  const game = async mode => {
    await page.goto('file://' + path.join(ROOT, 'Exodo2942.html'));
    await page.evaluate(([lang, mode]) => localStorage.setItem('exodo2942.save', JSON.stringify({
      unlocked: 15, tutorialDone: true, roomsDone: [1, 2, 3], files: [1, 2, 3, 4], shipMode: mode, ach: { first_flight: 1 },
      settings: { lang, langChosen: true, difficulty: 1, sens: 1.25, vibration: true, bigText: false, cbBullets: false, autofire: true },
    })), [LANG, mode]);
    await page.reload(); await page.waitForTimeout(400);
  };
  const vis = s => page.evaluate(s => document.querySelector(s).classList.contains('show'), s);
  const adv = () => page.evaluate(() => { const d = document.getElementById('dialog'); d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  const drain = async () => { for (let k = 0; k < 30; k++) { await page.waitForTimeout(120); if (await vis('#dialog')) { await adv(); continue; } return; } };
  const caption = (text, color = '#4fd8ff') => page.evaluate(([text, color]) => {
    let el = document.getElementById('promoCap');
    if (!el) { el = document.createElement('div'); el.id = 'promoCap'; document.body.appendChild(el); }
    el.style.cssText = `position:fixed;left:0;right:0;top:14%;z-index:99;text-align:center;padding:10px 12px;font:900 20px system-ui,sans-serif;letter-spacing:.05em;color:#fff;
      background:linear-gradient(90deg,transparent,rgba(5,3,15,.8) 12%,rgba(5,3,15,.8) 88%,transparent);text-shadow:0 0 14px ${color};border-top:1px solid ${color}88;border-bottom:1px solid ${color}88;pointer-events:none`;
    el.textContent = text; el.style.display = text ? '' : 'none';
  }, [text, color]);
  const hideUi = () => page.evaluate(() => { document.getElementById('toast').classList.remove('show'); document.getElementById('comm').classList.remove('show'); });
  // La nave se mueve sola; si llega una barrera, usa la FASE como lo haría un jugador
  const play = async (n, opts = {}) => {
    await page.evaluate(() => { __G.paused = true; });
    for (let i = 0; i < n; i++) {
      await page.evaluate(([i, o]) => {
        const G = __G, p = G.player; p.inv = o.noInv ? 0 : 1e9;
        p.x = G.W / 2 + Math.sin(i / 18 + (o.ph || 0)) * 170; p.y = G.H - 270 + Math.sin(i / 29) * 50;
        if (o.at && o.at[i]) eval(o.at[i]);
        let wall = 0; for (const s of G.eBullets) if (s.vy > 0 && Math.abs(s.x - p.x) < 150 && p.y - s.y > 0 && p.y - s.y < 90) wall++;
        if (wall >= 14 && p.phaseT <= 0) { p.phaseCd = 0; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyZ' })); }
        __debug.step(1, 1 / 30);
      }, [i, opts]);
      if (i === 0) await hideUi();
      await snap();
    }
    await caption('');
  };
  const duel = async (i, mode, hp) => {
    await game(mode);
    await page.evaluate(i => { __debug.startDuel(i); }, i); await page.waitForTimeout(2300);
    await page.evaluate(() => { __G.player.power = 5; __G.player.drones = 2; });
    await page.waitForFunction(() => __G.boss && !__G.boss.entering, null, { timeout: 25000 });
    await page.evaluate(hp => { __G.boss.hp = __G.boss.maxHp * hp; }, hp); await page.waitForTimeout(1200);
  };

  // 1 · La barrera: Fragata Lanza (misión 5) y la FASE
  start('barrera');
  await duel(4, 'dario', 0.55);
  await caption(TX.barrier, '#4fd8ff');
  await play(380, { ph: 0, at: { 30: '__G.curtain(200)', 200: '__G.curtain(200)' } });
  await card(60, { t1: TX.logo, t2: TX.tag, t3: TX.cta });
  console.log('barrera', frame);

  // 2 · Oleadas: la Forja con el láser de Lía
  start('oleadas');
  await game('lia');
  await page.evaluate(() => { __debug.startChapter(8); }); await page.waitForTimeout(2900); await drain();
  await page.evaluate(() => { __G.player.power = 5; __G.player.drones = 2; __debug.setTime(55); }); await page.waitForTimeout(3500);
  await caption(TX.waves, '#ffb347');
  await play(380, { ph: 1 });
  await card(60, { t1: TX.logo, t2: TX.tag, t3: TX.cta });
  console.log('oleadas', frame);

  // 3 · ORDO PRIMORDIAL: espirales y núcleo al descubierto
  start('ordo');
  await duel(14, 'nora', 0.62);
  await caption(TX.ordo, '#ff2a5a');
  await play(380, { ph: 2, at: { 190: '__G.boss.hp = __G.boss.maxHp * 0.3', 300: '__G.boss.hp = __G.boss.maxHp * 0.24' } });
  await card(60, { t1: TX.logo, t2: TX.tag, t3: TX.cta });
  console.log('ordo', frame);

  await b.close();
})();
