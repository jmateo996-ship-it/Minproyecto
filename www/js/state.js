/* state.js — MODELO de la carrera: creación, progresión, calendario, economía, gestión.
   Lógica pura: no toca el DOM (testeable con node --test). */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';
  var U = FC.U, D = FC.D;
  var S = {};
  S.SCHEMA = 1;

  // ---------- Validación de creación ----------
  S.validateCreate = function (inp) {
    var e = {};
    var name = (inp.name || '').trim();
    if (name.length < 2 || name.length > 16) e.name = 'El nombre debe tener entre 2 y 16 caracteres.';
    else if (!/^[\p{L} .'-]+$/u.test(name)) e.name = 'Solo letras, espacios, punto, guion o apóstrofo.';
    var n = Number(inp.number);
    if (!Number.isInteger(n) || n < 1 || n > 99) e.number = 'El dorsal debe ser un número entre 1 y 99.';
    if (!D.POSITIONS[inp.pos]) e.pos = 'Elige una posición.';
    if (inp.gender !== 'm' && inp.gender !== 'f') e.gender = 'Elige género.';
    return e;
  };

  function baseAttrs(pos, r) {
    var a = { tiro: 30, pase: 32, regate: 30, defensa: 28, paradas: 12, fisico: 38 };
    var main = { DEL: ['tiro', 'regate'], MED: ['pase', 'regate'], DEF: ['defensa', 'fisico'], POR: ['paradas', 'pase'] }[pos];
    a[main[0]] = 46; a[main[1]] = Math.max(a[main[1]], 40);
    if (pos === 'POR') { a.tiro = 15; a.regate = 15; a.defensa = 20; }
    Object.keys(a).forEach(function (k) { a[k] += r.int(-2, 2); });
    return a;
  }

  S.newCareer = function (inp, seed) {
    var r = U.makeRng(seed || Math.floor(Math.random() * 1e9));
    var st = {
      v: S.SCHEMA,
      seed: Math.floor(r() * 1e9),
      week: 1,
      player: {
        name: inp.name.trim(), gender: inp.gender, number: Number(inp.number), pos: inp.pos,
        attrs: baseAttrs(inp.pos, r),
        energy: 100, moral: 70, forma: 60, fans: 120, money: 500, injured: 0,
        ratings: [], apps: 0, goals: 0, assists: 0, cleanSheets: 0, titles: []
      },
      tier: 0,
      club: D.club(r, D.TIERS[0].strength),
      nation: D.homeNation(),
      trials: {},
      tournament: null,
      season: null,
      contract: null,
      offers: [],
      sponsors: [],
      sponsorOffers: [],
      lifestyle: { coach: 0, physio: 0, nutri: 0, agent: 0 },
      news: [],
      lastResult: null
    };
    st.club.name = st.club.name + ' (Cantera)';
    resetTrials(st);
    S.addNews(st, '¡Bienvenid' + (inp.gender === 'f' ? 'a' : 'o') + ' a la cantera del ' + st.club.name.replace(' (Cantera)', '') + '! Supera la prueba técnica para optar al torneo.');
    return st;
  };

  function resetTrials(st) {
    st.trials = {};
    D.POSITIONS[st.player.pos].drills.forEach(function (d) { st.trials[d] = false; });
  }

  S.rngFor = function (st) { st.seed = (st.seed * 1103515245 + 12345) >>> 0; return U.makeRng(st.seed); };

  S.addNews = function (st, txt) {
    st.news.unshift({ w: st.week, t: txt });
    if (st.news.length > 30) st.news.length = 30;
  };

  // ---------- Métricas ----------
  S.overall = function (st) {
    var w = D.POSITIONS[st.player.pos].weights, a = st.player.attrs, s = 0;
    Object.keys(w).forEach(function (k) { s += a[k] * w[k]; });
    return Math.round(s);
  };
  S.mainAttr = function (st) { return D.DRILLS[D.POSITIONS[st.player.pos].drills[0]].attr; };
  S.avgRating = function (st, n) {
    var r = st.player.ratings.slice(-(n || 5));
    if (!r.length) return 0;
    return r.reduce(function (a, b) { return a + b; }, 0) / r.length;
  };
  S.marketValue = function (st) {
    return Math.round(50000 * Math.pow(1.13, S.overall(st) - 50) * (1 + st.player.fans / 2e6) * (0.8 + st.tier * 0.1) / 1000) * 1000;
  };
  S.fairSalary = function (st) { return Math.round(S.marketValue(st) / 60 / 50) * 50; };
  /** Eficacia (0..~1) de un atributo con energía, forma y moral. */
  S.effSkill = function (st, attr) {
    var p = st.player;
    return (p.attrs[attr] / 100) * (0.72 + 0.28 * p.energy / 100) * (0.9 + 0.15 * p.forma / 100) * (0.95 + 0.08 * p.moral / 100);
  };
  S.difficulty = function (st, oppStrength) {
    var base = [0.15, 0.32, 0.5, 0.68][st.tier];
    if (oppStrength) base += (oppStrength - D.TIERS[st.tier].strength) / 100;
    return U.clamp(base, 0.05, 0.95);
  };

  S.canAct = function (st) { return st.player.injured <= 0; };

  // ---------- Entrenamiento y pruebas ----------
  S.applyTraining = function (st, drill, successes, attempts) {
    var p = st.player, attr = D.DRILLS[drill].attr;
    var gain = successes * 0.6 * (1 - p.attrs[attr] / 130);
    p.attrs[attr] = U.clamp(+(p.attrs[attr] + gain).toFixed(1), 1, 99);
    p.attrs.fisico = U.clamp(+(p.attrs.fisico + 0.2).toFixed(1), 1, 99);
    p.energy = U.clamp(p.energy - 14, 0, 100);
    p.forma = U.clamp(p.forma + successes * 1.5, 0, 100);
    return +gain.toFixed(1);
  };
  S.TRIAL_ATTEMPTS = 5;
  S.TRIAL_NEEDED = 3;
  S.applyTrial = function (st, drill, successes) {
    var passed = successes >= S.TRIAL_NEEDED;
    S.applyTraining(st, drill, successes, S.TRIAL_ATTEMPTS);
    if (passed && !st.trials[drill]) {
      st.trials[drill] = true;
      S.addNews(st, 'Prueba superada: ' + D.DRILLS[drill].name + ' (' + successes + '/' + S.TRIAL_ATTEMPTS + ').');
    }
    return passed;
  };
  S.trialsDone = function (st) {
    return Object.keys(st.trials).every(function (k) { return st.trials[k]; });
  };

  // ---------- Torneos de ascenso (escalones 0-2) ----------
  var KO3 = ['Cuartos de final', 'Semifinal', 'Final'];
  S.startTournament = function (st) {
    if (st.tier >= 3 || !S.trialsDone(st)) return false;
    var r = S.rngFor(st), base = D.TIERS[st.tier].strength;
    st.tournament = {
      name: D.TIERS[st.tier].tournament, round: 0,
      opps: [0, 1, 2].map(function (i) { return D.club(r, base - 3 + i * 4 + r.int(-2, 2)); })
    };
    return true;
  };

  // ---------- Temporada en Primera ----------
  function roundRobin(n) {
    var ids = []; for (var i = 0; i < n; i++) ids.push(i);
    var rounds = [];
    for (var rd = 0; rd < n - 1; rd++) {
      var pairs = [];
      for (var k = 0; k < n / 2; k++) pairs.push([ids[k], ids[n - 1 - k]]);
      rounds.push(pairs);
      ids.splice(1, 0, ids.pop());
    }
    return rounds;
  }

  S.buildSeason = function (st) {
    var r = S.rngFor(st);
    var teams = [{ name: st.club.name, us: true, str: st.club.strength, club: st.club }];
    for (var i = 0; i < 11; i++) {
      var c = D.club(r, r.int(68, 84));
      teams.push({ name: c.name, us: false, str: c.strength, club: c });
    }
    teams.forEach(function (t) { t.pts = 0; t.gf = 0; t.ga = 0; t.pj = 0; });
    var rr = roundRobin(12);
    var liga = rr.map(function (pairs, j) {
      var mine = pairs.filter(function (p) { return p[0] === 0 || p[1] === 0; })[0];
      var opp = mine[0] === 0 ? mine[1] : mine[0];
      return { comp: 'liga', round: 'Jornada ' + (j + 1), oppIdx: opp, home: j % 2 === 0, ko: false, jornada: j };
    });
    function ko(comp, names, lo, hi) {
      return names.map(function (nm, k) {
        var c = D.club(r, r.int(lo, hi) + k * 2);
        return { comp: comp, round: nm, opp: c, home: k % 2 === 1, ko: true };
      });
    }
    var copa = ko('copa', ['Octavos', 'Cuartos', 'Semifinal', 'Final'], 66, 80);
    var cont = ko('cont', ['Octavos', 'Cuartos', 'Semifinal', 'Final'], 74, 84);
    var sel = [0, 1].map(function () { return { comp: 'sel', round: 'Amistoso internacional', opp: D.nation(r, 'Hesperia'), home: true, ko: false, national: true }; });
    var mundial = KO3.map(function (nm, k) { var n = D.nation(r, 'Hesperia'); n.strength = 76 + k * 4; return { comp: 'mundial', round: nm, opp: n, home: false, ko: true, national: true }; });

    // Orden intercalado (11 jornadas + copas + selección + mundial)
    var cal = [], L = liga.slice(), C = copa.slice(), K = cont.slice(), Se = sel.slice();
    var pattern = 'L C L K L S L C L K L L C L K L S L C L K L'.split(' ');
    pattern.forEach(function (x) {
      var ev = x === 'L' ? L.shift() : x === 'C' ? C.shift() : x === 'K' ? K.shift() : Se.shift();
      if (ev) cal.push(ev);
    });
    while (L.length) cal.push(L.shift());
    cal = cal.concat(mundial);

    st.season = {
      num: st.season ? st.season.num + 1 : 1,
      teams: teams, rr: rr, cal: cal, idx: 0,
      alive: { copa: true, cont: true, mundial: true },
      calledUp: 0, won: []
    };
  };

  // ---------- Siguiente evento ----------
  S.nextEvent = function (st) {
    if (st.tier < 3) {
      var t = st.tournament;
      if (!t) return null;
      return { comp: 'torneo', round: KO3[t.round], opp: t.opps[t.round], home: t.round !== 1, ko: true, label: t.name };
    }
    var se = st.season;
    while (se.idx < se.cal.length) {
      var ev = se.cal[se.idx];
      if ((ev.comp === 'copa' || ev.comp === 'cont' || ev.comp === 'mundial') && !se.alive[ev.comp]) { se.idx++; continue; }
      if (ev.comp === 'sel' && !S.isCalledUp(st)) {
        S.addNews(st, 'El seleccionador de ' + st.nation.name + ' no te convoca esta vez (media ' + S.avgRating(st).toFixed(1) + ', necesitas 7.0).');
        se.idx++; continue;
      }
      if (ev.comp === 'mundial' && se.calledUp === 0) { se.alive.mundial = false; se.idx++; continue; }
      if (ev.comp === 'liga') {
        var o = se.teams[ev.oppIdx];
        return { comp: 'liga', round: ev.round, opp: o.club, home: ev.home, ko: false, jornada: ev.jornada, oppIdx: ev.oppIdx, label: D.COMPS.liga.name };
      }
      var out = Object.assign({}, ev);
      out.label = D.COMPS[ev.comp].name;
      return out;
    }
    return null;
  };
  S.isCalledUp = function (st) { return st.player.ratings.length >= 3 && S.avgRating(st) >= 7.0; };

  // ---------- Aplicar resultado de un partido ----------
  /** res = {us, them, rating, goals, assists, pens: 'win'|'lose'|null} */
  S.applyMatch = function (st, ev, res) {
    var p = st.player, r = S.rngFor(st);
    var won = res.us > res.them || res.pens === 'win';
    var lost = res.us < res.them || res.pens === 'lose';
    var draw = !won && !lost;
    p.apps++; p.goals += res.goals; p.assists += res.assists;
    if (p.pos === 'POR' && res.them === 0) p.cleanSheets++;
    p.ratings.push(+res.rating.toFixed(1));
    if (p.ratings.length > 40) p.ratings.shift();
    p.energy = U.clamp(p.energy - 24 + p.attrs.fisico / 20, 0, 100);
    p.moral = U.clamp(p.moral + (won ? 8 : lost ? -8 : 1) + (res.rating - 6.5) * 3, 0, 100);
    var mainA = S.mainAttr(st);
    p.attrs[mainA] = U.clamp(+(p.attrs[mainA] + 0.3 + Math.max(0, res.rating - 6) * 0.15).toFixed(1), 1, 99);
    var fansGain = (res.goals * 400 + res.assists * 200 + Math.max(0, res.rating - 6) * 300) * (1 + st.tier) * (1 + 0.15 * st.lifestyle.agent);
    if (ev.national) fansGain *= 3;
    p.fans += Math.round(fansGain + 50 * (st.tier + 1));

    // Primas del contrato
    if (st.contract) p.money += res.goals * st.contract.goalBonus + res.assists * Math.round(st.contract.goalBonus / 2);

    var score = res.us + '-' + res.them + (res.pens ? ' (pen.)' : '');
    var out = { promoted: false, eliminated: false, champion: null, text: '' };

    if (ev.comp === 'torneo') {
      var t = st.tournament;
      if (won) {
        if (t.round === 2) {
          out.champion = t.name; p.titles.push(t.name + ' (' + D.TIERS[st.tier].short + ')');
          S.addNews(st, '🏆 ¡Campeones del ' + t.name + '! (' + score + ')');
          S.promote(st); out.promoted = true;
        } else {
          t.round++;
          S.addNews(st, 'Victoria ' + score + ' ante ' + ev.opp.name + '. Siguiente: ' + KO3[t.round] + '.');
        }
      } else {
        st.tournament = null;
        out.eliminated = true;
        S.addNews(st, 'Eliminados en ' + ev.round + ' (' + score + '). Entrena y vuelve a intentarlo.');
      }
    } else {
      var se = st.season;
      if (ev.comp === 'liga') {
        var us = se.teams[0], them = se.teams[ev.oppIdx];
        record(us, res.us, res.them); record(them, res.them, res.us);
        simulateRestOfJornada(se, ev.jornada, r);
      } else if (ev.ko) {
        if (won) {
          if (ev.round === 'Final') {
            out.champion = D.COMPS[ev.comp].name; p.titles.push(out.champion + ' T' + se.num);
            se.won.push(out.champion);
            if (st.contract) p.money += st.contract.titleBonus;
            p.fans += 20000 * (ev.comp === 'mundial' ? 5 : 2);
            S.addNews(st, '🏆 ¡Campeones de la ' + out.champion + '! (' + score + ')');
          } else S.addNews(st, D.COMPS[ev.comp].name + ': pasamos ' + ev.round + ' (' + score + ').');
        } else {
          se.alive[ev.comp] = false; out.eliminated = true;
          S.addNews(st, D.COMPS[ev.comp].name + ': eliminados en ' + ev.round + ' (' + score + ').');
        }
      } else if (ev.comp === 'sel') {
        se.calledUp++;
        S.addNews(st, '🎽 Debut/partido con ' + st.nation.name + ': ' + score + ' vs ' + ev.opp.name + '.');
      }
      se.idx++;
    }
    // Lesiones por jugar cansado
    if (p.energy < 30 && r.chance(0.18 * (1 - 0.25 * st.lifestyle.physio))) {
      p.injured = r.int(1, 3);
      S.addNews(st, '🚑 Lesión muscular: ' + p.injured + ' semana(s) de baja.');
    }
    st.lastResult = { ev: { label: ev.label, round: ev.round, opp: ev.opp.name }, res: res, won: won, draw: draw };
    S.advanceWeek(st, false);
    if (st.tier === 3 && st.season.idx >= st.season.cal.length) out.seasonEnd = true;
    return out;
  };

  function record(t, gf, ga) {
    t.pj++; t.gf += gf; t.ga += ga;
    t.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
  }
  function simulateRestOfJornada(se, j, r) {
    se.rr[j].forEach(function (pair) {
      if (pair[0] === 0 || pair[1] === 0) return;
      var a = se.teams[pair[0]], b = se.teams[pair[1]];
      var ga = poisson(r, 1.35 * Math.pow(1.04, a.str - b.str)), gb = poisson(r, 1.2 * Math.pow(1.04, b.str - a.str));
      record(a, ga, gb); record(b, gb, ga);
    });
  }
  function poisson(r, l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; }
  S.poisson = poisson;

  S.standings = function (st) {
    return st.season.teams.slice().sort(function (a, b) {
      return b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
    });
  };

  // ---------- Ascenso ----------
  S.promote = function (st) {
    var r = S.rngFor(st);
    st.tier = Math.min(3, st.tier + 1);
    st.tournament = null;
    resetTrials(st);
    var base = st.club.name.replace(/ \((Cantera|Filial)\)$/, '');
    if (st.tier === 1) st.club = Object.assign({}, st.club, { name: base + ' (Filial)', strength: D.TIERS[1].strength });
    else st.club = Object.assign({}, st.club, { name: base, strength: D.TIERS[st.tier].strength });
    S.addNews(st, '⬆️ ¡Ascenso! Ahora juegas en: ' + D.TIERS[st.tier].name + '.');
    if (st.tier >= 2 && !st.contract) {
      st.contract = { club: st.club.name, salary: D.TIERS[st.tier].salary, years: 2, clause: 2000000, goalBonus: 500, titleBonus: 5000 };
      S.addNews(st, '✍️ Primer contrato profesional firmado. Se desbloquea la Gestión.');
      S.refreshSponsorOffers(st);
    }
    if (st.tier === 3) {
      st.contract.salary = Math.max(st.contract.salary, D.TIERS[3].salary);
      st.club.strength = 76 + r.int(0, 4);
      S.buildSeason(st);
      S.addNews(st, '🌟 Debut en Primera División. Liga Ibérica, Copa del Monarca y Copa de Campeones te esperan.');
    }
  };

  // ---------- Semana / economía ----------
  S.weeklyIncome = function (st) {
    var salary = st.contract ? st.contract.salary : D.TIERS[st.tier].salary;
    var spons = st.sponsors.reduce(function (a, s) { return a + s.weekly; }, 0);
    return { salary: salary, sponsors: spons, costs: S.weeklyCosts(st) };
  };
  S.weeklyCosts = function (st) {
    var c = 0;
    D.LIFESTYLE.forEach(function (it) { var l = st.lifestyle[it.k]; if (l) c += Math.round(D.lifestyleCost(it, l - 1) * 0.08); });
    return c;
  };
  S.advanceWeek = function (st, resting) {
    var p = st.player, r = S.rngFor(st), ls = st.lifestyle;
    st.week++;
    var inc = S.weeklyIncome(st);
    p.money += inc.salary + inc.sponsors - inc.costs;
    p.energy = U.clamp(p.energy + (resting ? 35 : 10) + ls.physio * (resting ? 8 : 3), 0, 100);
    p.forma = U.clamp(p.forma - 2 + ls.nutri * 3, 0, 100);
    p.moral = U.clamp(p.moral + (p.moral < 50 ? 2 : -1), 0, 100);
    if (ls.coach) { var a = S.mainAttr(st); p.attrs[a] = U.clamp(+(p.attrs[a] + ls.coach).toFixed(1), 1, 99); }
    if (p.injured > 0) p.injured--;
    // Patrocinios: si no cumples el requisito pierdes el contrato
    st.sponsors = st.sponsors.filter(function (s) {
      var ok = p.fans >= s.reqFame * 0.8 && (!s.reqRating || S.avgRating(st) >= s.reqRating - 0.5 || p.ratings.length < 3);
      if (!ok) S.addNews(st, s.name + ' rescinde el patrocinio por bajo rendimiento/popularidad.');
      return ok;
    });
    if (st.contract && st.week % 4 === 0) {
      if (r.chance(0.6)) S.generateOffers(st);
      if (r.chance(0.5)) S.refreshSponsorOffers(st);
    }
  };

  S.rest = function (st) { S.advanceWeek(st, true); S.addNews(st, 'Semana de descanso y recuperación.'); };

  S.endSeason = function (st) {
    var se = st.season, tab = S.standings(st), pos = tab.indexOf(se.teams[0]) + 1, p = st.player;
    var summary = { num: se.num, pos: pos, won: se.won.slice(), goals: p.goals, apps: p.apps };
    if (pos === 1) { p.titles.push(D.COMPS.liga.name + ' T' + se.num); summary.won.push(D.COMPS.liga.name); if (st.contract) p.money += st.contract.titleBonus; p.fans += 50000; }
    S.addNews(st, 'Fin de temporada ' + se.num + ': ' + pos + 'º en la ' + D.COMPS.liga.name + '.');
    if (st.contract) {
      st.contract.years--;
      if (st.contract.years <= 0) { st.contract.years = 1; S.generateOffers(st); S.addNews(st, '⚠️ Tu contrato expira: revisa ofertas en Gestión.'); }
    }
    S.buildSeason(st);
    return summary;
  };

  // ---------- Contratos ----------
  S.generateOffers = function (st) {
    var r = S.rngFor(st), fair = S.fairSalary(st);
    var own = { club: st.club, renewal: true };
    var list = [own];
    for (var i = 0; i < 2; i++) list.push({ club: D.club(r, U.clamp(st.club.strength + r.int(-6, 8), 55, 92)), renewal: false });
    st.offers = list.map(function (o) {
      var mult = o.renewal ? 1.05 : (0.9 + (o.club.strength - st.club.strength) / 40) * r.range(0.95, 1.25);
      return {
        id: 'o' + Math.floor(r() * 1e9), club: o.club, renewal: o.renewal,
        salary: Math.max(D.TIERS[st.tier].salary * 0.8, Math.round(fair * mult / 50) * 50),
        years: r.int(2, 4), clause: Math.round(S.marketValue(st) * r.range(1.5, 3) / 1e5) * 1e5,
        goalBonus: Math.round(fair * 0.08 / 50) * 50, titleBonus: Math.round(fair * 1.5 / 100) * 100,
        patience: 3
      };
    });
    S.addNews(st, '📨 Nuevas propuestas de contrato (' + st.offers.length + ').');
  };

  /** Evalúa una contrapropuesta. Devuelve {ok, msg, prob}. */
  S.negotiate = function (st, offerId, prop, rngOverride) {
    var o = st.offers.filter(function (x) { return x.id === offerId; })[0];
    if (!o) return { ok: false, msg: 'Oferta no disponible.' };
    var nums = ['salary', 'years', 'clause', 'goalBonus', 'titleBonus'];
    for (var i = 0; i < nums.length; i++) {
      var v = Number(prop[nums[i]]);
      if (!isFinite(v) || v < 0) return { ok: false, msg: 'Valores no válidos.' };
      prop[nums[i]] = v;
    }
    if (prop.years < 1 || prop.years > 5) return { ok: false, msg: 'Duración entre 1 y 5 años.' };
    // Coste relativo para el club (>1 = pides más de lo ofrecido)
    var ask = (prop.salary / o.salary) * 0.6 + (prop.goalBonus / Math.max(1, o.goalBonus)) * 0.1 +
      (prop.titleBonus / Math.max(1, o.titleBonus)) * 0.1 + (o.clause / Math.max(1, prop.clause)) * 0.15 +
      (Math.abs(prop.years - o.years) * 0.05 + 0.05);
    var rating = S.avgRating(st) || 6.5;
    var leverage = 1 + (rating - 6.5) * 0.06 + st.player.fans / 4e6;
    var prob = U.clamp(1.6 - ask / leverage * 0.95 - 0.05, 0, 0.98);
    var r = rngOverride || S.rngFor(st);
    if (r() < prob) {
      st.contract = { club: o.club.name, salary: prop.salary, years: prop.years, clause: prop.clause, goalBonus: prop.goalBonus, titleBonus: prop.titleBonus };
      if (!o.renewal) {
        st.club = Object.assign({}, o.club);
        if (st.tier === 3) { st.season.teams[0].name = st.club.name; st.season.teams[0].club = st.club; st.season.teams[0].str = st.club.strength; }
        S.addNews(st, '✈️ ¡Fichaje cerrado! Nuevo club: ' + st.club.name + '.');
      } else S.addNews(st, '✍️ Renovación firmada con el ' + st.club.name + '.');
      st.offers = [];
      st.player.moral = U.clamp(st.player.moral + 10, 0, 100);
      return { ok: true, msg: '¡Aceptado! Contrato firmado.', prob: prob };
    }
    o.patience--;
    if (o.patience <= 0) {
      st.offers = st.offers.filter(function (x) { return x.id !== offerId; });
      return { ok: false, msg: 'El ' + o.club.name + ' se levanta de la mesa y retira la oferta.', prob: prob, gone: true };
    }
    return { ok: false, msg: 'Rechazado. Paciencia del club: ' + o.patience + '.', prob: prob };
  };

  // ---------- Patrocinios ----------
  S.refreshSponsorOffers = function (st) {
    var r = S.rngFor(st), list = [];
    for (var i = 0; i < 3; i++) list.push(D.brand(r, st.player.fans));
    st.sponsorOffers = list;
  };
  S.signSponsor = function (st, id) {
    var b = st.sponsorOffers.filter(function (x) { return x.id === id; })[0];
    if (!b) return { ok: false, msg: 'Oferta no disponible.' };
    if (st.sponsors.length >= 3) return { ok: false, msg: 'Máximo 3 patrocinadores activos.' };
    if (st.sponsors.some(function (s) { return s.type === b.type; })) return { ok: false, msg: 'Ya tienes un patrocinador de ' + b.type.toLowerCase() + '.' };
    if (st.player.fans < b.reqFame) return { ok: false, msg: 'Necesitas ' + U.fans(b.reqFame) + ' seguidores.' };
    if (b.reqRating && S.avgRating(st) < b.reqRating) return { ok: false, msg: 'Necesitas valoración media ' + b.reqRating.toFixed(1) + '.' };
    st.sponsors.push(b);
    st.sponsorOffers = st.sponsorOffers.filter(function (x) { return x.id !== id; });
    st.player.attrs[b.attr] = U.clamp(st.player.attrs[b.attr] + b.boost, 1, 99);
    S.addNews(st, '🤝 Patrocinio firmado con ' + b.name + ' (+' + b.boost + ' ' + b.attr + ').');
    return { ok: true, msg: 'Firmado con ' + b.name + '.' };
  };
  S.dropSponsor = function (st, id) {
    var b = st.sponsors.filter(function (x) { return x.id === id; })[0];
    if (!b) return;
    st.sponsors = st.sponsors.filter(function (x) { return x.id !== id; });
    st.player.attrs[b.attr] = U.clamp(st.player.attrs[b.attr] - b.boost, 1, 99);
  };

  // ---------- Estilo de vida ----------
  S.buyLifestyle = function (st, k) {
    var it = D.LIFESTYLE.filter(function (x) { return x.k === k; })[0];
    if (!it) return { ok: false, msg: '?' };
    var lvl = st.lifestyle[k];
    if (lvl >= 3) return { ok: false, msg: 'Nivel máximo.' };
    var cost = D.lifestyleCost(it, lvl);
    if (st.player.money < cost) return { ok: false, msg: 'Te faltan ' + U.money(cost - st.player.money) + '.' };
    st.player.money -= cost; st.lifestyle[k] = lvl + 1;
    if (k === 'physio') st.player.energy = 100;
    S.addNews(st, it.icon + ' ' + it.name + ' nivel ' + (lvl + 1) + '.');
    return { ok: true, msg: it.name + ' mejorado a nivel ' + (lvl + 1) + '.' };
  };

  // ---------- Carga validada ----------
  S.validateLoaded = function (o) {
    try {
      if (!o || o.v !== S.SCHEMA || !o.player || !o.player.attrs || typeof o.tier !== 'number') return null;
      if (!D.POSITIONS[o.player.pos] || o.tier < 0 || o.tier > 3) return null;
      if (o.tier === 3 && (!o.season || !Array.isArray(o.season.cal))) return null;
      var p = o.player;
      ['energy', 'moral', 'forma'].forEach(function (k) { p[k] = U.clamp(Number(p[k]) || 0, 0, 100); });
      if (!isFinite(p.money)) p.money = 0;
      return o;
    } catch (e) { return null; }
  };

  FC.S = S;
})(FC);
if (typeof module !== 'undefined') module.exports = FC;
