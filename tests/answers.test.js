import test from 'node:test';
import assert from 'node:assert/strict';
import { findAnswer, readAnswer, wholeAnswer } from '../js/answers.js';
import { PLACES } from '../js/places.js';
import { CLUES, cluesFor } from '../js/clues.js';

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
// ---------- strict spelling ----------
const strictly = (text, id, ask = 'names') => { const r = readAnswer(text, id, ask, true); return r.right ? 'right' : r.short ? 'short' : r.misspelled ? 'misspelled' : r.code ? 'code' : r.empty ? 'empty' : 'wrong'; };
test('strict: every name and capital is right as written, in capitals, or in small letters', () => {
  for (const p of Object.values(PLACES)) for (const how of [t => t, t => t.toUpperCase(), t => t.toLowerCase(), t => ` ${t} `, t => t.replaceAll("'", '\u2019')]) { assert.equal(strictly(how(p.name), p.id), 'right', how(p.name)); assert.equal(strictly(how(p.capital), p.id, 'capitals'), 'right', how(p.capital)); }
});
test('strict: accents and punctuation still do not matter, and some names have two right spellings', () => {
  for (const [t, id] of [['Qu\u00e9bec', 'QC'], ["Hawai'i", 'HI'], ['Newfoundland & Labrador', 'NL'], ['the Yukon', 'YT'], ['Yukon Territory', 'YT'], ['the northwest territories', 'NT'], ['Washington State', 'WA']]) assert.equal(strictly(t, id), 'right', t);
  for (const [t, id] of [['St Johns', 'NL'], ["St. John\u2019s", 'NL'], ["Saint John's", 'NL'], ['St. Paul', 'MN'], ['Saint Paul', 'MN'], ['Qu\u00e9bec', 'QC'], ['Quebec City', 'QC']]) assert.equal(strictly(t, id, 'capitals'), 'right', t);
});
test('strict: one wrong, missing, extra or swapped letter in any name is a misspelling', () => {
  for (const ask of ['names', 'capitals']) for (const p of Object.values(PLACES)) {
    const full = ask === 'names' ? p.name : p.capital, letters = [...full].flatMap((c, i) => (/[a-z]/i.test(c) ? [i] : [])), i = letters[Math.floor(letters.length / 2)];
    for (const typo of [full.slice(0, i) + 'q' + full.slice(i + 1), full.slice(0, i) + full.slice(i + 1), full.slice(0, i) + full[i] + full.slice(i), full.slice(0, i) + (full[i + 1] || '') + full[i] + full.slice(i + 2)])
      if (typo !== full) assert.notEqual(strictly(typo, p.id, ask), 'right', typo);
  }
  for (const [t, id] of [['Saskachewan', 'SK'], ['Massachusets', 'MA'], ['Misouri', 'MO'], ['Northwest Territory', 'NT'], ['NorthDakota', 'ND'], ['New foundland and Labrador', 'NL']]) assert.equal(strictly(t, id), 'misspelled', t);
  for (const [t, id] of [['Montpellier', 'VT'], ['Yellow Knife', 'NT'], ['St John', 'NL'], ['Fredricton', 'NB']]) assert.equal(strictly(t, id, 'capitals'), 'misspelled', t);
});
test('strict: short forms are sent back to be typed in full, and other places are still wrong', () => {
  for (const [t, id] of [['PEI', 'PE'], ['bc', 'BC'], ['N Dakota', 'ND'], ['W. Virginia', 'WV'], ['Newfoundland', 'NL'], ['NWT', 'NT']]) assert.equal(strictly(t, id), 'short', t);
  assert.equal(strictly('Salt Lake', 'UT', 'capitals'), 'short'); assert.equal(strictly('TX', 'TX'), 'code'); assert.equal(strictly(' ', 'TX'), 'empty');
  for (const [t, id] of [['Virginia', 'WV'], ['N Dakota', 'SD'], ['Kansas', 'AR'], ['Washington DC', 'WA'], ['Narnia', 'NY']]) assert.equal(strictly(t, id), 'wrong', t);
  assert.equal(readAnswer('Virginia', 'WV', 'names', true).other, 'VA'); assert.deepEqual([readAnswer('Burlington', 'VT', 'capitals', true).other, readAnswer('Burlington', 'VT', 'capitals', true).trap], ['VT', true]);
  assert.equal(strictly('Charleston', 'WV', 'capitals'), 'right'); assert.equal(readAnswer('Charleston', 'SC', 'capitals', true).trap, true);
});
test('strict: List It takes whole names only, and can tell a near miss from a wrong one', () => {
  for (const p of Object.values(PLACES)) { assert.deepEqual(findAnswer(p.name, 'names', true), { id: p.id, typo: false }); assert.deepEqual(findAnswer(p.capital, 'capitals', true), { id: p.id, typo: false }); assert.equal(wholeAnswer(p.name.toLowerCase(), 'names', true).id, p.id); assert.equal(wholeAnswer(p.capital, 'capitals', true).id, p.id); }
  for (const t of ['PEI', 'bc', 'N Dakota', 'Newfoundland', 'NorthDakota', 'Saskachewan']) assert.equal(wholeAnswer(t, 'names', true), null, t);
  assert.deepEqual(findAnswer('PEI', 'names', true), { id: 'PE', typo: false, short: true }); assert.deepEqual(findAnswer('NorthDakota', 'names', true), { id: 'ND', typo: true }); assert.deepEqual(findAnswer('Montanna', 'names', true), { id: 'MT', typo: true });
  assert.deepEqual(findAnswer('Boston', 'names', true), { city: 'Boston' }); assert.deepEqual(findAnswer('Vermont', 'capitals', true), { place: 'VT' }); assert.deepEqual(findAnswer('Narnia', 'names', true), {}); assert.ok(findAnswer('Washington DC', 'names', true).outside);
});

