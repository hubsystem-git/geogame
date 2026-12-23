// The rules of the seven scored modes, with no drawing code. (Learn It has its own, in learning.js.) A game is a plain object, so it can be saved as is.
import { PLACES, MAPS, CANADA, STATES } from './places.js';
import { readAnswer } from './answers.js';

export const MODES = {
  learn: { name: 'Learn It', line: 'A lesson, then a gentle quiz', onMap: true },
  place: { name: 'Place It', line: 'Put each name on the map', onMap: true },
  race: { name: 'Race It', line: 'The same, against the clock', onMap: true },
  name: { name: 'Name It', line: 'Name the place that lights up', onMap: true },
  list: { name: 'List It', line: 'Type them all from memory', onMap: true },
  match: { name: 'Match It', line: 'Join places to their capitals', onMap: false },
  capital: { name: 'Capital Quiz', line: 'Given a place, name its capital', onMap: false },
  reverse: { name: 'Reverse Quiz', line: 'Given a capital, name its place', onMap: false },
};
export const GUESSES = 3;
export const SHORT = 15;
export const DEFAULTS = { mode: 'place', map: 'na', length: 'short', ask: 'names', by: 'pick', strict: false, coach: true, type: false };

// Which settings mean anything for this mode and map.
export function applies({ mode, map, by }) {
  const quiz = mode === 'capital' || mode === 'reverse', own = ['match', 'learn', 'list'].includes(mode); // these set their own length, and explain things their own way
  return {
    length: map !== 'ca' && !own,
    ask: MODES[mode].onMap && mode !== 'learn',
    by: quiz || mode === 'name',
    strict: mode === 'list' || ((quiz || mode === 'name') && by === 'type'), // whether a typed answer has to be spelled right
    coach: !own,
    type: quiz && map !== 'us',
  };
}
export const asksForType = s => applies(s).type && s.type;
export const isStrict = s => !!(applies(s).strict && s.strict);
export const isShort = s => s.map !== 'ca' && (s.mode === 'match' || (applies(s).length && s.length === 'short'));
export const gameSize = s => (isShort(s) ? SHORT : MAPS[s.map].ids.length);
// Whether answers are place names or capitals.
export const answersAre = s => (s.mode === 'capital' || (applies(s).ask && s.ask === 'capitals') ? 'capitals' : 'names');

// Best scores are kept separately for each combination of the settings that apply.
export function bestKey(s) {
  const on = applies(s), part = k => (on[k] ? String(s[k]) : '-');
  return [s.mode, s.map, ...['length', 'ask', 'by', 'coach', 'type'].map(part), ...(isStrict(s) ? ['strict'] : [])].join('/');
}

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function drawPlaces(s, random = Math.random) {
  if (!isShort(s)) return shuffle(MAPS[s.map].ids, random);
  if (s.map === 'na') return shuffle([...shuffle(CANADA, random).slice(0, 5), ...shuffle(STATES, random).slice(0, 10)], random);
  return shuffle(MAPS[s.map].ids, random).slice(0, SHORT);
}

// Five choices. Names: four nearby places in the same country.
// Capitals: three nearby capitals plus one big city in the same place that isn't its capital.
export function fiveChoices(id, ask, lists, random = Math.random) {
  if (ask === 'names') return shuffle([id, ...shuffle(lists.near[id], random).slice(0, 4)], random).map(o => ({ id: o, text: PLACES[o].name }));
  const { capital, trap } = PLACES[id];
  const others = shuffle(lists.nearCapitals[id].filter(o => PLACES[o].capital !== trap), random).slice(0, 3);
  return shuffle([{ id, text: capital }, { id, text: trap, trap: true }, ...others.map(o => ({ id: o, text: PLACES[o].capital }))], random);
}

// ---------- playing ----------

export function newGame(setup, lists, { ids, replay = false, random = Math.random } = {}) {
  const g = { setup: { ...setup }, ids: ids ? shuffle(ids, random) : drawPlaces(setup, random), at: 0, results: {}, wrong: [], phase: 'ask', ms: 0, replay };
  if (setup.mode === 'match') { g.right = shuffle(g.ids, random); g.links = {}; }
  if (setup.mode === 'list') { g.hinted = []; g.hint = null; }
  prepare(g, lists, random);
  return g;
}
export const current = g => g.ids[g.at];

function prepare(g, lists, random) {
  g.wrong = []; g.choices = null; g.last = null;
  if (applies(g.setup).by && g.setup.by === 'pick' && g.phase === 'ask') g.choices = fiveChoices(current(g), answersAre(g.setup), lists, random);
}
export function next(g, lists, random = Math.random) {
  g.at++;
  g.phase = g.at >= g.ids.length ? 'over' : 'ask';
  prepare(g, lists, random);
}

