import * as E from './engine.js';
import { CHAPTERS, ALL_LEVELS } from './levels.js';
import * as A from './audio.js';
import { drawCharacter, drawPortrait } from './characters.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;

// ---------- Guardado ----------
const SAVE_KEY = 'cds-save-v1';
let save;
try { save = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch (e) { save = {}; }
save.stars = save.stars || {};
save.seen = save.seen || {};
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* sin almacenamiento */ } };
// Versión de prueba: todo el juego está desbloqueado desde el principio.
const UNLOCK_ALL = true;
const isUnlocked = (i) => UNLOCK_ALL || i === 0 || !!save.stars[ALL_LEVELS[i - 1].id];
const nextLevel = () => ALL_LEVELS.findIndex((l) => !save.stars[l.id]);
const globalIndex = (lv) => ALL_LEVELS.findIndex((l) => l.id === lv.id);

// ---------- Pantallas ----------
let current = 'title';
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + name));
  current = name;
  if (name === 'map') renderMap();
  if (name !== 'game') setBgPalette(null);
}

function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* sin vibración */ } }

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

function overlay(html, binds = {}) {
  $('overlay-panel').innerHTML = html;
  $('overlay').classList.remove('hidden');
  for (const [id, fn] of Object.entries(binds)) {
    const el = document.getElementById(id);
    if (el) el.onclick = () => { A.sfx.tap(); fn(); };
  }
}
const closeOverlay = () => $('overlay').classList.add('hidden');
const overlayOpen = () => !$('overlay').classList.contains('hidden');

// ---------- Mapa de sueños ----------
function renderMap() {
  const box = $('chapters');
  box.innerHTML = '';
  let total = 0;
  CHAPTERS.forEach((ch, ci) => {
    const first = globalIndex(ch.levels[0]);
    const locked = !isUnlocked(first);
    const div = document.createElement('div');
    div.className = 'chapter' + (locked ? ' locked' : '');
    div.style.background = `linear-gradient(160deg, ${ch.palette.a}55, rgba(255,255,255,.02))`;
    div.innerHTML = `<div class="chapter-head"><div class="chapter-face">${locked ? '🔒' : '<canvas class="portrait"></canvas>'}</div>
      <div><div class="chapter-name">${ch.dreamer}, ${ch.age}</div><div class="chapter-sub">${ch.title}</div></div></div>`;
    const lv = document.createElement('div'); lv.className = 'levels';
    ch.levels.forEach((l, li) => {
      const gi = globalIndex(l);
      const st = save.stars[l.id] || 0; total += st;
      const b = document.createElement('button');
      const unl = isUnlocked(gi);
      b.className = 'lvl' + (unl ? '' : ' locked') + (gi === nextLevel() ? ' next' : '');
      b.innerHTML = `<b>${unl ? li + 1 : '🔒'}</b><small>${'★'.repeat(st)}</small>`;
      b.setAttribute('aria-label', `${l.name}${unl ? '' : ' (bloqueado)'}`);
      b.onclick = () => {
        A.unlock(); A.sfx.tap();
        if (!unl) { toast('Ordena antes el sueño anterior'); return; }
        if (li === 0 && !save.seen[ch.id]) openStory(ci, gi); else startLevel(gi);
      };
      lv.appendChild(b);
    });
    div.appendChild(lv);
    box.appendChild(div);
    const pc = div.querySelector('canvas.portrait');
    if (pc) drawPortrait(pc, ch.who, ch.palette.a);
  });
  const foot = document.createElement('p');
  foot.className = 'small-note'; foot.style.textAlign = 'center';
  foot.textContent = `★ ${total} / ${ALL_LEVELS.length * 3} recuerdos estabilizados`;
  box.appendChild(foot);
}

function openStory(ci, gi) {
  const ch = CHAPTERS[ci];
  $('story-dreamer').innerHTML = '<canvas class="portrait big"></canvas>';
  $('story-title').textContent = `${ch.dreamer} · ${ch.title}`;
  $('story-text').textContent = ch.intro;
  $('btn-story-go').onclick = () => { A.sfx.tap(); save.seen[ch.id] = true; persist(); startLevel(gi); };
  setBgPalette(ch.palette);
  show('story');
  drawPortrait($('story-dreamer').querySelector('canvas'), ch.who, ch.palette.a);
}

// ---------- Estado de partida ----------
let G = null;

function startLevel(gi) {
  const lv = ALL_LEVELS[gi];
  const ch = CHAPTERS[lv.chapter];
  const s = E.parseLevel(lv);
  G = {
    gi, lv, ch, s, undo: [], stab: 100, started: false, paused: false, won: false, failed: false,
    vis: new Map(), sparks: [], turbT: 0, hint: null, walker: null, shake: 0, mood: 'calm', time: 0, sel: null,
  };
  refreshExplore();
  G.everConnected = new Set();
  forEachCell((cell, r, c) => { if (G.connected.has(r * 64 + c)) G.everConnected.add(cell.id); });
  syncVis(true);
  $('hud-dreamer').textContent = ch.dreamer;
  $('hud-level').textContent = lv.name;
  const rules = lv.rules || [];
  $('grav2').classList.toggle('hidden', !rules.includes('gravedad'));
  $('grav4').classList.toggle('hidden', !rules.includes('gravedad4'));
  $('timegrp').classList.toggle('hidden', !rules.includes('tiempo'));
  $('perspgrp').classList.toggle('hidden', !rules.includes('perspectiva'));
  updateControls();
  setBgPalette(ch.palette);
  A.unlock(); A.setChapter(lv.chapter);
  closeOverlay();
  show('game');
  resize();
  const tip = $('tip');
  tip.textContent = lv.tip;
  tip.classList.remove('hidden');
  updateHud();
}

function forEachCell(fn) {
  const s = G.s;
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) if (s.grid[r][c]) fn(s.grid[r][c], r, c);
}

