// The rules of Learn It, with no drawing code: a lesson, then two gentle rounds on the same places.
// There's no score. A place that's missed comes back until it's right.
import { PLACES } from './places.js';
import { REGION, regionsOn } from './lessons.js';
import { shuffle } from './rules.js';

// Each region has two lessons: its names, then its capitals. One opens on the region's introduction (step -1) or straight on its first place (0).
export const newLesson = (region, map, ask, step = -1) => ({ setup: { mode: 'learn', map, ask }, region, stage: 'lesson', step, queue: [], got: [], picked: null, phase: 'ask', choices: null });
export const placesIn = g => REGION[g.region].ids;
export const asked = g => g.queue[0];

// Step -1 is the introduction to the region; 0 onward are its places.
export function turnPage(g, by) { g.step = Math.max(-1, Math.min(placesIn(g).length - 1, g.step + by)); }
export const lastPage = g => g.step === placesIn(g).length - 1;

export function startRound(g, stage, random = Math.random) {
  Object.assign(g, { stage, queue: shuffle(placesIn(g), random), got: [] });
  ready(g, random);
}
function ready(g, random) {
  g.phase = 'ask'; g.picked = null;
  if (g.stage !== 'name') { g.choices = null; return; }
  // Choices come from this region only, so the quiz never strays past the lesson.
  const want = asked(g), others = shuffle(placesIn(g).filter(id => id !== want), random).slice(0, 4);
  g.choices = shuffle([want, ...others], random).map(id => ({ id, text: g.setup.ask === 'capitals' ? PLACES[id].capital : PLACES[id].name }));
}
export function reply(g, id) { g.phase = 'shown'; g.picked = id; return id === asked(g); }

// Moves on after an answer. Returns the stage we're now in.
export function carryOn(g, random = Math.random) {
  const id = g.queue.shift();
  if (g.picked === id) g.got.push(id);
  else g.queue.splice(Math.min(2, g.queue.length), 0, id); // back again after a couple of others
  if (g.queue.length) ready(g, random);
  else if (g.stage === 'name') startRound(g, 'place', random);
  else g.stage = 'done';
  return g.stage;
}

// Below, done('names') and done('capitals') list the regions finished so far.

// Which of a region's lessons to open with.
export const lessonFor = (region, done) => (done('names').includes(region) && !done('capitals').includes(region) ? 'capitals' : 'names');

// The lesson that follows this one: { region, ask }, or null once there's nothing left.
// That's the same region's capitals after its names, then the next region with something left, looking onward and then from the top.
// With `skip`, this region's capitals are left for later.
export function nextLesson({ region, setup: { map, ask } }, done, skip = false) {
  const left = (r, a) => !done(a).includes(r), list = regionsOn(map).map(r => r.id), i = list.indexOf(region), onward = [...list.slice(i + 1), ...list.slice(0, i)];
  if (ask === 'names' && !skip && left(region, 'capitals')) return { region, ask: 'capitals' };
  // Someone who leaves out the names or the capitals here probably wants to do the same in the next region.
  const only = skip ? 'names' : ask === 'capitals' && left(region, 'names') ? 'capitals' : null, same = only && onward.find(r => left(r, only));
  if (same) return { region: same, ask: only };
  const next = [...onward, region].find(r => left(r, 'names') || left(r, 'capitals'));
  return next ? { region: next, ask: left(next, 'names') ? 'names' : 'capitals' } : null;
}
