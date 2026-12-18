// Prueba en iPhone 16 Pro Max (emulado en Chromium): tamaño, densidad x3, toques reales,
// zonas seguras (Dynamic Island 59 px arriba, barra de inicio 34 px abajo), orientación y fluidez.
// Ejecutar: node tests/iphone.e2e.js [dirCapturas]
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = process.argv[2] || path.join(__dirname, 'shots-iphone');
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.join(__dirname, '..', 'www', 'index.html');
const DEV = devices['iPhone 16 Pro Max'];
// Dos escenarios: Safari (área visible con barras) y app a pantalla completa (Capacitor / añadida a inicio)
const PROFILES = [
  { name: 'Safari', slug: 'safari', viewport: DEV.viewport, top: 0, bottom: 0 },
  { name: 'App pantalla completa', slug: 'app', viewport: { width: 440, height: 956 }, top: 59, bottom: 34 }
];
let SAFE_TOP = 0, SAFE_BOTTOM = 0;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const problems = [];
let PREFIX = '';
const ok = (cond, msg) => { console.log((cond ? '  ✔ ' : '  ✘ ') + msg); if (!cond) problems.push(msg); };


async function touchSwipe(cdp, x1, y1, x2, y2, ms = 140, bend = 0) {
  const steps = 10;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * t + Math.sin(t * Math.PI) * bend, y: y1 + (y2 - y1) * t }] });
    await sleep(ms / steps);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function touchTap(page, sel) {
  await page.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' }));
  await sleep(80);
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Error('no visible: ' + sel);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}

// Revisión de maquetación de la pantalla visible
async function audit(page, name) {
  await sleep(280); // deja terminar la animación de entrada de los modales
  const r = await page.evaluate(({ top, bottom }) => {
    const vw = innerWidth, vh = innerHeight, out = { overflowX: document.documentElement.scrollWidth > vw, small: [], underIsland: [], underHome: [], cut: [] };
    const visible = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < vh; };
    const label = (e) => (e.id ? '#' + e.id : '') + ' "' + (e.textContent || e.value || '').trim().slice(0, 28) + '"';
    document.querySelectorAll('.screen.on button, .screen.on input, #modal.on button, #modal.on input').forEach(e => {
      if (!visible(e)) return;
      const b = e.getBoundingClientRect();
      if (e.type !== 'range' && (b.height < 44 || b.width < 44)) out.small.push(label(e) + ` ${Math.round(b.width)}x${Math.round(b.height)}`);
      if (b.top < top && b.bottom > 0) out.underIsland.push(label(e));
      if (bottom > 0 && !e.closest('.scroll') && b.bottom > vh - bottom && b.top < vh) out.underHome.push(label(e));
    });
    document.querySelectorAll('.screen.on h1, .screen.on h2, .screen.on b, .screen.on .topbar *').forEach(e => {
      if (!visible(e)) return;
      const b = e.getBoundingClientRect();
      if (b.top < top && b.bottom > 0 && !e.closest('#hubBody')) out.underIsland.push(label(e));
      if (b.right > vw + 1) out.cut.push(label(e));
    });
    // el aviso (toast) oculto no debe verse
    const t = document.getElementById('toast');
    if (!t.classList.contains('on') && getComputedStyle(t).opacity !== '0' && t.getBoundingClientRect().bottom > 0) out.underIsland.push('#toast oculto visible');
    // las listas con scroll deben dejar margen inferior para la barra de inicio
    document.querySelectorAll('.screen.on .scroll').forEach(sc => { const pb = parseFloat(getComputedStyle(sc).paddingBottom); if (pb < bottom + 16) out.underHome.push('.scroll padding-bottom ' + pb + 'px'); });
    return out;
  }, { top: SAFE_TOP, bottom: SAFE_BOTTOM });
  ok(!r.overflowX, `${name}: sin desbordamiento horizontal`);
  ok(!r.small.length, `${name}: objetivos táctiles ≥ 44 pt` + (r.small.length ? ' → ' + r.small.join(', ') : ''));
  ok(!r.underIsland.length, `${name}: nada bajo la Dynamic Island` + (r.underIsland.length ? ' → ' + r.underIsland.join(', ') : ''));
  ok(!r.underHome.length, `${name}: nada bajo la barra de inicio` + (r.underHome.length ? ' → ' + r.underHome.join(', ') : ''));
  ok(!r.cut.length, `${name}: texto sin cortar` + (r.cut.length ? ' → ' + r.cut.join(', ') : ''));
}

