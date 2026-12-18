/* ui.js — VISTAS: renderizan pantallas a partir del estado y envían acciones al modelo (FC.S). */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';
  var U = FC.U, D = FC.D, S = FC.S, M = FC.M;
  var $ = function (id) { return document.getElementById(id); };
  var UI = { st: null, tab: 'career' };

  // ------------------------------------------------------------ básicos
  UI.show = function (id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); });
  };
  var toastT;
  UI.toast = function (msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2200);
  };
  UI.modal = function (html, binds) {
    $('sheet').innerHTML = html; $('modal').classList.add('on');
    if (binds) Object.keys(binds).forEach(function (id) { var el = $(id); if (el) el.onclick = binds[id]; });
  };
  UI.close = function () { $('modal').classList.remove('on'); $('sheet').innerHTML = ''; };
  UI.commit = function () { U.save(UI.st); UI.renderHub(); };

  // ------------------------------------------------------------ gráficos SVG
  UI.crest = function (c, size) {
    size = size || 36;
    var id = 'g' + Math.floor(Math.random() * 1e9), pat = '';
    if (c.pattern === 1) pat = '<rect x="12" y="0" width="8" height="40" fill="' + c.c2 + '"/><rect x="28" y="0" width="8" height="40" fill="' + c.c2 + '"/>';
    else if (c.pattern === 2) pat = '<rect x="0" y="15" width="48" height="10" fill="' + c.c2 + '"/>';
    else if (c.pattern === 3) pat = '<polygon points="0,6 10,0 48,34 38,40" fill="' + c.c2 + '"/>';
    return '<svg class="crest" width="' + size + '" height="' + Math.round(size * 1.15) + '" viewBox="0 0 48 55" aria-hidden="true">' +
      '<defs><clipPath id="' + id + '"><path d="M4 4h40v22c0 14-10 22-20 27C14 48 4 40 4 26z"/></clipPath></defs>' +
      '<g clip-path="url(#' + id + ')"><rect width="48" height="55" fill="' + c.c1 + '"/>' + pat + '</g>' +
      '<path d="M4 4h40v22c0 14-10 22-20 27C14 48 4 40 4 26z" fill="none" stroke="#0b1220" stroke-width="2.5"/>' +
      '<text x="24" y="32" text-anchor="middle" font-size="11" font-weight="900" fill="#fff" stroke="#0b1220" stroke-width="2.4" paint-order="stroke" font-family="system-ui">' + U.esc(c.short || '') + '</text></svg>';
  };
  UI.avatar = function (p, kit, size) {
    size = size || 58;
    var hair = p.gender === 'f'
      ? '<path d="M14 22c0-10 6-15 14-15s14 5 14 15v14h-5V22H19v14h-5z" fill="#2b1a10"/>'
      : '<path d="M16 20c0-8 5-12 12-12s12 4 12 12H16z" fill="#2b1a10"/>';
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="14" fill="#0b1220"/>' +
      '<path d="M8 56c0-12 9-18 20-18s20 6 20 18z" fill="' + kit.c1 + '"/>' +
      '<text x="28" y="54" text-anchor="middle" font-size="12" font-weight="900" fill="' + kit.c2 + '" font-family="system-ui">' + p.number + '</text>' +
      '<circle cx="28" cy="24" r="11" fill="#e0ac85"/>' + hair + '</svg>';
  };
  function bar(label, v, max, col, txt) {
    return '<div class="stat"><span>' + label + '</span><span>' + (txt || Math.round(v)) + '</span></div><div class="bar"><i style="width:' + U.clamp(v / max * 100, 0, 100) + '%;background:' + col + '"></i></div>';
  }
  function kits(st, opp) {
    var our = st.club, o = { c1: opp.c1, c2: opp.c2 };
    if (o.c1 === our.c1) o = { c1: opp.c2, c2: opp.c1 };
    if (o.c1 === our.c1) o = { c1: '#f8fafc', c2: '#111827' };
    return { kit: { c1: our.c1, c2: our.c2 }, opp: o };
  }

  // ------------------------------------------------------------ creación
  var form = { gender: null, pos: null };
  UI.initCreate = function () {
    function opt(groupId, key) {
      $(groupId).querySelectorAll('button').forEach(function (b) {
        b.onclick = function () {
          form[key] = b.dataset.v;
          $(groupId).querySelectorAll('button').forEach(function (x) { x.classList.toggle('sel', x === b); });
          U.sfx.tap();
        };
      });
    }
    opt('optGender', 'gender'); opt('optPos', 'pos');
    $('bStart').onclick = function () {
      var inp = { name: $('inName').value, number: $('inNum').value, pos: form.pos, gender: form.gender };
      var e = S.validateCreate(inp);
      $('eName').textContent = e.name || ''; $('eNumber').textContent = e.number || '';
      $('ePos').textContent = e.pos || ''; $('eGender').textContent = e.gender || '';
      if (Object.keys(e).length) { U.sfx.fail(); return; }
      UI.st = S.newCareer(inp);
      U.save(UI.st);
      UI.tab = 'career';
      UI.show('hub'); UI.renderHub();
      UI.modal('<h2>¡Firmaste por la cantera!</h2><p>' + U.esc(UI.st.club.name) + '</p>' +
        '<p class="mut">Objetivo: supera la <b>prueba técnica</b> (2 ejercicios de tu posición, 3/5 aciertos) y gana el <b>' + D.TIERS[0].tournament + '</b> para ascender.</p>' +
        '<p class="mut">Controles: <b>desliza</b> para chutar/pasar (la curva del trazo da efecto), <b>toca</b> para sprintar, <b>desliza lateral</b> para regatear o estirarte.</p>' +
        '<button class="btn" id="mOk">¡Vamos!</button>', { mOk: UI.close });
    };
    $('bBack').onclick = function () { UI.show('title'); };
  };

  // ------------------------------------------------------------ hub
  UI.renderHub = function () {
    var st = UI.st; if (!st) return;
    var p = st.player;
    $('topbar').innerHTML = UI.crest(st.club, 34) + '<div class="club"><b>' + U.esc(st.club.name) + '</b><span class="mut">' + D.TIERS[st.tier].name + ' · Sem. ' + st.week + '</span></div><div class="money">' + U.money(p.money) + '</div>';
    document.querySelectorAll('#nav button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === UI.tab);
      if (b.dataset.tab === 'manage') b.classList.toggle('lock', st.tier < 2);
      b.onclick = function () { UI.tab = b.dataset.tab; UI.renderHub(); $('hubBody').scrollTop = 0; };
    });
    var body = $('hubBody');
    body.innerHTML = ({ career: tabCareer, train: tabTrain, manage: tabManage, profile: tabProfile })[UI.tab](st);
    bindHub();
  };

  function playerCard(st) {
    var p = st.player;
    return '<div class="card"><div class="pcard">' + UI.avatar(p, st.club) +
      '<div style="flex:1;min-width:0"><b style="font-size:17px">' + U.esc(p.name) + ' · ' + p.number + '</b><div class="mut">' + D.POSITIONS[p.pos].name + ' · Valor ' + U.money(S.marketValue(st)) + '</div>' +
      (p.injured > 0 ? '<span class="chip no">🚑 Lesionad' + (p.gender === 'f' ? 'a' : 'o') + ' ' + p.injured + ' sem.</span>' : '<span class="chip ok">Disponible</span>') +
      '</div><div class="ovr">' + S.overall(st) + '</div></div>' +
      '<div class="grid2">' +
      '<div>' + bar('⚡ Energía', p.energy, 100, p.energy < 30 ? '#ef4444' : '#22c55e') + '</div>' +
      '<div>' + bar('😊 Moral', p.moral, 100, '#38bdf8') + '</div>' +
      '<div>' + bar('📈 Forma', p.forma, 100, '#a78bfa') + '</div>' +
      '<div>' + bar('⭐ Fama', Math.log10(p.fans + 1), 7, '#facc15', U.fans(p.fans)) + '</div>' +
      '</div></div>';
  }

  function tabCareer(st) {
    var h = playerCard(st);
    if (st.tier < 3) {
      var t = st.tournament;
      h += '<h3>Objetivo de ascenso</h3><div class="card hl"><b>' + D.TIERS[st.tier].name + ' → ' + D.TIERS[st.tier + 1].short + '</b>';
      h += '<p class="mut">1) Prueba técnica (' + S.TRIAL_NEEDED + '/' + S.TRIAL_ATTEMPTS + ' en cada ejercicio)</p>';
      Object.keys(st.trials).forEach(function (d) {
        var dr = D.DRILLS[d];
        h += '<div class="drill" style="margin:8px 0"><div class="ic">' + dr.icon + '</div><div class="tx"><b>' + dr.name + '</b><br>' +
          (st.trials[d] ? '<span class="chip ok">✔ Superada</span>' : '<span class="chip">Pendiente</span>') + '</div>' +
          (st.trials[d] ? '' : '<button class="btn sm" data-trial="' + d + '">Hacer prueba</button>') + '</div>';
      });
      h += '<p class="mut" style="margin-top:12px">2) Ganar el ' + D.TIERS[st.tier].tournament + '</p>';
      if (t) {
        var ev = S.nextEvent(st);
        h += '<div class="row" style="margin:8px 0">' + UI.crest(ev.opp, 30) + '<div style="flex:1"><b>' + ev.round + '</b><br><span class="mut">vs ' + U.esc(ev.opp.name) + ' · Nivel ' + ev.opp.strength + '</span></div></div>' +
          '<div class="grid2"><button class="btn" id="bPlay">⚽ Jugar</button><button class="btn sec" id="bSim">⏩ Simular</button></div>';
      } else {
        h += '<button class="btn" id="bTourney" ' + (S.trialsDone(st) ? '' : 'disabled') + '>🏅 Inscribirse en el torneo</button>';
      }
      h += '</div>';
    } else {
      var nx = S.nextEvent(st), se = st.season;
      h += '<h3>Temporada ' + se.num + ' · Primera División</h3>';
      if (nx) {
        var cp = D.COMPS[nx.comp];
        h += '<div class="card hl"><span class="chip" style="background:' + cp.color + '22;color:' + cp.color + '">' + cp.icon + ' ' + nx.label + '</span>' +
          '<div class="row" style="margin:10px 0">' + UI.crest(nx.national ? st.nation : st.club, 34) + '<b style="flex:1;text-align:center">' + nx.round + '<br><span class="mut">' + (nx.home ? 'Local' : 'Visitante') + '</span></b>' + UI.crest(nx.opp, 34) + '</div>' +
          '<p style="text-align:center"><b>' + U.esc(nx.national ? st.nation.name : st.club.name) + '</b> vs <b>' + U.esc(nx.opp.name) + '</b> <span class="mut">(niv. ' + nx.opp.strength + ')</span></p>' +
          '<div class="grid2"><button class="btn" id="bPlay">⚽ Jugar</button><button class="btn sec" id="bSim">⏩ Simular</button></div></div>';
      }
      h += '<div class="card"><div class="row sp"><b>Competiciones</b><span class="mut">Media: ' + (S.avgRating(st) || 0).toFixed(1) + '</span></div>' +
        compRow('liga', 'Pos. ' + (S.standings(st).indexOf(se.teams[0]) + 1) + 'º') +
        compRow('copa', se.alive.copa ? 'En juego' : 'Eliminado') +
        compRow('cont', se.alive.cont ? 'En juego' : 'Eliminado') +
        compRow('mundial', S.isCalledUp(st) || se.calledUp ? (se.calledUp ? 'Convocad' + (st.player.gender === 'f' ? 'a' : 'o') + ' (' + se.calledUp + ')' : 'Opción de convocatoria') : 'Media ≥ 7.0 para convocatoria') +
        '</div>';
      h += '<div class="card"><b>' + D.COMPS.liga.name + '</b><table class="tab"><tr><th>#</th><th>Club</th><th>PJ</th><th>DG</th><th>Pts</th></tr>' +
        S.standings(st).map(function (t, i) { return '<tr class="' + (t.us ? 'us' : '') + '"><td>' + (i + 1) + '</td><td>' + U.esc(t.name) + '</td><td>' + t.pj + '</td><td>' + (t.gf - t.ga) + '</td><td>' + t.pts + '</td></tr>'; }).join('') + '</table></div>';
    }
    h += '<button class="btn ghost" id="bRest">😴 Descansar una semana (+energía)</button>';
    h += '<h3>Noticias</h3><ul class="news">' + st.news.slice(0, 8).map(function (n) { return '<li><small>S' + n.w + '</small>' + U.esc(n.t) + '</li>'; }).join('') + '</ul>';
    return h;
  }
  function compRow(k, txt) { var c = D.COMPS[k]; return '<div class="kv"><span>' + c.icon + ' ' + c.name + '</span><b>' + txt + '</b></div>'; }

  function tabTrain(st) {
    var h = playerCard(st) + '<h3>Sesiones de entrenamiento</h3><p class="mut">Cada sesión: 5 intentos, cuesta 14 de energía y mejora el atributo según tus aciertos.</p>';
    var mine = D.POSITIONS[st.player.pos].drills;
    var order = mine.concat(['shot', 'pass', 'dribble', 'tackle', 'save'].filter(function (d) { return mine.indexOf(d) < 0; }));
    order.forEach(function (d) {
      var dr = D.DRILLS[d];
      h += '<div class="card drill"><div class="ic">' + dr.icon + '</div><div class="tx"><b>' + dr.name + '</b>' + (mine.indexOf(d) >= 0 ? ' <span class="chip gold">Tu posición</span>' : '') +
        '<div class="mut">' + dr.hint + '</div><div class="mut">' + D.ATTRS.filter(function (a) { return a.k === dr.attr; })[0].n + ': <b>' + Math.round(st.player.attrs[dr.attr]) + '</b></div></div>' +
        '<button class="btn sm" data-train="' + d + '">Entrenar</button></div>';
    });
    return h;
  }

  function tabManage(st) {
    if (st.tier < 2) return '<div class="lockmsg"><span>🔒</span><b>Gestión profesional bloqueada</b><p>Llega al Primer Equipo para negociar contratos, firmar patrocinios e invertir en tu estilo de vida.</p></div>';
    var p = st.player, c = st.contract, inc = S.weeklyIncome(st);
    var h = '<h3>Finanzas semanales</h3><div class="card">' +
      '<div class="kv"><span>Salario</span><b>+' + U.money(inc.salary) + '</b></div>' +
      '<div class="kv"><span>Patrocinios</span><b>+' + U.money(inc.sponsors) + '</b></div>' +
      '<div class="kv"><span>Estilo de vida</span><b>-' + U.money(inc.costs) + '</b></div>' +
      '<div class="kv"><span>Valor de mercado</span><b>' + U.money(S.marketValue(st)) + '</b></div></div>';
    h += '<h3>Contrato actual</h3><div class="card"><div class="row">' + UI.crest(st.club, 32) + '<b>' + U.esc(c.club) + '</b></div>' +
      '<div class="kv"><span>Salario semanal</span><b>' + U.money(c.salary) + '</b></div><div class="kv"><span>Años restantes</span><b>' + c.years + '</b></div>' +
      '<div class="kv"><span>Cláusula de rescisión</span><b>' + U.money(c.clause) + '</b></div><div class="kv"><span>Prima por gol / título</span><b>' + U.money(c.goalBonus) + ' / ' + U.money(c.titleBonus) + '</b></div>' +
      '<div style="height:10px"></div><button class="btn sec" id="bAskOffers">📨 Pedir a tu agente que busque ofertas</button></div>';
    if (st.offers.length) {
      h += '<h3>Ofertas</h3>';
      st.offers.forEach(function (o) {
        h += '<div class="card"><div class="row">' + UI.crest(o.club, 34) + '<div style="flex:1"><b>' + U.esc(o.club.name) + '</b><br><span class="mut">' + (o.renewal ? 'Renovación' : 'Fichaje') + ' · Nivel ' + o.club.strength + ' · ' + U.esc(o.club.stadium) + '</span></div></div>' +
          '<div class="kv"><span>Salario</span><b>' + U.money(o.salary) + '/sem</b></div><div class="kv"><span>Duración</span><b>' + o.years + ' años</b></div>' +
          '<div class="kv"><span>Paciencia</span><b>' + '●'.repeat(o.patience) + '</b></div>' +
          '<div style="height:8px"></div><button class="btn" data-neg="' + o.id + '">Negociar</button></div>';
      });
    }
    h += '<h3>Patrocinios (' + st.sponsors.length + '/3)</h3>';
    st.sponsors.forEach(function (b) {
      h += '<div class="card drill"><div class="ic">' + b.icon + '</div><div class="tx"><b>' + U.esc(b.name) + '</b><div class="mut">' + b.type + ' · +' + U.money(b.weekly) + '/sem · +' + b.boost + ' ' + b.attr + '</div></div><button class="btn sm bad" data-drop="' + b.id + '">Romper</button></div>';
    });
    st.sponsorOffers.forEach(function (b) {
      var ok = p.fans >= b.reqFame && (!b.reqRating || S.avgRating(st) >= b.reqRating);
      h += '<div class="card drill"><div class="ic">' + b.icon + '</div><div class="tx"><b>' + U.esc(b.name) + '</b><div class="mut">' + b.type + ' · +' + U.money(b.weekly) + '/sem · +' + b.boost + ' ' + b.attr + '</div>' +
        '<div class="mut">Requisito: ' + U.fans(b.reqFame) + ' seguidores' + (b.reqRating ? ' y media ' + b.reqRating.toFixed(1) : '') + '</div></div>' +
        '<button class="btn sm" data-spon="' + b.id + '" ' + (ok ? '' : 'disabled') + '>Firmar</button></div>';
    });
    if (!st.sponsorOffers.length) h += '<p class="mut">Sin propuestas nuevas: llegan cada pocas semanas si tu fama crece.</p>';
    h += '<h3>Estilo de vida</h3>';
    D.LIFESTYLE.forEach(function (it) {
      var l = st.lifestyle[it.k], cost = D.lifestyleCost(it, l);
      h += '<div class="card drill"><div class="ic">' + it.icon + '</div><div class="tx"><b>' + it.name + '</b> <span class="chip">Nv ' + l + '/3</span><div class="mut">' + it.desc + '</div></div>' +
        (l >= 3 ? '<span class="chip ok">MAX</span>' : '<button class="btn sm" data-life="' + it.k + '" ' + (p.money >= cost ? '' : 'disabled') + '>' + U.money(cost) + '</button>') + '</div>';
    });
    return h;
  }

  function tabProfile(st) {
    var p = st.player;
    var h = playerCard(st) + '<h3>Atributos</h3><div class="card">';
    D.ATTRS.forEach(function (a) { h += bar(a.n, p.attrs[a.k], 99, '#22c55e', Math.round(p.attrs[a.k])); });
    h += '</div><h3>Estadísticas</h3><div class="card">' +
      '<div class="kv"><span>Partidos</span><b>' + p.apps + '</b></div><div class="kv"><span>Goles</span><b>' + p.goals + '</b></div>' +
      '<div class="kv"><span>Asistencias</span><b>' + p.assists + '</b></div>' + (p.pos === 'POR' ? '<div class="kv"><span>Porterías a cero</span><b>' + p.cleanSheets + '</b></div>' : '') +
      '<div class="kv"><span>Valoración media (últ. 5)</span><b>' + (S.avgRating(st) || 0).toFixed(1) + '</b></div></div>' +
      '<h3>Palmarés</h3><div class="card">' + (p.titles.length ? p.titles.map(function (t) { return '<div class="kv"><span>🏆 ' + U.esc(t) + '</span></div>'; }).join('') : '<p class="mut">Aún sin títulos.</p>') + '</div>' +
      '<button class="btn ghost" id="bQuit">Volver a la portada</button><div style="height:8px"></div><button class="btn bad" id="bWipe">Borrar carrera</button>';
    return h;
  }

  // ------------------------------------------------------------ acciones del hub
  function bindHub() {
    var st = UI.st, body = $('hubBody');
    body.querySelectorAll('[data-trial]').forEach(function (b) { b.onclick = function () { UI.drill(b.dataset.trial, true); }; });
    body.querySelectorAll('[data-train]').forEach(function (b) { b.onclick = function () { UI.drill(b.dataset.train, false); }; });
    body.querySelectorAll('[data-neg]').forEach(function (b) { b.onclick = function () { UI.negotiate(b.dataset.neg); }; });
    body.querySelectorAll('[data-spon]').forEach(function (b) { b.onclick = function () { var r = S.signSponsor(st, b.dataset.spon); UI.toast(r.msg); if (r.ok) U.sfx.coin(); UI.commit(); }; });
    body.querySelectorAll('[data-drop]').forEach(function (b) { b.onclick = function () { S.dropSponsor(st, b.dataset.drop); UI.toast('Patrocinio cancelado.'); UI.commit(); }; });
    body.querySelectorAll('[data-life]').forEach(function (b) { b.onclick = function () { var r = S.buyLifestyle(st, b.dataset.life); UI.toast(r.msg); if (r.ok) U.sfx.coin(); UI.commit(); }; });
    var on = function (id, fn) { var el = $(id); if (el) el.onclick = fn; };
    on('bTourney', function () { if (S.startTournament(st)) { UI.toast('¡Inscrito en el ' + st.tournament.name + '!'); UI.commit(); } });
    on('bPlay', function () { UI.startMatch(false); });
    on('bSim', function () { UI.startMatch(true); });
    on('bRest', function () { S.rest(st); UI.toast('Semana de descanso: +energía'); UI.commit(); });
    on('bAskOffers', function () {
      if (st.player.money < 2000) { UI.toast('Tu agente cobra 2 k ₡ por buscar ofertas.'); return; }
      st.player.money -= 2000; S.generateOffers(st); UI.commit(); UI.toast('Tu agente trae nuevas ofertas.');
    });
    on('bQuit', function () { UI.show('title'); main_refreshTitle(); });
    on('bWipe', function () {
      UI.modal('<h2>¿Borrar la carrera?</h2><p class="mut">Esta acción no se puede deshacer.</p><div class="grid2"><button class="btn sec" id="mNo">Cancelar</button><button class="btn bad" id="mYes">Borrar</button></div>',
        { mNo: UI.close, mYes: function () { U.wipe(); UI.st = null; UI.close(); UI.show('title'); main_refreshTitle(); } });
    });
  }
  function main_refreshTitle() { if (FC.main) FC.main.refreshTitle(); }

  function checkFit(st) {
    if (!S.canAct(st)) { UI.toast('Estás lesionad' + (st.player.gender === 'f' ? 'a' : 'o') + '. Descansa para recuperarte.'); return false; }
    return true;
  }

  // ------------------------------------------------------------ minijuegos (entreno / prueba)
  UI.runPOV = function (mode, attempts, opts, done) {
    var st = UI.st;
    var drill = mode === 'freekick' ? 'shot' : (mode === 'penalty' ? 'shot' : mode);
    var attr = D.DRILLS[drill].attr;
    var k = kits(st, opts.opp || { c1: '#e11d48', c2: '#f8fafc' });
    UI.show('pov');
    $('povx').onclick = function () { FC.POV.abort(); };
    FC.POV.start($('povc'), {
      mode: mode, attempts: attempts, skill: U.clamp(S.effSkill(st, attr), 0.1, 0.98),
      diff: opts.diff, kit: k.kit, opp: k.opp, title: opts.title || D.DRILLS[drill].name,
      hint: opts.hint || D.DRILLS[mode === 'freekick' ? 'shot' : mode].hint, penaltyKeeper: opts.penaltyKeeper,
      gender: st.player.gender, seed: (st.season || 1) * 97 + (st.week || 0)
    }, function (r) { FC.POV.stop(); done(r); });
  };

  UI.drill = function (d, isTrial) {
    var st = UI.st;
    if (!checkFit(st)) return;
    if (st.player.energy < 14) { UI.toast('Sin energía: descansa una semana.'); return; }
    var n = isTrial ? S.TRIAL_ATTEMPTS : 5;
    UI.runPOV(d, n, { diff: S.difficulty(st), title: (isTrial ? 'PRUEBA · ' : 'ENTRENO · ') + D.DRILLS[d].name }, function (r) {
      var msg;
      if (isTrial) {
        var passed = S.applyTrial(st, d, r.successes);
        msg = passed ? '<h2>✅ Prueba superada</h2>' : '<h2>❌ Prueba no superada</h2><p class="mut">Necesitas ' + S.TRIAL_NEEDED + ' aciertos. Entrena y reintenta.</p>';
        if (passed && S.trialsDone(st)) msg += '<p><b>¡Todas las pruebas superadas!</b> Ya puedes inscribirte en el torneo.</p>';
      } else {
        var g = S.applyTraining(st, d, r.successes, n);
        msg = '<h2>Entreno completado</h2><p>+' + g + ' ' + D.ATTRS.filter(function (a) { return a.k === D.DRILLS[d].attr; })[0].n + '</p>';
      }
      U.save(st);
      UI.show('hub'); UI.renderHub();
      UI.modal(msg + '<p class="big" style="text-align:center">' + r.successes + ' / ' + r.attempts + '</p><p class="mut">Energía: ' + Math.round(st.player.energy) + '</p><button class="btn" id="mOk">Continuar</button>', { mOk: UI.close });
    });
  };

  // ------------------------------------------------------------ partido
  var MT = { m: null, ev: null, speed: 1, auto: false, raf: 0, acc: 0, last: 0, busy: false };
  var MODE_OF = { shot: 'shot', freekick: 'freekick', dribble: 'dribble', pass: 'pass', tackle: 'tackle', save: 'save' };

  UI.startMatch = function (auto) {
    var st = UI.st;
    if (!checkFit(st)) return;
    var ev = S.nextEvent(st); if (!ev) return;
    MT.ev = ev; MT.m = M.create(st, ev); MT.auto = auto; MT.speed = auto ? 4 : 1; MT.busy = false;
    $('bAuto').textContent = '🤖 Auto: ' + (MT.auto ? 'sí' : 'no');
    $('bSpeed').textContent = '⏩ x' + MT.speed;
    $('bSpeed').onclick = function () { MT.speed = MT.speed === 1 ? 2 : MT.speed === 2 ? 4 : 1; $('bSpeed').textContent = '⏩ x' + MT.speed; };
    $('bAuto').onclick = function () { MT.auto = !MT.auto; $('bAuto').textContent = '🤖 Auto: ' + (MT.auto ? 'sí' : 'no'); };
    $('mlog').innerHTML = '';
    UI.show('match'); renderScore(); U.sfx.whistle();
    MT.last = performance.now(); MT.acc = 0;
    cancelAnimationFrame(MT.raf); MT.raf = requestAnimationFrame(matchLoop);
  };

  function renderScore() {
    var st = UI.st, m = MT.m, ev = MT.ev, ours = ev.national ? st.nation : st.club;
    $('mScore').innerHTML = '<div class="tm">' + UI.crest(ours, 34) + '<span>' + U.esc(ours.name) + '</span></div>' +
      '<div><div class="sc">' + m.us + ' - ' + m.them + '</div><div class="min">' + (m.done ? 'FINAL' : m.minute + "'") + '</div><div class="mut" style="text-align:center;font-size:11px">' + U.esc(ev.label) + '<br>' + ev.round + '</div></div>' +
      '<div class="tm">' + UI.crest(ev.opp, 34) + '<span>' + U.esc(ev.opp.name) + '</span></div>';
  }
  function renderLog() {
    var m = MT.m;
    $('mlog').innerHTML = m.log.slice().reverse().map(function (l) {
      return '<li class="' + (l.goal || '') + (l.key ? ' key' : '') + '"><b>' + l.min + "'</b>" + U.esc(l.t) + '</li>';
    }).join('');
  }
  function drawRadar() {
    var c = $('radar'), x = c.getContext('2d'), w = c.width, h = c.height, m = MT.m, st = UI.st;
    x.fillStyle = '#166534'; x.fillRect(0, 0, w, h);
    for (var i = 0; i < 10; i += 2) { x.fillStyle = '#15803d'; x.fillRect(i * w / 10, 0, w / 10, h); }
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3;
    x.strokeRect(8, 8, w - 16, h - 16); x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w / 2, h - 8); x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, h * 0.15, 0, 7); x.stroke();
    x.strokeRect(8, h * 0.25, w * 0.13, h * 0.5); x.strokeRect(w - 8 - w * 0.13, h * 0.25, w * 0.13, h * 0.5);
    var r = U.makeRng(Math.floor(m.minute / 3) + 1), ours = MT.ev.national ? st.nation : st.club, k = kits(st, MT.ev.opp);
    var bx = m.ball.x * w, by = m.ball.y * h;
    function dots(col, side) {
      for (var j = 0; j < 10; j++) {
        var px = U.clamp((side < 0 ? 0.12 : 0.88) + side * -1 * (j % 4) * 0.12 + (m.ball.x - 0.5) * 0.4 + (r() - 0.5) * 0.08, 0.05, 0.95) * w;
        var py = ((j * 0.37 + 0.1) % 0.9 + 0.05) * h;
        x.fillStyle = col; x.beginPath(); x.arc(px * 0.85 + bx * 0.15, py * 0.85 + by * 0.15, 9, 0, 7); x.fill();
      }
    }
    dots(k.kit.c1, -1); dots(k.opp.c1, 1);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, 8, 0, 7); x.fill();
    x.strokeStyle = '#facc15'; x.lineWidth = 3; x.beginPath(); x.arc(bx, by, 14, 0, 7); x.stroke();
    void ours;
  }

  function matchLoop(t) {
    var m = MT.m;
    if (!m) return;
    if (document.hidden || MT.busy) { MT.last = t; MT.raf = requestAnimationFrame(matchLoop); return; }
    MT.acc += (t - MT.last) * MT.speed; MT.last = t;
    var STEP = 75, changed = false;
    while (MT.acc >= STEP && !m.done && !MT.busy) {
      MT.acc -= STEP;
      var k = M.tick(UI.st, m); changed = true;
      if (k) { keyMoment(k.moment); break; }
    }
    if (changed) { renderScore(); renderLog(); drawRadar(); }
    if (m.done && !MT.busy) { endRegulation(); return; }
    MT.raf = requestAnimationFrame(matchLoop);
  }

  function keyMoment(moment) {
    var st = UI.st, m = MT.m;
    MT.busy = true;
    m.log.push({ min: m.minute, t: '🎬 ' + M.MOMENT_TEXT[moment], key: true });
    renderLog();
    if (MT.auto) {
      var ok = M.autoSuccess(st, m, moment), res = M.resolve(m, moment, ok);
      if (res.chain) M.resolve(m, res.chain, M.autoSuccess(st, m, res.chain));
      if (/GOL/.test(res.text)) U.sfx.goal();
      setTimeout(function () { MT.busy = false; }, 500 / MT.speed);
      return;
    }
    UI.modal('<span class="chip gold">Minuto ' + m.minute + "' · Jugada clave</span><h2 style='margin-top:10px'>" + M.MOMENT_TEXT[moment] + '</h2>' +
      '<p class="mut">' + D.DRILLS[moment === 'freekick' ? 'shot' : moment].hint + '</p>' +
      '<div class="grid2"><button class="btn" id="mPlay">🎮 Jugar en 1ª persona</button><button class="btn sec" id="mAuto">🎲 Simular</button></div>',
      {
        mPlay: function () { UI.close(); playMoment(moment); },
        mAuto: function () {
          UI.close();
          var res = M.resolve(m, moment, M.autoSuccess(st, m, moment));
          if (res.chain) M.resolve(m, res.chain, M.autoSuccess(st, m, res.chain));
          UI.toast(res.text); MT.busy = false;
        }
      });
  }

  function playMoment(moment) {
    var st = UI.st, m = MT.m;
    var attempts = moment === 'dribble' ? 3 : 1;
    UI.runPOV(MODE_OF[moment], attempts, { diff: M.difficulty(st, m), opp: MT.ev.opp, title: m.minute + "' · " + D.DRILLS[moment === 'freekick' ? 'shot' : moment].name }, function (r) {
      var ok = r.successes / r.attempts >= 0.6;
      var res = M.resolve(m, moment, ok);
      UI.show('match'); renderScore(); renderLog();
      if (res.chain) {
        UI.modal('<h2>' + res.text + '</h2><button class="btn" id="mGo">🎯 ¡Define!</button>', { mGo: function () { UI.close(); playMoment(res.chain); } });
        return;
      }
      UI.toast(res.text);
      MT.busy = false;
    });
  }

  function endRegulation() {
    var m = MT.m, st = UI.st;
    if (M.needsPens(m)) {
      MT.busy = true;
      var gkMode = st.player.pos === 'POR';
      var go = function (played) {
        UI.close();
        if (!played) { M.shootout(m, M.autoSuccess(st, m, gkMode ? 'save' : 'shot')); finishMatch(); return; }
        UI.runPOV(gkMode ? 'save' : 'penalty', 1, { diff: M.difficulty(st, m), opp: MT.ev.opp, title: 'TANDA DE PENALTIS', penaltyKeeper: gkMode, hint: gkMode ? 'Para el penalti decisivo' : 'Lanzas el penalti decisivo' }, function (r) {
          M.shootout(m, r.successes > 0); UI.show('match'); finishMatch();
        });
      };
      UI.modal('<h2>¡Empate! Tanda de penaltis</h2><p class="mut">' + (gkMode ? 'Te toca parar el penalti decisivo.' : 'Te toca lanzar el quinto penalti.') + '</p>' +
        '<div class="grid2"><button class="btn" id="mP">🎮 Jugar</button><button class="btn sec" id="mS">🎲 Simular</button></div>',
        { mP: function () { go(true); }, mS: function () { go(false); } });
      return;
    }
    finishMatch();
  }

  function finishMatch() {
    var st = UI.st, m = MT.m, ev = MT.ev;
    var res = M.finish(m);
    renderScore(); renderLog();
    var out = S.applyMatch(st, ev, res);
    U.save(st);
    U.sfx.whistle();
    var won = res.us > res.them || res.pens === 'win', lost = res.us < res.them || res.pens === 'lose';
    var h = '<h2>' + (won ? '✅ Victoria' : lost ? '❌ Derrota' : '🤝 Empate') + '</h2>' +
      '<p class="big" style="text-align:center">' + res.us + ' - ' + res.them + (res.pens ? ' <span class="mut">(pen. ' + (res.pens === 'win' ? 'ganados' : 'perdidos') + ')</span>' : '') + '</p>' +
      '<div class="rating" style="color:' + (res.rating >= 7 ? '#4ade80' : res.rating >= 6 ? '#facc15' : '#f87171') + '">' + res.rating.toFixed(1) + '</div><p class="mut" style="text-align:center">Tu valoración</p>' +
      '<div class="kv"><span>Goles</span><b>' + res.goals + '</b></div><div class="kv"><span>Asistencias</span><b>' + res.assists + '</b></div>';
    if (out.champion) h += '<div class="card hl" style="margin-top:12px;text-align:center"><span style="font-size:40px">🏆</span><br><b>¡Campeón: ' + U.esc(out.champion) + '!</b></div>';
    if (out.promoted) h += '<div class="card hl" style="text-align:center"><b>⬆️ ¡ASCENSO! ' + D.TIERS[st.tier].name + '</b>' + (st.tier === 2 ? '<p class="mut">Gestión profesional desbloqueada.</p>' : '') + '</div>';
    if (out.eliminated && ev.comp === 'torneo') h += '<p class="mut">Eliminado. Puedes volver a inscribirte cuando quieras.</p>';
    h += '<div style="height:10px"></div><button class="btn" id="mOk">Continuar</button>';
    UI.modal(h, {
      mOk: function () {
        UI.close(); MT.m = null;
        UI.show('hub'); UI.tab = 'career'; UI.renderHub();
        if (out.seasonEnd) {
          var sum = S.endSeason(st); U.save(st); UI.renderHub();
          UI.modal('<h2>🏁 Fin de la temporada ' + sum.num + '</h2><div class="kv"><span>Posición en liga</span><b>' + sum.pos + 'º</b></div>' +
            '<div class="kv"><span>Títulos</span><b>' + (sum.won.length ? sum.won.join(', ') : '—') + '</b></div>' +
            '<p class="mut">Comienza la temporada ' + st.season.num + '.</p><button class="btn" id="mOk2">Seguir</button>', { mOk2: UI.close });
        }
      }
    });
  }

  // ------------------------------------------------------------ negociación
  UI.negotiate = function (id) {
    var st = UI.st, o = st.offers.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var prop = { salary: o.salary, years: o.years, clause: o.clause, goalBonus: o.goalBonus, titleBonus: o.titleBonus };
    function slider(k, label, min, max, step, fmt) {
      return '<label>' + label + ': <b id="v_' + k + '">' + fmt(prop[k]) + '</b></label><input type="range" id="r_' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + prop[k] + '">';
    }
    var money = U.money, yrs = function (v) { return v + ' años'; };
    UI.modal('<div class="row">' + UI.crest(o.club, 34) + '<h2 style="margin:0">' + U.esc(o.club.name) + '</h2></div>' +
      '<p class="mut">' + (o.renewal ? 'Renovación' : 'Fichaje') + ' · Paciencia: ' + '●'.repeat(o.patience) + '</p>' +
      slider('salary', 'Salario semanal', Math.round(o.salary * 0.7), Math.round(o.salary * 2), 50, money) +
      slider('years', 'Duración', 1, 5, 1, yrs) +
      slider('clause', 'Cláusula de rescisión', Math.round(o.clause * 0.3), Math.round(o.clause * 1.5), 100000, money) +
      slider('goalBonus', 'Prima por gol', 0, Math.max(500, o.goalBonus * 3), 50, money) +
      slider('titleBonus', 'Prima por título', 0, Math.max(1000, o.titleBonus * 3), 100, money) +
      '<p class="mut" id="negMsg">Pedir más salario y primas, o una cláusula más baja, reduce la probabilidad de acuerdo.</p>' +
      '<div class="grid2"><button class="btn sec" id="mCancel">Cerrar</button><button class="btn" id="mSend">Proponer</button></div>',
      {
        mCancel: function () { UI.close(); UI.renderHub(); },
        mSend: function () {
          var r = S.negotiate(st, id, Object.assign({}, prop));
          U.save(st);
          if (r.ok) { U.sfx.coin(); UI.close(); UI.renderHub(); UI.toast(r.msg); }
          else if (r.gone) { U.sfx.fail(); UI.close(); UI.renderHub(); UI.toast(r.msg); }
          else { U.sfx.fail(); $('negMsg').textContent = r.msg + ' (prob. estimada ' + Math.round(r.prob * 100) + ' %)'; }
        }
      });
    ['salary', 'years', 'clause', 'goalBonus', 'titleBonus'].forEach(function (k) {
      var el = $('r_' + k);
      el.oninput = function () { prop[k] = Number(el.value); $('v_' + k).textContent = (k === 'years' ? yrs : money)(prop[k]); };
    });
  };

  FC.UI = UI;
})(FC);
