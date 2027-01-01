// Prueba del Worker de enlaces sin red: KV en memoria. node deploy/pruebas/worker.test.mjs
import fs from 'fs'; import path from 'path'; import os from 'os';
const here = path.dirname(new URL(import.meta.url).pathname);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eds-')); fs.copyFileSync(path.join(here, 'panel.js'), path.join(dir, 'panel.mjs'));
const src = fs.readFileSync(path.join(here, 'worker.js'), 'utf8').replace('./panel.js', './panel.mjs').replace("import GAME from './game.html';", () => 'const GAME = ' + JSON.stringify(fs.readFileSync(path.join(here, '../../game/dist/index.html'), 'utf8')) + ';');
const tmp = path.join(dir, 'w.mjs'); fs.writeFileSync(tmp, src);
const W = (await import(tmp)).default;
import crypto from 'crypto';
const store = new Map(); const env = { ENLACES: { get: async (k, t) => { const v = store.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => store.set(k, v) } };
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const tokA = 'A'.repeat(24), tokI = 'I'.repeat(24), tokOld = 'O'.repeat(24);
store.set('t:' + sha(tokA), JSON.stringify({ platform: 'android', exp: Date.now() + 864e6 }));
store.set('t:' + sha(tokI), JSON.stringify({ platform: 'iphone', exp: Date.now() + 864e6 }));
store.set('t:' + sha(tokOld), JSON.stringify({ platform: 'android', exp: Date.now() - 1000 }));
const AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131 Mobile', IPH = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari', IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari';
const O = 'https://x.workers.dev';
async function go(method, path, ua, cookie, form) {
  const h = { 'user-agent': ua }; if (cookie) h.cookie = cookie;
  let body; if (form) { body = new URLSearchParams(form); h['content-type'] = 'application/x-www-form-urlencoded'; }
  const r = await W.fetch(new Request(O + path, { method, headers: h, body, redirect: 'manual' }), env);
  const t = await r.text(); return { s: r.status, h1: (t.match(/<h1>([^<]*)/) || [])[1], game: t.includes('id="game"') && t.includes('id="rot"'), loc: r.headers.get('location'), ck: (r.headers.get('set-cookie') || '').split(';')[0] };
}
const res = [];
const chk = (name, cond, info) => { res.push([cond ? 'OK ' : 'FALLO', name, JSON.stringify(info)]); };
let r;
{ const q = await W.fetch(new Request(O + '/privacidad'), env), t = await q.text(); chk('privacidad pública e indexable', q.status === 200 && t.includes('com.malatinta.juego') && !t.includes('noindex') && !q.headers.get('x-robots-tag') && !/[\w.]+@[\w.]+/.test(t), q.status); }
r = await go('GET', '/', AND); chk('raíz sin enlace', r.s === 404, r);
r = await go('GET', '/j/' + 'Z'.repeat(24) + '/', AND); chk('enlace falso', r.s === 410, r);
r = await go('GET', '/j/' + tokOld + '/', AND); chk('caducado', r.s === 410 && /caducado/.test(r.h1), r);
r = await go('GET', '/j/' + tokA + '/', 'WhatsApp/2.23'); chk('vista previa no gasta el enlace', r.s === 200 && r.h1 === 'Tu prueba privada' && !JSON.parse(store.get('t:' + sha(tokA))).device, r);
r = await go('POST', '/j/' + tokA + '/activar', IPH, null, { touch: '1' }); chk('android desde iPhone → rechazado', r.s === 403, r);
r = await go('POST', '/j/' + tokA + '/activar', AND, null, { touch: '1' }); const ckA = r.ck; chk('activar android', r.s === 303 && ckA.startsWith('mt_'), r);
r = await go('GET', '/j/' + tokA + '/', AND, ckA); chk('jugar con su cookie', r.s === 200 && r.game, { s: r.s, game: r.game });
r = await go('GET', '/j/' + tokA + '/', AND); chk('otro móvil → en uso', r.s === 403 && /en uso/.test(r.h1), r);
r = await go('POST', '/j/' + tokA + '/activar', AND, null, { touch: '1' }); chk('reactivar desde otro → en uso', r.s === 403, r);
r = await go('GET', '/j/' + tokA + '/', AND, ckA.replace(/=.*/, '=falsa')); chk('cookie falsa → en uso', r.s === 403, r);
r = await go('POST', '/j/' + tokI + '/activar', IPAD, null, { touch: '0' }); chk('iphone desde Mac de escritorio → rechazado', r.s === 403, r);
r = await go('POST', '/j/' + tokI + '/activar', IPH, null, { touch: '1' }); const ckI = r.ck; chk('activar iphone', r.s === 303, r);
r = await go('GET', '/j/' + tokI + '/', IPH, ckI); chk('jugar iphone', r.game, { s: r.s });
const tokT = 'T'.repeat(24), tokP = 'P'.repeat(24), tokX = 'X'.repeat(24);
for (const [k, pl] of [[tokT, 'android'], [tokP, 'iphone'], [tokX, 'android']]) store.set('t:' + sha(k), JSON.stringify({ platform: pl, exp: Date.now() + 864e6 }));
r = await go('POST', '/j/' + tokT + '/activar', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131 Safari/537.36', null, { touch: '1' }); chk('tableta Android en modo escritorio', r.s === 303, r);
r = await go('POST', '/j/' + tokP + '/activar', IPAD, null, { touch: '1' }); chk('iPad (iPadOS se presenta como Mac)', r.s === 303, r);
r = await go('POST', '/j/' + tokX + '/activar', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131', null, { touch: '0' }); chk('PC Linux sin pantalla táctil → rechazado', r.s === 403, r);
{ // enlace alargado después de caducar el permiso del móvil
  const k = 't:' + sha(tokA), v = JSON.parse(store.get(k)); store.set(k, JSON.stringify({ ...v, old: Date.now() - 1 }));
  r = await go('GET', '/j/' + tokA + '/', IPH); chk('alargado: otro móvil sigue sin entrar', r.s === 403, r.s);
  r = await go('GET', '/j/' + tokA + '/', AND); chk('alargado: el mismo móvil recupera su permiso', r.game && r.ck === ckA, r.s);
  r = await go('GET', '/j/' + tokA + '/', AND); chk('alargado: solo una vez', r.s === 403, r.s);
}
const recA = JSON.parse(store.get('t:' + sha(tokA))); recA.exp = Date.now() - 1; store.set('t:' + sha(tokA), JSON.stringify(recA));
r = await go('GET', '/j/' + tokA + '/', AND, ckA); chk('tras caducar, ni con su cookie', r.s === 410, r);
// ---- panel de entregas ----
const PT = 'P'.repeat(43), tk = (p, n) => crypto.createHmac('sha256', PT).update(p + '-' + n).digest().subarray(0, 18).toString('base64url'), exp = Date.now() + 864e6;
store.set('p:' + sha(PT), JSON.stringify({ lotes: [['android', 2], ['iphone', 2]], exp }));
for (const p of ['android', 'iphone']) for (const n of [1, 2]) store.set('t:' + sha(tk(p, n)), JSON.stringify({ platform: p, exp }));
const api = async (path, body) => { const r = await W.fetch(new Request(O + '/panel/' + PT + path, body ? { method: 'POST', body: JSON.stringify(body) } : {}), env); return { s: r.status, t: await r.text() }; };
let q = await W.fetch(new Request(O + '/panel/' + 'X'.repeat(43) + '/'), env); chk('panel con código falso', q.status === 404, q.status);
q = await api('/'); chk('panel: 4 tarjetas con su enlace', q.s === 200 && ['android', 'iphone'].every(p => [1, 2].every(n => q.t.includes(tk(p, n)))), q.s);
q = await api('/entrega', { i: 0, to: 'Ana <b>', at: 1000 }); chk('panel: marcar entregado', q.s === 200, q);
q = await api('/entrega', { i: 0, to: 'Luis', at: 2000 }); chk('panel: no se puede dar dos veces', q.s === 409 && JSON.parse(q.t).to === 'Ana <b>', q);
q = await api('/estado'); chk('panel: estado guardado', JSON.parse(q.t)[0].to === 'Ana <b>' && !JSON.parse(q.t)[1].at, q.t);
q = await api('/entrega', { i: 9, to: 'x', at: 1 }); chk('panel: tarjeta inexistente', q.s === 400, q.s);
q = await api('/entrega', { i: 0, undo: 1, at: 3000 }); chk('panel: deshacer', q.s === 200 && JSON.parse((await api('/estado')).t)[0].undo === true, q.s);
r = await go('POST', '/j/' + tk('iphone', 1) + '/activar', IPH, null, { touch: '1' }); q = JSON.parse((await api('/estado')).t); chk('panel: muestra la activación', r.s === 303 && q[2].claimed > 0 && !q[3].claimed, q[2]);
q = await api('/entrega', { i: 2, to: 'Eva', at: 4000 }); chk('panel: uno ya activado no se entrega', q.s === 409, q);
for (const x of res) console.log(x.join('  ')); process.exit(res.every(x => x[0] === 'OK ') ? 0 : 1);
