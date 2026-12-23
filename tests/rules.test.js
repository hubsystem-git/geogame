import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../js/rules.js';
import { PLACES, CANADA, STATES, MAPS } from '../js/places.js';

const lists = JSON.parse(fs.readFileSync(new URL('../data/maps.json', import.meta.url), 'utf8'));
const setup = o => ({ ...R.DEFAULTS, ...o });
const other = (g, skip = []) => MAPS[g.setup.map].ids.find(id => id !== R.current(g) && !g.results[id] && !g.wrong.includes(id) && !skip.includes(id));

test('the maps hold 13, 50 and 63 places', () => {
  assert.deepEqual([CANADA.length, STATES.length, MAPS.na.ids.length], [13, 50, 63]);
  assert.equal(CANADA.filter(id => PLACES[id].type === 'territory').length, 3);
  for (const k of ['ca', 'us', 'na']) assert.deepEqual(Object.keys(lists[k].places).sort(), [...MAPS[k].ids].sort());
  for (const k of ['ca', 'us', 'na']) assert.deepEqual(Object.keys(lists[k].caps).sort(), [...MAPS[k].ids].sort());
});
test('short games draw 15, with 5 Canadian and 10 American on the combined map', () => {
  for (let i = 0; i < 200; i++) {
    const na = R.drawPlaces(setup({ map: 'na', length: 'short' }));
    assert.equal(new Set(na).size, 15); assert.equal(na.filter(id => CANADA.includes(id)).length, 5);
    assert.equal(new Set(R.drawPlaces(setup({ map: 'us', length: 'short' }))).size, 15);
  }
  assert.equal(R.drawPlaces(setup({ map: 'ca', length: 'short' })).length, 13);
  assert.equal(R.drawPlaces(setup({ map: 'us', length: 'full' })).length, 50);
  assert.equal(R.drawPlaces(setup({ map: 'na', length: 'full' })).length, 63);
  assert.equal(R.drawPlaces(setup({ mode: 'match', map: 'na', length: 'full' })).length, 15);
  assert.equal(R.drawPlaces(setup({ mode: 'match', map: 'ca' })).length, 13);
});
test('five choices: right answer, nearby, same country, one trap for capitals', () => {
  for (const id of MAPS.na.ids) for (let i = 0; i < 20; i++) {
    const names = R.fiveChoices(id, 'names', lists);
    assert.equal(new Set(names.map(c => c.text)).size, 5);
    assert.equal(names.filter(c => c.id === id).length, 1);
    assert.ok(names.every(c => PLACES[c.id].country === PLACES[id].country));
    const caps = R.fiveChoices(id, 'capitals', lists);
    assert.equal(new Set(caps.map(c => c.text)).size, 5, id);
    assert.equal(caps.filter(c => c.trap).length, 1); assert.equal(caps.filter(c => c.id === id && !c.trap).length, 1);
    assert.ok(caps.every(c => PLACES[c.id].country === PLACES[id].country));
  }
});
test('Place It: 3, 2, 1, then nothing after three misses', () => {
  for (const misses of [0, 1, 2]) {
    const g = R.newGame(setup({ mode: 'place' }), lists), id = R.current(g);
    for (let i = 0; i < misses; i++) assert.deepEqual(R.drop(g, other(g)), { kind: 'wrong', left: 2 - i });
    assert.equal(R.drop(g, id).kind, 'right'); assert.equal(g.results[id].points, 3 - misses);
    R.next(g, lists); assert.deepEqual(g.wrong, []); assert.equal(g.at, 1);
  }
  const g = R.newGame(setup({ mode: 'place' }), lists), id = R.current(g);
  R.drop(g, other(g)); R.drop(g, other(g));
  assert.equal(R.drop(g, other(g)).kind, 'missed'); assert.equal(g.results[id].points, 0); assert.equal(g.wrong.length, 3);
  R.next(g, lists); assert.deepEqual(g.wrong, []);
});
test('drops that do not count: water, finished places, places already red', () => {
  const g = R.newGame(setup({ mode: 'place' }), lists), first = R.current(g);
  R.drop(g, first); R.next(g, lists);
  assert.equal(R.drop(g, null).kind, 'nothing'); assert.equal(R.drop(g, first).kind, 'finished');
  const miss = other(g); R.drop(g, miss); assert.equal(R.drop(g, miss).kind, 'repeat');
  assert.equal(g.wrong.length, 1); assert.equal(g.phase, 'ask');
});
test('only finished places and ones already red are spent, so those are the only taps that go nowhere', () => {
  const g = R.newGame(setup({ mode: 'race' }), lists), first = R.current(g);
  assert.ok(MAPS.na.ids.every(id => R.spent(g, id) === null));
  R.drop(g, first); R.next(g, lists); assert.equal(R.spent(g, first), 'finished');
  const miss = other(g); R.drop(g, miss); assert.equal(R.spent(g, miss), 'repeat');
  assert.equal(MAPS.na.ids.filter(id => R.spent(g, id)).length, 2);
  R.drop(g, R.current(g)); R.next(g, lists); assert.equal(R.spent(g, miss), null);
});
test('Race It: no limit on guesses, and misses are the ones that took more than one', () => {
  const g = R.newGame(setup({ mode: 'race', map: 'ca' }), lists), id = R.current(g);
  for (let i = 0; i < 6; i++) assert.equal(R.drop(g, other(g)).kind, 'wrong');
  assert.equal(R.drop(g, id).kind, 'right'); R.next(g, lists);
  while (g.phase !== 'over') { R.drop(g, R.current(g)); R.next(g, lists); }
  assert.deepEqual(R.tally(g).missed, [id]); assert.equal(R.tally(g).firstTry, 12);
});
test('quizzes: with the type question on, both parts must be right', () => {
  for (const mode of ['capital', 'reverse']) {
    const play = reply => { const g = R.newGame(setup({ mode, map: 'na', type: true, by: 'type' }), lists), p = PLACES[R.current(g)]; const text = mode === 'capital' ? p.capital : p.name; return R.answer(g, reply(p, text)); };
    assert.equal(play((p, text) => ({ text, type: p.type })).right, true);
    const half = play((p, text) => ({ text, type: p.type === 'state' ? 'province' : 'state' }));
    assert.deepEqual([half.right, half.blankRight, half.typeRight], [false, true, false]);
    assert.equal(play(p => ({ text: 'nowhere', type: p.type })).right, false);
  }
  assert.equal(R.asksForType(setup({ mode: 'capital', map: 'us', type: true })), false);
});
test('a postal code or an empty box does not use up the guess', () => {
  const g = R.newGame(setup({ mode: 'name', by: 'type', map: 'us' }), lists);
  R.answer(g, { text: R.current(g) }); R.answer(g, { text: '  ' });
  assert.equal(g.phase, 'ask'); assert.deepEqual(g.results, {});
});
test('Match It: lines can be redrawn, each end holds one line, 1 point per right pair', () => {
  const g = R.newGame(setup({ mode: 'match', map: 'ca' }), lists), [a, b, ...rest] = g.ids;
  R.link(g, a, b); R.link(g, b, b); assert.equal(g.links[a], undefined);
  R.link(g, a, a); for (const id of rest) R.link(g, id, id);
  R.link(g, a, b); R.link(g, b, a);
  R.checkMatches(g); const t = R.tally(g);
  assert.equal(t.points, 11); assert.equal(t.outOf, 13); assert.deepEqual([...t.missed].sort(), [a, b].sort());
});
test('best scores are separate for each combination that matters', () => {
  assert.notEqual(R.bestKey(setup({ coach: true })), R.bestKey(setup({ coach: false })));
  assert.equal(R.bestKey(setup({ mode: 'place', by: 'pick' })), R.bestKey(setup({ mode: 'place', by: 'type' })));
  assert.equal(R.bestKey(setup({ map: 'ca', length: 'short' })), R.bestKey(setup({ map: 'ca', length: 'full' })));
  assert.ok(R.beats('race', { ms: 900 }, { ms: 1000 })); assert.ok(!R.beats('place', { points: 5 }, { points: 5 }));
});
