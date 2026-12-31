// Idiomas: todo lo que se pinta tiene traducción, cabe en su sitio y el selector funciona. node tests/idiomas.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), shots = path.join(root, 'tests/shots'); fs.mkdirSync(shots, { recursive: true });
const b = await chromium.launch(); let bad = 0; const chk = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FALLO', n, ok ? '' : JSON.stringify(i, null, 1)); };
// recorre todas las pantallas; paso(nombre) se llama tras pintar cada una
const TOUR = `(step) => {
  const g = G.game, I = G.Input, ctx = G.canvas.getContext('2d'), show = n => { g.fade = 0; g.render(ctx); step(n); };
  const clean = () => { g.menu = g.dialog = g.toast = g.banner = g.bark = null; g.state = 'play'; g.cutscene = false; };
  for (const r of G.world.list) G.genRoom(r);
  localStorage.clear(); const full = () => { const m = g.menu; m.t0 = -9; show('título'); if (m.tight.length) step.bad && step.bad('portada no cabe: ' + m.tight.join()); };
  g.toTitle(); full(); { const s = G.newSave(); for (const r of G.world.list) { s.bell = r.id; g.menu = g.titleMenu(s); full(); } } g.newsMenu(() => { }); show('novedades'); g.toTitle(); g.newGame();
  for (const [st, cards] of [['intro', G.PROLOGUE], ['ending', G.ENDINGS.normal], ['ending', G.ENDINGS.true]]) { g.state = st; g.endKind = cards === G.ENDINGS.true ? 'true' : 'normal'; cards.forEach((_, i) => { g.introI = i; g.introT = 1; show('carta'); }); }
  g.respawnAtBell(); g.save.cleared = 1; g.state = 'credits'; g.creditsT = 1; show('créditos'); clean();
  const NPC = {}, play = g.playScene; g.playScene = l => { NPC[l[0][1]] = l; }; for (const n of ['tula', 'mabu', 'kesh', 'doa']) g.talk(n); g.playScene = play;
  const scenes = [...Object.values(G.SCENES), ...Object.values(NPC), ...G.ECHOES.map(e => [['sys', '— ECO PERDIDO (3/20) —'], ['sys', e[0] + ': «' + e[1] + '»']])];
  for (const s of scenes) s.forEach((l, i) => { g.dialog = new G.Dialog(s, () => { }); g.dialog.i = i; g.dialog.chars = G.T(l[1]).length; g.state = 'dialog'; show('diálogo'); }); clean();
  for (const k in G.BOSS_TITLES) { const T = G.BOSS_TITLES[k]; g.banner = { title: T[0], sub: T[1], t: 1, dur: 3, boss: 1 }; show('jefe ' + k); }
  for (const k in G.BIOMES) { g.banner = { title: G.BIOMES[k].name, sub: G.BIOMES[k].sub, t: 1, dur: 3 }; show('bioma ' + k); } clean();
  const toast = (a, b) => { g.toast = { title: a, sub: b, t: 1, dur: 3 }; show('aviso ' + a); };
  for (const dev of ['touch', 'keys']) { I.lastDevice = dev; const real = g.showToast; g.showToast = (a, b) => toast(a, b);
    for (const k in G.ABILITY_INFO) { G.Audio.sfx = () => { }; g.grant(k); g.save.maxHp = 5; }
    g.save.flags = {}; g.loadRoom('C5'); g.save.flags['t:C5'] = 1; g.enemies = [new G.Enemy('ghost', 0, 0, 'E')]; g.echoTip(G.world.rooms.V1); g.enemies = [];
    for (const own of [0, 1]) for (const m of [['Cristal de sal ámbar', own ? 'Lánzate contra él con DASH.' : 'Necesitas más impulso para romperlo.'], ['Suelo agrietado', own ? 'Desde el aire: ABAJO + DASH.' : 'Un golpe muy fuerte desde arriba podría romperlo.'], ['Sal Viva', own ? 'Usa tu ECO cerca de ella.' : 'Tu eco aún no es lo bastante profundo.'], ['Sello del Latido', 'Se abre con la llave del Consejo.']]) { toast(...m); }
    toast('La Sal Viva tiembla... pero resiste', 'Tu eco aún no es lo bastante profundo.'); toast('Partida guardada', 'Kayra late bajo tus pies.'); toast('No tienes sal suficiente', 'Necesitas 320 ◆'); toast('La tormenta te devuelve a la campana', 'Perdiste 120 ◆ de sal');
    toast('Mueve, salta y golpea', dev === 'touch' ? 'Joystick: mover y saltar (arriba) · GOLPE · ECO' : 'Flechas · Espacio salta · X golpea · E eco'); toast('¡Juego completo desbloqueado!', 'Gracias por apoyar Eco de Sal. Todo Kayra te espera.'); for (const s of G.SHOP) toast(s.name, s.desc);
    g.showToast = real; clean();
    for (const have of [0, 1]) { g.save.ab = have ? { dash: 1, djump: 1, slam: 1, hook: 1, deep: 1 } : {}; G.Touch.enabled = dev === 'touch'; G.Touch.layout(); show('jugando');
      for (const l of ['Descansar', 'Hablar', 'Comerciar']) { g.interact = { x: g.cam.x + 300, y: g.cam.y + 200, label: l }; show('botón ' + l); } g.interact = null;
      g.controlsHelp(() => { }); show('controles'); for (const c of G.GUIDE.cards) { g.menu = new G.Guide(c[0], {}); const n = dev === 'touch' && !have ? 20 : 2; for (let k = 0; k < n; k++) { g.t += 0.23; show('ficha ' + c[0]); } } clean(); }
    for (const z of dev === 'touch' ? [1, 2.5] : [1]) { for (const r of G.world.list) g.save.visited[r.id] = 1; G.MapView.open(); G.MapView.z = z; for (const r of G.world.list) { const was = g.room; g.room = r; show('mapa'); g.room = was; } G.MapView.close(); clean(); } }
  I.lastDevice = 'touch'; g.loadRoom('V3'); g.save.salt = 1234; clean();
  for (const n of [0, 20]) { g.save.echoes = {}; for (let i = 0; i < n; i++) g.save.echoes[i] = 1; g.echoesMenu(() => { }); for (let s = 0; s < 20; s++) { g.menu.scrollTo(s); show('ecos'); } }
  { const f = g.save.flags, room = g.room; for (const all of [0, 1]) { for (const r of G.world.list) if (r.o.boss || r.o.mini) { if (all) f['b:' + r.id] = 1; else delete f['b:' + r.id]; } g.clapperMenu(); show('badajos'); g.trialsMenu(); show('desafíos'); for (let i = 0; i < 20; i++) { g.menu.scrollTo && g.menu.scrollTo(i); show('desafíos'); } }
    for (const b in G.BIOMES) for (const old of [undefined, 1, 99]) { g.trial = { kind: 'waves', bio: b, key: 'w' + b, wave: 1, t: 12.3, wait: 1 }; show('reto'); g.pauseMenu(); show('pausa del reto'); clean(); g.banner = { title: 'Oleada 2/3', sub: G.BIOMES[b].name, t: 1, dur: 3 }; show('oleada'); g.save.best = { ['w' + b]: old }; if (old === undefined) delete g.save.best['w' + b]; G.Trials.win(); g.toast.t = 1; show('premio'); g.timers = []; clean(); }
    g.trial = null; g.save.best = {}; for (const id in G.CLAPPERS) toast(G.CLAPPERS[id].name, 'Nuevo núcleo: póntelo en cualquier campana.'); g.save.flags = {}; g.enemies = [new G.Elite('crawler', 0, 0, 'V')]; g.echoTip(G.world.rooms.V1); g.toast.t = 1; show('élite'); g.enemies = []; for (const r of G.world.list) if (r.o.boss || r.o.mini) f['b:' + r.id] = 1; g.save.flags = f; clean(); }
  globalThis.AndroidBridge = { storeBuy() { }, storeRestore() { }, storeState: () => '{}' }; G.Store.price = '2,99 €';
  g.pauseMenu(); show('pausa'); g.optionsMenu(() => { }); for (const c of [0.7, 0.85, 1]) { g.opts.ctrl = c; g.opts.lowFx = c === 1; show('opciones'); } g.opts.ctrl = 0.7; g.opts.lowFx = false;
  for (const up of [0, 1, 2, 3]) { for (const s of G.SHOP) g.save.up[s.id] = Math.min(up, s.max); g.shopMenu(); show('tienda'); }
  for (const who of ['doa', 'mabu', 'kesh']) { const o = g.room.o.npc; g.room.o.npc = who; g.shopMenu(); show('tienda ' + who); g.room.o.npc = o; }
  for (const r of G.world.list) { g.save.bells[r.id] = 1; } for (const r of G.world.list) { const was = g.room; g.room = r; g.restMenu(); show('campana'); g.room = was; } g.travelMenu(G.world.list.map(r => r.id)); for (let s = 0; s < 50; s++) { g.menu.scrollTo(s); show('viajar'); }
  for (const end of [0, 1]) { G.Store.note = ''; G.Store.menu(() => { }, end); show('compra'); G.Store.pending = !end; for (const e of ['none', 'error', 'pending']) { G.Store.onState({ event: e, price: '2,99 €', pending: !end }); show('compra ' + e); } } for (const n of ['Abriendo Google Play…', 'No se ha podido abrir Google Play.', 'Buscando tu compra…']) { G.Store.note = n; show('compra'); }
  delete globalThis.AndroidBridge; G.Store.note = ''; G.Store.price = ''; clean();
  for (const s of ['El polvo se levanta...', 'Las tres voces se funden en una.', ...['campana_p2', 'campana_p3'].map(k => G.SCENES[k][0][1])]) { g.bark = { who: 'voz', text: s, t: 1, dur: 3 }; show('frase'); }
  for (const s of ['¡PARADA!', '¡ATURDIDO!', '¡GUARDIA ROTA!', '¡CONTRAGOLPE!']) { G.FX.text(g.cam.x + 200, g.cam.y + 200, s, '#fff'); show('texto'); } clean(); g.state = 'dead'; g.deadT = 2; show('muerte'); clean();
  g.writeSave(); g.toTitle(); g.menu.items.find(i => i.label === 'Nueva partida').action(); show('borrar'); g.toTitle();
}`;
const open = async (locale, vp = { width: 844, height: 390 }) => { const page = await (await b.newContext({ viewport: vp, locale, hasTouch: true })).newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); await page.goto('file://' + path.join(root, 'game/dist/index.html')); await page.waitForFunction(() => window.G && G.__ready); return page; };
await Promise.all([
  (async () => { // 1. cobertura: se apunta en español todo lo que se pinta y se exige traducción en los tres idiomas
    const p = await open('es-ES'); const r = await p.evaluate(tour => {
      const seen = new Set(), T = G.T, W = G.wrap; G.T = s => { if (typeof s === 'string') seen.add(s); return T(s); }; G.wrap = (c, s) => { G.T(s); return []; };
      (0, eval)(tour)(() => { }); G.T = T; G.wrap = W; const miss = {}, holes = [];
      for (const k in G.LANG) for (const t of G.LANG[k]) if ((k.match(/\{\d\}/g) || []).sort().join() !== (t.match(/\{\d\}/g) || []).sort().join() || !t.trim()) holes.push(k);
      const same = /^(◀ Español ▶|(DASH|Shift \/ C)  ›|ECO DE SAL|Español|English|[A-Z◀▶↑x\d :./+%°,€◆hmI]*|DASH|Dash|Shift \/ C)$/;
      for (const l of ['en', 'zh', 'ja']) { G.setLang(l); miss[l] = [...seen].filter(s => /[A-Za-zÀ-ÿ]{2}/.test(s) && !same.test(s) && !(Object.hasOwn(G.LANG, s)) && G.T(s) === s);
        // un hueco de plantilla también debe quedar traducido
        if (l !== 'en') miss[l].push(...[...seen].filter(s => !same.test(s) && /[áéíóúñ¿¡]/.test(G.T(s))).map(s => 'mezcla: ' + G.T(s))); }
      return { n: seen.size, miss, holes };
    }, TOUR);
    chk(`todo lo que se pinta (${r.n} textos) está traducido`, !Object.values(r.miss).flat().length, r.miss); chk('las plantillas conservan sus huecos', !r.holes.length, r.holes); chk('recorrido sin errores', !p.errs.length, p.errs.slice(0, 3));
  })(),
  ...['es-ES', 'en-US', 'zh-TW', 'ja-JP'].flatMap(loc => [['móvil', 844, 390], ['4:3', 512, 384]].map(async ([dev, width, height]) => { // 2. que quepa
    const p = await open(loc, { width, height }), l = loc.slice(0, 2); const r = await p.evaluate(tour => {
      const g = G.game, ctx = G.canvas.getContext('2d'), over = new Set(), FT = ctx.fillText; let cur = [];
      ctx.fillText = (s, x, y) => { const m = ctx.getTransform(), k = m.a / G.S, w = ctx.measureText(s).width * k, X = m.e / G.S + x * k, L = ctx.textAlign === 'center' ? X - w / 2 : ctx.textAlign === 'right' ? X - w : X; cur.push([s, L, L + w]); FT(s, x, y); };
      const step = n => { const M = g.menu;
        for (const [s, a, z] of cur) if (g.state !== 'map' && (a < 2 || z > G.VW - 2)) over.add(n + ' fuera de pantalla: ' + G.T(s)); cur = [];
        if (g.toast) { const w = Math.min(420, G.VW - 40); if (g.toastW > w - 10) over.add(n + ' aviso ancho'); ctx.font = 'bold 14px ' + G.FONT_T; if (ctx.measureText(g.toast.title).width > w - 10) over.add(n + ' título de aviso'); }
        if (g.state === 'dialog') { const c = G.CHARS[g.dialog.lines[g.dialog.i][0]], w = Math.min(560, G.VW - 40); ctx.font = '13px ' + G.FONT; const L = G.wrap(ctx, g.dialog.lines[g.dialog.i][1], w - (c.name ? 82 : 28)); if (L.length > (c.name ? 3 : 4)) over.add('diálogo de ' + L.length + ' líneas: ' + L.join('/')); }
        if (g.state === 'menu' && M && M.card && M.textBottom > M.limit) over.add(n + ' ficha se sale ' + (M.textBottom - M.limit));
        if (g.state === 'menu' && M && M.items) { const w = M.opts.w || 300; ctx.font = '13px ' + G.FONT; for (const it of M.items) { const v = x => typeof x === 'function' ? x() : x, W = x => x ? ctx.measureText(x).width : 0; if (W(v(it.label)) + W(v(it.right)) + (it.right ? 8 : 0) > w - 40) over.add(n + ' fila: ' + G.T(v(it.label)) + ' | ' + G.T(v(it.right))); ctx.font = '11px ' + G.FONT; if (W(it.sub) > w - 40) over.add(n + ' explicación: ' + G.T(it.sub)); ctx.font = '13px ' + G.FONT; } if (M.opts.footer && M.footW > w - 16) over.add(n + ' pie'); }
        if (g.interact) { ctx.font = 'bold 10px ' + G.FONT; if (ctx.measureText('↑ / W ' + g.interact.label).width > 94) over.add('botón ' + G.T(g.interact.label)); } };
      step.bad = s => over.add(s); (0, eval)(tour)(step); return { over: [...over], lang: G.lang, html: document.documentElement.lang };
    }, TOUR);
    chk(`${l} ${dev}: idioma detectado`, r.lang === l, r); chk(`${l} ${dev}: todo cabe`, !r.over.length, r.over); chk(`${l} ${dev}: sin errores JS`, !p.errs.length, p.errs.slice(0, 3));
    if (dev === 'móvil' && l !== 'es') { // hoja de revisión
      await p.evaluate(() => { const g = G.game, src = G.canvas, ctx = src.getContext('2d'), c = document.createElement('canvas'), W = 844, H = 390; c.width = W * 2; c.height = H * 5; const x = c.getContext('2d'); let i = 0;
        const snap = f => { g.fade = 0; g.toast = g.banner = null; f(); g.render(ctx); x.drawImage(src, i % 2 * W, (i >> 1) * H, W, H); i++; };
        G.Input.lastDevice = 'touch'; G.Touch.enabled = true; localStorage.clear();
        snap(() => g.toTitle()); snap(() => { g.newGame(); g.menu = null; g.introI = 2; g.introT = 1; g.state = 'intro'; }); g.respawnAtBell(); g.loadRoom('V3'); Object.assign(g.save.ab, { dash: 1, hook: 1, djump: 1 }); G.Touch.layout(); g.save.salt = 240;
        snap(() => { g.dialog = new G.Dialog(G.SCENES.v3, () => { }); g.dialog.i = 5; g.dialog.chars = 999; g.dialog.chars = G.T(G.SCENES.v3[5][1]).length; g.state = 'dialog'; }); g.dialog = null; snap(() => { g.state = 'play'; g.interact = null; g.toast = { title: 'Aquí hay plataformas que no ves', sub: 'Pulsa ECO: el eco las muestra unos segundos y podrás pisarlas.', t: 1, dur: 4 }; });
        snap(() => g.shopMenu()); snap(() => { g.menu = new G.Guide('eco', {}); g.t += 1.2; }); snap(() => g.controlsHelp(() => { })); snap(() => g.optionsMenu(() => { }));
        snap(() => { for (const r of G.world.list) g.save.visited[r.id] = 1; g.menu = null; G.MapView.open(); G.MapView.z = 2.5; }); snap(() => { G.MapView.close(); g.state = 'play'; g.banner = { title: G.BOSS_TITLES.oyama[0], sub: G.BOSS_TITLES.oyama[1], t: 1, dur: 3, boss: 1 }; }); window.__s = c.toDataURL('image/png'); });
      fs.writeFileSync(path.join(shots, `idioma_${l}.png`), Buffer.from((await p.evaluate(() => window.__s)).split(',')[1], 'base64'));
    }
  })),
  (async () => { // 3. selector: cambia al momento, se recuerda y la partida no se toca
    const p = await open('fr-FR'); const r = await p.evaluate(() => { const g = G.game, o = [G.lang]; g.optionsMenu(() => g.toTitle()); const it = g.menu.items[0]; for (let i = 0; i < 4; i++) { it.adjust(1); o.push(G.lang + ':' + G.T('Continuar')); } it.adjust(-1); o.push(G.lang); return o; });
    await p.reload(); await p.waitForFunction(() => window.G && G.__ready); r.push(await p.evaluate(() => G.lang)); chk('selector de idioma', r.join() === 'en,zh:繼續,ja:つづける,es:Continuar,en:Continue,es,es', r); chk('selector sin errores', !p.errs.length, p.errs);
  })()
]);
await b.close(); process.exit(bad ? 1 : 0);
