// Reads typed answers: forgives case, accents, punctuation, short forms and small typos.
import { PLACES } from './places.js';

const NAME_FORMS = {
  BC: ['bc'],
  PE: ['pei', 'pe island', 'prince edward'],
  NL: ['newfoundland', 'nfld', 'newfoundland labrador'],
  NT: ['nwt', 'northwest territory', 'nw territories', 'nw territory'],
  YT: ['yukon territory'],
  SK: ['sask'],
  CA: ['cali'],
  MA: ['mass'],
  NY: ['new york state'],
  WA: ['washington state'],
};
const CAPITAL_FORMS = {
  QC: ['quebec', 'ville de quebec'],
  NL: ['st john', 'saint john'],
  UT: ['salt lake', 'slc'],
  OK: ['okc'],
  NV: ['carson'],
  MO: ['jefferson', 'jeff city'],
};
// "N Dakota", "W Virginia", "N Mexico", "St Paul"
const SHORT_WORDS = { north: ['n', 'no', 'nth'], south: ['s', 'so', 'sth'], west: ['w'], new: ['n'], nova: ['n'], saint: ['st'], st: ['saint'] };

// Lower-case letters only, so "Québec", "P.E.I." and "yellow knife" all compare cleanly.
export const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/['’`.]/g, '').replace(/[^a-z]+/g, ' ').trim();
const squash = text => plain(text).replace(/^the /, '').replace(/ /g, '');

function forms(name, extra = []) {
  const [first, ...rest] = plain(name).split(' ');
  const swapped = (SHORT_WORDS[first] || []).map(w => [w, ...rest].join(' '));
  return [...new Set([name, ...swapped, ...extra].map(squash))];
}

const tables = {
  names: Object.values(PLACES).map(p => ({ id: p.id, forms: forms(p.name, NAME_FORMS[p.id]) })),
  capitals: [
    ...Object.values(PLACES).map(p => ({ id: p.id, forms: forms(p.capital, CAPITAL_FORMS[p.id]) })),
    ...Object.values(PLACES).map(p => ({ id: p.id, trap: true, forms: forms(p.trap) })),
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
export function readAnswer(text, target, ask) {
  const typed = squash(text);
  const none = { right: false, typo: false, code: false, other: null, trap: false };
  if (!typed) return { ...none, empty: true };
  const table = tables[ask];
  const mine = table.find(e => e.id === target && !e.trap);
  if (mine.forms.includes(typed)) return { ...none, right: true };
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
  if (own < Infinity && (own < rivalGap || tieGoesToMine)) return { ...none, right: true, typo: true };
  return rivalGap < Infinity ? { ...none, other: rival.id, trap: !!rival.trap } : none;
}