function syncVis(snap) {
  const alive = new Set();
  forEachCell((cell, r, c) => {
    alive.add(cell.id);
    let v = G.vis.get(cell.id);
    if (!v || snap) {
      v = { x: c, y: r, tx: c, ty: r, a: cell.r, ta: cell.r, phase: Math.random() * TAU };
      G.vis.set(cell.id, v);
      return;
    }
    v.tx = c; v.ty = r;
    const mod = ((Math.round(v.ta) % 4) + 4) % 4;
    const delta = (cell.r - mod + 4) % 4;
    if (delta === 3) v.ta -= 1; else v.ta += delta;
  });
  for (const id of [...G.vis.keys()]) if (!alive.has(id)) G.vis.delete(id);
}

function updateControls() {
  if (!G) return;
  const s = G.s;
  $('grav-ico').textContent = s.gravity === 'up' ? '⬆️' : '⬇️';
  $('btn-grav').classList.toggle('on', s.gravity === 'up');
  document.querySelectorAll('#grav4 [data-dir]').forEach((b) => b.classList.toggle('on', b.dataset.dir === s.gravity));
  const frozen = s.time === 'frozen';
  $('btn-time').classList.toggle('on', frozen);
  $('time-ico').textContent = frozen ? '❄️' : '⏳';
  $('time-label').textContent = frozen ? 'Reanudar tiempo' : 'Detener tiempo';
  const night = s.persp === 'b';
  $('persp-ico').textContent = night ? '🌙' : '☀️';
  $('persp-label').textContent = night ? 'Noche' : 'Día';
  $('btn-persp').classList.toggle('on', night);
}

function updateHud() {
  if (!G) return;
  const v = Math.max(0, G.stab);
  $('stab-fill').style.width = v + '%';
  const bar = $('stab-fill').parentElement;
  bar.classList.toggle('mid', v < 60 && v >= 30);
  bar.classList.toggle('low', v < 30);
  const word = v >= 60 ? 'Calma' : v >= 30 ? 'Inquietud' : 'Pesadilla';
  $('stab-label').textContent = `${word} · ${Math.ceil(v)}%`;
}

const interactive = () => G && !G.won && !G.failed && !G.paused && !overlayOpen() && current === 'game';

function begin() {
  if (!G.started) { G.started = true; $('tip').classList.add('hidden'); }
}

function act(action) {
  if (!interactive()) return;
  begin();
  const s = G.s;
  if (action.type === 'rotate') {
    const cell = s.grid[action.r][action.c];
    if (!cell) return;
    if (!E.ROTATABLE.has(cell.k)) {
      const msg = {
        f: 'Recuerdo anclado: no se puede girar',
        b: 'Bucle temporal: gira solo con cada acción',
        k: 'Una incongruencia: cambia las reglas para moverla',
        w: 'Niebla densa: aquí no hay recuerdos',
        s: 'Tu linterna: desde aquí parte el camino',
        e: 'La puerta del despertar',
        p: 'Un portal: el camino que entra sale por su gemelo, en la misma dirección',
        y: s.unlocked ? 'La llave ya ha abierto las verjas' : 'La llave 🗝️: lleva el camino hasta ella y se abrirán todas las verjas',
        g: s.unlocked ? 'Verja abierta: no se puede girar' : 'Verja cerrada 🔒: primero lleva el camino hasta la llave',
      }[cell.k];
      if (msg) toast(msg);
      if ('fbgy'.includes(cell.k)) { A.sfx.denied(); nudge(cell.id); }
      return;
    }
    if (!E.present(s, cell)) { toast(s.persp === 'a' ? 'Ese recuerdo solo existe de noche 🌙' : 'Ese recuerdo solo existe de día ☀️'); A.sfx.denied(); return; }
    if (s.time === 'frozen') { toast('El tiempo está detenido: nada puede girar'); A.sfx.denied(); nudge(cell.id); return; }
    if (!E.canTouch(s, action.r, action.c)) { toast('Ese recuerdo aún duerme: avanza desde el farol para alcanzarlo'); A.sfx.denied(); nudge(cell.id); return; }
  }
  if (action.type === 'swap') {
    if (s.time === 'frozen') { toast('El tiempo está detenido: nada puede moverse'); A.sfx.denied(); return; }
    if (!E.canSwap(s, action.a, action.b)) { toast('Uno de los dos recuerdos debe estar en la zona que ya has explorado'); A.sfx.denied(); return; }
  }
  if (action.type === 'gravity' && action.dir === s.gravity) return;
  G.undo.push(E.cloneState(s));
  if (G.undo.length > 60) G.undo.shift();
  const wasUnlocked = s.unlocked;
  E.applyAction(s, action);
  if (!wasUnlocked && s.unlocked) {
    toast('🗝️ ¡La llave abre todas las verjas!');
    A.sfx.freeze(false); vibrate([10, 30, 10]);
    forEachCell((cell, r, c) => { if (cell.k === 'g' || cell.k === 'y') burst(c + 0.5, r + 0.5, '#ffd27a', 14); });
  }
  if (action.type === 'rotate' && s.grid[action.r][action.c].k === 'm' && !G.toldEntangled) {
    G.toldEntangled = true; toast('🔗 Los recuerdos entrelazados giran todos a la vez');
  }
  G.hint = null;
  clearHintPulse();
  if (action.type === 'rotate') { A.sfx.tap(); vibrate(8); }
  if (action.type === 'gravity') { A.sfx.gravity(action.dir === 'up'); vibrate(20); G.shake = Math.max(G.shake, 0.4); }
  if (action.type === 'time') { A.sfx.freeze(s.time === 'frozen'); vibrate(15); }
  if (action.type === 'swap') { A.sfx.tap(); A.sfx.step(); vibrate(10); }
  if (action.type === 'persp') { A.sfx.freeze(s.persp === 'b'); vibrate(15); G.flash = 1; }
  G.stab -= 1;
  afterChange();
}

