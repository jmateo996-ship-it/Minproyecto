// Panel de entregas en un móvil: copiar, WhatsApp, deshacer, recarga y otro dispositivo. node tests/panel.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import os from 'os'; import http from 'http'; import crypto from 'crypto';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pan-'));
fs.copyFileSync(path.join(root, 'deploy/pruebas/panel.js'), path.join(dir, 'panel.mjs')); const { panel } = await import(path.join(dir, 'panel.mjs'));
const store = new Map(), env = { ENLACES: { get: async k => store.has(k) ? JSON.parse(store.get(k)) : null, put: async (k, v) => void store.set(k, v) } }, sha = s => crypto.createHash('sha256').update(s).digest('hex');
const PT = 'Q'.repeat(43); store.set('p:' + sha(PT), JSON.stringify({ lotes: [['android', 20], ['iphone', 20]], exp: Date.now() + 864e6 }));
let down = false;
const srv = http.createServer(async (q, s) => { if (down && q.method === 'POST') return s.destroy(); let b = ''; for await (const c of q) b += c; const u = new URL(q.url, 'http://localhost:' + srv.address().port), m = u.pathname.match(/^\/panel\/([^/]+)(\/\w*)$/); if (!m) { s.writeHead(404); return s.end(); }
  const r = await panel(new Request(u, { method: q.method, body: b || undefined }), env, u, m[1], m[2], { 'content-type': 'text/html; charset=utf-8' }); s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(await r.text()); });
await new Promise(r => srv.listen(0, r)); const URLP = 'http://localhost:' + srv.address().port + '/panel/' + PT + '/';
const b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, i); }, errs = [];
const open = async () => { const c = await b.newContext({ ...devices['iPhone 13'], permissions: ['clipboard-read', 'clipboard-write'] }); await c.route('https://**', r => r.fulfill({ body: 'wa' })); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URLP); return p; };
const p = await open(), n = () => p.locator('.c').count(), tab = t => p.locator('.f', { hasText: t }).click(), txt = () => p.locator('#filters').innerText();
chk('40 tarjetas por entregar', await n() === 40); await tab('iPhone'); chk('filtro iPhone', await n() === 20); await tab('Todos');
await p.locator('#n0').fill('Ana'); await p.locator('.c[data-i="0"] button', { hasText: 'Copiar' }).click(); await p.waitForTimeout(150);
const clip = await p.evaluate(() => navigator.clipboard.readText()); chk('copia el mensaje con su enlace', /\/j\/[\w-]{24}\//.test(clip) && /\(Android\)/.test(clip)); chk('Ana desaparece de «Por entregar»', await n() === 39);
await p.locator('#n25').fill('Luis'); await p.locator('.c[data-i="25"] a').click(); await p.waitForTimeout(300); chk('WhatsApp marca la entrega', await n() === 38);
await p.reload(); chk('se recuerda al recargar', await n() === 38); await tab('Entregadas'); const list = await p.locator('#cards').innerText(); chk('entregadas con nombre', /a Ana/.test(list) && /a Luis/.test(list));
const p2 = await open(); chk('se ve en otro dispositivo', await p2.locator('.c').count() === 38);
await p2.locator('.c[data-i="1"] button').click(); await p2.waitForTimeout(150); await tab('Por entregar'); await p.locator('.c[data-i="1"] button').click(); await p.waitForTimeout(200); chk('avisa si ya se entregó desde otro móvil', /ya se entregó/.test(await p.locator('#msg').innerText()));
await tab('Entregadas'); await p.locator('.c[data-i="0"] button', { hasText: 'No lo entregué' }).click(); await p.waitForTimeout(150); await tab('Por entregar'); chk('deshacer', await p.locator('.c[data-i="0"]').count() === 1);
down = true; await p.locator('#n5').fill('Eva'); await p.locator('.c[data-i="5"] button').click(); await p.waitForTimeout(200); chk('sin conexión queda apuntado', /Sin conexión/.test(await p.locator('#msg').innerText()) && !await p.locator('.c[data-i="5"]').count()); down = false; await p.reload(); await p.waitForTimeout(200); chk('se guarda al volver', [...store.values()].some(v => /Eva/.test(v)));
chk('sin desbordar a lo ancho', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); fs.mkdirSync(path.join(root, 'tests/shots'), { recursive: true }); await p.screenshot({ path: path.join(root, 'tests/shots/panel.png') }); await tab('Entregadas'); await p.screenshot({ path: path.join(root, 'tests/shots/panel2.png') });
chk('sin errores JS', !errs.length, errs.join()); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
