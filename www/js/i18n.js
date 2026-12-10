/* =========================================================================
   Idiomas. El juego está escrito en español; las traducciones son
   diccionarios "texto en español" -> "traducción" (ver lang_en.js,
   lang_zh.js para chino tradicional y lang_ja.js para japonés).
   Si falta una traducción, se muestra el texto original.
   ========================================================================= */
'use strict';

const I18N = (() => {
  const DICTS = { es: null, en: window.LANG_EN || {}, zh: window.LANG_ZH || {}, ja: window.LANG_JA || {} };
  // Etiqueta lang del documento (para que Android use los glifos correctos)
  const HTML_LANG = { es: 'es', en: 'en', zh: 'zh-Hant-TW', ja: 'ja' };
  let lang = 'es';

  function detect() {
    // Español por defecto; inglés, chino o japonés si el dispositivo está en ese idioma
    const n = (navigator.language || 'es').toLowerCase();
    if (n.startsWith('en')) return 'en';
    if (n.startsWith('zh')) return 'zh';
    if (n.startsWith('ja')) return 'ja';
    return 'es';
  }
  function T(s) {
    if (lang === 'es' || s == null) return s;
    const d = DICTS[lang];
    return (d && d[s]) || s;
  }
  // Elementos con data-i18n: se traduce su texto original
  function applyDom(root = document) {
    root.querySelectorAll('[data-i18n]').forEach(el => {
      if (!el.dataset.i18nSrc) el.dataset.i18nSrc = el.textContent.trim();
      el.textContent = T(el.dataset.i18nSrc);
    });
    document.documentElement.lang = HTML_LANG[lang] || lang;
  }
  function setLang(l) { lang = DICTS[l] !== undefined ? l : 'es'; applyDom(); }
  return { T, setLang, applyDom, detect, get lang() { return lang; }, LANGS: [['es', 'ESPAÑOL'], ['en', 'ENGLISH'], ['zh', '繁體中文'], ['ja', '日本語']] };
})();

window.I18N = I18N;
window.T = I18N.T;