function refreshExplore() {
  const ex = E.explore(G.s);
  G.connected = ex.seen;
  G.chans = ex.chans;
}

function nudge(id) { const v = G.vis.get(id); if (v) v.nudge = 1; }

function afterChange() {
  syncVis(false);
  updateControls();
  const ex = E.explore(G.s);
  const seen = ex.seen;
  G.chans = ex.chans;
  let fresh = 0;
  forEachCell((cell, r, c) => {
    if (seen.has(r * 64 + c) && !G.everConnected.has(cell.id)) {
      G.everConnected.add(cell.id); fresh++;
      if (cell.k !== 's' && cell.k !== 'e') burst(c + 0.5, r + 0.5, G.ch.palette.glow, 10);
    }
  });
  G.connected = seen;
  if (fresh) { G.stab = Math.min(100, G.stab + 3 * fresh); A.sfx.connect(); }
  updateHud();
  if (E.isSolved(G.s)) win();
}

function undo() {
  if (!interactive() || !G.undo.length) { if (G && !G.undo.length) toast('Nada que deshacer'); return; }
  G.s = G.undo.pop();
  G.stab -= 3;
  A.sfx.undo();
  G.hint = null; G.sel = null; clearHintPulse();
  syncVis(false);
  updateControls();
  refreshExplore();
  updateHud();
}

function clearHintPulse() { document.querySelectorAll('.hint-pulse').forEach((e) => e.classList.remove('hint-pulse')); }

function hint() {
  if (!interactive()) return;
  begin();
  const sol = G.s.mode === 'swap' && E.swapHint(G.s) ? [E.swapHint(G.s)] : E.solve(G.s, G.lv.rules || [], 200000);
  if (!sol) { toast('El sueño está demasiado revuelto: prueba a deshacer'); A.sfx.denied(); return; }
  if (!sol.length) return;
  G.stab -= 8; updateHud();
  A.sfx.hint();
  const a = sol[0];
  clearHintPulse();
  if (a.type === 'rotate') { G.hint = { cells: [[a.r, a.c]] }; toast('Gira el recuerdo que brilla'); }
  if (a.type === 'swap') { G.hint = { cells: [a.a, a.b] }; G.sel = null; toast('Intercambia los dos recuerdos que brillan'); }
  if (a.type === 'persp') { $('btn-persp').classList.add('hint-pulse'); toast(G.s.persp === 'a' ? 'Mira el sueño de noche' : 'Mira el sueño de día'); }
  if (a.type === 'gravity') {
    const btn = G.lv.rules.includes('gravedad4') ? document.querySelector(`#grav4 [data-dir="${a.dir}"]`) : $('btn-grav');
    void btn.offsetWidth; btn.classList.add('hint-pulse');
    toast({ down: 'Haz caer el sueño hacia abajo', up: 'Haz caer el sueño hacia arriba', left: 'Inclina el sueño a la izquierda', right: 'Inclina el sueño a la derecha' }[a.dir]);
  }
  if (a.type === 'time') { $('btn-time').classList.add('hint-pulse'); toast(G.s.time === 'flow' ? 'Detén el tiempo' : 'Deja que el tiempo fluya'); }
}

function turbulence() {
  const loose = [];
  forEachCell((cell, r, c) => { if (cell.k === 't' && E.present(G.s, cell) && !G.connected.has(r * 64 + c)) loose.push(cell); });
  if (!loose.length) return;
  if (G.s.mode === 'swap') {
    const pos = [];
    forEachCell((cell, r, c) => { if (cell.k === 't' && !G.connected.has(r * 64 + c)) pos.push([r, c]); });
    if (pos.length < 2) return;
    const i = Math.floor(Math.random() * pos.length);
    let j = Math.floor(Math.random() * (pos.length - 1)); if (j >= i) j++;
    const [a, b] = [pos[i], pos[j]];
    const t = G.s.grid[a[0]][a[1]]; G.s.grid[a[0]][a[1]] = G.s.grid[b[0]][b[1]]; G.s.grid[b[0]][b[1]] = t;
    G.sel = null;
  } else {
    const cell = loose[Math.floor(Math.random() * loose.length)];
    cell.r = (cell.r + 1 + Math.floor(Math.random() * 2)) % 4;
  }
  G.shake = 1;
  A.sfx.turbulence();
  vibrate(30);
  toast('El sueño se agita…');
  afterChange();
}

function win() {
  G.won = true;
  const path = E.solutionPath(G.s);
  G.walker = { path, t: 0 };
  $('tip').classList.add('hidden');
}

function finishWin() {
  const stars = G.stab >= 60 ? 3 : G.stab >= 30 ? 2 : 1;
  const prev = save.stars[G.lv.id] || 0;
  save.stars[G.lv.id] = Math.max(prev, stars);
  persist();
  A.sfx.win();
  vibrate([20, 40, 20]);
  const isLastOfChapter = G.lv.index === G.ch.levels.length - 1;
  const isLast = G.gi === ALL_LEVELS.length - 1;
  const starHtml = [1, 2, 3].map((i) => `<span class="${i <= stars ? '' : 'off'}">★</span>`).join('');
  overlay(`
    <h2>Recuerdo reconstruido</h2>
    <div class="stars">${starHtml}</div>
    <p class="memory">${G.lv.memory}</p>
    <p class="small-note">Estabilidad final: ${Math.ceil(G.stab)}% · ${G.s.moves} acciones</p>
    <button class="btn primary" id="ov-next">${isLastOfChapter ? (isLast ? 'Cerrar el archivo' : 'Despertar a ' + G.ch.dreamer) : 'Siguiente recuerdo'}</button>
    <button class="btn ghost" id="ov-retry">Repetir</button>
    <button class="btn ghost" id="ov-map">Archivo de sueños</button>`, {
    'ov-next': () => {
      if (isLastOfChapter) chapterEnd(); else startLevel(G.gi + 1);
    },
    'ov-retry': () => startLevel(G.gi),
    'ov-map': () => { closeOverlay(); show('map'); },
  });
}

