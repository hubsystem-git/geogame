// Reads typed answers. Case, accents and punctuation never matter. Forgiving spelling also takes short forms and small typos,
// and strict spelling wants the whole name with every letter right.
import { PLACES } from './places.js';

const NAME_FORMS = {
  BC: ['bc'],
  PE: ['pei', 'pe island', 'prince edward'],
  NL: ['newfoundland', 'nfld', 'newfoundland labrador'],
  NT: ['nwt', 'nw territories', 'nw territory'],
  YT: ['yukon territory'],
  SK: ['sask'],
  CA: ['cali'],
  MA: ['mass'],
  NY: ['new york state'],
  WA: ['washington state'],
};
const CAPITAL_FORMS = {
  QC: ['quebec', 'ville de quebec'],
  UT: ['salt lake', 'slc'],
  OK: ['okc'],
  NV: ['carson'],
  MO: ['jefferson', 'jeff city'],
};
// Whole names that can be written another way, which even strict spelling takes. "St" and "Saint" are handled below.
const WHOLE = { names: { YT: ['yukon territory'], NY: ['new york state'], WA: ['washington state'] }, capitals: { QC: ['quebec'] } };
// "N Dakota", "W Virginia", "N Mexico", "St Paul"
const SHORT_WORDS = { north: ['n', 'no', 'nth'], south: ['s', 'so', 'sth'], west: ['w'], new: ['n'], nova: ['n'], saint: ['st'], st: ['saint'] };

// Lower-case letters only, so "Québec", "P.E.I." and "yellow knife" all compare cleanly.
export const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/['’`.]/g, '').replace(/[^a-z]+/g, ' ').trim();
const words = text => plain(text).replace(/^the /, ''), squash = text => words(text).replace(/ /g, '');

function forms(name, extra = []) {
  const [first, ...rest] = plain(name).split(' ');
  const swapped = (SHORT_WORDS[first] || []).map(w => [w, ...rest].join(' '));
  return [...new Set([name, ...swapped, ...extra].map(squash))];
}
// The spellings that strict spelling takes, with spaces in the right places.
const spellings = (name, extra = []) => [name, ...extra].map(words).flatMap(n => [n, n.replace(/^st /, 'saint '), n.replace(/^saint /, 'st ')]);

// Well known, but not on any list here.
const OUTSIDE = { washingtondc: 'Washington, DC', dc: 'Washington, DC', districtofcolumbia: 'Washington, DC', puertorico: 'Puerto Rico', guam: 'Guam', virginislands: 'The Virgin Islands', usvirginislands: 'The Virgin Islands', americansamoa: 'American Samoa' };

const tables = {
  names: Object.values(PLACES).map(p => ({ id: p.id, forms: forms(p.name, NAME_FORMS[p.id]), exact: spellings(p.name, WHOLE.names[p.id]) })),
  capitals: [
    ...Object.values(PLACES).map(p => ({ id: p.id, forms: forms(p.capital, CAPITAL_FORMS[p.id]), exact: spellings(p.capital, WHOLE.capitals[p.id]) })),
    ...Object.values(PLACES).map(p => ({ id: p.id, trap: true, forms: forms(p.trap), exact: spellings(p.trap) })),
  ],
};

// Letters added, dropped, changed or swapped to get from one word to the other.
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const same = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + same);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const allowance = word => (word.length <= 3 ? 0 : word.length <= 6 ? 1 : word.length <= 10 ? 2 : 3);

// How close the typed text is to an entry; Infinity when it's more than a small typo away.
function closeness(typed, entry) {
  let best = Infinity;
  for (const f of entry.forms) {
    const d = distance(typed, f);
    if (d <= allowance(f) && d < best) best = d;
  }
  return best;
}

