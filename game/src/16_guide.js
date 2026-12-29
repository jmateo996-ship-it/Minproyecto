// ECO DE SAL — guía ilustrada: qué hace cada control, con escenas animadas dibujadas por el propio motor
(function () {
'use strict';
const G = globalThis.G, I = G.Input, TT = G.TT, TILE = G.TILE, Touch = G.Touch;
const FONT = G.FONT, FONT_T = G.FONT_T;
const SW = 9 * TILE, SH = 6 * TILE; // tamaño lógico de cada escena

// ---------- herramientas de escena ----------
const CH = { '#': TT.SOLID, '-': TT.PLAT, '~': TT.SILENT, C: TT.CRYSTAL, K: TT.CRACK, V: TT.SALVIVA, '^': TT.SPIKE };
const rooms = new Map();
const room = (biome, rows) => { // mini-sala con el mismo formato que las del juego
  const k = biome + rows; if (!rooms.has(k)) rooms.set(k, { biome, gen: { W: 9, H: 6, t: rows.split('|').join('').split('').map(c => CH[c] || TT.EMPTY) } });
  return rooms.get(k);
};
const BASE = '.........|.........|.........|.........|.........|#########';
const seg = (u, a, b) => G.clamp((u - a) / (b - a), 0, 1);
const mix = (a, b, k) => a + (b - a) * k;
const hop = (a, b, h, k) => mix(a, b, k) - Math.sin(k * Math.PI) * h; // salto de altura a → b con arco h
let actor = null, foes = {}, lastT = 0;
const iru = (ctx, o, t) => {
  if (!actor) actor = new G.Player({ maxHp: 5 });
  const p = actor, x = o.x - 8, y = o.y - 40, far = Math.abs(p.x - x) > 60 || Math.abs(p.y - y) > 60;
  Object.assign(p, { vx: 0, vy: 0, face: 1, onGround: true, atkT: 0, atkDir: 'f', atkCombo: 0, slam: false, hang: null, hook: null, land: 0, anim: t }, o);
  if (far) p.place(x, y); p.x = x; p.y = y;
  p.ropes(G.clamp(t - lastT, 0, 0.05)); lastT = t; G.drawIru(ctx, p);
};
const foe = (ctx, type, x, y, t, o = {}) => {
  const e = foes[type] || (foes[type] = new G.Enemy(type, 0, 0, 'E'));
  Object.assign(e, { x: x - e.w / 2, y: y - e.h, face: -1, state: 'idle', flash: 0, anim: t }, o); e.draw(ctx, t);
};
const ring = (ctx, x, y, k, R, col) => { if (k <= 0 || k >= 1) return; ctx.globalAlpha = 1 - k; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 6 + R * k, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; };
const say = (ctx, s, x, y, col, size) => { ctx.font = 'bold ' + (size || 13) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#120a14'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y); };
const swing = (u, at, dur) => { const k = u - at; return k > 0 && k < dur ? dur - k : 0; };
const ECO = 'rgba(120,255,240,1)', F = 160; // F = altura del suelo

// ---------- escenas: draw(ctx, u = segundo dentro del bucle, t = tiempo real) ----------
const SCENES = {
  mover: { d: 4, b: 'V', m: BASE, draw(c, u, t) { const r = u < 2; iru(c, { x: r ? mix(40, 248, u / 2) : mix(248, 40, u / 2 - 1), y: F, vx: r ? 205 : -205, face: r ? 1 : -1 }, t); } },
  saltar: { d: 2.4, b: 'V', m: '.........|.........|.........|.....----|.........|#########', draw(c, u, t) {
    const k = seg(u, 0.5, 1.2); iru(c, { x: mix(80, 215, k), y: hop(F, 96, 46, k), onGround: k <= 0 || k >= 1, vy: k < 0.5 ? -200 : 200 }, t); } },
  doble: { d: 3, b: 'C', m: '.........|.........|......---|.........|.........|#########', draw(c, u, t) {
    const a = seg(u, 0.4, 0.9), b = seg(u, 0.9, 1.6), x = b > 0 ? mix(130, 235, b) : mix(80, 130, a), y = b > 0 ? hop(108, 64, 34, b) : F - Math.sin(a * Math.PI / 2) * 52;
    ring(c, 130, 108, seg(u, 0.9, 1.4), 30, ECO); iru(c, { x, y, onGround: a <= 0 || b >= 1, vy: b > 0.6 ? 200 : -200 }, t);
    if (u > 0.4 && u < 0.85) say(c, '1', x - 24, y - 26, '#ffd36b'); if (u > 0.9 && u < 1.5) say(c, '2', x - 24, y - 26, '#8ffff0'); } },
  golpe: { d: 2.4, b: 'V', m: BASE, draw(c, u, t) {
    const n = Math.min(2, Math.floor(u / 0.45)), v = u - n * 0.45, D = n === 2 ? 0.34 : 0.26, hit = v > 0.08 && v < 0.2 && u < 1.4;
    foe(c, 'crawler', 172 + n * 8, F, t, { flash: hit ? 1 : 0 }); iru(c, { x: 118 + n * 8, y: F, atkT: u < 1.4 ? swing(v, 0, D) : 0, atkCombo: n }, t);
    if (u < 1.4 && v > 0.08) say(c, 'x' + (n + 1), 178 + n * 8, 128 - v * 20, '#ffd36b'); } },
  pogo: { d: 1.5, b: 'C', m: '.........|.........|.........|.........|...^^^...|#########', draw(c, u, t) {
    const v = (u % 0.75) / 0.75, y = 124 - Math.sin(v * Math.PI) * 52; iru(c, { x: 144, y, onGround: false, vy: v < 0.5 ? -200 : 200, atkDir: 'd', atkT: v > 0.78 ? 0.26 * (1 - v) / 0.22 : 0 }, t);
    ring(c, 144, 134, v, 22, 'rgba(255,240,190,1)'); } },
  parar: { d: 2.4, b: 'S', m: BASE, draw(c, u, t) {
    const a = seg(u, 0.2, 1), b = seg(u, 1, 1.6), x = b > 0 ? mix(114, 236, b) : mix(236, 114, a);
    foe(c, 'spitter', 246, F, t, { flash: b >= 1 && u < 1.75 ? 1 : 0 }); if (u > 0.88 && u < 1.25) G.glow(c, 106, F - 20, 34, 'rgba(255,240,170,1)', 0.8);
    iru(c, { x: 92, y: F }, t); ring(c, 108, F - 20, seg(u, 1, 1.4), 34, 'rgba(255,240,170,1)');
    if (b < 1) { const col = b > 0 ? '#ffe9a0' : '#ff6a5a'; G.glow(c, x, F - 20, 18, b > 0 ? 'rgba(255,230,140,1)' : 'rgba(255,90,70,1)', 0.7); c.fillStyle = col; c.beginPath(); c.arc(x, F - 20, 6, 0, 7); c.fill(); }
    if (u > 1 && u < 1.9) say(c, '¡Parada!', 100, 96, '#ffe9a0'); } },
  escudo: { d: 3, b: 'S', m: BASE, draw(c, u, t) {
    foe(c, 'spitter', 246, F, t, {}); const hits = [0.9, 1.6, 2.3], n = hits.filter(h => u > h).length, last = n ? u - hits[n - 1] : 9;
    const P = { x: 84, y: F - 40, w: 16, h: 40, face: 1, guarding: true, stam: 100 - n * 28, guardLock: 0, anim: t }; iru(c, { x: 92 - Math.max(0, 0.2 - last) * 20, y: F }, t); G.drawGuard(c, P);
    for (const h of hits) { const k = seg(u, h - 0.7, h); if (k > 0 && k < 1) { const x = mix(236, 116, k); G.glow(c, x, F - 20, 18, 'rgba(255,90,70,1)', 0.7); c.fillStyle = '#ff6a5a'; c.beginPath(); c.arc(x, F - 20, 6, 0, 7); c.fill(); } ring(c, 114, F - 20, seg(u, h, h + 0.3), 22, 'rgba(255,240,170,1)'); } } },
  dash: { d: 2.6, b: 'V', m: u => u < 0.95 ? '....C....|....C....|....C....|....C....|....C....|#########' : BASE, draw(c, u, t) {
    const k = seg(u, 0.8, 1.15), x = mix(56, 236, k); if (k > 0 && k < 1) for (let i = 1; i < 5; i++) { c.globalAlpha = 0.35 - i * 0.07; c.fillStyle = '#a0fff0'; c.fillRect(x - i * 16 - 8, F - 36, 14, 34); } c.globalAlpha = 1;
    iru(c, { x, y: F, vx: k > 0 && k < 1 ? 500 : 0 }, t); const q = seg(u, 0.95, 1.6); if (q > 0 && q < 1) { c.fillStyle = 'rgba(255,179,71,' + (1 - q) + ')'; for (let i = 0; i < 14; i++) c.fillRect(144 + Math.cos(i * 2.4) * q * 70, 90 + (i % 5) * 16 + q * q * 40, 5, 5); } } },
  slam: { d: 2.8, b: 'J', m: u => u < 1.15 ? '.........|.........|.........|###KKK###|###...###|#########' : '.........|.........|.........|###...###|###...###|#########', draw(c, u, t) {
    const a = seg(u, 0.4, 0.8), b = seg(u, 1, 1.15), e = seg(u, 1.15, 1.4), y = e > 0 ? mix(96, F, e) : b > 0 ? mix(44, 96, b) : 96 - Math.sin(a * Math.PI / 2) * 52;
    iru(c, { x: 144, y, onGround: a <= 0 || e >= 1, slam: u > 0.95 && e < 1, vy: 100 }, t); ring(c, 144, 96, seg(u, 1.15, 1.6), 70, 'rgba(255,220,150,1)'); } },
  gancho: { d: 3, b: 'S', m: '.........|.........|.........|.........|.........|##^^^^^##', draw(c, u, t) {
    const rx = 144, ry = 44, a = seg(u, 0.5, 0.8), b = seg(u, 1.3, 1.9);
    c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(rx, 0); c.lineTo(rx, ry - 8); c.stroke(); c.strokeStyle = '#8ffff0'; c.beginPath(); c.arc(rx, ry, 8, 0, 7); c.stroke();
    const x = b > 0 ? mix(rx, 256, b) : mix(36, rx, a), y = b > 0 ? hop(ry + 44, F, 30, b) : mix(F, ry + 44, a);
    if (u > 0.4 && a < 1) { c.strokeStyle = 'rgba(140,255,240,0.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 26); c.lineTo(rx, ry); c.stroke(); }
    iru(c, { x, y, onGround: a <= 0 || b >= 1, hang: a >= 1 && b <= 0 ? {} : null, vy: b < 0.5 ? -200 : 200 }, t); } },
  eco: { d: 4.4, b: 'C', echo: u => u > 0.7 && u < 3.9 ? 1 : 0, m: '.........|.........|.........|..~~.~~..|.........|##^^^^^##', draw(c, u, t) {
    const a = seg(u, 1.2, 1.7), b = seg(u, 1.9, 2.4), e = seg(u, 2.6, 3.1), x = e > 0 ? mix(192, 262, e) : b > 0 ? mix(96, 192, b) : mix(34, 96, a), y = e > 0 ? hop(96, F, 24, e) : b > 0 ? hop(96, 96, 34, b) : hop(F, 96, 40, a), k = e > 0 ? e : b > 0 ? b : a;
    ring(c, 38, F - 20, seg(u, 0.6, 1.4), 250, ECO); ring(c, 38, F - 20, seg(u, 0.6, 1.1), 130, 'rgba(255,255,255,1)');
    iru(c, { x, y, onGround: k <= 0 || k >= 1, vy: k < 0.5 ? -200 : 200 }, t); if (u < 0.6) say(c, '¿Por dónde paso?', 144, 60, '#d8cfe0', 12); else if (u < 1.7) say(c, '¡Ahora se ven!', 150, 60, '#8ffff0', 12); } },
  fantasma: { d: 3.4, b: 'E', echo: u => u > 0.9 ? 1 : 0, m: BASE, draw(c, u, t) {
    const hit = u > 1.88 && u < 2.05; ring(c, 100, F - 20, seg(u, 0.8, 1.6), 220, ECO);
    if (u < 2.6) foe(c, 'ghost', 164, F - 8 + Math.sin(t * 3) * 3, t, { flash: hit ? 1 : 0 }); iru(c, { x: 112, y: F, atkT: swing(u, 1.8, 0.26) }, t);
    if (u > 1.88 && u < 2.8) say(c, 'Daño x2', 168, 108 - (u - 1.88) * 20, '#ffd36b'); } },
  salviva: { d: 3, b: 'E', echo: u => u > 0.8 && u < 2.6 ? 1 : 0, m: u => u < 1.1 ? '.....VV..|.....VV..|.....VV..|.....VV..|.....VV..|#########' : BASE, draw(c, u, t) {
    const k = seg(u, 1.5, 2.6); ring(c, 90, F - 20, seg(u, 0.7, 1.5), 220, ECO); iru(c, { x: mix(80, 262, k), y: F, vx: k > 0 && k < 1 ? 205 : 0 }, t);
    const q = seg(u, 1.1, 1.8); if (q > 0 && q < 1) { c.fillStyle = 'rgba(200,144,255,' + (1 - q) + ')'; for (let i = 0; i < 16; i++) c.fillRect(192 + Math.cos(i * 2.4) * q * 60, 20 + (i % 6) * 24 + q * q * 30, 5, 5); } } },
  canto: { d: 3, b: 'J', m: BASE, draw(c, u, t) {
    const h = seg(u, 0.3, 1), hit = u > 1.05 && u < 1.3; if (u < 1.05) G.glow(c, 144, F - 20, 20 + h * 40, ECO, 0.2 + h * 0.6);
    if (u < 1.6) { foe(c, 'crawler', 70, F, t, { flash: hit ? 1 : 0, face: 1 }); foe(c, 'flyer', 226, F - 50, t, { flash: hit ? 1 : 0 }); }
    iru(c, { x: 144, y: F }, t); ring(c, 144, F - 20, seg(u, 1.05, 1.7), 150, 'rgba(160,255,240,1)'); ring(c, 144, F - 20, seg(u, 1.05, 1.5), 110, 'rgba(255,240,180,1)');
    if (u < 1.05 && u > 0.3) { c.fillStyle = '#120a14'; c.fillRect(114, 92, 60, 8); c.fillStyle = '#8ffff0'; c.fillRect(116, 94, 56 * h, 4); } } },
  curar: { d: 2.6, b: 'J', m: BASE, draw(c, u, t) {
    const h = seg(u, 0.3, 1.3); iru(c, { x: 144, y: F }, t); if (u < 1.3) for (let i = 0; i < 7; i++) { const k = (t * 1.4 + i / 7) % 1; c.fillStyle = 'rgba(159,255,224,' + (1 - k) * h + ')'; c.fillRect(128 + (i * 11) % 32, F - k * 60, 3, 3); }
    ring(c, 144, F - 20, seg(u, 1.3, 1.9), 44, 'rgba(140,255,220,1)');
    for (let i = 0; i < 5; i++) { const on = i < (u > 1.3 ? 4 : 3), x = 104 + i * 20; c.fillStyle = on ? '#ffcf5a' : '#3a3040'; c.strokeStyle = '#120a14'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 7, 78); c.quadraticCurveTo(x - 7, 60, x, 60); c.quadraticCurveTo(x + 7, 60, x + 7, 78); c.closePath(); c.fill(); c.stroke(); }
    if (u > 1.3 && u < 2.2) say(c, '+1', 144, 108 - (u - 1.3) * 12, '#9fffe0'); } },
  usar: { d: 3, b: 'V', m: BASE, draw(c, u, t) {
    G.game.drawItem(c, { kind: 'bell', x: 180, y: F }); const k = seg(u, 0.2, 1.1); iru(c, { x: mix(40, 150, k), y: F, vx: k > 0 && k < 1 ? 205 : 0 }, t);
    if (u > 1.1) { c.fillStyle = 'rgba(12,8,20,0.9)'; c.strokeStyle = '#ffd36b'; c.lineWidth = 1.5; c.beginPath(); c.rect(132, 58, 96, 22); c.fill(); c.stroke(); say(c, 'DESCANSAR', 180, 73, '#ffd36b', 11); } ring(c, 180, F - 40, seg(u, 1.9, 2.7), 90, 'rgba(255,211,107,1)'); } },
};

// ---------- fichas: [escena, título, táctil, teclado, para qué sirve, habilidad y sala que la da] ----------
const CARDS = [
  ['mover', 'Mover', 'Joystick izquierdo', 'Flechas / WASD', 'Recorre las salas. Al salir por un borde pasas a la sala siguiente; el mapa se va dibujando solo.'],
  ['saltar', 'Saltar', 'Joystick arriba', 'Espacio / Z', 'Sube a plataformas y esquiva ataques. Un empujón corto da un salto bajo; mantenerlo, uno alto.'],
  ['doble', 'Doble salto', 'En el aire: baja un poco y sube', 'Espacio / Z en el aire', 'Un segundo impulso en el aire. Llega a salientes muy altos, como la subida de la Plaza a las Azoteas.', 'djump', 'C7'],
  ['golpe', 'Golpe', 'GOLPE', 'X / J', 'Daña a los enemigos. Tres seguidos hacen un combo y cada acierto llena la barra de resonancia, que gastas en Canto y Curar.'],
  ['pogo', 'Golpe arriba / abajo', 'Joystick + GOLPE', 'Arriba o abajo + X', 'Hacia arriba alcanzas a los que vuelan. Hacia abajo, en el aire, rebotas sobre enemigos y pinchos sin hacerte daño.'],
  ['parar', 'Parada perfecta', 'PARAR justo antes del golpe', 'Q / I justo antes del golpe', 'Anula el golpe, devuelve los proyectiles, aturde a los enemigos cercanos y tu siguiente golpe hace el triple de daño.'],
  ['escudo', 'Escudo', 'Mantén PARAR', 'Mantén Q / I', 'Te cubre de frente mientras te quede aguante (la barra sobre Iru). Si se agota, la guardia se rompe unos instantes.'],
  ['dash', 'Dash', 'DASH', 'Shift / C', 'Impulso rápido para esquivar y cruzar huecos. También rompe los muros de cristal ámbar que cierran caminos.', 'dash', 'V6'],
  ['slam', 'Golpe de campana', 'En el aire: abajo + DASH', 'En el aire: abajo + Dash', 'Caes en picado: rompes suelos agrietados para bajar a zonas nuevas y dañas a todo lo que hay alrededor.', 'slam', 'J7'],
  ['gancho', 'Gancho', 'GANCHO cerca de una anilla', 'R cerca de una anilla', 'Te lanza hacia la anilla y te deja colgando. Salta desde ella para cruzar abismos y pinchos.', 'hook', 'S7'],
  ['eco', 'Eco: ver lo invisible', 'ECO', 'E', 'Iru es ciega: ve con el eco. En las salas silenciosas hay plataformas que solo se ven y se pueden pisar unos segundos después del eco.'],
  ['fantasma', 'Eco: fantasmas', 'ECO', 'E', 'Los fantasmas casi no se ven. El eco los descubre y, mientras dura, tus golpes les hacen el doble de daño.'],
  ['salviva', 'Eco Profundo', 'ECO cerca del muro', 'E cerca del muro', 'Deshace los muros violetas de Sal Viva que cierran el paso. Antes de tener esta habilidad, solo tiemblan.', 'deep', 'E7'],
  ['canto', 'Canto', 'Mantén ECO', 'Mantén E', 'Una onda que golpea muy fuerte a todo lo que te rodea, aturde y borra proyectiles. Gasta dos tercios de la resonancia.'],
  ['curar', 'Curar', 'Mantén CURAR en el suelo', 'Mantén F en el suelo', 'Recupera un punto de vida a cambio de un tercio de la resonancia. Busca un momento tranquilo: te pueden interrumpir.'],
  ['usar', 'Interactuar', 'Botón que aparece (HABLAR…)', 'Arriba / W', 'Habla, compra o descansa. En las campanas recuperas toda la vida, guardas la partida y viajas a otras campanas.']
];
G.GUIDE = { scenes: SCENES, cards: CARDS };

const roomName = id => (G.ROOM_DEFS.find(r => r[0] === id) || [])[6] || '';

// Misma interfaz que G.Menu (update / draw / opts.back), para usarla como G.game.menu
G.Guide = class {
  constructor(key, opts) { this.opts = opts || {}; this.rects = []; this.go(Math.max(0, CARDS.findIndex(c => c[0] === key))); }
  get card() { return CARDS[this.i]; }
  go(i) { this.i = (i + CARDS.length) % CARDS.length; this.t0 = G.game.t; actor = null; }
  turn(d) { G.Audio.sfx('ui'); this.go(this.i + d); }
  update() {
    if (I.pressed('left')) return this.turn(-1);
    if (I.pressed('right') || I.pressed('ok') || I.pressed('jump') || I.pressed('attack')) return this.turn(1);
    if ((I.pressed('back') || I.pressed('pause')) && this.opts.back) return this.opts.back();
    let tap; while ((tap = Touch.takeTap())) {
      const r = this.rects.find(r => tap.x >= r.x && tap.x <= r.x + r.w && tap.y >= r.y && tap.y <= r.y + r.h);
      if (r) return r.back ? this.opts.back && this.opts.back() : this.turn(r.d);
    }
  }
  scene(ctx, x, y, w, h) {
    const S = SCENES[this.card[0]], t = G.game.t, u = (t - this.t0) % S.d, k = w / SW, g = G.game, was = g.echoT, on = S.echo ? S.echo(u) : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); ctx.scale(k, k);
    const B = G.BIOMES[S.b], sky = ctx.createLinearGradient(0, 0, 0, SH); B.sky.forEach((c, i) => sky.addColorStop(i / (B.sky.length - 1), c)); ctx.fillStyle = sky; ctx.fillRect(0, 0, SW, SH);
    if (on) { ctx.fillStyle = 'rgba(20,80,90,0.25)'; ctx.fillRect(0, 0, SW, SH); }
    g.echoT = on; // fantasmas y plataformas silenciosas leen el eco del juego: se restaura al terminar
    try { G.drawTiles(ctx, room(S.b, typeof S.m === 'function' ? S.m(u) : S.m), { x: 0, y: 0 }, on, t); S.draw(ctx, u, t); } finally { g.echoT = was; ctx.restore(); }
    ctx.strokeStyle = 'rgba(255,211,107,0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
  }
  draw(ctx) {
    const W = G.VW, H = G.VH, w = Math.min(600, W - 24), h = 292, x = (W - w) / 2, y = (H - h) / 2, [, title, touch, keys, why, ab, from] = this.card;
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H); G.panel(ctx, x, y, w, h, 0.95);
    const pw = Math.min(288, w * 0.47), ph = pw * SH / SW, px = x + 14, py = y + 44, tx = px + pw + 16, tw = x + w - 14 - tx;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 18px ' + FONT_T; ctx.fillText(title, px, y + 29);
    this.scene(ctx, px, py, pw, ph);
    const para = (s, font, col, yy, lh) => { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = 'left'; const L = G.wrap(ctx, s, tw); L.forEach((l, i) => ctx.fillText(l, tx, yy + i * lh)); return yy + L.length * lh; };
    let ty = para('Cómo se hace', 'bold 11px ' + FONT, '#a99cb8', py + 9, 17);
    ty = para(I.lastDevice === 'touch' ? touch : keys, 'bold 14px ' + FONT, '#8ffff0', ty + 1, 17);
    ty = para('Para qué sirve', 'bold 11px ' + FONT, '#a99cb8', ty + 9, 17);
    ty = para(why, '13px ' + FONT, '#f0e8f6', ty + 1, 17);
    if (ab) { const has = G.game.save && G.game.save.ab[ab]; ty = para(has ? '✓ Ya tienes esta habilidad' : 'Se aprende en: ' + roomName(from), 'bold 12px ' + FONT, has ? '#9be86a' : '#ffb35c', ty + 8, 15); }
    this.textBottom = ty; // lo comprueba tests/guia.mjs
    const by = y + h - 38, bw = 112, btn = (bx, s, d) => { ctx.fillStyle = 'rgba(255,211,107,0.16)'; ctx.strokeStyle = 'rgba(255,211,107,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.rect(bx, by, bw, 28); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(s, bx + bw / 2, by + 18); return { x: bx - 6, y: by - 8, w: bw + 12, h: 44, d }; };
    this.rects = [btn(x + 14, '◀ Anterior', -1), btn(x + w - 14 - bw, 'Siguiente ▶', 1), G.closeButton(ctx, x + w - 24, y + 22)];
    this.limit = by; ctx.fillStyle = '#a99cb8'; ctx.font = '12px ' + FONT; ctx.fillText((this.i + 1) + ' / ' + CARDS.length, W / 2, by + 18);
    ctx.restore();
  }
};
})();