function chapterEnd() {
  const isLast = G.gi === ALL_LEVELS.length - 1;
  overlay(`
    <h2>${G.ch.dreamer} despierta</h2>
    <div class="stars">🌅</div>
    <p class="memory">${G.ch.outro}</p>
    ${isLast ? '<p>Has ordenado todos los sueños del archivo. Gracias, archivista: esta noche nadie se ha despertado con miedo.</p>' : ''}
    <button class="btn primary" id="ov-go">${isLast ? 'Volver al archivo' : 'Siguiente soñador'}</button>`, {
    'ov-go': () => {
      closeOverlay();
      if (isLast) { show('map'); return; }
      const nextCh = G.lv.chapter + 1;
      openStory(nextCh, G.gi + 1);
    },
  });
}

function fail() {
  G.failed = true;
  A.sfx.fail();
  vibrate([60, 60, 60]);
  overlay(`
    <h2>${G.ch.dreamer} se ha despertado de golpe</h2>
    <div class="stars">💔</div>
    <p>El sueño se deshizo antes de que encontraras el camino. Los recuerdos siguen ahí, esperando a la próxima noche.</p>
    <button class="btn primary" id="ov-retry">Volver a intentarlo</button>
    <button class="btn ghost" id="ov-map">Archivo de sueños</button>`, {
    'ov-retry': () => startLevel(G.gi),
    'ov-map': () => { closeOverlay(); show('map'); },
  });
}

function pause() {
  if (!G || G.won || G.failed || overlayOpen()) return;
  G.paused = true;
  overlay(`
    <h2>Pausa</h2>
    <p class="small-note">El soñador espera. El tiempo del sueño no corre mientras lees esto.</p>
    <button class="btn primary" id="ov-resume">Continuar</button>
    <button class="btn ghost" id="ov-restart">Reiniciar el sueño</button>
    <button class="btn ghost" id="ov-sound">${A.isMuted() ? '🔇 Sonido: no' : '🔊 Sonido: sí'}</button>
    <button class="btn ghost" id="ov-map">Archivo de sueños</button>`, {
    'ov-resume': () => { closeOverlay(); G.paused = false; },
    'ov-restart': () => startLevel(G.gi),
    'ov-sound': () => { A.setMuted(!A.isMuted()); syncSoundIcons(); $('ov-sound').textContent = A.isMuted() ? '🔇 Sonido: no' : '🔊 Sonido: sí'; },
    'ov-map': () => { closeOverlay(); G.paused = false; show('map'); },
  });
}

// ---------- Lienzo del tablero ----------
const board = $('board');
const bctx = board.getContext('2d');
let DPR = 1, BW = 0, BH = 0, CS = 40, OX = 0, OY = 0;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  const rect = board.getBoundingClientRect();
  BW = rect.width; BH = rect.height;
  board.width = Math.round(BW * DPR); board.height = Math.round(BH * DPR);
  if (G) {
    const { rows, cols } = G.s;
    CS = Math.floor(Math.min((BW - 20) / cols, (BH - 20) / rows, 104));
    OX = Math.round((BW - CS * cols) / 2);
    OY = Math.round((BH - CS * rows) / 2);
  }
  resizeBg();
}
window.addEventListener('resize', resize);

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = 0.6 + Math.random() * 1.6;
    G.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color });
  }
}

const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const PORTAL_COLORS = ['#7af0ff', '#ff8ad8', '#b6ff7a', '#ffb36b'];
const BITS = [1, 2, 4, 8];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function iconFor(cell) {
  const icons = G.ch.icons;
  return icons[(cell.id * 7) % icons.length];
}

