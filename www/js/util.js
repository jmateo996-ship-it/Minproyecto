/* util.js — utilidades sin dependencias del juego (RNG, formato, audio, vibración, guardado). */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';

  // RNG determinista (mulberry32) — se puede sembrar para tests.
  function makeRng(seed) {
    var s = (seed >>> 0) || 1;
    var rng = function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.int = function (a, b) { return a + Math.floor(rng() * (b - a + 1)); };
    rng.pick = function (arr) { return arr[Math.floor(rng() * arr.length)]; };
    rng.chance = function (p) { return rng() < p; };
    rng.range = function (a, b) { return a + rng() * (b - a); };
    return rng;
  }

  var U = {
    makeRng: makeRng,
    rng: makeRng((Date.now() ^ 0x5bd1e995) >>> 0),
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    money: function (n) {
      var neg = n < 0; n = Math.abs(Math.round(n));
      var s = n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + ' k' : String(n);
      return (neg ? '-' : '') + s + ' ₡';
    },
    fans: function (n) {
      n = Math.round(n);
      return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n);
    },
    esc: function (s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    cap: function (s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  };

  // ---------- Guardado ----------
  var SAVE_KEY = 'fc_pov_career_v1';
  U.save = function (data) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  };
  U.load = function () {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  };
  U.wipe = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* noop */ } };

  // ---------- Feedback (audio + vibración) ----------
  var actx = null, muted = false;
  function ctx() {
    if (muted) return null;
    if (!actx) {
      var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  U.setMuted = function (m) { muted = !!m; };
  U.tone = function (freq, dur, type, vol) {
    var c = ctx(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  };
  U.noise = function (dur, vol) {
    var c = ctx(); if (!c) return;
    var len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 900;
    g.gain.value = vol || 0.2; src.buffer = buf;
    src.connect(f); f.connect(g); g.connect(c.destination); src.start();
  };
  U.sfx = {
    kick: function () { U.tone(120, 0.12, 'triangle', 0.3); },
    tap: function () { U.tone(660, 0.05, 'square', 0.05); },
    goal: function () { U.noise(1.4, 0.25); U.tone(523, 0.2, 'triangle', 0.15); setTimeout(function () { U.tone(784, 0.35, 'triangle', 0.15); }, 160); },
    fail: function () { U.tone(180, 0.3, 'sawtooth', 0.08); },
    whistle: function () { U.tone(2200, 0.25, 'sine', 0.08); },
    coin: function () { U.tone(988, 0.08, 'square', 0.06); setTimeout(function () { U.tone(1319, 0.15, 'square', 0.06); }, 80); }
  };
  U.vibrate = function (p) { try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* noop */ } };

  FC.U = U;
})(FC);
if (typeof module !== 'undefined') module.exports = FC;
