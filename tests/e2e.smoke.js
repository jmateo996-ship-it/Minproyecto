// Smoke test E2E en viewport móvil. Ejecutar: node tests/e2e.smoke.js [dirCapturas]
// Requiere Playwright con Chromium disponible.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = process.argv[2] || path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.join(__dirname, '..', 'www', 'index.html');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function swipe(page, x1, y1, x2, y2, ms = 140, curve = 0) {
  await page.mouse.move(x1, y1); await page.mouse.down();
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, bend = Math.sin(t * Math.PI) * curve;
    await page.mouse.move(x1 + (x2 - x1) * t + bend, y1 + (y2 - y1) * t);
    await sleep(ms / steps);
  }
  await page.mouse.up();
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const shot = async (n) => page.screenshot({ path: path.join(OUT, n + '.png') });

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await shot('01-title');

  // Validación: empezar sin datos muestra errores
  await page.click('#bNew');
  await page.fill('#inName', '');
  await page.click('#bStart');
  const errName = await page.textContent('#eName');
  if (!errName) throw new Error('falta validación de nombre');

  await page.click('#optGender button[data-v="f"]');
  await page.fill('#inName', 'Lía Varela');
  await page.fill('#inNum', '9');
  await page.click('#optPos button[data-v="DEL"]');
  await shot('02-create');
  await page.click('#bStart');
  await page.click('#mOk');
  await shot('03-hub');

  // Prueba de tiro: 5 swipes hacia la portería
  await page.click('[data-trial="shot"]');
  await sleep(300);
  await shot('04-pov-shot-aim');
  for (let i = 0; i < 5; i++) {
    await swipe(page, 195, 760, 195 + (i % 2 ? 50 : -50), 420, 120, i === 2 ? 40 : 0);
    if (i === 0) { await sleep(250); await shot('05-pov-shot-fly'); }
    await sleep(2300);
  }
  await page.waitForSelector('#modal.on', { timeout: 8000 });
  await shot('06-trial-result');
  await page.click('#mOk');

  // Fuerza superar pruebas para comprobar torneo y partido
  await page.evaluate(() => { Object.keys(FC.UI.st.trials).forEach(k => FC.UI.st.trials[k] = true); FC.UI.commit(); });
  await page.click('#bTourney');
  await page.click('#bPlay');
  await sleep(600);
  await shot('07-match');
  // Espera la primera jugada clave y la juega en 1ª persona
  await page.waitForSelector('#mPlay', { timeout: 20000 });
  await shot('08-moment');
  await page.click('#mPlay');
  await sleep(400);
  await shot('09-pov-moment');
  // resolvemos cualquier minijuego con swipes / taps hasta volver al partido o fin
  for (let k = 0; k < 40; k++) {
    const vis = await page.evaluate(() => document.querySelector('.screen.on').id);
    if (vis === 'pov') { await swipe(page, 195, 760, 230, 430, 120); await sleep(1500); continue; }
    if (await page.$('#mGo')) { await page.click('#mGo'); continue; }
    if (await page.$('#mPlay')) { await page.click('#mAuto'); continue; }
    if (await page.$('#mP')) { await page.click('#mS'); continue; }
    if (await page.$('#mOk')) break;
    await sleep(600);
  }
  await page.waitForSelector('#mOk', { timeout: 30000 });
  await shot('10-match-result');
  await page.click('#mOk');

  // Recorrer los otros minijuegos desde Entrenar
  for (const d of ['pass', 'dribble', 'tackle', 'save']) {
    await page.evaluate(() => { FC.UI.st.player.energy = 100; FC.UI.st.player.injured = 0; FC.UI.tab = 'train'; FC.UI.renderHub(); });
    await page.click(`[data-train="${d}"]`);
    await sleep(900);
    if (d === 'dribble' || d === 'tackle') {
      // joystick: arrastrar en la mitad izquierda y mantener; botón de acción abajo a la derecha
      const info = await page.evaluate(() => { const g = FC.POV._debug(); return { buttons: g.buttons, use3D: g.use3D }; });
      if (!info.buttons.length) throw new Error(d + ': sin botones de acción');
      await page.mouse.move(90, 700); await page.mouse.down();
      for (let i = 1; i <= 6; i++) { await page.mouse.move(90 + i * 8, 700 - i * 3); await sleep(30); }
      await sleep(d === 'tackle' ? 1400 : 600);
      const jx = await page.evaluate(() => FC.POV._debug().ctrl.jx);
      await page.mouse.up();
      if (!(jx > 0.5)) throw new Error(d + ': el joystick no responde (jx=' + jx + ')');
      const b0 = info.buttons[0];
      await page.mouse.click(b0.x, b0.y);
      await sleep(120);
      console.log('  ' + d + ': joystick jx=' + jx.toFixed(2) + ', botón ' + b0.id + ', 3D=' + info.use3D);
    }
    else if (d === 'save') { await sleep(700); await swipe(page, 195, 600, 330, 450, 100); }
    else await swipe(page, 195, 760, 120, 380, 150);
    await sleep(350);
    await shot('11-pov-' + d);
    await page.click('#povx');
    await page.waitForSelector('#mOk', { timeout: 5000 });
    await page.click('#mOk');
  }

  // Saltar a Primera para revisar la gestión y la temporada
  await page.evaluate(() => {
    const st = FC.UI.st;
    while (st.tier < 3) FC.S.promote(st);
    st.player.money = 200000; st.player.fans = 500000;
    FC.S.generateOffers(st); FC.S.refreshSponsorOffers(st);
    FC.UI.tab = 'career'; FC.UI.commit();
  });
  await shot('12-primera');
  await page.click('#nav button[data-tab="manage"]');
  await shot('13-manage');
  await page.click('[data-neg]');
  await shot('14-negotiate');
  await page.click('#mCancel');
  await page.click('#nav button[data-tab="profile"]');
  await shot('15-profile');

  // Persistencia: recargar y continuar
  await page.reload();
  const cont = await page.isVisible('#bContinue');
  if (!cont) throw new Error('no aparece Continuar tras recargar');
  // Guardado corrupto no rompe
  await page.evaluate(() => localStorage.setItem('fc_pov_career_v1', '{corrupt'));
  await page.reload();
  if (await page.isVisible('#bContinue')) throw new Error('guardado corrupto aceptado');

  await browser.close();
  if (errors.length) { console.error('ERRORES:\n' + errors.join('\n')); process.exit(1); }
  console.log('E2E OK · capturas en', OUT);
})().catch(e => { console.error(e); process.exit(1); });