function drawBoard(now) {
  const ctx = bctx;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, BW, BH);
  const s = G.s;
  const t = now / 1000;
  let sx = 0, sy = 0;
  if (G.shake > 0) { sx = (Math.random() - 0.5) * 8 * G.shake; sy = (Math.random() - 0.5) * 8 * G.shake; }
  ctx.save();
  ctx.translate(sx, sy);

  const W = CS * s.cols + 12, H = CS * s.rows + 12;
  // Zona explorada: un mapa a medio dibujar
  for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
    const known = s.known.has(r * 64 + c);
    if (known) {
      ctx.fillStyle = 'rgba(255,240,200,0.05)';
      ctx.fillRect(OX + c * CS + 1, OY + r * CS + 1, CS - 2, CS - 2);
    }
    ctx.fillStyle = known ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.arc(OX + (c + 0.5) * CS, OY + (r + 0.5) * CS, Math.max(1.5, CS * 0.03), 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
  roundRect(ctx, OX - 6, OY - 6, W, H, 16); ctx.stroke();

  const mood = G.stab >= 60 ? 0 : G.stab >= 30 ? 1 : 2;
  const frozen = s.time === 'frozen';
  const order = [];
  forEachCell((cell, r, c) => order.push([cell, r, c]));
  order.sort((a, b) => (a[0].k === 'w' ? 0 : 1) - (b[0].k === 'w' ? 0 : 1));
  for (const [cell, r, c] of order) {
    const v = G.vis.get(cell.id);
    if (!v) continue;
    let px = OX + v.x * CS, py = OY + v.y * CS;
    if (mood >= 1 && cell.k !== 'w') {
      const amp = (mood === 2 ? 0.035 : 0.015) * CS;
      px += Math.sin(t * 2.3 + v.phase) * amp; py += Math.cos(t * 1.7 + v.phase) * amp;
    }
    if (v.nudge) px += Math.sin(v.nudge * 30) * v.nudge * 5;
    const settled = Math.abs(v.x - c) < 0.05 && Math.abs(v.y - r) < 0.05;
    const lit = settled ? (G.chans.get(r * 64 + c) || null) : null;
    const ghost = !E.present(s, cell);
    const asleep = !s.known.has(r * 64 + c) && cell.k !== 'w' && cell.k !== 'e';
    ctx.globalAlpha = ghost ? 0.2 : asleep ? 0.5 : 1;
    drawCell(ctx, cell, v, px, py, lit, t, frozen, ghost);
    ctx.globalAlpha = 1;
    if (asleep && !ghost && cell.k !== 'k') {
      // Niebla del olvido sobre lo que aún no se ha alcanzado
      ctx.fillStyle = 'rgba(30,20,60,0.35)';
      roundRect(ctx, px + CS * 0.06, py + CS * 0.06, CS * 0.88, CS * 0.88, CS * 0.16); ctx.fill();
    }
  }

  // Selección (modo intercambio) y pistas
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  if (G.sel) {
    ctx.strokeStyle = `rgba(160,240,255,${0.6 + pulse * 0.4})`; ctx.lineWidth = 3 + pulse * 2;
    roundRect(ctx, OX + G.sel[1] * CS + 2, OY + G.sel[0] * CS + 2, CS - 4, CS - 4, CS * 0.18); ctx.stroke();
  }
  if (G.hint) {
    ctx.strokeStyle = `rgba(255,210,122,${0.5 + pulse * 0.5})`; ctx.lineWidth = 3 + pulse * 3;
    for (const [r, c] of G.hint.cells) { roundRect(ctx, OX + c * CS + 2, OY + r * CS + 2, CS - 4, CS - 4, CS * 0.18); ctx.stroke(); }
  }

  drawDreamer(ctx, t);

  for (const p of G.sparks) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(OX + p.x * CS, OY + p.y * CS, 2 + p.life * 2.5, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (frozen) { ctx.fillStyle = 'rgba(170,220,255,0.07)'; ctx.fillRect(OX - 6, OY - 6, W, H); }
  if ((G.lv.rules || []).includes('perspectiva')) {
    ctx.fillStyle = s.persp === 'b' ? 'rgba(40,70,160,0.12)' : 'rgba(255,200,120,0.07)';
    ctx.fillRect(OX - 6, OY - 6, W, H);
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${G.flash * 0.35})`; ctx.fillRect(OX - 6, OY - 6, W, H); }
  ctx.restore();
}

function drawCell(ctx, cell, v, px, py, lit, t, frozen, ghost) {
  const cx = px + CS / 2, cy = py + CS / 2;
  const pal = G.ch.palette;
  const layerIcon = () => {
    if (!cell.ly) return;
    ctx.font = `${Math.round(CS * 0.22)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(cell.ly === 'a' ? '☀️' : '🌙', px + CS * 0.8, py + CS * 0.2);
  };
  if (cell.k === 'w') {
    ctx.fillStyle = cell.ly === 'a' ? 'rgba(255,200,140,0.28)' : cell.ly === 'b' ? 'rgba(120,160,255,0.3)' : 'rgba(150,135,190,0.22)';
    for (let i = 0; i < 5; i++) {
      const a = v.phase + i * 1.3 + t * 0.2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * CS * 0.18, cy + Math.sin(a * 1.3) * CS * 0.14, CS * (0.24 + (i % 3) * 0.05), 0, TAU);
      ctx.fill();
    }
    layerIcon();
    return;
  }
  if (cell.k === 'k') {
    const bob = Math.sin(t * 2 + v.phase) * CS * 0.05;
    ctx.save();
    ctx.setLineDash([4, 4]); ctx.lineDashOffset = -t * 20;
    ctx.strokeStyle = 'rgba(255,120,160,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy + bob, CS * 0.4, 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.font = `${Math.round(CS * 0.56)}px serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const gl = Math.sin(t * 13 + v.phase) > 0.85 ? 3 : 0;
    if (gl) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * 0.4; ctx.fillText(G.ch.oddity, cx - gl, cy + bob); ctx.fillText(G.ch.oddity, cx + gl, cy + bob); ctx.globalAlpha = a0; }
    ctx.fillText(G.ch.oddity, cx, cy + bob);
    return;
  }

  if (cell.k === 'p') {
    const col = PORTAL_COLORS[(Number(cell.pair) || 0) % PORTAL_COLORS.length];
    const on = lit && lit.size;
    ctx.save();
    ctx.translate(cx, cy);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, CS * 0.46);
    g.addColorStop(0, 'rgba(10,5,30,0.95)'); g.addColorStop(0.7, col + '55'); g.addColorStop(1, col + '00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, CS * 0.46, 0, TAU); ctx.fill();
    ctx.rotate(t * (on ? 3 : 1.4) + v.phase);
    ctx.strokeStyle = col; ctx.lineWidth = CS * 0.05; ctx.lineCap = 'round';
    if (on) { ctx.shadowColor = col; ctx.shadowBlur = 14; }
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      ctx.beginPath(); ctx.arc(0, 0, CS * (0.16 + i * 0.07), 0, Math.PI * 1.1); ctx.stroke();
    }
    ctx.restore();
    ctx.font = `bold ${Math.round(CS * 0.2)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col; ctx.fillText(cell.pair, px + CS * 0.82, py + CS * 0.18);
    layerIcon();
    return;
  }

  const pad = CS * 0.06;
  let bob = 0;
  if (cell.k === 'o') bob = Math.sin(t * 2.2 + v.phase) * CS * 0.035;
  const y0 = py + bob;
  const any = lit && lit.size;

  if (cell.k === 's' || cell.k === 'e') {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, CS * 0.55);
    const col = cell.k === 's' ? pal.glow : '#ffffff';
    g.addColorStop(0, col + 'cc'); g.addColorStop(1, col + '00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, CS * 0.55, 0, TAU); ctx.fill();
  } else {
    if (cell.k === 'o') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(cx, py + CS * 0.95, CS * 0.32, CS * 0.06, 0, 0, TAU); ctx.fill();
    }
    const fill = {
      t: 'rgba(246,236,214,0.94)', f: 'rgba(236,224,196,0.96)', o: 'rgba(214,232,255,0.94)', b: 'rgba(226,210,255,0.95)',
      m: 'rgba(255,214,232,0.95)', y: 'rgba(255,236,170,0.97)', g: G.s.unlocked ? 'rgba(200,196,210,0.9)' : 'rgba(120,112,140,0.95)',
    }[cell.k];
    ctx.fillStyle = fill;
    roundRect(ctx, px + pad, y0 + pad, CS - pad * 2, CS - pad * 2, CS * 0.16); ctx.fill();
    if (ghost) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      roundRect(ctx, px + pad, y0 + pad, CS - pad * 2, CS - pad * 2, CS * 0.16); ctx.stroke(); ctx.setLineDash([]);
    }
    if (any) {
      ctx.strokeStyle = pal.glow; ctx.lineWidth = 2;
      roundRect(ctx, px + pad, y0 + pad, CS - pad * 2, CS - pad * 2, CS * 0.16); ctx.stroke();
    }
    if (cell.k === 'm') {
      ctx.strokeStyle = 'rgba(220,80,150,0.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
      roundRect(ctx, px + pad + 2, y0 + pad + 2, CS - pad * 2 - 4, CS - pad * 2 - 4, CS * 0.13); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (cell.k === 'f' || cell.k === 'y' || cell.k === 'g') {
      ctx.strokeStyle = cell.k === 'g' ? '#55506a' : '#c99a3c'; ctx.lineWidth = 3;
      roundRect(ctx, px + pad + 2, y0 + pad + 2, CS - pad * 2 - 4, CS - pad * 2 - 4, CS * 0.13); ctx.stroke();
    }
    if (cell.k === 'o') {
      ctx.strokeStyle = 'rgba(120,170,255,0.8)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      roundRect(ctx, px + pad + 3, y0 + pad + 3, CS - pad * 2 - 6, CS - pad * 2 - 6, CS * 0.13); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (cell.k === 'b') {
      ctx.save();
      ctx.translate(cx, y0 + CS / 2);
      ctx.rotate(frozen ? 0 : t * 0.8);
      ctx.strokeStyle = frozen ? 'rgba(140,210,255,0.9)' : 'rgba(130,90,200,0.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * CS * 0.36, Math.sin(a) * CS * 0.36);
        ctx.lineTo(Math.cos(a) * CS * (i % 3 ? 0.4 : 0.43), Math.sin(a) * CS * (i % 3 ? 0.4 : 0.43));
        ctx.stroke();
      }
      ctx.restore();
    }
    if (cell.k !== 'b' && cell.k !== 'g') {
      const a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * (cell.k === 'y' || cell.k === 'm' ? 0.85 : 0.3);
      ctx.font = `${Math.round(CS * (cell.k === 'y' || cell.k === 'm' ? 0.26 : 0.36))}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(cell.k === 'y' ? '🗝️' : cell.k === 'm' ? '🔗' : iconFor(cell), px + CS * 0.76, y0 + CS * 0.76);
      ctx.globalAlpha = a0;
    }
  }

  // Trazo del camino, canal a canal
  const chans = E.SHAPES[cell.sh] || [];
  ctx.save();
  ctx.translate(cx, y0 + CS / 2);
  ctx.rotate(v.a * Math.PI / 2);
  ctx.lineCap = 'round';
  const base = cell.k === 'b' ? '#5a3b8f' : '#3b3355';
  const R = CS * 0.5;
  const order = cell.sh === 'P' ? [1, 0] : chans.map((_, i) => i);
  for (const i of order) {
    const m = chans[i];
    const on = lit && lit.has(i);
    const ink = on ? pal.glow : base;
    const dirs = [0, 1, 2, 3].filter((d) => m & BITS[d]);
    if (cell.sh === 'P' && i === 0) {
      // El puente pasa por encima: borde oscuro para separarlo del otro camino
      ctx.strokeStyle = 'rgba(20,10,40,0.85)'; ctx.lineWidth = CS * 0.27; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(0, -R * 0.55); ctx.lineTo(0, R * 0.55); ctx.stroke();
    }
    ctx.strokeStyle = ink; ctx.lineWidth = CS * 0.15;
    if (on) { ctx.shadowColor = pal.glow; ctx.shadowBlur = 12; } else ctx.shadowBlur = 0;
    if (cell.sh === 'Z') {
      // Dos curvas suaves, cada una alrededor de su esquina
      const [d1, d2] = dirs;
      const ccx = (VEC[d1][0] + VEC[d2][0]) * R, ccy = (VEC[d1][1] + VEC[d2][1]) * R;
      const a1 = Math.atan2(VEC[d1][1] * R - ccy, VEC[d1][0] * R - ccx);
      const a2 = Math.atan2(VEC[d2][1] * R - ccy, VEC[d2][0] * R - ccx);
      ctx.beginPath(); ctx.arc(ccx, ccy, R, a1, a2, ((a2 - a1 + TAU) % TAU) > Math.PI); ctx.stroke();
    } else {
      for (const d of dirs) {
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(VEC[d][0] * R, VEC[d][1] * R); ctx.stroke();
      }
      if (cell.sh !== 'P') {
        ctx.shadowBlur = 0; ctx.fillStyle = ink;
        ctx.beginPath(); ctx.arc(0, 0, CS * 0.11, 0, TAU); ctx.fill();
      }
    }
  }
  ctx.shadowBlur = 0;
  ctx.restore();

  if (cell.k === 'e') {
    ctx.font = `${Math.round(CS * 0.46)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🌅', cx, cy);
  }
  if (cell.k === 'b') {
    ctx.font = `${Math.round(CS * 0.24)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(frozen ? '❄️' : '⏳', px + CS * 0.78, y0 + CS * 0.22);
  }
  if (cell.k === 'g' && !G.s.unlocked) {
    // Barrotes de la verja cerrada
    ctx.strokeStyle = 'rgba(40,32,60,0.95)'; ctx.lineWidth = CS * 0.06; ctx.lineCap = 'round';
    for (let i = 1; i <= 4; i++) {
      const x = px + pad + (CS - pad * 2) * i / 5;
      ctx.beginPath(); ctx.moveTo(x, y0 + pad + 3); ctx.lineTo(x, y0 + CS - pad - 3); ctx.stroke();
    }
    ctx.font = `${Math.round(CS * 0.3)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🔒', cx, cy);
  }
  layerIcon();
}

// El soñador de cada sueño recorre el camino con el farol del archivista.
function drawDreamer(ctx, t) {
  const st = E.findKind(G.s, 's');
  if (!st) return;
  let x = st[1] + 0.5, y = st[0] + 0.5, walking = 0, face = G.face || 1;
  if (G.walker && G.walker.path) {
    const p = G.walker.path;
    const f = Math.min(G.walker.t, p.length - 1);
    const i = Math.floor(f), k = f - i;
    const a = p[i], b = p[Math.min(i + 1, p.length - 1)];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1) {
      // Salto por un portal: desaparece en uno y aparece en su gemelo
      const q = k < 0.5 ? a : b;
      x = q[1] + 0.5; y = q[0] + 0.5;
      ctx.globalAlpha = Math.abs(1 - k * 2);
    } else {
      x = a[1] + 0.5 + (b[1] - a[1]) * k; y = a[0] + 0.5 + (b[0] - a[0]) * k;
    }
    if (b[1] !== a[1]) face = b[1] > a[1] ? 1 : -1;
    G.face = face;
    walking = f < p.length - 1 ? 1 : 0;
  }
  drawCharacter(ctx, G.ch.who, OX + x * CS, OY + y * CS + CS * 0.4, CS * 1.12, t, { walk: walking, face, lantern: true });
  ctx.globalAlpha = 1;
}

function update(dt) {
  if (!G) return;
  G.time += dt;
  const k = Math.min(1, dt * 14);
  for (const v of G.vis.values()) {
    v.x += (v.tx - v.x) * k; v.y += (v.ty - v.y) * k; v.a += (v.ta - v.a) * Math.min(1, dt * 16);
    if (v.nudge) { v.nudge = Math.max(0, v.nudge - dt * 3); }
  }
  for (const p of G.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt * 1.4; }
  G.sparks = G.sparks.filter((p) => p.life > 0);
  G.shake = Math.max(0, G.shake - dt * 2);
  if (G.flash) G.flash = Math.max(0, G.flash - dt * 3);

  if (G.walker) {
    const prevI = Math.floor(G.walker.t);
    G.walker.t += dt * 2.6;
    if (Math.floor(G.walker.t) !== prevI && G.walker.t < G.walker.path.length) {
      A.sfx.step();
      const c = G.walker.path[Math.floor(G.walker.t)];
      burst(c[1] + 0.5, c[0] + 0.5, '#ffffff', 4);
    }
    if (G.walker.t >= G.walker.path.length - 1 + 0.6 && !G.walker.done) { G.walker.done = true; finishWin(); }
    return;
  }
  if (!G.started || G.paused || G.won || G.failed || overlayOpen()) return;
  const drain = (100 / (G.lv.calm || 120)) * (G.s.time === 'frozen' ? 1.5 : 1);
  G.stab -= drain * dt;
  if (G.stab < 30 && G.s.time === 'flow') {
    G.turbT += dt;
    if (G.turbT > 6) { G.turbT = 0; turbulence(); }
  } else G.turbT = 0;
  A.setMood(G.stab);
  updateHud();
  if (G.stab <= 0) { G.stab = 0; updateHud(); fail(); }
}

// ---------- Entrada táctil ----------
let down = null;
board.addEventListener('pointerdown', (e) => {
  A.unlock();
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
});
board.addEventListener('pointerup', (e) => {
  if (!down || !G) return;
  const rect = board.getBoundingClientRect();
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  const dist = Math.hypot(dx, dy);
  down = null;
  if (!G.started && !$('tip').classList.contains('hidden') && dist < 10) {
    // El primer toque solo cierra la nota del cuaderno si cae fuera del tablero
  }
  const rules = G.lv.rules || [];
  if (dist > Math.max(36, CS * 0.6)) {
    let dir;
    if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left'; else dir = dy > 0 ? 'down' : 'up';
    if (rules.includes('gravedad4') || (rules.includes('gravedad') && (dir === 'up' || dir === 'down'))) act({ type: 'gravity', dir });
    return;
  }
  const x = e.clientX - rect.left - OX, y = e.clientY - rect.top - OY;
  const c = Math.floor(x / CS), r = Math.floor(y / CS);
  if (r < 0 || c < 0 || r >= G.s.rows || c >= G.s.cols) { begin(); return; }
  const cell = G.s.grid[r][c];
  if (G.s.mode === 'swap' && cell && cell.k === 't') {
    if (!interactive()) return;
    begin();
    if (!G.sel) {
      if (!E.present(G.s, cell)) { toast('Ese recuerdo no existe en esta perspectiva'); return; }
      G.sel = [r, c]; A.sfx.tap(); vibrate(6);
    } else if (G.sel[0] === r && G.sel[1] === c) {
      G.sel = null;
    } else {
      const a = G.sel; G.sel = null;
      act({ type: 'swap', a, b: [r, c] });
    }
    return;
  }
  act({ type: 'rotate', r, c });
});
board.addEventListener('pointercancel', () => { down = null; });
$('tip').addEventListener('click', () => { if (G) begin(); });

// ---------- Fondo animado ----------
const bg = $('bg');
const bgx = bg.getContext('2d');
let stars = [];
let bgPal = null;
let bgCur = { a: [40, 30, 90], b: [18, 13, 43] };
function resizeBg() {
  bg.width = Math.round(innerWidth * DPR); bg.height = Math.round(innerHeight * DPR);
  if (!stars.length) {
    for (let i = 0; i < 90; i++) stars.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.3, s: Math.random() * 0.02 + 0.004, p: Math.random() * TAU });
  }
}
function setBgPalette(p) { bgPal = p; }
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function drawBg(t, dt) {
  const W = innerWidth, H = innerHeight;
  bgx.setTransform(DPR, 0, 0, DPR, 0, 0);
  let target = { a: [40, 30, 90], b: [18, 13, 43] };
  if (bgPal) {
    const a = hex(bgPal.a);
    target = { a: a.map((v) => v * 0.45), b: [18, 13, 43] };
    if (current === 'game' && G) {
      if (G.stab < 30) target.a = [110, 25, 45];
      else if (G.stab < 60) target.a = [95, 35, 105];
      if (G.s.time === 'frozen') target.a = [40, 80, 120];
    }
  }
  const k = Math.min(1, dt * 1.5);
  for (const key of ['a', 'b']) for (let i = 0; i < 3; i++) bgCur[key][i] += (target[key][i] - bgCur[key][i]) * k;
  const g = bgx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgb(${bgCur.b.map(Math.round)})`);
  g.addColorStop(0.55, `rgb(${bgCur.a.map(Math.round)})`);
  g.addColorStop(1, `rgb(${bgCur.b.map(Math.round)})`);
  bgx.fillStyle = g; bgx.fillRect(0, 0, W, H);
  // Aurora suave
  bgx.globalAlpha = 0.12;
  for (let i = 0; i < 3; i++) {
    const y = H * (0.25 + i * 0.22) + Math.sin(t * 0.0002 + i) * 40;
    const rg = bgx.createRadialGradient(W * (0.3 + 0.2 * i), y, 10, W * (0.3 + 0.2 * i), y, W * 0.6);
    rg.addColorStop(0, i === 1 ? '#ff9fd0' : '#9fc3ff'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    bgx.fillStyle = rg; bgx.fillRect(0, 0, W, H);
  }
  bgx.globalAlpha = 1;
  const frozen = G && current === 'game' && G.s.time === 'frozen';
  for (const st of stars) {
    if (!frozen) st.y -= st.s * dt * 0.6;
    if (st.y < 0) { st.y = 1; st.x = Math.random(); }
    const tw = 0.5 + 0.5 * Math.sin(t * 0.002 + st.p);
    bgx.fillStyle = `rgba(255,255,255,${0.25 + tw * 0.6})`;
    bgx.beginPath(); bgx.arc(st.x * W, st.y * H, st.r, 0, TAU); bgx.fill();
  }
  if (current === 'game' && G && G.stab < 30) {
    const vg = bgx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(120,0,20,0)'); vg.addColorStop(1, `rgba(120,0,20,${0.35 + 0.15 * Math.sin(t * 0.004)})`);
    bgx.fillStyle = vg; bgx.fillRect(0, 0, W, H);
  }
}

// ---------- Bucle principal ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  drawBg(now, dt);
  if (current === 'game' && G) { update(dt); drawBoard(now); }
  requestAnimationFrame(frame);
}

