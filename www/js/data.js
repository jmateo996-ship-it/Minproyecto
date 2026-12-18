/* data.js — base de datos ficticia y generadores procedurales (100 % nombres inventados). */
var FC = (typeof FC !== 'undefined') ? FC : {};
(function (FC) {
  'use strict';

  var D = {};

  D.POSITIONS = {
    DEL: { name: 'Delantero', short: 'DEL', drills: ['shot', 'dribble'], weights: { tiro: .4, regate: .3, pase: .1, fisico: .2 } },
    MED: { name: 'Centrocampista', short: 'MED', drills: ['pass', 'shot'], weights: { pase: .4, regate: .2, tiro: .2, fisico: .2 } },
    DEF: { name: 'Defensa', short: 'DEF', drills: ['tackle', 'pass'], weights: { defensa: .5, pase: .15, fisico: .35 } },
    POR: { name: 'Portero', short: 'POR', drills: ['save', 'pass'], weights: { paradas: .7, pase: .1, fisico: .2 } }
  };

  D.ATTRS = [
    { k: 'tiro', n: 'Tiro' }, { k: 'pase', n: 'Pase' }, { k: 'regate', n: 'Regate' },
    { k: 'defensa', n: 'Defensa' }, { k: 'paradas', n: 'Paradas' }, { k: 'fisico', n: 'Físico' }
  ];

  D.DRILLS = {
    shot: { name: 'Tiro a puerta', attr: 'tiro', icon: '🎯', hint: 'Desliza hacia la portería. La curva del trazo da efecto.' },
    pass: { name: 'Pase al hueco', attr: 'pase', icon: '📐', hint: 'Desliza hacia el espacio delante de tu compañero.' },
    dribble: { name: 'Regate en circuito', attr: 'regate', icon: '⚡', hint: 'Joystick para moverte · REGATE cuando el rival se agache.' },
    tackle: { name: 'Entrada defensiva', attr: 'defensa', icon: '🛡️', hint: 'Joystick para cerrarle · ENTRADA cuando suelte el balón.' },
    save: { name: 'Paradas', attr: 'paradas', icon: '🧤', hint: 'Desliza hacia donde va el balón para estirarte.' },
    penalty: { name: 'Penalti', attr: 'tiro', icon: '⚽', hint: 'Desliza hacia la esquina. ¡Que no lo adivine!' }
  };

  D.TIERS = [
    { id: 0, name: 'Cantera · Juvenil', short: 'Juvenil', tournament: 'Torneo Juvenil del Atlántico', strength: 45, salary: 150 },
    { id: 1, name: 'Filial', short: 'Filial', tournament: 'Trofeo de Filiales', strength: 55, salary: 900 },
    { id: 2, name: 'Primer Equipo · Segunda División', short: 'Segunda', tournament: 'Promoción de Ascenso', strength: 65, salary: 6000 },
    { id: 3, name: 'Primer Equipo · Primera División', short: 'Primera', tournament: null, strength: 76, salary: 25000 }
  ];

  D.COMPS = {
    liga: { name: 'Liga Ibérica', icon: '🏆', color: '#38bdf8' },
    copa: { name: 'Copa del Monarca', icon: '👑', color: '#fbbf24' },
    cont: { name: 'Copa de Campeones Continental', icon: '⭐', color: '#a78bfa' },
    sel: { name: 'Selección · Amistoso', icon: '🎽', color: '#f87171' },
    mundial: { name: 'Torneo Mundial de Naciones', icon: '🌍', color: '#34d399' },
    torneo: { name: 'Torneo', icon: '🏅', color: '#94a3b8' }
  };

  // ---------- Nombres ----------
  var SYL_A = ['Val', 'Mor', 'Cas', 'Tor', 'Bel', 'Ar', 'Lun', 'Sal', 'Ner', 'Quin', 'Ost', 'Fen', 'Bra', 'Cor', 'Del', 'Est', 'Gal', 'Ilm', 'Rav', 'Sor'];
  var SYL_B = ['ena', 'avia', 'onte', 'era', 'ido', 'ania', 'usa', 'oria', 'ela', 'ano', 'ira', 'enda', 'osa', 'ina', 'eda'];
  var SYL_C = ['', '', 'del Mar', 'del Norte', 'de Sierra', 'del Valle', 'Alta', 'Baja', 'del Río'];
  var CLUB_PRE = ['Deportivo', 'Atlético', 'Unión', 'Racing', 'Sporting', 'Club', 'Olímpico', 'Juventud', 'Estrella', 'Ciudad de'];
  var FIRST_M = ['Adrián', 'Bruno', 'Ciro', 'Dámaso', 'Elio', 'Fermín', 'Gael', 'Hugo', 'Iker', 'Joel', 'Leandro', 'Mateo', 'Nilo', 'Óscar', 'Rubén', 'Tadeo', 'Unai', 'Víctor'];
  var FIRST_F = ['Alba', 'Berta', 'Celia', 'Dalia', 'Elena', 'Gala', 'Irene', 'Julia', 'Lara', 'Maite', 'Nora', 'Olga', 'Paula', 'Rocío', 'Sara', 'Vera', 'Zoe'];
  var LAST = ['Arenal', 'Brisa', 'Calvero', 'Doral', 'Escoda', 'Ferrán', 'Galindo', 'Huertas', 'Ibarra', 'Lozano', 'Montero', 'Navas', 'Olmedo', 'Pardo', 'Quesada', 'Roldán', 'Solís', 'Tovar', 'Urrutia', 'Varela'];
  var NATIONS = ['Hesperia', 'Valdoria', 'Kestria', 'Morvania', 'Solenta', 'Tarvonia', 'Norwyn', 'Aldoria', 'Brisandia', 'Corvalia', 'Elmaria', 'Ostrevia', 'Pelagia', 'Quirinia', 'Ravenda', 'Sundria'];
  var BRAND_A = ['Zen', 'Kal', 'Vor', 'Bri', 'Nex', 'Ory', 'Tal', 'Qua', 'Lum', 'Fyr'];
  var BRAND_B = ['tra', 'dor', 'vex', 'zo', 'ion', 'ka', 'nyx', 'ro', 'ex', 'lia'];
  var BRAND_TYPES = [
    { t: 'Botas', suf: 'Strike', attr: 'tiro', icon: '👟' },
    { t: 'Bebida energética', suf: 'Volt', attr: 'fisico', icon: '🥤' },
    { t: 'Relojes', suf: 'Chrono', attr: 'pase', icon: '⌚' },
    { t: 'Guantes', suf: 'Grip', attr: 'paradas', icon: '🧤' },
    { t: 'Ropa deportiva', suf: 'Wear', attr: 'regate', icon: '👕' },
    { t: 'Auriculares', suf: 'Sound', attr: 'defensa', icon: '🎧' }
  ];
  var PALETTE = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#f8fafc', '#111827', '#ea580c', '#db2777', '#65a30d', '#facc15'];

  D.city = function (r) { var c = r.pick(SYL_C); return r.pick(SYL_A) + r.pick(SYL_B) + (c ? ' ' + c : ''); };
  D.person = function (r, female) { return r.pick(female ? FIRST_F : FIRST_M) + ' ' + r.pick(LAST); };
  D.surname = function (r) { return r.pick(LAST); };

  D.club = function (r, strength) {
    var city = D.city(r);
    var c1 = r.pick(PALETTE), c2 = r.pick(PALETTE);
    while (c2 === c1) c2 = r.pick(PALETTE);
    return {
      name: r.pick(CLUB_PRE) + ' ' + city,
      short: city.slice(0, 3).toUpperCase(),
      c1: c1, c2: c2, pattern: r.int(0, 3),
      stadium: 'Estadio ' + r.pick(['Municipal de ', 'Nuevo ', '', 'Arena ']) + D.surname(r),
      strength: Math.round(strength)
    };
  };

  D.nation = function (r, exclude) {
    var n; do { n = r.pick(NATIONS); } while (n === exclude);
    var c1 = r.pick(PALETTE), c2 = r.pick(PALETTE);
    if (c1 === c2) c2 = '#f8fafc';
    return { name: n, short: n.slice(0, 3).toUpperCase(), c1: c1, c2: c2, pattern: r.int(0, 3), strength: r.int(68, 86) };
  };
  D.homeNation = function () { return { name: 'Hesperia', short: 'HES', c1: '#dc2626', c2: '#facc15', pattern: 1, strength: 80 }; };

  D.brand = function (r, fame) {
    var bt = r.pick(BRAND_TYPES);
    var name = U_cap(r.pick(BRAND_A) + r.pick(BRAND_B)) + ' ' + bt.suf;
    var tierMul = r.pick([1, 1, 2, 3]);
    return {
      id: 'b' + Math.floor(r() * 1e9),
      name: name, type: bt.t, icon: bt.icon, attr: bt.attr,
      boost: tierMul + 1,
      weekly: Math.round((400 + fame * 0.02) * tierMul * r.range(0.8, 1.3) / 50) * 50,
      reqFame: Math.round(fame * r.range(0.6, 1.5) / 100) * 100 + tierMul * 500,
      reqRating: tierMul >= 3 ? 7.0 : 0
    };
  };
  function U_cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  D.LIFESTYLE = [
    { k: 'coach', name: 'Entrenador personal', icon: '🏋️', desc: '+1 a tu atributo principal cada semana por nivel.', base: 4000 },
    { k: 'physio', name: 'Fisioterapeuta', icon: '💆', desc: '+8 energía al descansar por nivel y −25 % riesgo de lesión.', base: 3000 },
    { k: 'nutri', name: 'Nutricionista', icon: '🥗', desc: '+3 de forma semanal por nivel.', base: 2500 },
    { k: 'agent', name: 'Agente de imagen', icon: '📸', desc: '+15 % seguidores ganados por nivel.', base: 5000 }
  ];
  D.lifestyleCost = function (item, level) { return Math.round(item.base * Math.pow(2.2, level)); };

  FC.D = D;
})(FC);
if (typeof module !== 'undefined') module.exports = FC;