// A place that can't be guessed any more: it's finished, or it was tried for this name already.
export const spent = (g, id) => (g.results[id] ? 'finished' : g.wrong.includes(id) ? 'repeat' : null);

// Place It and Race It: a name was put on `id`, or on nothing.
// The caller moves on with next() after 'right' and after 'missed'.
export function drop(g, id) {
  const target = current(g);
  if (!id) return { kind: 'nothing' };
  if (spent(g, id)) return { kind: spent(g, id) };
  const limited = g.setup.mode === 'place';
  if (id === target) {
    const tries = g.wrong.length + 1;
    g.results[id] = { right: true, tries, points: limited ? GUESSES + 1 - tries : 1 };
    g.phase = 'shown';
    return { kind: 'right', tries };
  }
  g.wrong.push(id);
  if (limited && g.wrong.length >= GUESSES) {
    g.results[target] = { right: false, tries: GUESSES, points: 0 };
    g.phase = 'shown';
    return { kind: 'missed' };
  }
  return { kind: 'wrong', left: limited ? GUESSES - g.wrong.length : null };
}

// Name It and both quizzes. `reply` is { choice } (an index), { text } or { giveUp: true }, plus { type } when that's asked.
// An answer that isn't really one, like a postal code, comes back with { empty }, { code } or { short } and doesn't use up the guess.
export function answer(g, reply) {
  const id = current(g), ask = answersAre(g.setup);
  let got = { right: false, typo: false, other: null, trap: false, code: false };
  if (reply.choice != null) {
    const c = g.choices[reply.choice];
    got = c.id === id && !c.trap ? { ...got, right: true } : { ...got, other: c.id, trap: !!c.trap };
  } else if (!reply.giveUp) {
    got = readAnswer(reply.text, id, ask, isStrict(g.setup));
    if (got.empty || got.code || got.short) return got;
  }
  const typeAsked = asksForType(g.setup), typeRight = !typeAsked || reply.type === PLACES[id].type;
  const right = got.right && typeRight;
  g.results[id] = { right, tries: 1, points: right ? 1 : 0 };
  g.phase = 'shown';
  g.last = { ...got, right, blankRight: got.right, typeRight, typeAsked, choice: reply.choice ?? null, type: reply.type ?? null, gaveUp: !!reply.giveUp };
  return g.last;
}

// Match It: one line per place and per capital, changeable until Check.
export function link(g, place, capital) {
  for (const [p, c] of Object.entries(g.links)) if (c === capital) delete g.links[p];
  g.links[place] = capital;
}
export const unlink = (g, place) => { delete g.links[place]; };
export function checkMatches(g) {
  for (const id of g.ids) { const right = g.links[id] === id; g.results[id] = { right, tries: 1, points: right ? 1 : 0 }; }
  g.phase = 'over'; g.at = g.ids.length;
}

// List It: names go on the list in any order, and a hint can help with one that's missing.
// `results` holds the ones named so far, and the rest too once the game is over.
export const unlisted = g => g.ids.filter(id => !g.results[id]);
export function addToList(g, id) {
  if (!g.ids.includes(id)) return 'elsewhere';
  if (g.results[id]) return 'already';
  const alone = !g.hinted.includes(id);
  g.results[id] = { right: true, tries: alone ? 1 : 2, points: alone ? 1 : 0 };
  if (g.hint?.id === id) g.hint = null;
  if (!unlisted(g).length) endList(g);
  return 'added';
}
// Each hint says more about the same missing place, up to `steps`. The one after that starts on a different place.
export function takeHint(g, steps) {
  if (g.hint && g.hint.step < steps) g.hint.step++;
  else {
    const left = unlisted(g), id = left.find(i => !g.hinted.includes(i)) || left.find(i => i !== g.hint?.id) || left[0];
    g.hint = { id, step: 1 };
    if (!g.hinted.includes(id)) g.hinted.push(id);
  }
}
export function endList(g) {
  for (const id of unlisted(g)) g.results[id] = { right: false, tries: 1, points: 0 };
  g.phase = 'over'; g.at = g.ids.length; g.hint = null;
}

// ---------- scoring ----------

export function tally(g) {
  const done = Object.entries(g.results), timed = g.setup.mode === 'race';
  return {
    timed,
    ms: g.ms,
    points: done.reduce((sum, [, r]) => sum + r.points, 0),
    outOf: g.ids.length * (g.setup.mode === 'place' ? GUESSES : 1),
    // In Race It everything ends up right, so "missed" means it took more than one guess.
    missed: g.ids.filter(id => g.results[id] && (timed ? g.results[id].tries > 1 : !g.results[id].right)),
    firstTry: done.filter(([, r]) => r.right && r.tries === 1).length,
    later: done.filter(([, r]) => r.right && r.tries > 1).length,
  };
}
export const beats = (mode, now, before) => !before || (mode === 'race' ? now.ms < before.ms : now.points > before.points);
