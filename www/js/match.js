/* match.js — simulación de partido minuto a minuto con momentos clave en 1ª persona.
   Lógica pura: no toca el DOM. */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';
  var U = FC.U, S = FC.S;
  var M = {};

  // Momentos por posición: [tipo, peso]
  var MOMENTS = {
    DEL: [['shot', 5], ['dribble', 3], ['freekick', 1]],
    MED: [['pass', 5], ['freekick', 2], ['shot', 2]],
    DEF: [['tackle', 6], ['shot', 1], ['pass', 1]],
    POR: [['save', 7], ['pass', 1]]
  };
  M.MOMENT_TEXT = {
    shot: '¡Te queda el balón en la frontal! Ocasión de gol.',
    dribble: 'Recibes al espacio, defensas por delante… ¡encara!',
    freekick: 'Falta en la frontal. Te toca lanzarla.',
    pass: 'Tu delantero desmarca al hueco. ¡Filtra el pase!',
    tackle: 'Contraataque rival, el extremo te encara.',
    save: '¡Disparo rival! Todo depende de ti.',
    penalty: '¡Penalti!'
  };

  function pickWeighted(r, list) {
    var tot = list.reduce(function (a, x) { return a + x[1]; }, 0), v = r() * tot;
    for (var i = 0; i < list.length; i++) { v -= list[i][1]; if (v <= 0) return list[i][0]; }
    return list[0][0];
  }

  M.create = function (st, ev, seed) {
    var r = U.makeRng(seed || (st.seed ^ 0x9e3779b9) + st.week);
    var our = ev.national ? st.nation.strength : st.club.strength;
    var n = r.int(3, 4), mins = [];
    while (mins.length < n) {
      var m = r.int(6, 88);
      if (mins.every(function (x) { return Math.abs(x - m) > 8; })) mins.push(m);
    }
    mins.sort(function (a, b) { return a - b; });
    return {
      ev: ev, r: r, minute: 0, us: 0, them: 0, rating: 6.0, goals: 0, assists: 0,
      ourStr: our, oppStr: ev.opp.strength, keyMinutes: mins, log: [], done: false,
      ball: { x: 0.5, y: 0.5 }, pos: st.player.pos, pens: null
    };
  };

  M.difficulty = function (st, m) { return S.difficulty(st, m.oppStr); };

  /** Avanza un minuto. Devuelve {moment:'shot'|...} si hay jugada clave. */
  M.tick = function (st, m) {
    if (m.done) return null;
    m.minute++;
    var r = m.r, diff = (m.ourStr - m.oppStr);
    // Radar: el balón deriva hacia la portería del que ataca
    var attackUs = r() < 0.5 + diff / 80;
    m.ball.x = U.clamp(m.ball.x + (attackUs ? 0.08 : -0.08) * r(), 0.05, 0.95);
    m.ball.y = U.clamp(m.ball.y + (r() - 0.5) * 0.25, 0.08, 0.92);
    if (m.minute === 1) m.log.push({ min: 1, t: '¡Arranca el partido! ' + (m.ev.home ? 'Jugamos en casa.' : 'Jugamos fuera.') });
    if (m.minute === 45) m.log.push({ min: 45, t: 'Descanso: ' + m.us + '-' + m.them + '.' });
    if (m.keyMinutes.indexOf(m.minute) >= 0) {
      var mo = pickWeighted(r, MOMENTS[m.pos]);
      m.ball.x = (mo === 'save' || mo === 'tackle') ? 0.15 : 0.82;
      return { moment: mo };
    }
    // Goles del resto del equipo (sin intervención del jugador)
    var lamUs = 1.15 * Math.pow(1.035, diff) / 90, lamThem = 1.1 * Math.pow(1.035, -diff) / 90;
    if (m.pos === 'POR') lamThem *= 0.7; // el portero ya tiene momentos propios
    if (m.pos === 'DEF') lamThem *= 0.8;
    if (r() < lamUs) { m.us++; m.ball.x = 0.95; m.log.push({ min: m.minute, t: '⚽ ¡Gol nuestro! ' + teammate(r) + ' la empuja. ' + m.us + '-' + m.them, goal: 'us' }); }
    else if (r() < lamThem) { m.them++; m.ball.x = 0.05; m.log.push({ min: m.minute, t: '❌ Gol de ' + m.ev.opp.name + '. ' + m.us + '-' + m.them, goal: 'them' }); }
    else if (r() < 0.06) m.log.push({ min: m.minute, t: flavor(r, attackUs, m) });
    if (m.minute >= 90) {
      m.log.push({ min: 90, t: 'Final del tiempo reglamentario: ' + m.us + '-' + m.them + '.' });
      m.done = true;
    }
    return null;
  };

  function teammate(r) { return r.pick(['Galindo', 'Tovar', 'Navas', 'Olmedo', 'Ibarra', 'Solís', 'Quesada']); }
  function flavor(r, us, m) {
    var a = ['Buena circulación de balón de los nuestros.', 'Presión alta, recuperamos arriba.', 'Disparo lejano que se va fuera.', 'Córner a favor, despeja la defensa.'];
    var b = ['El ' + m.ev.opp.name + ' aprieta.', 'Tarjeta amarilla para un rival.', 'Peligro por la banda rival, despejamos.', 'Atajada del portero tras un centro.'];
    return r.pick(us ? a : b);
  }

  /** Aplica el resultado de una jugada clave. */
  M.resolve = function (m, moment, success) {
    var r = m.r, t;
    switch (moment) {
      case 'shot': case 'freekick':
        if (success) { m.us++; m.goals++; m.rating += 1.1; t = '⚽ ¡GOOOL TUYO! ' + m.us + '-' + m.them; }
        else { m.rating -= 0.2; t = 'Ocasión desperdiciada.'; }
        break;
      case 'dribble':
        if (success) { m.rating += 0.4; t = 'Regate superado, te plantas ante el portero…'; return { text: t, chain: 'shot' }; }
        m.rating -= 0.2; t = 'Te roban la cartera.';
        break;
      case 'pass':
        if (success) {
          if (r() < 0.65) { m.us++; m.assists++; m.rating += 0.9; t = '🅰️ ¡Asistencia! Gol del compañero. ' + m.us + '-' + m.them; }
          else { m.rating += 0.3; t = 'Gran pase, pero el delantero falla.'; }
        } else { m.rating -= 0.3; t = 'Pase interceptado.'; }
        break;
      case 'tackle':
        if (success) { m.rating += 0.6; t = '🛡️ ¡Entrada limpia! Balón recuperado.'; }
        else if (r() < 0.5) { m.them++; m.rating -= 0.6; t = '❌ Te superan y marcan. ' + m.us + '-' + m.them; }
        else { m.rating -= 0.3; t = 'Te superan, pero el tiro se va fuera.'; }
        break;
      case 'save':
        if (success) { m.rating += 0.7; t = '🧤 ¡PARADÓN!'; }
        else { m.them++; m.rating -= 0.4; t = '❌ Gol rival. ' + m.us + '-' + m.them; }
        break;
    }
    m.log.push({ min: m.minute, t: t, goal: /GOL|Asistencia/.test(t) ? 'us' : /Gol rival|marcan/.test(t) ? 'them' : null, key: true });
    return { text: t };
  };

  /** Resolución automática ("simular") según atributo, energía y dificultad. */
  M.autoSuccess = function (st, m, moment) {
    var drill = moment === 'freekick' ? 'shot' : moment;
    var attr = FC.D.DRILLS[drill].attr;
    var p = U.clamp(0.2 + S.effSkill(st, attr) * 0.75 - M.difficulty(st, m) * 0.35, 0.08, 0.85);
    return m.r() < p;
  };

  /** Necesita tanda de penaltis (eliminatoria empatada). */
  M.needsPens = function (m) { return m.ev.ko && m.us === m.them; };
  /** Tanda: 4 lanzamientos simulados por lado + el del jugador decide. */
  M.shootout = function (m, playerSuccess) {
    var r = m.r, a = 0, b = 0;
    for (var i = 0; i < 4; i++) { if (r() < 0.76) a++; if (r() < 0.76) b++; }
    if (m.pos === 'POR') { if (!playerSuccess) b++; if (r() < 0.76) a++; }
    else { if (playerSuccess) a++; if (r() < 0.76) b++; }
    while (a === b) { var x = r() < 0.75, y = r() < 0.75; a += x ? 1 : 0; b += y ? 1 : 0; }
    m.pens = a > b ? 'win' : 'lose';
    if (playerSuccess) m.rating += 0.3;
    m.log.push({ min: 120, t: 'Tanda de penaltis: ' + a + '-' + b + (a > b ? ' ¡Pasamos!' : ' Eliminados.'), key: true });
    return m.pens;
  };

  M.finish = function (m) {
    var won = m.us > m.them || m.pens === 'win', lost = m.us < m.them || m.pens === 'lose';
    m.rating += won ? 0.5 : lost ? -0.4 : 0;
    if (m.pos === 'POR' && m.them === 0) m.rating += 0.6;
    if (m.pos === 'DEF' && m.them === 0) m.rating += 0.4;
    m.rating = U.clamp(m.rating, 3, 10);
    m.done = true;
    return { us: m.us, them: m.them, rating: m.rating, goals: m.goals, assists: m.assists, pens: m.pens };
  };

  FC.M = M;
})(FC);
if (typeof module !== 'undefined') module.exports = FC;
