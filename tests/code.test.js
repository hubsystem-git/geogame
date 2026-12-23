import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, fromCode, isWhole, toCode } from '../js/code.js';
import { REGIONS } from '../js/lessons.js';
import * as store from '../js/store.js';

const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', LESSONS = ITEMS.filter(i => i.region), SCORES = ITEMS.filter(i => i.key);
const some = list => list[Math.floor(Math.random() * list.length)];
function someProgress(share = Math.random()) {
  const learned = { names: [], capitals: [] }, best = {}, pick = list => list.filter(() => Math.random() < share);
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
const CODE = 'V845-KKV7-0821-HV00-252E', signs = CODE.replaceAll('-', '');

test('everything that can be saved has a place: 22 lessons and 211 scores', () => {
  assert.equal(LESSONS.length, 2 * REGIONS.length); assert.equal(SCORES.length, 211); assert.equal(SCORES.filter(i => i.key.endsWith('/strict')).length, 58);
  assert.equal(new Set(ITEMS.map(i => i.key || i.ask + i.region)).size, 233);
});
test('codes keep their meaning, so a saved one still loads later', () => {
  assert.equal(toCode(SAMPLE), CODE); assert.deepEqual(fromCode(CODE), SAMPLE);
});
test('any progress survives the trip', () => {
  for (let i = 0; i < 3000; i++) { const p = someProgress(), code = toCode(p); assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4})*$/); if (code.length > 4) assert.deepEqual(fromCode(code), p); }
});
test('codes are short', () => {
  const lessons = n => ({ learned: { names: REGIONS.slice(0, n).map(r => r.id), capitals: REGIONS.slice(0, n).map(r => r.id) }, best: {} });
  assert.equal(toCode(lessons(1)).length, 9); assert.equal(toCode(lessons(11)).length, 14);
  const all = f => toCode({ ...lessons(11), best: Object.fromEntries(SCORES.map(i => [i.key, { points: Math.round(i.outOf * f), outOf: i.outOf, ms: 3e5 }])) }).replaceAll('-', '').length;
  assert.ok(all(1) < 160 && all(0.7) < 400 && all(0) < 600, [all(1), all(0.7), all(0)].join());
});
test('times are kept to the tenth of a second that is shown', () => {
  const key = 'race/us/full/names/-/true/-', back = fromCode(toCode({ learned: { names: [], capitals: [] }, best: { [key]: { points: 50, outOf: 50, ms: 83456.7 } } }));
  assert.equal(back.best[key].ms, 83400);
});
test('however it is typed: small letters, spaces, no dashes, look-alike letters, or a whole link', () => {
  const alike = signs.replaceAll('0', 'O').replaceAll('1', 'l').replaceAll('V', 'u');
  for (const typed of [CODE.toLowerCase(), signs, CODE.replaceAll('-', ' '), `  ${CODE}\n`, CODE.replaceAll('-', '\u2013'), alike, alike.replaceAll('l', 'I'),
    `https://example.com/geogame/#${signs}`, `Canada & US Map Game https://example.com/#${signs} Sent from my iPad`, `#${CODE}`]) assert.deepEqual(fromCode(typed), SAMPLE, typed);
});
test('one slip is put right, wherever it is', () => {
  const cut = (i, middle, skip = 1) => fromCode(signs.slice(0, i) + middle + signs.slice(i + skip));
  for (let i = 0; i < signs.length; i++) {
    for (const v of SIGNS) if (v !== signs[i]) assert.deepEqual(cut(i, v), { ...SAMPLE, fixed: true }, `${v} at ${i}`);
    assert.deepEqual(cut(i, ''), { ...SAMPLE, fixed: true }, `missing ${i}`);
    assert.deepEqual(cut(i, some(SIGNS), 0), { ...SAMPLE, fixed: true }, `extra at ${i}`);
    if (signs[i + 1] && signs[i] !== signs[i + 1]) assert.deepEqual(cut(i, signs[i + 1] + signs[i], 2), { ...SAMPLE, fixed: true }, `swap at ${i}`);
  }
  for (let n = 0; n < 40; n++) { const p = someProgress(), code = toCode(p).replaceAll('-', ''), i = Math.floor(Math.random() * code.length), v = some(SIGNS.replace(code[i], '')); if (code.length > 4) assert.deepEqual(fromCode(code.slice(0, i) + v + code.slice(i + 1)), { ...p, fixed: true }); }
});
test('more than one slip is never turned into something else', () => {
  let wrong = 0;
  for (let n = 0; n < 400; n++) {
    const p = someProgress(0.1), code = [...toCode(p).replaceAll('-', '')], changed = [...code];
    for (let k = 0; k < 2 + n % 3; k++) changed[Math.floor(Math.random() * code.length)] = some(SIGNS);
    const found = fromCode(changed.join(''));
    if (!found.problem) { delete found.fixed; try { assert.deepEqual(found, p); } catch { wrong++; } }
  }
  assert.ok(wrong <= 1, `${wrong} of 400`); // about 1 in 10,000 is expected
});
test('a code that is cut off, or not a code, is turned down', () => {
  for (let i = 1; i < signs.length; i++) { if (i < signs.length - 1) assert.equal(fromCode(signs.slice(0, i)).problem, 'mistake', `cut at ${i}`); assert.ok(!isWhole(signs.slice(0, i))); }
  assert.ok(isWhole(CODE)); assert.ok(isWhole(signs.toLowerCase())); assert.ok(!isWhole(''));
  for (const text of ['', '  - ', '#', 'https://example.com/#']) assert.equal(fromCode(text).problem, 'empty', text);
  for (const text of ['hello there', '1', 'https://example.com/geogame/', '1175-102E-CE7B-3810-219D-8000-DECD', 'maple syrup, eh? '.repeat(200)]) assert.equal(fromCode(text).problem, 'mistake', text);
});
test('loading adds lessons and keeps the better score, both ways round', () => {
  store.deleteProgress();
  assert.deepEqual(store.addProgress(SAMPLE, { onlyLook: true }), { lessons: 4, scores: 6, kept: 0 });
  assert.deepEqual(store.progress(), { learned: { names: [], capitals: [] }, best: {}, game: false }, 'only looking adds nothing');
  assert.deepEqual(store.addProgress(SAMPLE), { lessons: 4, scores: 6, kept: 0 });
  assert.deepEqual(store.addProgress(SAMPLE), { lessons: 0, scores: 0, kept: 6 });
  const other = { learned: { names: ['west', 'pacific'], capitals: [] }, best: { 'place/na/short/names/-/true/-': { points: 30, outOf: 45, ms: 0 }, 'race/ca/-/names/-/true/-': { points: 13, outOf: 13, ms: 39900 }, 'match/ca/-/-/-/-/-': { points: 9, outOf: 13, ms: 0 } } };
  assert.deepEqual(store.addProgress(other, { onlyLook: true }), { lessons: 1, scores: 2, kept: 1 });
  assert.deepEqual(store.addProgress(other), { lessons: 1, scores: 2, kept: 1 });
  const now = store.progress();
  assert.deepEqual(now.learned, { names: ['west', 'north', 'new-england', 'pacific'], capitals: ['west'] });
  assert.equal(now.best['place/na/short/names/-/true/-'].points, 39); assert.equal(now.best['race/ca/-/names/-/true/-'].ms, 39900); assert.equal(Object.keys(now.best).length, 7);
  store.deleteProgress(); assert.deepEqual(store.progress(), { learned: { names: [], capitals: [] }, best: {}, game: false });
});
