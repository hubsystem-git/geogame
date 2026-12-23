// Progress as a short code, to copy from one device to another: finished lessons and best scores, in hexadecimal.
//
// A code is a version digit, then the progress packed into bits, then four digits that catch typing mistakes.
// Everything that can be saved has a fixed place in ITEMS, so only what's there needs writing down:
// how far along the list the next one is, followed by its score. Small numbers take fewer bits.
import { GUESSES, bestKey, gameSize } from './rules.js';
import { REGIONS } from './lessons.js';

const VERSION = '1';

// Old codes depend on this order. To add something, put it at the end.
export const ITEMS = [];
for (const ask of ['names', 'capitals']) for (const r of REGIONS) ITEMS.push({ ask, region: r.id });
const seen = new Set();
for (const coach of [true, false]) for (const type of [false, true]) for (const by of ['pick', 'type'])
  for (const mode of ['place', 'race', 'name', 'match', 'capital', 'reverse']) for (const ask of ['names', 'capitals'])
    for (const map of ['ca', 'us', 'na']) for (const length of ['short', 'full']) {
      const s = { mode, map, length, ask, by, coach, type }, key = bestKey(s);
      if (!seen.has(key)) { seen.add(key); ITEMS.push({ key, timed: mode === 'race', outOf: gameSize(s) * (mode === 'place' ? GUESSES : 1) }); }
    }

// ---------- bits ----------
const fixed = (n, size) => n.toString(2).padStart(size, '0');
// Any whole number from 0 up. 0 takes one bit, 1 and 2 take three, 3 to 6 take five, and so on.
const number = n => { const b = (n + 1).toString(2); return '0'.repeat(b.length - 1) + b; };
function reader(bits) {
  let at = 0;
  const fixed = size => { if (at + size > bits.length) throw new Error('too short'); at += size; return parseInt(bits.slice(at - size, at), 2); };
  return { fixed, number() { let zeros = 0; while (!fixed(1)) zeros++; return (zeros ? (1 << zeros) + fixed(zeros) : 1) - 1; }, rest: () => bits.slice(at) };
}
function checksum(digits) { // CRC-16
  let c = 0xffff;
  for (const d of digits) { c ^= parseInt(d, 16) << 12; for (let i = 0; i < 4; i++) c = ((c << 1) ^ (c & 0x8000 ? 0x1021 : 0)) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

// ---------- progress to code and back ----------

// learned: { names: [region ids], capitals: [region ids] }. best: { settings key: { points, outOf, ms } }.
export function toCode({ learned, best }) {
  const has = i => (i.region ? learned[i.ask].includes(i.region) : best[i.key]), kept = ITEMS.filter(has);
  let bits = number(kept.length), last = -1;
  for (const item of kept) {
    const at = ITEMS.indexOf(item);
    bits += number(at - last - 1); last = at;
    if (item.region) continue;
    const b = best[item.key];
    // Times are kept to a tenth of a second, as they're shown. Points are counted down from a perfect score.
    if (item.timed) { const tenths = Math.floor(b.ms / 100); bits += number(tenths >> 10) + fixed(tenths & 1023, 10); } else bits += number(Math.max(0, item.outOf - b.points));
  }
  let digits = VERSION;
  for (let i = 0; i < bits.length; i += 4) digits += parseInt(bits.slice(i, i + 4).padEnd(4, '0'), 2).toString(16).toUpperCase();
  while (digits.length % 4) digits += '0'; // whole groups of four are easier to check by eye
  return (digits + checksum(digits)).match(/.{1,4}/g).join('-');
}

// Returns the progress in a code, or { problem } if it can't be read: 'empty', 'letters', 'mistake' or 'newer'.
export function fromCode(text) {
  const digits = text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!digits) return { problem: 'empty' };
  if (/[G-Z]/.test(digits)) return { problem: 'letters' };
  const body = digits.slice(0, -4);
  if (body.length < 2 || checksum(body) !== digits.slice(-4)) return { problem: 'mistake' };
  if (body[0] !== VERSION) return { problem: 'newer' };
  try {
    const read = reader([...body.slice(1)].map(d => fixed(parseInt(d, 16), 4)).join('')), learned = { names: [], capitals: [] }, best = {};
    let at = -1;
    for (let left = read.number(); left > 0; left--) {
      at += read.number() + 1;
      const item = ITEMS[at];
      if (!item) return { problem: 'mistake' };
      if (item.region) learned[item.ask].push(item.region);
      else if (item.timed) { const high = read.number(); best[item.key] = { points: item.outOf, outOf: item.outOf, ms: (high * 1024 + read.fixed(10)) * 100 }; }
      else { const points = item.outOf - read.number(); if (points < 0) return { problem: 'mistake' }; best[item.key] = { points, outOf: item.outOf, ms: 0 }; }
    }
    return read.rest().includes('1') ? { problem: 'mistake' } : { learned, best };
  } catch { return { problem: 'mistake' }; }
}
