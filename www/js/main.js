/* main.js — arranque: carga validada del guardado, portada y eventos globales. */
(function (FC) {
  'use strict';
  var U = FC.U, S = FC.S, UI = FC.UI;
  var $ = function (id) { return document.getElementById(id); };
  var muted = localStorage.getItem('fc_muted') === '1';

  function refreshTitle() {
    var saved = S.validateLoaded(U.load());
    $('bContinue').hidden = !saved;
    if (saved) $('bContinue').textContent = 'Continuar: ' + saved.player.name + ' · ' + FC.D.TIERS[saved.tier].short;
  }
  function setMute(m) {
    muted = m; U.setMuted(m);
    try { localStorage.setItem('fc_muted', m ? '1' : '0'); } catch (e) { /* noop */ }
    $('bMute').textContent = m ? '🔇 Sonido: no' : '🔊 Sonido: sí';
  }

  FC.main = { refreshTitle: refreshTitle };

  document.addEventListener('DOMContentLoaded', function () {
    setMute(muted);
    UI.initCreate();
    refreshTitle();
    $('bNew').onclick = function () {
      var go = function () { UI.close(); UI.show('create'); $('inName').focus({ preventScroll: true }); };
      if (S.validateLoaded(U.load())) {
        UI.modal('<h2>¿Empezar de cero?</h2><p class="mut">Se sobrescribirá tu carrera guardada.</p><div class="grid2"><button class="btn sec" id="mNo">Cancelar</button><button class="btn warn" id="mYes">Sí, nueva</button></div>',
          { mNo: UI.close, mYes: go });
      } else go();
    };
    $('bContinue').onclick = function () {
      var st = S.validateLoaded(U.load());
      if (!st) { UI.toast('Guardado dañado: empieza una nueva carrera.'); refreshTitle(); return; }
      UI.st = st; UI.tab = 'career'; UI.show('hub'); UI.renderHub();
    };
    $('bMute').onclick = function () { setMute(!muted); };
    // Evita gestos del navegador (pull-to-refresh/zoom) durante el juego
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  });
})(FC);
