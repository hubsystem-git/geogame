// Keeps settings, best scores and an unfinished game in this browser. The game still works if storage is blocked.
import { DEFAULTS, MODES, bestKey, beats, tally } from './rules.js';
import { MAPS } from './places.js';
import { REGION } from './lessons.js';

const KEY = 'canada-us-map-game';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private browsing or blocked storage */ }
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* keep playing without saving */ } };

export function setup() {
  const s = { ...DEFAULTS, ...saved.setup };
  return MODES[s.mode] && MAPS[s.map] ? s : { ...DEFAULTS };
}
export function saveSetup(s) { saved.setup = s; write(); }

export const best = s => saved.best?.[bestKey(s)] || null;
// Records a finished game. Returns the best from before, and whether this one beat it. Replays never count.
export function record(g) {
  const before = best(g.setup), now = tally(g);
  if (g.replay) return { before, isBest: false };
  const isBest = beats(g.setup.mode, now, before);
  if (isBest) { (saved.best ??= {})[bestKey(g.setup)] = { points: now.points, outOf: now.outOf, ms: now.ms, on: Date.now() }; write(); }
  return { before, isBest };
}

// Race It has no pause, so a race isn't kept.
export function keepGame(g) { if (g && g.setup.mode !== 'race' && g.phase !== 'over' && g.stage !== 'done') saved.game = g; else delete saved.game; write(); }
export function keptGame() {
  const g = saved.game;
  if (g?.setup?.mode === 'learn') return REGION[g.region] && Array.isArray(g.queue) && (g.stage !== 'lesson' || g.step > 0) ? g : null;
  return g && MODES[g.setup?.mode] && Array.isArray(g.ids) && Object.keys(g.results).length + Object.keys(g.links || {}).length ? g : null;
}

// Regions finished in Learn It, kept separately for names and capitals.
export const learned = ask => (saved.learned?.[ask] || []).filter(id => REGION[id]);
export function markLearned(region, ask) { const l = (saved.learned ??= {}); l[ask] = [...new Set([...(l[ask] || []), region])]; write(); }

// Everything that counts as progress, for the menu on the start screen.
export const progress = () => ({ learned: { names: learned('names'), capitals: learned('capitals') }, best: { ...saved.best }, game: !!keptGame() });
export function deleteProgress() { delete saved.learned; delete saved.best; delete saved.game; write(); }
// Adds progress from a code. Lessons add up, and the better of two scores wins, so nothing already here is lost.
// With onlyLook, it says what would be added without adding it.
export function addProgress(from, { onlyLook = false } = {}) {
  const added = { lessons: 0, scores: 0, kept: 0 };
  for (const ask of ['names', 'capitals']) for (const region of from.learned[ask]) if (!learned(ask).includes(region)) { added.lessons++; if (!onlyLook) markLearned(region, ask); }
  for (const [key, b] of Object.entries(from.best)) {
    const before = saved.best?.[key], mode = key.split('/')[0];
    // A time from a code is rounded down to a tenth of a second, so the same time isn't an improvement.
    if (!beats(mode, b, before && mode === 'race' ? { ms: Math.floor(before.ms / 100) * 100 } : before)) { added.kept++; continue; }
    added.scores++; if (!onlyLook) (saved.best ??= {})[key] = { ...b, on: Date.now() };
  }
  if (!onlyLook) write();
  return added;
}
