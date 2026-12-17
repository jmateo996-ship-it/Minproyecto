// Tests de lógica pura (modelo + simulación). Ejecutar: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadGame() {
  const ctx = { console, Math, Date, JSON, Object, Number, String, Array, isFinite };
  vm.createContext(ctx);
  for (const f of ['util.js', 'data.js', 'state.js', 'match.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', f), 'utf8'), ctx, { filename: f });
  }
  return ctx.FC;
}

const FC = loadGame();
const { S, M, D, U } = FC;
const mk = (pos = 'DEL', seed = 42) => S.newCareer({ name: 'Alex Test', gender: 'f', number: 9, pos }, seed);

test('validación de creación', () => {
  assert.strictEqual(Object.keys(S.validateCreate({ name: 'Lía', number: 10, pos: 'MED', gender: 'f' })).length, 0);
  const e = S.validateCreate({ name: 'X', number: 120, pos: 'ZZ', gender: '?' });
  assert.ok(e.name && e.number && e.pos && e.gender);
  assert.ok(S.validateCreate({ name: '<script>', number: 5, pos: 'DEL', gender: 'm' }).name);
});

test('nueva carrera: cantera, pruebas según posición', () => {
  for (const pos of ['DEL', 'MED', 'DEF', 'POR']) {
    const st = mk(pos);
    assert.strictEqual(st.tier, 0);
    assert.strictEqual(Object.keys(st.trials).join(), D.POSITIONS[pos].drills.join());
    assert.ok(S.overall(st) > 30 && S.overall(st) < 60, 'overall ' + S.overall(st));
  }
});

test('no hay torneo sin superar pruebas; con pruebas sí', () => {
  const st = mk();
  assert.strictEqual(S.startTournament(st), false);
  for (const d of Object.keys(st.trials)) assert.strictEqual(S.applyTrial(st, d, 3), true);
  assert.ok(S.trialsDone(st));
  assert.strictEqual(S.startTournament(st), true);
  assert.strictEqual(st.tournament.opps.length, 3);
});

function winTournament(st) {
  for (const d of Object.keys(st.trials)) S.applyTrial(st, d, 5);
  S.startTournament(st);
  for (let i = 0; i < 3; i++) {
    const ev = S.nextEvent(st);
    S.applyMatch(st, ev, { us: 2, them: 0, rating: 7.5, goals: 1, assists: 0, pens: null });
  }
}

test('ascenso completo hasta Primera crea contrato y temporada', () => {
  const st = mk();
  winTournament(st); assert.strictEqual(st.tier, 1);
  assert.strictEqual(st.contract, null);
  winTournament(st); assert.strictEqual(st.tier, 2);
  assert.ok(st.contract, 'contrato al llegar al primer equipo');
  winTournament(st); assert.strictEqual(st.tier, 3);
  assert.ok(st.season && st.season.cal.length >= 11 + 4 + 4 + 3);
  assert.strictEqual(st.season.teams.length, 12);
});

test('derrota en torneo elimina y obliga a reintentar', () => {
  const st = mk();
  for (const d of Object.keys(st.trials)) S.applyTrial(st, d, 5);
  S.startTournament(st);
  const out = S.applyMatch(st, S.nextEvent(st), { us: 0, them: 1, rating: 5, goals: 0, assists: 0, pens: null });
  assert.ok(out.eliminated);
  assert.strictEqual(st.tournament, null);
  assert.strictEqual(st.tier, 0);
});

test('temporada en Primera se completa y la liga suma 11 jornadas', () => {
  const st = mk();
  winTournament(st); winTournament(st); winTournament(st);
  let guard = 0, out;
  while (guard++ < 60) {
    const ev = S.nextEvent(st);
    if (!ev) break;
    st.player.injured = 0;
    out = S.applyMatch(st, ev, { us: 2, them: 1, rating: 8, goals: 1, assists: 1, pens: null });
    if (out.seasonEnd) break;
  }
  assert.ok(out.seasonEnd, 'la temporada termina');
  const us = st.season.teams[0];
  assert.strictEqual(us.pj, 11);
  assert.strictEqual(us.pts, 33);
  st.season.teams.forEach(t => assert.strictEqual(t.pj, 11, t.name + ' jugó ' + t.pj));
  assert.ok(st.season.calledUp >= 1, 'convocado con media alta');
  assert.ok(st.season.won.includes(D.COMPS.mundial.name));
  const sum = S.endSeason(st);
  assert.strictEqual(sum.pos, 1);
  assert.strictEqual(st.season.num, 2);
});

