// Juego completo con una tienda simulada (la compra real solo se puede probar desde Google Play). node tests/compra.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), b = await chromium.launch(); let bad = 0;
const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i)); };
await Promise.all([['movil', 844, 390], ['tablet', 1024, 768]].map(async ([name, width, height]) => {
  const c = (n, ok, i) => chk(name + ': ' + n, ok, i), page = await (await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })).newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { const L = localStorage, st = () => JSON.parse(L.mock || '{"owned":false,"price":"2,99 €","ready":true,"pending":false}');
    globalThis.mock = { calls: [], set(o, event) { const s = Object.assign(st(), o); L.mock = JSON.stringify(s); G.Store.onState(Object.assign({}, s, event ? { event } : {})); } };
    globalThis.AndroidBridge = { load: () => L.msave || '', save: s => { L.msave = s; }, storeState: () => JSON.stringify(st()), storeBuy: () => mock.calls.push('buy'), storeRestore: () => mock.calls.push('restore') }; });
  // desde una dirección web: con file:// Chromium a veces pierde localStorage al recargar si el equipo va cargado
  await page.route('http://juego.test/', r => r.fulfill({ path: path.join(root, 'game/dist/index.html'), contentType: 'text/html; charset=utf-8' }));
  const open = async () => { await page.goto('http://juego.test/'); await page.waitForFunction(() => window.G && G.__ready); await page.waitForTimeout(100); };
  const st = () => page.evaluate(() => ({ s: G.game.state, room: G.game.room && G.game.room.id, store: !!(G.game.menu && G.game.menu.store), note: G.Store.note, lim: G.Store.limited, calls: mock.calls.join(), items: G.game.menu ? G.game.menu.items.map(i => i.label) : [], fits: G.game.menu ? (G.game.menu.subW || 0) <= G.game.menu.opts.w - 44 && (G.game.menu.footW || 0) <= G.game.menu.opts.w - 20 : true }));
  const tap = async l => { await page.waitForTimeout(80); const p = await page.evaluate(l => { const m = G.game.menu, r = m && m.rects.find(r => !r.back && String(m.items[r.i].label).startsWith(l)), q = G.canvas.getBoundingClientRect(); return r && [q.left + (r.x + r.w / 2) / G.VW * q.width, q.top + (r.y + r.h / 2) / G.VH * q.height]; }, l); if (!p) return c('fila ' + l, false, await st()); await page.touchscreen.tap(...p); await page.waitForTimeout(120); };
  await open(); let s = await st(); c('el título no lleva botón de juego completo', s.lim && s.items.includes('Nueva partida') && !s.items.includes('Juego completo'), s);
  // partida: vencer al Pastor → premio y oferta; las puertas de pago no dejan pasar
  await page.evaluate(() => { const g = G.game; g.newGame(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.respawnAtBell(); g.save.ab.dash = 1; g.loadRoom('C7'); g.player.place(g.room.gen.W * 16, g.room.gen.floorRow * 32 - 40); g.startBoss(); g.player.iT = 99; });
  await page.evaluate(() => { const g = G.game; for (let i = 0; i < 10; i++) { if (g.dialog) g.dialog.onEnd(); g.update(1 / 60); } g.boss.kill(); for (let i = 0; i < 60 * 12 && !(g.menu && g.menu.store); i++) { if (g.dialog) g.dialog.onEnd(); g.enemies = []; g.update(1 / 60); } }); await page.waitForTimeout(100);
  s = await st(); c('tras el Pastor se ofrece el juego completo', s.store && await page.evaluate(() => !!G.game.save.ab.djump), s); c('los textos caben', s.fits); await page.screenshot({ path: path.join(root, 'tests/shots/compra_' + name + '.png') });
  await tap('Ahora no'); c('«Ahora no» deja seguir jugando', (await st()).s === 'play');
  // todas las puertas entre parte gratuita y de pago, en su dirección real
  const cross = () => page.evaluate(() => { const g = G.game, out = []; for (const l of G.world.links) for (const [from, to] of [[l.a, l.b], [l.b, l.a]]) { const F = G.Store.free(); if (!F.has(from) || F.has(to)) continue;
    g.menu = null; g.state = 'play'; g.offerAt = 0; g.loadRoom(from); const r = g.room, d = r.doors.find(d => d.to === to), p = g.player, W = r.gen.W * 32, H = r.gen.H * 32; p.dead = false; p.hp = 5;
    if (d.side === 'L' || d.side === 'R') { p.place(d.side === 'L' ? -20 : W + 2, ((d.idx + 1) * G.CH - 3) * 32 + 8); } else p.place((d.idx * G.CW + 11) * 32, d.side === 'U' ? -p.h - 4 : H + 4);
    g.checkExit(); const stay = g.room.id === from, inside = p.x >= 0 && p.x + p.w <= W && p.y >= -p.h && p.y <= H; out.push({ via: from + '→' + to + ' ' + d.side, stay, inside, offer: !!(g.menu && g.menu.store) }); }
    g.menu = null; g.state = 'play'; g.loadRoom('V3'); return out; });
  let x = await cross(); c(`las ${x.length} puertas de pago ofrecen y no encierran`, x.length > 3 && x.every(q => q.stay && q.inside && q.offer), x);
  // saltar de verdad por la puerta V3→V5: vuelve al suelo y puede seguir
  const jump = await page.evaluate(() => { const g = G.game, p = g.player; g.loadRoom('V3'); const d = g.room.doors.find(d => d.to === 'V5'); g.offerAt = 0; p.place((d.idx * G.CW + 11) * 32, 60); p.vy = -900; for (let i = 0; i < 60 && !g.menu; i++) g.update(1 / 60); const offered = !!g.menu; if (g.menu) g.menu.opts.back(); for (let i = 0; i < 180; i++) g.update(1 / 60); return { offered, room: g.room.id, ground: p.onGround, menu: !!g.menu }; });
  c('al subir por la Plaza se ofrece y se vuelve al suelo', jump.offered && jump.room === 'V3' && jump.ground && !jump.menu, jump);
  // compra
  await page.evaluate(() => { G.game.pauseMenu(); }); s = await st(); c('la pausa no lleva botón de juego completo', s.items.length > 2 && !s.items.includes('Juego completo'), s);
  await page.evaluate(() => { const g = G.game; g.menu = null; g.state = 'play'; g.offerAt = 0; g.loadRoom('V3'); const d = g.room.doors.find(d => d.to === 'V5'); g.player.place((d.idx * G.CW + 11) * 32, -60); g.checkExit(); }); await tap('Desbloquear'); s = await st(); c('comprar llama a Google Play', s.calls === 'buy', s);
  for (const [ev, re] of [['cancel', /^$/], ['error', /conectar/], ['none', /ninguna compra/]]) { await page.evaluate(e => mock.set({}, e), ev); s = await st(); c(ev + ': sigue bloqueado y lo explica', s.lim && s.store && re.test(s.note), s); await page.waitForTimeout(60); c(ev + ': cabe', (await st()).fits); }
  await page.evaluate(() => mock.set({ pending: true }, 'pending')); await page.waitForTimeout(60); s = await st(); c('pago pendiente no desbloquea', s.lim && /pendiente/i.test(s.note) && s.fits, s);
  await tap('Ya lo compré'); c('restaurar llama a Google Play', (await st()).calls === 'buy,restore');
  await page.evaluate(() => mock.set({ owned: true, pending: false }, 'bought')); s = await st(); c('comprado: desbloquea y vuelve', !s.lim && !s.store && !s.items.includes('Juego completo'), s);
  await page.evaluate(() => { const g = G.game; g.menu = null; g.state = 'play'; g.loadRoom('V3'); const d = g.room.doors.find(d => d.to === 'V5'); g.player.place((d.idx * G.CW + 11) * 32, -60); g.checkExit(); }); c('comprado: la puerta deja pasar', (await st()).room === 'V5');
  // sigue comprado al reabrir (sin conexión) y reembolso con la partida guardada en zona de pago
  await page.evaluate(() => { const g = G.game; g.save.bell = 'J2'; g.save.bells.J2 = 1; g.writeSave(); }); await open(); s = await st(); c('al reabrir sigue comprado', !s.lim && !s.items.includes('Juego completo'), s);
  await page.evaluate(() => mock.set({ owned: false })); s = await st(); c('reembolso: vuelve a la parte gratuita', s.lim && await page.evaluate(() => G.Store.locked('J2')), s);
  await tap('Continuar'); s = await st(); c('reembolso: la partida continúa en zona gratuita', s.s === 'play' && s.room === 'V1', s); await page.evaluate(() => mock.set({ owned: true })); c('recomprado: conserva su campana', await page.evaluate(() => { G.game.respawnAtBell(); return G.game.room.id === 'J2'; }));
  c('sin errores JS', !errs.length, errs.slice(0, 2)); await page.close();
}));
// la web (sin Google Play) no limita nada
{ const page = await b.newPage(); await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready); chk('web: juego entero y sin oferta', await page.evaluate(() => !G.Store.limited && !G.game.menu.items.some(i => i.label === 'Juego completo') && !G.Store.locked('K2'))); }
await b.close(); process.exit(bad ? 1 : 0);
