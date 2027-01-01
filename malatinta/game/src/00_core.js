// MALA TINTA — núcleo: utilidades, RNG, input, audio, guardado
(function () {
'use strict';
const G = globalThis.G = globalThis.G || {};
G.TILE = 32; G.CW = 24; G.CH = 14; G.VH = 360;
G.REACH_MAX = 3; // eslabones de alcance repartidos por el mundo (V4, C2, J1)

G.clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;
G.approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
G.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
G.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
G.easeOut = t => 1 - (1 - t) * (1 - t);
G.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
G.rng = seed => {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.range = (lo, hi) => lo + f() * (hi - lo);
  return f;
};
G.R = G.rng(Date.now() & 0xffffffff); // rng visual no determinista

// ---------------- INPUT ----------------
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'echo', 'parry', 'heal', 'hook', 'use', 'pause', 'map', 'ok', 'back'];
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyZ: 'jump', KeyK: 'jump', KeyX: 'attack', KeyJ: 'attack', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'dash', KeyL: 'dash',
  KeyE: 'echo', KeyQ: 'parry', KeyI: 'parry', KeyF: 'heal', KeyH: 'heal', KeyR: 'hook', KeyO: 'hook',
  Escape: 'pause', KeyP: 'pause', KeyM: 'map', Tab: 'map', Enter: 'ok', Backspace: 'back'
};
G.Input = {
  keys: {}, touch: {}, pad: {}, cur: {}, prev: {}, lastDevice: 'keys', stickX: 0, stickY: 0,
  init() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', e => {
      const a = KEYMAP[e.code]; if (a) { this.keys[a] = true; e.preventDefault(); }
      if (e.code === 'Enter' || e.code === 'Space') this.keys.ok = true;
      if (e.code === 'Escape' || e.code === 'Backspace') this.keys.back = true;
      this.lastDevice = 'keys'; G.Audio.init();
    });
    window.addEventListener('keyup', e => {
      const a = KEYMAP[e.code]; if (a) this.keys[a] = false;
      if (e.code === 'Enter' || e.code === 'Space') this.keys.ok = false;
      if (e.code === 'Escape' || e.code === 'Backspace') this.keys.back = false;
    });
    window.addEventListener('blur', () => { this.keys = {}; this.touch = {}; });
  },
  pollPad() {
    this.pad = {};
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const b = i => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const m = this.pad;
      m.left = ax < -0.4 || b(14); m.right = ax > 0.4 || b(15); m.up = ay < -0.5 || b(12); m.down = ay > 0.5 || b(13);
      m.jump = b(0); m.attack = b(2); m.hook = b(1); m.echo = b(3); m.parry = b(4); m.dash = b(5) || b(7); m.heal = b(6);
      m.map = b(8); m.pause = b(9); m.ok = b(0); m.back = b(1);
      if (Object.values(m).some(Boolean)) this.lastDevice = 'pad';
      break;
    }
  },
  update() {
    if (typeof navigator !== 'undefined') this.pollPad();
    for (const a of ACTIONS) { this.prev[a] = this.cur[a]; this.cur[a] = !!(this.keys[a] || this.touch[a] || this.pad[a]); }
  },
  down(a) { return this.cur[a]; },
  pressed(a) { return this.cur[a] && !this.prev[a]; },
  released(a) { return !this.cur[a] && this.prev[a]; },
  clear() { for (const a of ACTIONS) { this.prev[a] = this.cur[a] = true; } this.keys = {}; this.touch = {}; }
};