// ---------- Botones ----------
function syncSoundIcons() {
  const ico = A.isMuted() ? '🔇' : '🔊';
  $('btn-sound-title').textContent = ico; $('btn-sound-map').textContent = ico;
}
function toggleSound() { A.unlock(); A.setMuted(!A.isMuted()); syncSoundIcons(); A.sfx.tap(); }

$('btn-play').onclick = () => { A.unlock(); A.sfx.tap(); show('map'); };
$('btn-how').onclick = () => { A.unlock(); A.sfx.tap(); show('how'); };
$('btn-sound-title').onclick = toggleSound;
$('btn-sound-map').onclick = toggleSound;
document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { A.sfx.tap(); show(b.dataset.go); }; });
$('btn-pause').onclick = () => { A.sfx.tap(); pause(); };
$('btn-hint').onclick = hint;
$('btn-undo').onclick = undo;
$('btn-grav').onclick = () => act({ type: 'gravity', dir: G.s.gravity === 'down' ? 'up' : 'down' });
document.querySelectorAll('#grav4 [data-dir]').forEach((b) => { b.onclick = () => act({ type: 'gravity', dir: b.dataset.dir }); });
$('btn-time').onclick = () => act({ type: 'time' });
$('btn-persp').onclick = () => act({ type: 'persp' });

