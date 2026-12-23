// Progress as a short code, to take from one device to another: finished lessons and best scores.
//
// Everything that can be saved has a fixed place in ITEMS, so only what's there needs writing down: how far along
// the list the next one is, then its score. Small numbers take fewer bits. The bits are written five at a time with
// the 32 signs below, and four more signs at the end catch typing mistakes and put a single one right.
import { GUESSES, bestKey, gameSize } from './rules.js';
import { REGIONS } from './lessons.js';

const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U, which are easy to mistake for others

// Lessons first, in the order they're taught, then scores, with the settings people change least varying last.
// That keeps the gaps small and the codes short. Codes depend on this order, so anything new goes at the end.
export const ITEMS = REGIONS.flatMap(r => [{ ask: 'names', region: r.id }, { ask: 'capitals', region: r.id }]);
const seen = new Set();
for (const coach of [true, false]) for (const type of [false, true]) for (const strict of [false, true]) for (const by of ['pick', 'type'])
  for (const mode of ['place', 'race', 'name', 'list', 'match', 'capital', 'reverse']) for (const ask of ['names', 'capitals'])
    for (const map of ['ca', 'us', 'na']) for (const length of ['short', 'full']) {
      const s = { mode, map, length, ask, by, strict, coach, type }, key = bestKey(s);
      if (!seen.has(key)) { seen.add(key); ITEMS.push({ key, timed: mode === 'race', outOf: gameSize(s) * (mode === 'place' ? GUESSES : 1) }); }
    }

// ---------- bits ----------
const fixed = (n, size) => n.toString(2).padStart(size, '0');
// Any whole number from 0 up. 0 takes one bit, 1 and 2 take three, 3 to 6 take five, and so on.
const number = n => { const b = (n + 1).toString(2); return '0'.repeat(b.length - 1) + b; };
function reader(bits) {
  let at = 0;
  const fixed = size => { const b = bits.slice(at, at + size); if (b.length < size) throw new Error('cut off'); at += size; return parseInt(b, 2); };
  // null when only the zeros that fill up the last signs are left.
  return { fixed, number() { const one = bits.indexOf('1', at), zeros = one - at; if (one < 0) return null; at = one; return fixed(zeros + 1) - 1; } };
}

// The last four signs are what's left after dividing by a 20-bit number, picked by trying thousands: any one wrong
// sign leaves a mark that no other leaves, in codes up to 600 long (with everything finished, they're about 370).
// Two wrong ones look like something else about once in 10,000 times.
function check(signs) {
  let c = 0xb5297;
  for (const v of signs) { c ^= v << 15; for (let i = 0; i < 5; i++) c = ((c << 1) ^ (c & 0x80000 ? 0x0855b : 0)) & 0xfffff; }
  return [c >> 15, (c >> 10) & 31, (c >> 5) & 31, c & 31];
}

// ---------- progress to code and back ----------

// learned: { names: [region ids], capitals: [region ids] }. best: { settings key: { points, outOf, ms } }.
export function toCode({ learned, best }) {
  let bits = '', last = -1;
  ITEMS.forEach(({ ask, region, key, timed, outOf }, at) => {
    const b = best[key];
    if (region ? !learned[ask].includes(region) : !b) return;
    bits += number(at - last - 1); last = at;
    // Times are kept to a tenth of a second, as they're shown. Points are counted down from a perfect score.
    if (timed) { const tenths = Math.floor(b.ms / 100); bits += number(tenths >> 10) + fixed(tenths & 1023, 10); } else if (key) bits += number(Math.max(0, outOf - b.points));
  });
  const signs = (bits.match(/.{1,5}/g) || []).map(five => parseInt(five.padEnd(5, '0'), 2));
  while (signs.length % 4) signs.push(0); // whole groups of four are easier to follow
  return [...signs, ...check(signs)].map(v => SIGNS[v]).join('').match(/.{4}/g).join('-');
}

function read(signs) {
  const body = signs.slice(0, -4), learned = { names: [], capitals: [] }, best = {};
  if (signs.length < 8 || signs.length % 4 || !check(body).every((v, i) => v === signs[body.length + i])) return null;
  const next = reader(body.map(v => fixed(v, 5)).join(''));
  try {
    for (let at = -1, gap; (gap = next.number()) !== null;) {
      const item = ITEMS[at += gap + 1];
      if (!item) return null;
      if (item.region) { learned[item.ask].push(item.region); continue; }
      const n = next.number(), { key, outOf } = item;
      if (n === null || (!item.timed && n > outOf)) return null;
      best[key] = item.timed ? { points: outOf, outOf, ms: (n * 1024 + next.fixed(10)) * 100 } : { points: outOf - n, outOf, ms: 0 };
    }
  } catch { return null; }
  return { learned, best };
}
// Every code that's one slip away: a wrong sign, two swapped, one missing or one too many.
function* near(signs) {
  for (let i = 0; i <= signs.length; i++) {
    const before = signs.slice(0, i), after = signs.slice(i + 1), rest = signs.slice(i);
    for (let v = 0; v < 32; v++) { yield [...before, v, ...rest]; if (i < signs.length) yield [...before, v, ...after]; }
    if (i < signs.length) yield [...before, ...after];
    if (i + 1 < signs.length) yield [...before, rest[1], rest[0], ...rest.slice(2)];
  }
}

// The signs in a code, or in a link that ends in one. Capitals, spaces and dashes don't matter.
function signsIn(text) {
  const link = text.match(/#(\S*)/), plain = (link ? link[1] : text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  return [...plain].map(c => SIGNS.indexOf(c));
}
// Whether a code is complete, with no mistakes. It's quick, so it can be asked after every letter typed.
export const isWhole = text => !!read(signsIn(text));
// Returns the progress in a code, with `fixed` if a slip was put right, or { problem }: 'empty' or 'mistake'.
export function fromCode(text) {
  const signs = signsIn(text), found = read(signs);
  if (!signs.length) return { problem: 'empty' };
  if (found) return found;
  const fixes = new Map();
  if (signs.length > 6 && signs.length < 600) for (const tried of near(signs)) { const p = read(tried); if (p) fixes.set(tried.join(), p); }
  return fixes.size === 1 ? { ...[...fixes.values()][0], fixed: true } : { problem: 'mistake' };
}
