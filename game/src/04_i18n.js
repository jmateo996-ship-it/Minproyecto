// ECO DE SAL — idiomas. El juego está escrito en español; 05_lang.js traduce «texto en español» → [inglés, chino, japonés].
// Todo lo que se pinta pasa por G.T (ver G.i18nCanvas), así que los textos y la lógica del juego siguen en español.
(function () {
'use strict';
const G = globalThis.G;
const HTML = { es: 'es', en: 'en', zh: 'zh-Hant', ja: 'ja' };
G.LANGS = [['es', 'Español'], ['en', 'English'], ['zh', '繁體中文'], ['ja', '日本語']];
G.lang = 'es';
let exact = {}, patterns = [], cache = new Map();

// claves con {0}, {1}… = plantillas: el hueco puede llevar números u otro texto traducible
const compile = (key, out) => {
  const order = []; let rest = key, re = '';
  for (let m; (m = /\{(\d)\}/.exec(rest)); rest = rest.slice(m.index + 3)) { re += esc(rest.slice(0, m.index)) + '(.+?)'; order.push(m[1]); }
  return { re: new RegExp('^' + re + esc(rest) + '$'), order, out };
};
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

G.detectLang = function () {
  const n = ((globalThis.navigator && navigator.language) || 'es').slice(0, 2).toLowerCase();
  return { es: 'es', ca: 'es', gl: 'es', eu: 'es', zh: 'zh', ja: 'ja' }[n] || 'en';
};
G.setLang = function (l) {
  const i = G.LANGS.findIndex(x => x[0] === l); G.lang = i < 0 ? 'es' : l;
  exact = {}; patterns = []; cache = new Map();
  if (i > 0) for (const k in G.LANG) { if (k.includes('{0}')) patterns.push(compile(k, G.LANG[k][i - 1])); else exact[k] = G.LANG[k][i - 1]; }
  if (globalThis.document) document.documentElement.lang = HTML[G.lang]; // Android elige con esto los glifos chinos o japoneses
};
G.T = function (s) {
  if (G.lang === 'es' || typeof s !== 'string' || !s) return s;
  if (Object.hasOwn(exact, s)) return exact[s];
  let r = cache.get(s); if (r !== undefined) return r;
  r = s;
  for (const p of patterns) { const m = p.re.exec(s); if (m) { r = p.out.replace(/\{(\d)\}/g, (_, d) => G.T(m[1 + p.order.indexOf(d)])); break; } }
  if (cache.size > 1500) cache.clear();
  cache.set(s, r); return r;
};
G.cjk = () => G.lang === 'zh' || G.lang === 'ja';
G.italic = () => G.cjk() ? '' : 'italic '; // la cursiva falsa deforma los caracteres chinos y japoneses

G.i18nCanvas = function (ctx) {
  for (const f of ['fillText', 'strokeText', 'measureText']) { const o = ctx[f].bind(ctx); ctx[f] = (s, ...a) => o(G.T(s), ...a); }
};

// Parte un texto en trozos entre los que se puede saltar de línea. En chino y japonés no hay espacios:
// se corta entre caracteres, sin dejar puntuación de cierre al principio de línea ni de apertura al final.
const CJK = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/, NO_START = /[、。，．！？：；」』）】》〉…‥ーぁぃぅぇぉっゃゅょァィゥェォッャュョ・%]/, NO_END = /[「『（【《〈]/;
G.breaks = function (text) {
  const out = []; let cur = '';
  const chars = [...text];
  chars.forEach((c, i) => {
    if (c === ' ') { if (cur) out.push(cur); cur = ''; out.push(' '); return; }
    const p = chars[i - 1];
    if (cur && (CJK.test(c) || CJK.test(p)) && !NO_START.test(c) && !NO_END.test(p)) { out.push(cur); cur = ''; }
    cur += c;
  });
  if (cur) out.push(cur); return out;
};
})();
