// Se inyecta en game/dist/index.html: prepara cada toma con el motor real y compone el fotograma vertical 1080×1920.
(function () {
'use strict';
const G = window.G, g = G.game, I = G.Input, A = G.Auto, TILE = G.TILE;
const OW = 1080, OH = 1920, PX = 0, PY = 560, PW = 1080, PH = 810; // panel del juego
const GOLD = '#ffcf5a', FONT = 'Inter, "Inter Display", system-ui, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

const R = window.R = {
  out: null, o: null, small: null, s: null, shot: null, lt: 0, scripted: [],

  init() {
    window.requestAnimationFrame = () => 0; // paramos el bucle real: aquí manda el render del vídeo
    G.Touch.draw = () => {}; A.draw = () => {};
    g.showToast = () => {};
    g.playScene = (lines, then) => { g.cutscene = false; then && then(); }; // sin diálogos en el vídeo
    g.writeSave = () => {};
    this.out = document.createElement('canvas'); this.out.width = OW; this.out.height = OH; this.o = this.out.getContext('2d');
    this.small = document.createElement('canvas'); this.small.width = 54; this.small.height = 96; this.s = this.small.getContext('2d');
    this.gctx = G.canvas.getContext('2d');
    return { VW: G.VW, VH: G.VH, S: G.S, cw: G.canvas.width, ch: G.canvas.height };
  },

  save() {
    const s = G.newSave();
    s.ab = { dash: 1, djump: 1, hook: 1, slam: 1, deep: 1 }; s.maxHp = 8; s.bowls = 2;
    for (const k in G.SCENES) s.flags['s:' + k] = 1;
    return s;
  },
  stand(r, fx) { // punto de suelo más cercano a una fracción del ancho de la sala
    const gen = r.gen, want = gen.W * fx; let best = null, bd = 1e9;
    for (const s of gen.stand) { if (!s.floor) continue; const d = Math.abs(s.x - want) + (s.y < gen.H * 0.4 ? 30 : 0); if (d < bd) { bd = d; best = s; } }
    return best || gen.stand[0];
  },
  place(x, y) { const p = g.player; p.place(x, y); p.vx = p.vy = 0; p.lastSafe = { x: p.x, y: p.y }; },
  step(n) { for (let i = 0; i < n; i++) { this.runScript(); g.update(1 / 60); if (g.state === 'dialog' && g.dialog) { g.dialog = null; g.state = 'play'; g.cutscene = false; } } },
  runScript() { const t = this.lt; for (const k of ['left', 'right', 'jump']) I.keys[k] = false; for (const s of this.scripted) if (t >= s[0] && t < s[1]) I.keys[s[2]] = true; },

  setup(shot) {
    this.shot = shot; this.lt = 0; this.scripted = []; this.shake = null;
    if (shot.scene === 'title' || shot.scene === 'card') return { ok: true };
    for (const r of G.world.list) { delete r.gen; delete r._nav; }
    G.clearRenderCaches(); G.FX.parts && (G.FX.parts.length = 0);
    g.save = this.save(); g.stats = {}; g.timers = []; g.dialog = null; g.menu = null; g.toast = null; g.locked = null; g.cutscene = false;
    g.auto = true; g.state = 'play'; g.room = null;
    A.on = true; A.reset(); A.manual = false; A.menuOpen = false; A.snaps = []; A.snapIdx = -1; A.snapRoom = null; A.v = {}; I.clear();
    g.player = new G.Player(g.save); g.player.hp = g.save.maxHp;
    const id = { velasal: 'V1', silent: 'C5', combat: 'J5', bigbell: 'V3', egg: 'E8' }[shot.scene] || shot.room;
    g.loadRoom(id); const r = g.room, gen = r.gen;
    let info = { room: id };
    if (shot.scene === 'boss') {
      const s = this.stand(r, id === 'K2' ? 0.3 : 0.35); this.place(s.x * TILE + 8, s.y * TILE - 40); g.snapCam();
      let n = 0; while (!g.bossShown && n < 60 * 20) { this.step(1); n++; }
      this.step(Math.round((shot.pre || 2) * 60));
      info.boss = !!(g.boss && g.boss.alive); info.hp = g.player.hp;
    } else if (shot.scene === 'velasal') {
      const b = g.bellPos(r); this.place(b.x - 8, b.y - 40); g.snapCam(); this.step(30);
    } else if (shot.scene === 'silent') {
      A.manual = true; const s = this.stand(r, 0.12); this.place(s.x * TILE + 8, s.y * TILE - 40); g.snapCam(); this.step(20);
      this.scripted = [[0.1, 2.8, 'right'], [0.9, 1.15, 'jump'], [1.9, 2.15, 'jump']];
    } else if (shot.scene === 'combat') {
      let best = null; for (const e of g.enemies) { if (!e.alive) continue; if (!best || Math.abs(e.x - gen.W * TILE * 0.4) < Math.abs(best.x - gen.W * TILE * 0.4)) best = e; }
      const s = this.stand(r, best ? (best.x - 150) / (gen.W * TILE) : 0.3); this.place(s.x * TILE + 8, s.y * TILE - 40); g.snapCam(); this.step(40);
    } else if (shot.scene === 'bigbell') {
      A.manual = true; const bb = g.items.find(i => i.kind === 'bigbell'); this.place(bb.x - 330, bb.y - 40); g.snapCam(); this.step(10);
      this.scripted = [[0, 0.75, 'right']];
    } else if (shot.scene === 'egg') {
      A.manual = true; const e = g.items.find(i => i.kind === 'egg'); this.place(e.x - 300, e.y - 40); g.snapCam(); this.step(10);
      this.scripted = [[0, 0.55, 'right']];
    }
    g.banner = null; g.fade = 0; g.toast = null; G.FX.flash = 0;
    return info;
  },

  // un fotograma de salida; t = tiempo global, lt = tiempo dentro de la toma
  frame(t, lt) {
    const shot = this.shot, o = this.o; this.lt = lt;
    if (shot.scene !== 'title' && shot.scene !== 'card') {
      for (const e of shot.echoAt || []) if (t >= e && t - 1 / 30 < e) g.echo(g.player);
      this.step(2); g.banner = null; g.interact = null; g.render(this.gctx);
    }
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.filter = 'none';
    if (shot.scene === 'card') return this.card(t, lt);
    // fondo: el propio plano, ampliado y desenfocado (barato: se reduce a 54×96 y se vuelve a ampliar)
    this.s.setTransform(1, 0, 0, 1, 0, 0);
    if (shot.scene === 'title') { this.s.setTransform(96 / 360, 0, 0, 96 / 360, -(480 * 96 / 360 - 54) * 0.4, 0); G.drawTitleScene(this.s, (shot.toff || 0) + lt, false); }
    else this.s.drawImage(G.canvas, (G.canvas.width - G.canvas.height * 54 / 96) / 2, 0, G.canvas.height * 54 / 96, G.canvas.height, 0, 0, 54, 96);
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(this.small, 0, 0, OW, OH);
    const dk = o.createLinearGradient(0, 0, 0, OH); dk.addColorStop(0, 'rgba(8,4,16,0.80)'); dk.addColorStop(0.3, 'rgba(8,4,16,0.55)'); dk.addColorStop(0.75, 'rgba(8,4,16,0.55)'); dk.addColorStop(1, 'rgba(8,4,16,0.9)');
    o.fillStyle = dk; o.fillRect(0, 0, OW, OH);
    // panel con el juego
    let sx = 0, sy = 0, zk = 1;
    for (const c of shot.caps || []) if (c.shake !== undefined && t >= c.shake && t - c.shake < 0.45) { const a = 1 - (t - c.shake) / 0.45; sx = (Math.random() - 0.5) * 34 * a; sy = (Math.random() - 0.5) * 34 * a; zk = 1 + 0.05 * a; }
    o.save(); o.translate(PX + PW / 2 + sx, PY + PH / 2 + sy); o.scale(zk, zk); o.translate(-PW / 2, -PH / 2);
    this.round(o, 0, 0, PW, PH, 30); o.save(); o.clip();
    if (shot.scene === 'title') {
      const z = shot.zoom ? shot.zoom[0] + (shot.zoom[1] - shot.zoom[0]) * this.ease(lt / (shot.t1 - shot.t0)) : 1, k = PW / 480 * z;
      o.setTransform(1, 0, 0, 1, 0, 0); o.translate(PX + sx + PW / 2, PY + sy + PH / 2); o.scale(zk, zk); o.translate(-PW / 2, -PH / 2);
      o.translate(-(480 * k - PW) * (shot.pan ?? 0.5), -(360 * k - PH) * 0.5); o.scale(k, k);
      G.drawTitleScene(o, (shot.toff || 0) + lt, false);
    } else o.drawImage(G.canvas, 0, 0, PW, PH);
    o.restore();
    o.lineWidth = 5; o.strokeStyle = GOLD; o.shadowColor = 'rgba(255,200,90,0.7)'; o.shadowBlur = 30; this.round(o, 0, 0, PW, PH, 30); o.stroke(); o.shadowBlur = 0;
    o.restore();
    // destello en el corte
    if (lt < 0.16 && shot.id !== 'dolor' && t > 0.1) { o.fillStyle = 'rgba(255,245,225,' + (0.55 * (1 - lt / 0.16)) + ')'; o.fillRect(0, 0, OW, OH); }
    this.captions(t);
    if (shot.tag) this.tag(shot.tag, lt);
    for (const s of shot.sub || []) if (t >= s.t) { o.globalAlpha = Math.min(1, (t - s.t) / 0.3); o.font = 'italic 600 46px ' + SERIF; o.textAlign = 'center'; o.textBaseline = 'alphabetic'; o.lineWidth = 10; o.strokeStyle = '#000'; o.lineJoin = 'round'; o.strokeText(s.text, OW / 2, PY + PH + 86); o.fillStyle = GOLD; o.fillText(s.text, OW / 2, PY + PH + 86); o.globalAlpha = 1; }
    this.mark();
    return this.out.toDataURL('image/jpeg', 0.9);
  },

  ease: x => { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; },
  back: x => { x = Math.max(0, Math.min(1, x)); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; },
  round(o, x, y, w, h, r) { o.beginPath(); o.moveTo(x + r, y); o.arcTo(x + w, y, x + w, y + h, r); o.arcTo(x + w, y + h, x, y + h, r); o.arcTo(x, y + h, x, y, r); o.arcTo(x, y, x + w, y, r); o.closePath(); },
  segs(line) { return line.split('*').map((s, i) => ({ s, em: i % 2 === 1 })).filter(x => x.s); },

  captions(t) {
    const o = this.o, caps = this.shot.caps || []; let cur = null, prev = null;
    for (const c of caps) if (t >= c.t) { prev = cur; cur = c; }
    if (!cur) return;
    const lines = cur.lines, n = lines.length;
    let fs = 88; o.font = '900 ' + fs + 'px ' + FONT;
    const width = l => this.segs(l).reduce((a, s) => a + o.measureText(s.s).width, 0);
    for (const l of lines) { const w = width(l); if (w > 960) fs = Math.min(fs, Math.floor(88 * 960 / w)); }
    const lh = fs * 1.14, bottom = PY - 46, top = bottom - lh * (n - 1);
    for (let i = 0; i < n; i++) {
      const isNew = !(prev && prev.lines[i] === lines[i]) && cur.t > 0; // el gancho inicial se ve completo desde el fotograma 0
      const age = isNew ? t - cur.t - i * 0.08 : 9; if (age < 0) continue;
      const k = this.back(age / 0.28), al = Math.min(1, age / 0.1);
      o.save(); o.globalAlpha = al; o.translate(OW / 2, top + i * lh); o.scale(0.75 + 0.25 * k, 0.75 + 0.25 * k);
      o.font = '900 ' + fs + 'px ' + FONT; o.textBaseline = 'alphabetic'; o.textAlign = 'left'; o.lineJoin = 'round';
      const segs = this.segs(lines[i]); let x = -width(lines[i]) / 2;
      for (const s of segs) {
        o.lineWidth = fs * 0.2; o.strokeStyle = 'rgba(0,0,0,0.92)'; o.strokeText(s.s, x, 0);
        if (s.em) { o.shadowColor = 'rgba(255,190,70,0.9)'; o.shadowBlur = 26; }
        o.fillStyle = s.em ? GOLD : '#fff'; o.fillText(s.s, x, 0); o.shadowBlur = 0;
        x += o.measureText(s.s).width;
      }
      o.restore();
    }
  },
  tag(text, lt) {
    const o = this.o, k = this.back(lt / 0.3), y = PY + PH + 92;
    o.save(); o.globalAlpha = Math.min(1, lt / 0.12); o.translate(OW / 2, y); o.scale(k, k);
    o.font = '800 30px ' + FONT; o.textAlign = 'center'; o.fillStyle = 'rgba(255,207,90,0.85)'; o.fillText('— JEFE —', 0, -58);
    o.font = 'bold 64px ' + SERIF; o.lineWidth = 12; o.lineJoin = 'round'; o.strokeStyle = '#000'; o.strokeText(text, 0, 0);
    o.shadowColor = 'rgba(255,190,70,0.9)'; o.shadowBlur = 24; o.fillStyle = '#fff4dc'; o.fillText(text, 0, 0);
    o.restore();
  },
  mark() {
    const o = this.o; o.font = 'bold 30px ' + SERIF; o.textAlign = 'center'; o.fillStyle = 'rgba(255,230,180,0.55)';
    if (!this.shot.tag && !(this.shot.sub || []).length) o.fillText('E C O   D E   S A L', OW / 2, PY + PH + 70);
  },

  card(t, lt) {
    const o = this.o;
    // fondo nítido: la escena del título a pantalla completa, centrada en la ciudad sobre Kayra
    const k = OH / 360 * (1.04 + 0.05 * lt / 5); o.save(); o.translate(OW / 2, OH / 2); o.scale(k, k); o.translate(-185, -205); G.drawTitleScene(o, 30 + lt, false); o.restore();
    const dk = o.createLinearGradient(0, 0, 0, OH); dk.addColorStop(0, 'rgba(10,5,20,0.55)'); dk.addColorStop(0.5, 'rgba(10,5,20,0.65)'); dk.addColorStop(1, 'rgba(10,5,20,0.85)');
    o.fillStyle = dk; o.fillRect(0, 0, OW, OH);
    if (lt < 0.25) { o.fillStyle = 'rgba(255,245,225,' + (0.8 * (1 - lt / 0.25)) + ')'; o.fillRect(0, 0, OW, OH); }
    const a = x => Math.max(0, Math.min(1, x));
    o.textAlign = 'center'; o.textBaseline = 'alphabetic'; o.lineJoin = 'round';
    // logo
    const lk = this.back((lt - 0.15) / 0.5); o.save(); o.globalAlpha = a((lt - 0.15) / 0.2); o.translate(OW / 2, 820); o.scale(0.6 + 0.4 * lk, 0.6 + 0.4 * lk);
    o.font = 'bold 168px ' + SERIF; o.lineWidth = 18; o.strokeStyle = 'rgba(0,0,0,0.8)'; o.strokeText('ECO', 0, -90); o.strokeText('DE SAL', 0, 80);
    o.shadowColor = 'rgba(255,190,70,1)'; o.shadowBlur = 50; o.fillStyle = GOLD; o.fillText('ECO', 0, -90); o.fillText('DE SAL', 0, 80); o.restore();
    o.globalAlpha = a((lt - 0.8) / 0.3); o.font = '600 46px ' + FONT; o.fillStyle = '#fff'; o.fillText('Un metroidvania original', OW / 2, 980);
    o.font = 'italic 40px ' + SERIF; o.fillStyle = 'rgba(255,235,200,0.9)'; o.fillText('Ves con el eco. Decides el destino de un gigante.', OW / 2, 1045);
    // píldora Google Play
    const pk = this.back((lt - 1.4) / 0.35); o.globalAlpha = a((lt - 1.4) / 0.15);
    o.save(); o.translate(OW / 2, 1190); o.scale(pk, pk);
    this.round(o, -390, -62, 780, 124, 62); o.fillStyle = GOLD; o.shadowColor = 'rgba(255,190,70,0.8)'; o.shadowBlur = 40; o.fill(); o.shadowBlur = 0;
    o.font = '900 50px ' + FONT; o.fillStyle = '#1a0e08'; o.fillText('PRÓXIMAMENTE EN GOOGLE PLAY', 0, 18, 720); o.restore();
    o.globalAlpha = a((lt - 2.2) / 0.3) * (0.75 + 0.25 * Math.sin(lt * 6)); o.font = '800 48px ' + FONT; o.fillStyle = '#fff'; o.lineWidth = 10; o.strokeStyle = '#000';
    o.strokeText('Sígueme para no perdértelo', OW / 2, 1370); o.fillText('Sígueme para no perdértelo', OW / 2, 1370);
    o.globalAlpha = 1;
    if (lt > 4.5) { o.fillStyle = 'rgba(0,0,0,' + a((lt - 4.5) / 0.5) * 0.9 + ')'; o.fillRect(0, 0, OW, OH); }
    return this.out.toDataURL('image/jpeg', 0.9);
  },
};
})();