test('List It works out which place is meant', () => {
  for (const p of Object.values(PLACES)) { assert.deepEqual(findAnswer(p.name, 'names'), { id: p.id, typo: false }); assert.deepEqual(findAnswer(p.capital, 'capitals'), { id: p.id, typo: false }); }
  for (const [t, id] of [['N Dakota', 'ND'], ['pei', 'PE'], ['Newfoundland', 'NL'], ['the yukon', 'YT'], ['Québec', 'QC']]) assert.deepEqual(findAnswer(t, 'names'), { id, typo: false }, t);
  for (const [t, id] of [['Montanna', 'MT'], ['Virgina', 'VA'], ['west virgina', 'WV'], ['Misissippi', 'MS'], ['Utha', 'UT'], ['Arkansa', 'AR'], ['Kansa', 'KS']]) assert.deepEqual(findAnswer(t, 'names'), { id, typo: true }, t);
});
test('List It says why something is not on the list', () => {
  assert.deepEqual(findAnswer('  ', 'names'), { empty: true }); assert.deepEqual(findAnswer('TX', 'names'), { code: true }); assert.deepEqual(findAnswer('Dakota', 'names'), {}); assert.deepEqual(findAnswer('Narnia', 'names'), {});
  assert.deepEqual(findAnswer('Boston', 'names'), { city: 'Boston' }); assert.deepEqual(findAnswer('Oklahoma City', 'names'), { city: 'Oklahoma City' }); assert.deepEqual(findAnswer('Chicago', 'capitals'), { city: 'Chicago' });
  assert.deepEqual(findAnswer('Vermont', 'capitals'), { place: 'VT' }); assert.deepEqual(findAnswer('Oklahoma', 'capitals'), { place: 'OK' });
  for (const t of ['Washington DC', 'Washington, D.C.', 'District of Columbia', 'Puerto Rico', 'Guam']) assert.ok(findAnswer(t, 'names').outside, t);
  no('Washington DC', 'WA');
});
test('a whole name counts as soon as it is typed, but not one that might still get longer', () => {
  for (const p of Object.values(PLACES)) { assert.equal(wholeAnswer(p.name, 'names').id, p.id); assert.equal(wholeAnswer(p.capital, 'capitals').id, p.id); }
  // Typing any name letter by letter never adds a different one on the way.
  for (const ask of ['names', 'capitals']) for (const p of Object.values(PLACES)) { const text = ask === 'names' ? p.name : p.capital; for (let i = 1; i < text.length; i++) assert.ok([undefined, p.id].includes(wholeAnswer(text.slice(0, i), ask)?.id), `${text.slice(0, i)} on the way to ${text}`); }
  assert.equal(wholeAnswer('Newfoundland', 'names'), null); assert.equal(wholeAnswer('Jefferson', 'capitals'), null); assert.equal(wholeAnswer('Quebec', 'capitals'), null);
  assert.equal(wholeAnswer('bc', 'names').id, 'BC'); assert.equal(wholeAnswer('N Dakota', 'names').id, 'ND');
  assert.deepEqual(Object.values(PLACES).filter(p => wholeAnswer(p.name, 'names').wait).map(p => p.id), ['WA']); assert.equal(wholeAnswer('Washington DC', 'names'), null);
});
test('clues never give away a name, and end with the answer', () => {
  for (const p of Object.values(PLACES)) {
    for (const q of Object.values(PLACES)) assert.ok(!new RegExp(`\\b${q.name}\\b`, 'i').test(CLUES[p.id]), `${p.name}'s clue mentions ${q.name}`);
    const names = cluesFor(p.id, 'names'), capitals = cluesFor(p.id, 'capitals');
    assert.ok(names.at(-1).includes(p.name) && names.slice(0, -1).every(c => !new RegExp(`\\b${p.name}\\b`).test(c)), p.name); assert.ok(capitals.at(-1).includes(p.capital) && capitals.slice(0, -1).every(c => !c.includes(p.capital) || p.capital.startsWith(p.name)), p.capital);
    assert.ok([...names, ...capitals].every(c => /[.!?]$/.test(c) && c.length < 175));
  }
});