test('sin media alta no hay convocatoria ni mundial', () => {
  const st = mk();
  winTournament(st); winTournament(st); winTournament(st);
  st.player.ratings = [5, 5, 5];
  let guard = 0, comps = new Set();
  while (guard++ < 60) {
    const ev = S.nextEvent(st); if (!ev) break;
    comps.add(ev.comp);
    st.player.injured = 0;
    S.applyMatch(st, ev, { us: 1, them: 1, rating: 5.0, goals: 0, assists: 0, pens: 'win' });
  }
  assert.ok(!comps.has('sel') && !comps.has('mundial'));
});

test('negociación: pedir lo ofrecido casi siempre se acepta; pedir 5x se rechaza', () => {
  const st = mk(); winTournament(st); winTournament(st);
  S.generateOffers(st);
  const o = st.offers[1];
  const prob1 = S.negotiate(JSON.parse(JSON.stringify(st)), o.id, { ...o }, () => 0.99).prob;
  assert.ok(prob1 > 0.6, 'prob ' + prob1);
  const r = S.negotiate(st, o.id, { ...o, salary: o.salary * 5 }, () => 0.0001);
  assert.ok(r.prob < 0.01 && !r.ok);
  const bad = S.negotiate(st, o.id, { ...o, years: 9 });
  assert.ok(!bad.ok);
  const ok = S.negotiate(st, o.id, { ...o }, () => 0);
  assert.ok(ok.ok); assert.strictEqual(st.club.name, o.club.name);
});

test('patrocinios y estilo de vida respetan requisitos y dinero', () => {
  const st = mk(); winTournament(st); winTournament(st);
  st.player.fans = 1e6;
  S.refreshSponsorOffers(st);
  const b = st.sponsorOffers[0];
  const before = st.player.attrs[b.attr];
  b.reqRating = 0; b.reqFame = 0;
  assert.ok(S.signSponsor(st, b.id).ok);
  assert.strictEqual(st.player.attrs[b.attr], Math.min(99, before + b.boost));
  st.player.money = 0;
  assert.ok(!S.buyLifestyle(st, 'coach').ok);
  st.player.money = 1e6;
  assert.ok(S.buyLifestyle(st, 'coach').ok);
  assert.strictEqual(st.lifestyle.coach, 1);
});

test('guardado corrupto se rechaza; válido se acepta tras JSON', () => {
  assert.strictEqual(S.validateLoaded(null), null);
  assert.strictEqual(S.validateLoaded({ v: 1 }), null);
  assert.strictEqual(S.validateLoaded({ v: 1, player: { attrs: {}, pos: 'XX' }, tier: 0 }), null);
  const st = mk();
  assert.ok(S.validateLoaded(JSON.parse(JSON.stringify(st))));
});

test('simulación de partido: termina en 90, con 3-4 jugadas clave', () => {
  for (let seed = 1; seed < 30; seed++) {
    const st = mk('MED', seed); winTournament(st); winTournament(st); winTournament(st);
    const ev = S.nextEvent(st);
    const m = M.create(st, ev, seed);
    let moments = 0, guard = 0;
    while (!m.done && guard++ < 200) {
      const k = M.tick(st, m);
      if (k) { moments++; const res = M.resolve(m, k.moment, M.autoSuccess(st, m, k.moment)); if (res.chain) M.resolve(m, res.chain, true); }
    }
    assert.ok(m.done && m.minute === 90);
    assert.ok(moments >= 3 && moments <= 4, 'momentos ' + moments);
    const res = M.finish(m);
    assert.ok(res.rating >= 3 && res.rating <= 10);
  }
});

test('tanda de penaltis siempre decide', () => {
  const st = mk(); winTournament(st);
  for (const d of Object.keys(st.trials)) S.applyTrial(st, d, 5);
  S.startTournament(st);
  for (let s = 1; s < 50; s++) {
    const m = M.create(st, S.nextEvent(st), s);
    m.us = 1; m.them = 1;
    assert.ok(M.needsPens(m));
    assert.ok(['win', 'lose'].includes(M.shootout(m, s % 2 === 0)));
  }
});
