import test from 'node:test';
import assert from 'node:assert/strict';
import { readAnswer } from '../js/answers.js';
import { PLACES } from '../js/places.js';

const ok = (text, id, ask = 'names') => assert.equal(readAnswer(text, id, ask).right, true, `${text} should count for ${id}`);
const no = (text, id, ask = 'names') => assert.equal(readAnswer(text, id, ask).right, false, `${text} should not count for ${id}`);

test('every official name and capital is accepted as written', () => {
  for (const p of Object.values(PLACES)) { ok(p.name, p.id); ok(p.capital, p.id, 'capitals'); }
});
test('case, accents and punctuation do not matter', () => {
  ok('québec', 'QC'); ok('PRINCE EDWARD ISLAND', 'PE'); ok("Hawai'i", 'HI'); ok('newfoundland & labrador', 'NL');
  ok('Québec', 'QC', 'capitals'); ok('st johns', 'NL', 'capitals'); ok('St. Paul', 'MN', 'capitals'); ok('yellow knife', 'NT', 'capitals');
});
test('short forms people use are accepted', () => {
  ok('N Dakota', 'ND'); ok('N. Dakota', 'ND'); ok('S Dakota', 'SD'); ok('N Carolina', 'NC'); ok('W Virginia', 'WV');
  ok('PEI', 'PE'); ok('P.E.I.', 'PE'); ok('BC', 'BC'); ok('B.C.', 'BC'); ok('NWT', 'NT'); ok('Newfoundland', 'NL'); ok('the Yukon', 'YT'); ok('N Mexico', 'NM');
  ok('St Paul', 'MN', 'capitals'); ok('Salt Lake', 'UT', 'capitals');
});
test('small typos are accepted and flagged', () => {
  for (const [t, id] of [['Massachusets', 'MA'], ['Conneticut', 'CT'], ['Saskachewan', 'SK'], ['Mississipi', 'MS'], ['Tennesee', 'TN'], ['Pensylvania', 'PA'], ['Misouri', 'MO'], ['Ohoi', 'OH'], ['Nouth Dakota', 'ND']]) {
    const r = readAnswer(t, id, 'names'); assert.ok(r.right && r.typo, t);
  }
  for (const [t, id] of [['Iqualuit', 'NU'], ['Fredricton', 'NB'], ['Montpellier', 'VT'], ['Tallahasee', 'FL'], ['Winipeg', 'MB'], ['Frankfurt', 'KY'], ['Charlottown', 'PE']]) {
    const r = readAnswer(t, id, 'capitals'); assert.ok(r.right && r.typo, t);
  }
});
test('another place\'s name is never forgiven as a typo', () => {
  no('Virginia', 'WV'); no('West Virginia', 'VA'); no('Kansas', 'AR'); no('Arkansas', 'KS'); no('North Dakota', 'SD'); no('S Carolina', 'NC'); no('Nouth Dakota', 'SD');
  assert.equal(readAnswer('Virginia', 'WV', 'names').other, 'VA');
  no('Columbus', 'SC', 'capitals'); no('Columbia', 'OH', 'capitals');
  assert.equal(readAnswer('Concord', 'VT', 'capitals').other, 'NH');
});
test('half answers are not enough', () => { no('Dakota', 'ND'); no('Carolina', 'NC'); no('Columbia', 'BC'); no('Oklahoma', 'OK', 'capitals'); });
test('trap cities are recognised', () => {
  assert.deepEqual([readAnswer('Burlington', 'VT', 'capitals').other, readAnswer('Burlington', 'VT', 'capitals').trap], ['VT', true]);
  // Charleston is both South Carolina's biggest city and West Virginia's capital.
  ok('Charleston', 'WV', 'capitals'); no('Charleston', 'SC', 'capitals');
  assert.deepEqual([readAnswer('Charleston', 'SC', 'capitals').other, readAnswer('Charleston', 'SC', 'capitals').trap], ['SC', true]);
  assert.equal(readAnswer('Portland', 'OR', 'capitals').other, 'OR');
  assert.equal(readAnswer('Portland', 'ME', 'capitals').other, 'ME');
});
test('postal codes are not answers, and are flagged so they cost nothing', () => {
  for (const c of ['TX', 'on', 'QC']) { const r = readAnswer(c, c.toUpperCase(), 'names'); assert.ok(!r.right && r.code, c); }
});
test('no typo of one name is close enough to be taken for a different one', () => {
  for (const ask of ['names', 'capitals']) for (const a of Object.values(PLACES)) for (const b of Object.values(PLACES)) {
    if (a === b) continue;
    const text = ask === 'names' ? a.name : a.capital;
    assert.equal(readAnswer(text, b.id, ask).right, false, `${text} for ${b.id}`);
  }
});