async function runProfile(browser, P) {
  SAFE_TOP = P.top; SAFE_BOTTOM = P.bottom;
  // Simula env(safe-area-inset-*) del iPhone (Chromium no lo emula)
  const SAFE_CSS = `:root{--safe-t:${SAFE_TOP}px !important;--safe-b:${SAFE_BOTTOM}px !important}`;
  const OUTP = path.join(OUT, P.slug); fs.mkdirSync(OUTP, { recursive: true });
  console.log(`\n══ ${P.name} · ${P.viewport.width}x${P.viewport.height} · DPR ${DEV.deviceScaleFactor} · zonas seguras ${P.top}/${P.bottom}px ══`);
  const { defaultBrowserType, ...devOpts } = DEV;
  const ctx = await browser.newContext({ ...devOpts, viewport: P.viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((css) => {
    document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); });
  }, SAFE_CSS);
  const cdp = await ctx.newCDPSession(page);
  const shot = (n) => page.screenshot({ path: path.join(OUTP, n + '.png') });

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  console.log('\n1. Portada y creación');
  await audit(page, 'Portada'); await shot('01-portada');
  await touchTap(page, '#bNew');
  await touchTap(page, '#optGender button[data-v="m"]');
  await page.locator('#inName').fill('Dani Arenal');
  const fontSize = await page.$eval('#inName', e => parseFloat(getComputedStyle(e).fontSize));
  ok(fontSize >= 16, `Campo de texto a ${fontSize}px (iOS hace zoom si es < 16px)`);
  await touchTap(page, '#optPos button[data-v="DEL"]');
  await audit(page, 'Creación'); await shot('02-creacion');
  await touchTap(page, '#bStart');
  await audit(page, 'Modal bienvenida');
  await touchTap(page, '#mOk');

  console.log('\n2. Hub (4 pestañas)');
  for (const tab of ['career', 'train', 'manage', 'profile']) {
    await touchTap(page, `#nav button[data-tab="${tab}"]`);
    await audit(page, 'Hub/' + tab);
    if (tab === 'career') await shot('03-hub');
  }
  // la barra de navegación debe quedar por encima de la barra de inicio
  const nav = await page.evaluate(() => { const n = document.getElementById('nav'), b = n.getBoundingClientRect(); return { pad: parseFloat(getComputedStyle(n).paddingBottom), bottom: b.bottom, vh: innerHeight }; });
  ok(nav.pad >= SAFE_BOTTOM && nav.bottom <= nav.vh + 1, `Barra de navegación respeta la barra de inicio (padding ${nav.pad}px)`);

  console.log('\n3. Primera persona con toques reales');
  await touchTap(page, '#nav button[data-tab="career"]');
  await touchTap(page, '[data-trial="shot"]');
  await sleep(500);
  const hud = await page.evaluate(() => FC.POV._debug().safeTop);
  ok(hud === SAFE_TOP, `HUD del minijuego respeta la zona superior (desplazado ${hud}px)`);
  const canvas = await page.evaluate(() => { const c = document.getElementById('povc'); return { w: c.width, h: c.height, cssW: c.clientWidth, cssH: c.clientHeight }; });
  ok(canvas.cssW === P.viewport.width && canvas.cssH === P.viewport.height, `Lienzo a pantalla completa (${canvas.cssW}x${canvas.cssH})`);
  ok(canvas.w === canvas.cssW * 2, `Resolución del lienzo limitada a x2 para batería (${canvas.w}x${canvas.h})`);
  await shot('04-pov-tutorial');
  // Fluidez: intervalo de frames durante 2 s
  const fps = await page.evaluate(() => new Promise(res => { const ts = []; const f = (t) => { ts.push(t); if (ts.length < 120) requestAnimationFrame(f); else { const d = []; for (let i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]); d.sort((a, b) => a - b); res({ avg: 1000 / (d.reduce((a, b) => a + b) / d.length), p95: d[Math.floor(d.length * .95)] }); } }; requestAnimationFrame(f); }));
  const gpu = await page.evaluate(() => (FC.R3 && FC.R3.ok) ? FC.R3.gpu() : '2D');
  const soft = /SwiftShader|llvmpipe|software/i.test(gpu);
  if (soft) {
    // Este servidor rasteriza WebGL por CPU: los fps no representan la GPU del iPhone.
    console.log(`  ℹ Fluidez: ${fps.avg.toFixed(0)} fps con WebGL por software (${gpu.slice(0, 40)}…); no representa al A18 Pro`);
    await sleep(2500);
    const q = await page.evaluate(() => FC.POV._debug().quality);
    ok(q < 1, `Calidad adaptativa: sin GPU rápida baja la resolución 3D (x${q.toFixed(2)})`);
  } else ok(fps.avg > 50, `Fluidez: ${fps.avg.toFixed(0)} fps de media, p95 ${fps.p95.toFixed(1)} ms/frame`);
  // Coste real de dibujar un frame (update + render) en este servidor
  const cost = await page.evaluate(() => { const d = FC.POV._debug(); const t0 = performance.now(); for (let i = 0; i < 60; i++) d.frameOnce(); return (performance.now() - t0) / 60; });
  ok(cost < 8, `Coste por frame ${cost.toFixed(2)} ms (presupuesto 16,7 ms a 60 Hz; 8,3 ms a 120 Hz ProMotion)`);
  const W = P.viewport.width, H = P.viewport.height;
  for (let i = 0; i < 5; i++) {
    await touchSwipe(cdp, W / 2, H - 120, W / 2 + (i % 2 ? 70 : -70), H * 0.5, 130, i === 2 ? 30 : 0);
    if (i === 0) { await sleep(250); await shot('05-pov-tiro'); }
    await sleep(2600);
  }
  await page.waitForSelector('#modal.on', { timeout: 8000 });
  const att = await page.evaluate(() => document.querySelector('#sheet .big').textContent);
  ok(/\/ 5/.test(att), `5 swipes táctiles reales registrados como 5 intentos (resultado ${att})`);
  await shot('06-resultado');
  await touchTap(page, '#mOk');

  console.log('\n4. Portero (estirada con toque)');
  await page.evaluate(() => { FC.UI.tab = 'train'; FC.UI.renderHub(); });
  await touchTap(page, '[data-train="save"]');
  await sleep(1500);
  await touchSwipe(cdp, W / 2, H * 0.7, W * 0.85, H * 0.45, 100);
  await sleep(300); await shot('07-pov-portero');
  await touchTap(page, '#povx');
  await page.waitForSelector('#mOk'); await touchTap(page, '#mOk');

  console.log('\n4b. Regate con joystick + botón (multitáctil real)');
  await page.evaluate(() => { FC.UI.st.player.energy = 100; FC.UI.tab = 'train'; FC.UI.renderHub(); });
  await touchTap(page, '[data-train="dribble"]');
  await sleep(600);
  const lay = await page.evaluate(() => { const d = FC.POV._debug(); return { b: d.buttons, home: d.joyHome }; });
  const small = lay.b.filter(b => b.r * 2 < 44);
  ok(lay.b.length === 2 && !small.length, `Botones REGATE/SPRINT presentes y ≥ 44 pt (${lay.b.map(b => b.id + ' ' + b.r * 2 + 'pt').join(', ')})`);
  ok(lay.b.every(b => b.y + b.r <= H - SAFE_BOTTOM) && lay.home.y + 56 <= H - SAFE_BOTTOM, 'Joystick y botones por encima de la barra de inicio');
  // dedo 1: joystick (mantener a la derecha); dedo 2: toca REGATE mientras tanto
  const j0 = { x: 90, y: H - SAFE_BOTTOM - 120, id: 1 }, skill = lay.b.find(b => b.id === 'skill');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [j0] });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...j0, x: j0.x + i * 9 }] }); await sleep(25); }
  await sleep(300);
  const before = await page.evaluate(() => { const d = FC.POV._debug(); return { jx: d.ctrl.jx, x: d.game.x }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...j0, x: j0.x + 54 }, { x: skill.x, y: skill.y, id: 2 }] });
  await sleep(80);
  const after = await page.evaluate(() => { const d = FC.POV._debug(); return { jx: d.ctrl.jx, cd: d.game.cd, x: d.game.x }; });
  ok(before.jx > 0.8 && after.jx > 0.8, `Joystick sigue activo con el otro dedo sobre REGATE (jx ${before.jx.toFixed(2)} → ${after.jx.toFixed(2)})`);
  ok(after.cd > 0, 'El toque en REGATE se registra con el joystick pulsado');
  ok(after.x > before.x, `El jugador se desplaza con el joystick (${before.x.toFixed(2)} → ${after.x.toFixed(2)} m)`);
  await shot('07b-pov-regate');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touchTap(page, '#povx');
  await page.waitForSelector('#mOk'); await touchTap(page, '#mOk');

  console.log('\n5. Partido y gestión');
  await page.evaluate(() => { const st = FC.UI.st; while (st.tier < 3) FC.S.promote(st); st.player.money = 2e5; st.player.fans = 5e5; FC.S.generateOffers(st); FC.S.refreshSponsorOffers(st); FC.UI.tab = 'career'; FC.UI.commit(); });
  await audit(page, 'Primera'); await shot('08-primera');
  await touchTap(page, '#bSim');
  await sleep(600); await audit(page, 'Partido'); await shot('09-partido');
  await page.waitForSelector('#mOk', { timeout: 40000 });
  await audit(page, 'Resultado partido');
  await touchTap(page, '#mOk');
  await sleep(300);
  if (await page.$('#mOk2')) await touchTap(page, '#mOk2');
  await touchTap(page, '#nav button[data-tab="manage"]');
  await touchTap(page, '[data-neg]');
  await sleep(300); await audit(page, 'Negociación'); await shot('10-negociacion');
  await touchTap(page, '#mCancel');

  console.log('\n6. Orientación horizontal');
  await page.setViewportSize({ width: P.viewport.height, height: P.viewport.width });
  await sleep(300);
  const rot = await page.evaluate(() => { const e = document.getElementById('rotate'); return !!e && getComputedStyle(e).display !== 'none'; });
  ok(rot, 'En horizontal se pide girar el móvil (el juego es vertical)');
  await shot('11-horizontal');
  await page.setViewportSize(P.viewport);

  console.log('\n7. Errores');
  ok(!errors.length, P.name + ': sin errores de JavaScript' + (errors.length ? ' → ' + errors.join(' | ') : ''));

  await ctx.close();
}

(async () => {
  console.log('iPhone 16 Pro Max · motor: Chromium (emulación; no es Safari/WebKit real)');
  const browser = await chromium.launch();
  for (const P of PROFILES) await runProfile(browser, P);
  await browser.close();
  console.log(`\n${problems.length ? '✘ ' + problems.length + ' problema(s)' : '✔ Todo correcto'} · capturas en ${OUT}`);
  process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