// ---------------- AUDIO (síntesis procedural) ----------------
const SCALES = {
  V: { root: 146.8, sc: [0, 2, 3, 5, 7, 8, 10], bpm: 92 },
  C: { root: 130.8, sc: [0, 1, 3, 5, 7, 8, 10], bpm: 76 },
  J: { root: 164.8, sc: [0, 2, 3, 5, 7, 8, 11], bpm: 84 },
  S: { root: 174.6, sc: [0, 3, 5, 6, 7, 10], bpm: 104 },
  E: { root: 123.5, sc: [0, 1, 4, 5, 7, 8, 10], bpm: 70 },
  T: { root: 155.6, sc: [0, 2, 3, 5, 7, 9, 10], bpm: 112 },
  K: { root: 110, sc: [0, 1, 3, 5, 6, 8, 10], bpm: 80 },
  title: { root: 146.8, sc: [0, 2, 3, 5, 7, 8, 10], bpm: 72 }
};
G.Audio = {
  ctx: null, vol: { music: 0.55, sfx: 0.8 }, cur: null, boss: false, next: 0, step: 0, drone: null,
  init() {
    if (typeof window === 'undefined') return;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.comp = c.createDynamicsCompressor(); this.comp.connect(c.destination);
    this.master = c.createGain(); this.master.connect(this.comp);
    this.mg = c.createGain(); this.mg.gain.value = this.vol.music; this.mg.connect(this.master);
    this.sg = c.createGain(); this.sg.gain.value = this.vol.sfx; this.sg.connect(this.master);
    // reverberación generada
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.rev = c.createConvolver(); this.rev.buffer = ir;
    this.wet = c.createGain(); this.wet.gain.value = 0.35; this.rev.connect(this.wet); this.wet.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    if (this.pending) { const p = this.pending; this.pending = null; this.music(p); }
  },
  setVol() { if (!this.ctx) return; this.mg.gain.value = this.vol.music; this.sg.gain.value = this.vol.sfx; },
  osc(type, f, t0, dur, vol, dest, f2, att) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || this.sg); o.start(t0); o.stop(t0 + dur + 0.05);
    return g;
  },
  noise(t0, dur, vol, freq, type, dest) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type || 'lowpass'; f.frequency.value = freq || 1200;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sg); s.start(t0); s.stop(t0 + dur + 0.05);
  },
  bell(f, t0, dur, vol, dest, wet) {
    const parts = [[1, 1], [2.0, 0.5], [2.76, 0.35], [5.4, 0.15], [0.5, 0.3]];
    for (const [m, v] of parts) {
      const g = this.osc('sine', f * m, t0, dur / Math.sqrt(m), vol * v, dest);
      if (wet !== false) g.connect(this.rev);
    }
  },
  ep(f, t0, dur, vol, chord) { // piano eléctrico (Rhodes) con trémolo leve
    const fs = chord ? chord.map(k => f * Math.pow(2, [0, 3, 7, 10, 14, 17, 21][k] / 12)) : [f];
    for (const x of fs) { const g = this.osc('sine', x, t0, dur, vol, this.mg, null, 0.01); g.connect(this.rev); this.osc('sine', x * 2.01, t0, dur * 0.3, vol * 0.25, this.mg); }
  },
  sfx(name, p) {
    if (!this.ctx) return; const t = this.ctx.currentTime, R = Math.random;
    switch (name) {
      case 'jump': this.osc('triangle', 300, t, 0.12, 0.12, null, 520); break;
      case 'djump': this.bell(660, t, 0.4, 0.08); this.osc('triangle', 400, t, 0.15, 0.1, null, 800); break;
      case 'land': this.noise(t, 0.08, 0.15, 400); break;
      case 'swing': this.noise(t, 0.1, 0.12, 2500 + R() * 800, 'bandpass'); break;
      case 'hit': this.bell(520 + R() * 80, t, 0.25, 0.12); this.noise(t, 0.07, 0.25, 1800); break;
      case 'kill': this.bell(330, t, 0.6, 0.12); this.noise(t, 0.25, 0.2, 900); break;
      case 'hurt': this.osc('sawtooth', 220, t, 0.25, 0.18, null, 80); this.noise(t, 0.2, 0.25, 700); break;
      case 'dash': this.noise(t, 0.18, 0.22, 3000, 'highpass'); break;
      case 'echo': this.bell(880, t, 1.4, 0.12); this.bell(1320, t + 0.06, 1.0, 0.05); break;
      case 'canto': [440, 554, 660, 880].forEach((f, i) => this.bell(f, t + i * 0.06, 1.6, 0.1)); break;
      case 'parry': this.bell(1175, t, 1.2, 0.2); this.bell(1760, t, 0.8, 0.1); break;
      case 'block': this.osc('square', 180, t, 0.08, 0.06); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.bell(f, t + i * 0.08, 0.9, 0.08)); break;
      case 'pickup': [784, 988, 1175].forEach((f, i) => this.bell(f, t + i * 0.07, 0.6, 0.08)); break;
      case 'salt': this.bell(1400 + R() * 300, t, 0.2, 0.04, null, false); break;
      case 'ability': [392, 494, 587, 784, 988].forEach((f, i) => this.bell(f, t + i * 0.12, 2.2, 0.12)); break;
      case 'break': this.noise(t, 0.4, 0.35, 1600); this.bell(990, t, 0.5, 0.08); break;
      case 'slam': this.osc('sine', 140, t, 0.35, 0.35, null, 40); this.noise(t, 0.3, 0.3, 600); break;
      case 'hook': this.osc('triangle', 900, t, 0.2, 0.1, null, 300); break;
      case 'shoot': this.osc('square', 500, t, 0.12, 0.05, null, 200); break;
      case 'boom': this.osc('sine', 90, t, 0.6, 0.4, null, 30); this.noise(t, 0.5, 0.3, 500); break;
      case 'roar': this.osc('sawtooth', 90, t, 1.0, 0.2, null, 50); this.noise(t, 0.9, 0.25, 300); break;
      case 'tele': this.osc('sine', 1200, t, 0.18, 0.05, null, 1600); break;
      case 'save': [392, 523, 659, 784].forEach((f, i) => this.bell(f, t + i * 0.18, 2.5, 0.12)); break;
      case 'ui': this.bell(1046, t, 0.25, 0.05, null, false); break;
      case 'text': this.osc('sine', 700 + R() * 200, t, 0.03, 0.02); break;
      case 'door': this.osc('sawtooth', 60, t, 0.5, 0.12, null, 40); break;
      case 'heart': this.osc('sine', 60, t, 0.25, 0.35, null, 40); this.osc('sine', 60, t + 0.22, 0.25, 0.25, null, 40); break;
    }
  },
  music(b) {
    if (!this.ctx) { this.pending = b; return; }
    if (this.cur === b) return;
    this.cur = b; const c = this.ctx, t = c.currentTime, S = SCALES[b] || SCALES.V;
    if (this.drone) { const d = this.drone; d.g.gain.setTargetAtTime(0.0001, t, 0.6); setTimeout(() => d.os.forEach(o => o.stop()), 3000); }
    const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.05, t, 1.2);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.connect(g); g.connect(this.mg);
    const os = [S.root / 2, S.root / 2 * 1.5, S.root / 2 * 1.006].map((f, i) => { const o = c.createOscillator(); o.type = i === 1 ? 'sine' : 'triangle'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 250; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); os.push(lfo);
    this.drone = { g, os }; this.next = t + 0.2;
  },
  tick() {
    if (!this.ctx || !this.cur) return;
    const S = SCALES[this.cur] || SCALES.V, c = this.ctx;
    const stk = (G.game && G.game.state === 'play' && G.game.streak) || 0; // la racha acelera y ensucia el jazz
    const spb = 60 / ((this.boss ? S.bpm * 1.5 : S.bpm) * (1 + Math.min(0.3, stk * 0.015))) / 2;
    while (this.next < c.currentTime + 0.3) {
      const t = this.next, st = this.step++;
      const note = (deg, oct) => S.root * Math.pow(2, (S.sc[((deg % S.sc.length) + S.sc.length) % S.sc.length] + 12 * (oct + Math.floor(deg / S.sc.length))) / 12);
      // noir: contrabajo andante, piano eléctrico y escobillas (en combate, más duro)
      const sw = st % 2 ? spb * 0.18 : 0, T = t + sw;
      if (st % 2 === 0) this.osc('triangle', note([0, 2, 4, 3, 0, 4, 5, 6][(st >> 1) % 8], -2), t, spb * 1.7, this.boss ? 0.16 : 0.12, this.mg);
      if (st % 2 === 1 || this.boss) this.noise(T, 0.06, this.boss ? 0.08 : 0.04, 6000, 'highpass', this.mg);
      if (st % 8 === 4) this.noise(t, this.boss ? 0.12 : 0.2, this.boss ? 0.2 : 0.05, this.boss ? 1800 : 3500, 'bandpass', this.mg);
      if (this.boss) { if (st % 4 === 0) this.osc('sine', 90, t, 0.3, 0.32, this.mg, 40); if (st % 16 === 0 || st % 16 === 10) this.ep(note(0, 0), t, spb * 3, 0.06, [0, 3, 6]); }
      else {
        if (st % 16 === 0) this.ep(note(0, 0), t, spb * 6, 0.05, [0, 2, 4, 6]);
        if (st % 16 === 8) this.ep(note(3, 0), t, spb * 6, 0.045, [0, 2, 4]);
        if (Math.random() < 0.16) this.ep(note(Math.floor(Math.random() * 7), 1), T, spb * 2.5, 0.035);
      }
      if (stk >= 10 && st % 4 === 2) this.osc('sawtooth', note(0, -1), t, spb * 0.7, 0.045, this.mg);
      if (stk >= 20) this.noise(t, 0.03, 0.05, 8000, 'highpass', this.mg);
      this.next += spb;
    }
  }
};

// ---------------- GUARDADO ----------------
G.Save = {
  KEY: 'malatinta_v1',
  load() {
    try {
      if (globalThis.AndroidBridge) { const a = AndroidBridge.load(); if (a) return JSON.parse(a); }
      const s = globalThis.localStorage && localStorage.getItem(this.KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  },
  write(data) {
    const s = JSON.stringify(data);
    try { globalThis.localStorage && localStorage.setItem(this.KEY, s); } catch (e) { }
    try { if (globalThis.AndroidBridge) AndroidBridge.save(s); } catch (e) { }
  },
  wipe() { try { localStorage.removeItem(this.KEY); } catch (e) { } try { if (globalThis.AndroidBridge) AndroidBridge.save(''); } catch (e) { } }
};
})();
