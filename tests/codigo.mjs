// Código de revisor: desbloquea todo sin comprar, se recuerda y se puede anular. node tests/codigo.mjs
// Usa un código ficticio. Para probar el real: CODIGO_REVISOR=... node tests/codigo.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { createHash } from 'crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), URL_ = 'https://juego.test/index.html';
const real = process.env.CODIGO_REVISOR, code = real || 'ABCD-EFGH-2345-WXYZ', RE = /const CODE = '([0-9a-f]{64})'/;
let html = fs.readFileSync(path.join(root, 'game/dist/index.html'), 'utf8'), bad = 0;
const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
chk('el juego lleva la huella', RE.test(html)); if (!real) html = html.replace(RE, `const CODE = '${createHash('sha256').update(code.replace(/-/g, '')).digest('hex')}'`);
const b = await chromium.launch(); fs.mkdirSync(path.join(root, 'tests/shots'), { recursive: true });
await Promise.all([['es-ES', 844, 390], ['en-US', 640, 360], ['zh-TW', 844, 390], ['ja-JP', 1024, 768]].map(async ([locale, width, height]) => {
  const ctx = await b.newContext({ viewport: { width, height }, locale, hasTouch: true, isMobile: true }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  let body = html; await page.route('https://juego.test/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body }));
  await page.addInitScript(() => { globalThis.AndroidBridge = { load: () => localStorage.msave || '', save: s => { localStorage.msave = s; }, storeState: () => '{"owned":false,"price":"2,99 €","ready":true,"pending":false}', storeBuy() { }, storeRestore() { } }; });
  const open = async () => { await page.goto(URL_); await page.waitForFunction(() => window.G && G.__ready); await page.waitForTimeout(150); }, c = (n, ok, i) => chk(locale + ': ' + n, ok, i);
  const st = () => page.evaluate(() => ({ lim: G.Store.limited, s: G.game.state, items: G.game.menu ? G.game.menu.items.map(i => i.label) : [], lock: G.Store.locked('K2') }));
  const tap = async l => { await page.waitForTimeout(120); const p = await page.evaluate(l => { const m = G.game.menu, r = m.rects.find(r => !r.back && m.items[r.i] && m.items[r.i].label === l), q = G.canvas.getBoundingClientRect(); return r && [q.left + (r.x + r.w / 2) / G.VW * q.width, q.top + (r.y + r.h / 2) / G.VH * q.height]; }, l); if (!p) throw new Error('no está: ' + l); await page.touchscreen.tap(...p); await page.waitForTimeout(150); };
  const input = page.locator('form input'), send = async t => { await input.fill(t); await page.locator('form button[type=submit]').tap(); await page.waitForTimeout(250); };
  await open(); c('empieza bloqueado', (await st()).lim); await tap('Opciones'); await tap('Tengo un código');
  c('se abre la ventana con el foco puesto', await input.evaluate(e => e === document.activeElement));
  const fit = await page.evaluate(() => [...document.querySelectorAll('form input,form button,form label')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight * 0.62; })); c('cabe por encima del teclado', fit);
  const txt = await page.locator('form').innerText(); c('textos traducidos', locale === 'es-ES' ? /Escribe tu código/.test(txt) : !/Escribe|Aceptar|Cancelar/.test(txt), txt);
  for (const t of ['', 'MALO', code.slice(0, -1), '<b>' + 'X'.repeat(30)]) await send(t);
  c('un código malo no desbloquea y lo explica', (await st()).lim && (await page.locator('form').innerText()).split('\n').length > 2); await page.screenshot({ path: path.join(root, `tests/shots/codigo_${locale}.png`) });
  await input.fill(''); await page.keyboard.type('zx e'); c('escribir no mueve el juego', (await input.inputValue()) === 'zx e' && (await st()).s === 'menu');
  c('atrás cierra la ventana y no el menú', await page.evaluate(() => G.backPressed()) && await input.count() === 0 && (await st()).items.includes('Tengo un código'));
  await tap('Tengo un código'); await page.locator('form button[type=button]').tap(); c('cancelar cierra', await input.count() === 0 && (await st()).lim);
  await tap('Tengo un código'); await send(' ' + code.toLowerCase().replace(/-/g, ' ') + ' '); let s = await st(); c('el código bueno desbloquea (minúsculas y espacios valen)', !s.lim && !s.lock && await input.count() === 0 && !s.items.includes('Juego completo'), s);
  await page.evaluate(() => { const g = G.game; g.newGame(); g.menu = null; g.state = 'play'; g.respawnAtBell(); g.menu = null; g.state = 'play'; g.dialog = null; g.loadRoom('V3'); const d = g.room.doors.find(d => d.to === 'V5'); g.player.place((d.idx * G.CW + 11) * 32, -60); g.checkExit(); }); c('la puerta de pago deja pasar', await page.evaluate(() => G.game.room.id) === 'V5');
  await page.evaluate(() => G.Store.onState({ owned: false, price: '2,99 €', ready: true })); c('la respuesta de Google Play no lo anula', !(await st()).lim);
  await open(); s = await st(); c('se recuerda al reabrir', !s.lim, s); await tap('Opciones'); c('la opción desaparece al usarla', !(await st()).items.includes('Tengo un código'));
  body = html.replace(RE, `const CODE = '${'0'.repeat(64)}'`); await open(); c('al cambiar la huella deja de valer', (await st()).lim);
  c('sin errores JS', !errs.length, errs); await ctx.close();
}));
{ const p = await b.newPage(); await p.route('https://juego.test/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html })); await p.goto(URL_); await p.waitForFunction(() => window.G && G.__ready); chk('en la web no aparece', await p.evaluate(() => { G.game.optionsMenu(() => { }); return !G.game.menu.items.some(i => i.label === 'Tengo un código'); })); }
await b.close(); process.exit(bad ? 1 : 0);
