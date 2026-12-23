// Keeps settings, best scores and an unfinished game in this browser. The game still works if storage is blocked.
import { DEFAULTS, MODES, bestKey, beats, tally } from './rules.js';
import { MAPS } from './places.js';
import { REGION } from './lessons.js';

const KEY = 'canada-us-map-game', OLD = 'sixty-three'; // the game's first name, so earlier scores carry over
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD)) || {}; } catch { /* private browsing or blocked storage */ }
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); localStorage.removeItem(OLD); } catch { /* keep playing without saving */ } };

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