// ask: 'names' or 'capitals'.
// Returns { right, typo, code, other, trap }: `other` is the place the answer really belongs to.
// Strict spelling can also return { short }, for a short form of the right answer, or { misspelled }, for a typo in it.
export function readAnswer(text, target, ask, strict = false) {
  const typed = squash(text), spelled = words(text);
  const none = { right: false, typo: false, code: false, other: null, trap: false };
  if (!typed) return { ...none, empty: true };
  if (OUTSIDE[typed]) return none;
  const table = tables[ask];
  const mine = table.find(e => e.id === target && !e.trap);
  if (strict) {
    if (mine.exact.includes(spelled)) return { ...none, right: true };
    const theirs = table.find(e => e !== mine && e.exact.includes(spelled) && e.id === target) || table.find(e => e !== mine && e.exact.includes(spelled));
    if (theirs) return { ...none, other: theirs.id, trap: !!theirs.trap };
    // "Yellow Knife" has every letter right, but it isn't spelled that way.
    if (mine.forms.includes(typed)) return typed === mine.forms[0] ? { ...none, misspelled: true } : { ...none, short: true };
  } else if (mine.forms.includes(typed)) return { ...none, right: true };
  const exact = table.filter(e => e.forms.includes(typed));
  if (exact.length) {
    const hit = exact.find(e => e.id === target) || exact[0];
    return { ...none, other: hit.id, trap: !!hit.trap };
  }
  // A bare postal code isn't an answer, but it isn't worth losing the question over either.
  if (/^[a-z]{2}$/i.test(text.trim()) && PLACES[text.trim().toUpperCase()]) return { ...none, code: true };
  const own = closeness(typed, mine);
  let rival = null, rivalGap = Infinity;
  for (const e of table) {
    if (e === mine) continue;
    const gap = closeness(typed, e);
    if (gap < rivalGap || (gap === rivalGap && gap < Infinity && e.id === target)) { rivalGap = gap; rival = e; }
  }
  // On a tie ("Nouth Dakota"), the first letter decides.
  const tieGoesToMine = own === rivalGap && mine.forms.some(f => f[0] === typed[0]);
  if (own < Infinity && (own < rivalGap || tieGoesToMine)) return strict ? { ...none, misspelled: true } : { ...none, right: true, typo: true };
  return rivalGap < Infinity ? { ...none, other: rival.id, trap: !!rival.trap } : none;
}

// List It: works out which place a typed name or capital means, out of all 63.
// Returns { id, typo }, or why it isn't one: { empty }, { code }, { outside: name }, { city: name } or { place: id }, or {} when nothing is close.
// Strict spelling also marks a short form with { id, short }. Neither that nor a typo is good enough then.
export function findAnswer(text, ask, strict = false) {
  const typed = squash(text), spelled = words(text), wanted = tables[ask].filter(e => !e.trap);
  if (!typed) return { empty: true };
  if (OUTSIDE[typed]) return { outside: OUTSIDE[typed] };
  const loose = wanted.find(e => e.forms.includes(typed)), whole = strict ? wanted.find(e => e.exact.includes(spelled)) : loose;
  if (whole) return { id: whole.id, typo: false };
  const fits = strict ? e => e.exact.includes(spelled) : e => e.forms.includes(typed), city = tables.capitals.find(fits), place = tables.names.find(fits);
  if (city) return { city: city.trap ? PLACES[city.id].trap : PLACES[city.id].capital };
  if (place) return { place: place.id };
  if (loose) return typed === loose.forms[0] ? { id: loose.id, typo: true } : { id: loose.id, typo: false, short: true };
  if (/^[a-z]{2}$/i.test(text.trim()) && PLACES[text.trim().toUpperCase()]) return { code: true };
  // The closest one wins. On a tie, the first letter decides, and if that doesn't settle it, it's nobody's.
  const near = wanted.map(e => ({ e, gap: closeness(typed, e) })).filter(n => n.gap < Infinity), least = Math.min(...near.map(n => n.gap)), best = near.filter(n => n.gap === least);
  const hit = best.length === 1 ? best[0] : best.filter(n => n.e.forms[0][0] === typed[0]).length === 1 ? best.find(n => n.e.forms[0][0] === typed[0]) : null;
  return hit ? { id: hit.e.id, typo: true } : {};
}
// Whether the text is already a whole name, so it can go on the list without pressing Return. Returns { id, wait } or null.
// A short form counts only when it can't be the start of a longer one: "Newfoundland" might still become "Newfoundland and Labrador".
// `wait` means to see whether more is coming first, since "Washington" might become "Washington DC".
export function wholeAnswer(text, ask, strict = false) {
  const typed = squash(text), spelled = words(text), wanted = tables[ask].filter(e => !e.trap), longer = f => f !== typed && f.startsWith(typed);
  const hit = typed && wanted.find(e => (strict ? e.exact.includes(spelled) : e.forms.includes(typed)));
  if (!hit || (hit.forms[0] !== typed && wanted.some(e => e.forms.some(longer)))) return null;
  return { id: hit.id, wait: Object.keys(OUTSIDE).some(longer) };
}
