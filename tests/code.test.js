import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, fromCode, toCode } from '../js/code.js';
import { REGIONS } from '../js/lessons.js';
import * as store from '../js/store.js';

const LESSONS = ITEMS.filter(i => i.region), SCORES = ITEMS.filter(i => i.key);
const pick = list => list.filter(() => Math.random() < share); let share = 0.5;
function someProgress() {
  share = Math.random();
  const learned = { names: [], capitals: [] }, best = {};
  for (const i of pick(LESSONS)) learned[i.ask].push(i.region);
  for (const i of pick(SCORES)) best[i.key] = i.timed ? { points: i.outOf, outOf: i.outOf, ms: Math.floor(Math.random() ** 3 * 4e6) * 100 } : { points: Math.floor(Math.random() * (i.outOf + 1)), outOf: i.outOf, ms: 0 };
  return { learned, best };
}
const SAMPLE = {
  learned: { names: ['west', 'north', 'new-england'], capitals: ['west'] },
  best: {
    'place/na/short/names/-/true/-': { points: 39, outOf: 45, ms: 0 }, 'place/ca/-/names/-/true/-': { points: 39, outOf: 39, ms: 0 },
    'race/ca/-/names/-/true/-': { points: 13, outOf: 13, ms: 41200 }, 'name/us/short/capitals/pick/true/-': { points: 12, outOf: 15, ms: 0 },
    'match/na/-/-/-/-/-': { points: 13, outOf: 15, ms: 0 }, 'capital/ca/-/-/pick/true/false': { points: 11, outOf: 13, ms: 0 },
  },
};
const CODE = '1175-102E-CE7B-3810-219D-8000-DECD';

test('everything that can be saved has a place: 22 lessons and 147 scores', () => {
  assert.equal(LESSONS.length, 2 * REGIONS.length); assert.equal(SCORES.length, 147);
  assert.equal(new Set(ITEMS.map(i => i.key || i.ask + i.region)).size, 169);
});
test('a code made by the first version still loads, and still comes out the same', () => {
  assert.deepEqual(fromCode(CODE), SAMPLE); assert.equal(toCode(SAMPLE), CODE);
});
test('any progress survives the trip', () => {
  for (let i = 0; i < 3000; i++) { const p = someProgress(), code = toCode(p); assert.match(code, /^1[0-9A-F]{3}(-[0-9A-F]{4})+$/); assert.deepEqual(fromCode(code), p); }
});
test('times are kept to the tenth of a second that is shown', () => {
  const key = 'race/us/full/names/-/true/-', back = fromCode(toCode({ learned: { names: [], capitals: [] }, best: { [key]: { points: 50, outOf: 50, ms: 83456.7 } } }));
  assert.equal(back.best[key].ms, 83400);
});
test('however it is typed: small letters, spaces, no dashes, O for zero, I or L for one', () => {
  for (const typed of [CODE.toLowerCase(), CODE.replaceAll('-', ''), CODE.replaceAll('-', ' '), `  ${CODE}\n`, CODE.replaceAll('-', '\u2013'), CODE.replaceAll('0', 'O').replaceAll('1', 'l'), CODE.replaceAll('0', 'o').replaceAll('1', 'I')]) assert.deepEqual(fromCode(typed), SAMPLE, typed);
});
test('every single wrong character is caught, and so are swaps, gaps and cut-off codes', () => {
  const digits = CODE.replaceAll('-', '');
  for (let i = 0; i < digits.length; i++) {
    for (const d of '0123456789ABCDEF') if (d !== digits[i]) assert.ok(fromCode(digits.slice(0, i) + d + digits.slice(i + 1)).problem, `${d} at ${i}`);
    assert.ok(fromCode(digits.slice(0, i) + digits.slice(i + 1)).problem, `missing ${i}`);
    if (i) assert.ok(fromCode(digits.slice(0, i)).problem, `cut at ${i}`);
    if (digits[i + 1] && digits[i] !== digits[i + 1]) assert.ok(fromCode(digits.slice(0, i) + digits[i + 1] + digits[i] + digits.slice(i + 2)).problem, `swap at ${i}`);
  }
});
test('it says what is wrong', () => {
  assert.equal(fromCode('  - ').problem, 'empty'); assert.equal(fromCode('hello there').problem, 'letters'); assert.equal(fromCode('1').problem, 'mistake');
  assert.equal(fromCode(CODE.slice(0, -1) + '0').problem, 'mistake');
  for (let i = 0; i < 20000; i++) { const junk = Array.from({ length: 1 + Math.floor(Math.random() * 40) }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join(''); fromCode(junk); } // never throws
});
test('loading adds lessons and keeps the better score, both ways round', () => {
  store.deleteProgress();
  assert.deepEqual(store.addProgress(SAMPLE), { lessons: 4, scores: 6, kept: 0 });
  assert.deepEqual(store.addProgress(SAMPLE), { lessons: 0, scores: 0, kept: 6 });
  const other = { learned: { names: ['west', 'pacific'], capitals: [] }, best: { 'place/na/short/names/-/true/-': { points: 30, outOf: 45, ms: 0 }, 'race/ca/-/names/-/true/-': { points: 13, outOf: 13, ms: 39900 }, 'match/ca/-/-/-/-/-': { points: 9, outOf: 13, ms: 0 } } };
  assert.deepEqual(store.addProgress(other), { lessons: 1, scores: 2, kept: 1 });
  const now = store.progress();
  assert.deepEqual(now.learned, { names: ['west', 'north', 'new-england', 'pacific'], capitals: ['west'] });
  assert.equal(now.best['place/na/short/names/-/true/-'].points, 39); assert.equal(now.best['race/ca/-/names/-/true/-'].ms, 39900); assert.equal(Object.keys(now.best).length, 7);
  store.deleteProgress(); assert.deepEqual(store.progress(), { learned: { names: [], capitals: [] }, best: {}, game: false });
});
