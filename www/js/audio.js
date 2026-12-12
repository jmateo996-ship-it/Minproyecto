// Sonido generado en tiempo real con Web Audio: sin archivos externos.
let ctx = null, master = null, padGain = null, padNodes = [];
let muted = false;
try { muted = localStorage.getItem('cds-muted') === '1'; } catch (e) { /* sin almacenamiento */ }
const SCALES = [
  [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33], // Do pentatónica
  [220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88],
  [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0],
];
let scale = SCALES[0];

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('cds-muted', m ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.1);
}

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    // iPhone: un sonido mudo dentro del gesto del usuario desbloquea el audio
    try { const src = ctx.createBufferSource(); src.buffer = ctx.createBuffer(1, 1, 22050); src.connect(ctx.destination); src.start(0); } catch (e) { /* nada */ }
  }
  if (ctx.state !== 'running') ctx.resume();
}
export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { if (ctx && ctx.state !== 'running') ctx.resume(); }

export function setChapter(i) { scale = SCALES[i % SCALES.length]; startPad(i); }

function startPad(i) {
  if (!ctx) return;
  stopPad();
  padGain = ctx.createGain(); padGain.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.5;
  padGain.connect(lp); lp.connect(master);
  const root = SCALES[i % SCALES.length][0] / 2;
  [1, 1.5, 2, 2.52].forEach((mult, k) => {
    [-4, 4].forEach((det) => {
      const o = ctx.createOscillator(); o.type = k % 2 ? 'triangle' : 'sine';
      o.frequency.value = root * mult; o.detune.value = det;
      const g = ctx.createGain(); g.gain.value = 0.045 / (k + 1);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + k * 0.03;
      const lg = ctx.createGain(); lg.gain.value = 0.02 / (k + 1);
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(padGain); o.start(); lfo.start();
      padNodes.push(o, lfo);
    });
  });
  padGain.gain.setTargetAtTime(1, ctx.currentTime, 2.5);
  padNodes.filter = lp;
}
function stopPad() {
  if (!padGain) return;
  const g = padGain, nodes = padNodes;
  g.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
  setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch (e) { /* ya parado */ } }), 2500);
  padGain = null; padNodes = [];
}
// La música se oscurece cuando el soñador pierde estabilidad.
export function setMood(stability) {
  if (!ctx || !padNodes.filter) return;
  const f = 250 + (stability / 100) * 900;
  padNodes.filter.frequency.setTargetAtTime(f, ctx.currentTime, 0.8);
}

function tone(freq, { type = 'sine', dur = 0.6, vol = 0.18, delay = 0, attack = 0.005, slide = 0 } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, from, to, vol = 0.12) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(from, ctx.currentTime); f.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + dur);
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}
const pick = () => scale[Math.floor(Math.random() * scale.length)];

export const sfx = {
  tap() { const f = pick(); tone(f * 2, { dur: 0.5, vol: 0.12 }); tone(f * 4, { dur: 0.25, vol: 0.03, type: 'triangle' }); },
  connect() { tone(scale[4] * 2, { dur: 0.9, vol: 0.08 }); tone(scale[6] * 2, { dur: 1.1, vol: 0.06, delay: 0.08 }); },
  gravity(up) { noise(0.6, up ? 300 : 1800, up ? 1800 : 300, 0.16); },
  freeze(on) { tone(on ? 880 : 440, { dur: 0.8, vol: 0.1, slide: on ? 0.5 : 2, type: 'triangle' }); },
  undo() { tone(scale[2], { dur: 0.3, vol: 0.08, slide: 0.7 }); },
  denied() { tone(140, { dur: 0.25, vol: 0.1, type: 'square' }); },
  turbulence() { tone(90, { dur: 1.2, vol: 0.12, type: 'sawtooth', slide: 0.6 }); },
  hint() { tone(scale[3] * 2, { dur: 0.6, vol: 0.08 }); tone(scale[5] * 2, { dur: 0.6, vol: 0.08, delay: 0.12 }); },
  win() { [0, 2, 4, 5, 6].forEach((n, i) => tone(scale[n] * 2, { dur: 1.4, vol: 0.12, delay: i * 0.12 })); },
  fail() { [4, 2, 0].forEach((n, i) => tone(scale[n], { dur: 1.2, vol: 0.12, delay: i * 0.2, type: 'triangle' })); },
  step() { tone(pick() * 2, { dur: 0.35, vol: 0.05 }); },
};