// Botón "atrás" de Android y pausa al salir de la app
function onBack() {
  if (overlayOpen()) {
    if (G && G.paused) { closeOverlay(); G.paused = false; }
    return;
  }
  if (current === 'game') pause();
  else if (current === 'map' || current === 'how') show('title');
  else if (current === 'story') show('map');
  else {
    const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (App) App.exitApp();
  }
}
const CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
if (CapApp) {
  CapApp.addListener('backButton', onBack);
  CapApp.addListener('pause', () => { if (current === 'game') pause(); A.suspend(); });
  CapApp.addListener('resume', () => A.resume());
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (current === 'game') pause(); A.suspend(); } else A.resume();
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') onBack(); });

// Modo de prueba: ?nivel=2-3 abre ese nivel directamente
const q = new URLSearchParams(location.search).get('nivel');
syncSoundIcons();
resize();
requestAnimationFrame(frame);
if (q) { const gi = ALL_LEVELS.findIndex((l) => l.id === q); if (gi >= 0) startLevel(gi); }

// Exponer para pruebas automáticas
// Safari en iPhone solo deja sonar el audio tras un toque completo
document.addEventListener('touchend', () => A.unlock(), { passive: true });
document.addEventListener('click', () => A.unlock());

window.__cds = { get G() { return G; }, act, startLevel, E, geo: () => ({ OX, OY, CS }) };
