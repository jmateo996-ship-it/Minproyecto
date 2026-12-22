// Controles táctiles: salto en el joystick, GOLPE/ECO/CURAR/PARAR y botón contextual. node tests/touch.mjs
import { createRequire } from 'module'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready);
await page.evaluate(() => { const g = G.game; g.newGame(); g.respawnAtBell(); for (const k in G.SCENES) g.save.flags['s:' + k] = 1; g.enemies = []; });
// toque en coordenadas lógicas del juego
const T = (type, id, lx, ly) => page.evaluate(({ type, id, lx, ly }) => {
  const c = G.canvas, r = c.getBoundingClientRect();
  const t = new Touch({ identifier: id, target: c, clientX: r.left + lx / G.VW * r.width, clientY: r.top + ly / G.VH * r.height });
  c.dispatchEvent(new TouchEvent(type, { changedTouches: [t], touches: type === 'touchend' ? [] : [t], cancelable: true, bubbles: true }));
}, { type, id, lx, ly });
const st = () => page.evaluate(() => { const p = G.game.player; return { vy: p.vy, ground: p.onGround, atk: p.atkT, x: p.x, echo: G.game.echoT, cur: { ...G.Input.cur } }; });
const res = [];
const W = await page.evaluate(() => G.VW), H = 360;
const btn = a => page.evaluate(a => { const b = G.Touch.active().find(b => b.a === a); return b && [b.x, b.y]; }, a);
await page.waitForTimeout(400);
// 1) joystick arriba = salto
await T('touchstart', 1, 80, H - 80); await T('touchmove', 1, 82, H - 120); await page.waitForTimeout(120);
let s = await st(); res.push(['joystick arriba salta', s.vy < -100 && !s.ground]);
// bajar y volver a subir = doble salto (sin habilidad no debe romper nada)
await T('touchmove', 1, 82, H - 82); await page.waitForTimeout(50); s = await st(); res.push(['al bajar suelta el salto', !s.cur.jump]);
await T('touchend', 1, 82, H - 82); await page.waitForTimeout(700);
// 2) diagonal arriba-derecha salta y se mueve
await T('touchstart', 2, 80, H - 80); await T('touchmove', 2, 108, H - 108); await page.waitForTimeout(80);
s = await st(); res.push(['diagonal salta y avanza', s.cur.jump && s.cur.right]); await T('touchend', 2, 120, H - 120); await page.waitForTimeout(700);
// 3) botones en su sitio nuevo
const pos = { attack: await btn('attack'), echo: await btn('echo'), parry: await btn('parry'), heal: await btn('heal') };
const big = await page.evaluate(() => { const b = G.Touch.buttons; return { atkR: b.find(q => q.a === 'attack').r, maxX: Math.max(...b.filter(q => !q.top && q.a !== 'hook' && q.a !== 'use').map(q => q.x)), stickR: G.Touch.stickR, k: G.Touch.scale() }; });
res.push(['controles más pequeños (escala ' + big.k + ')', big.atkR <= 31 * 0.75 && big.stickR <= 50 * 0.75]);
res.push(['GOLPE donde estaba SALTO (abajo a la derecha)', pos.attack[0] === big.maxX && pos.attack[1] > H - 60]);
res.push(['ECO donde estaba GOLPE (a su izquierda, abajo)', pos.echo[0] < pos.attack[0] && pos.echo[1] > pos.attack[1]]);
res.push(['CURAR antes de PARAR', pos.heal[0] < pos.parry[0] && pos.heal[1] === pos.parry[1]]);
res.push(['sin botón SALTO', !(await btn('jump'))]);
await T('touchstart', 3, ...pos.attack); await page.waitForTimeout(60); s = await st(); res.push(['GOLPE ataca', s.atk > 0]); await T('touchend', 3, ...pos.attack);
await page.waitForTimeout(300);
await T('touchstart', 4, ...pos.echo); await page.waitForTimeout(100); await T('touchend', 4, ...pos.echo); await page.waitForTimeout(60); s = await st(); res.push(['ECO emite eco', s.echo > 0]);
// 4) botón contextual junto a la campana; joystick arriba ya NO interactúa
await page.evaluate(() => { const g = G.game, it = g.items.find(i => i.kind === 'bell'); g.player.place(it.x - 8, it.y - 40); g.player.vx = 0; });
await page.waitForTimeout(300);
const use = await btn('use'); res.push(['aparece botón DESCANSAR', !!use]);
await T('touchstart', 5, 80, H - 80); await T('touchmove', 5, 80, H - 120); await page.waitForTimeout(100); await T('touchend', 5, 80, H - 130);
res.push(['joystick arriba no abre menú', await page.evaluate(() => G.game.state === 'play')]);
await page.waitForTimeout(900);
await T('touchstart', 6, ...use); await page.waitForTimeout(80); await T('touchend', 6, ...use); await page.waitForTimeout(80);
res.push(['botón abre menú de campana', await page.evaluate(() => G.game.state === 'menu')]);
await page.screenshot({ path: path.join(root, 'tests/shots/touch_menu.png') });
await page.evaluate(() => { G.game.menu = null; G.game.state = 'play'; }); await page.waitForTimeout(200);
await page.screenshot({ path: path.join(root, 'tests/shots/touch_layout.png') });
const mp = await btn('map'); await T('touchstart', 7, ...mp); await page.waitForTimeout(60); await T('touchend', 7, ...mp); await page.waitForTimeout(150);
res.push(['MAPA abre el mapa', await page.evaluate(() => G.game.state === 'map')]);
await page.screenshot({ path: path.join(root, 'tests/shots/map.png') });
// 5) la ayuda táctil incluye el gancho y cabe entera sin desplazarse
await page.evaluate(() => { G.game.controlsHelp(() => { }); }); await page.waitForTimeout(150);
const help = await page.evaluate(() => ({ items: G.game.menu.items.map(i => [i.label, i.right]), rows: G.game.menu.rects.filter(r => !r.back).length }));
res.push(['la ayuda táctil explica el GANCHO', help.items.some(([a, d]) => a === 'Gancho' && /^GANCHO/.test(d))]);
res.push(['la ayuda dice dónde se aprende el doble salto', help.items.some(([a, d]) => a === 'Doble salto' && /Pastor/.test(d))]);
res.push(['la ayuda táctil cabe entera (' + help.rows + '/' + help.items.length + ' filas)', help.rows === help.items.length]);
await page.screenshot({ path: path.join(root, 'tests/shots/touch_help.png') });
let bad = 0; for (const [n, ok] of res) { console.log(ok ? 'OK ' : 'FALLO', n); if (!ok) bad++; }
console.log(errs.length ? 'ERRORES: ' + errs.join('\n') : 'sin errores JS');
await b.close(); process.exit(bad || errs.length ? 1 : 0);
