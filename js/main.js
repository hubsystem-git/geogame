// Starts the game and switches between screens.
import { startScreen } from './start.js';
import { mapGame } from './mapgame.js';
import { listGame } from './listgame.js';
import { matchGame } from './match.js';
import { quizGame } from './quiz.js';
import { resultsScreen } from './results.js';
import { regionsScreen } from './regions.js';
import { lessonScreen } from './lesson.js';
import { arriving } from './progress.js';
import { MODES, newGame } from './rules.js';
import * as store from './store.js';

const root = document.getElementById('app');
let data = null, screen = null;
const now = { name: 'start', game: null };

const ctx = {
  get data() { return data; },
  save: g => store.keepGame(g),
  begin(setup, options) { if (setup.mode === 'learn') go('regions', { setup }); else go('game', newGame(setup, data, options)); },
  go,
};
function go(name, game = null) {
  screen?.end?.();
  Object.assign(now, { name, game });
  if (name === 'results' && !game.recorded) game.recorded = store.record(game);
  if (name === 'results') store.keepGame(null);
  screen = name === 'start' ? startScreen(ctx) : name === 'results' ? resultsScreen(ctx, game)
    : name === 'regions' ? regionsScreen(ctx, game.setup) : game.setup.mode === 'learn' ? lessonScreen(ctx, game) : game.setup.mode === 'list' ? listGame(ctx, game)
    : MODES[game.setup.mode].onMap ? mapGame(ctx, game) : game.setup.mode === 'match' ? matchGame(ctx, game) : quizGame(ctx, game);
  root.dataset.screen = name;
  root.replaceChildren(screen.el);
  screen.begin?.();
}

// Shrink to the space above an on-screen keyboard, and pick a side-by-side or stacked layout from the shape that's left.
function fitScreen() {
  const v = window.visualViewport, height = v && v.scale < 1.05 ? v.height : innerHeight;
  root.style.height = `${Math.round(height)}px`;
  root.style.setProperty('--seen', root.style.height);
  const keyboard = height < innerHeight * 0.8 || (document.activeElement?.id === 'typed' && height < innerHeight - 120);
  root.dataset.keyboard = keyboard ? 'open' : 'closed';
  const side = innerWidth >= 700 && innerWidth / innerHeight > 1.05;
  root.dataset.layout = side ? 'side' : 'stack';
  root.dataset.short = height < 800 ? 'yes' : 'no';
  // The compact layout is for phones, and for a short window with everything stacked, like half of an iPad's screen, so the map still gets room.
  root.dataset.size = Math.min(innerWidth, innerHeight) < 560 || (!side && innerHeight < 800) ? 'small' : 'large';
  if (keyboard) scrollTo(0, 0);
}
addEventListener('resize', fitScreen);
window.visualViewport?.addEventListener('resize', fitScreen);

// A progress link opened in a tab that already has the game only changes the end of the address. The start screen reads it.
addEventListener('hashchange', () => { if (data && arriving()) go('start'); });

async function boot(saved) {
  fitScreen();
  try {
    const fonts = Promise.all(['400 16px "Caslon Text"', '400 16px "Caslon Display"', '400 16px Cabin', '600 16px Cabin'].map(f => document.fonts.load(f))).catch(() => {});
    const res = await fetch('data/maps.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    await Promise.race([fonts, new Promise(done => setTimeout(done, 2500))]);
  } catch {
    document.getElementById('loading').textContent = 'The maps didn\'t load. Check your connection, then reload the page.';
    return;
  }
  try { sessionStorage.removeItem('refetched'); } catch { /* blocked storage */ } // see index.html
  // Come back to the same screen after a new version loads. A race can't be paused, so it starts over.
  const g = saved?.game;
  if (g && saved.name === 'game' && g.setup.mode !== 'race') go('game', g);
  else if (g && (saved.name === 'results' || saved.name === 'regions')) go(saved.name, g);
  else go('start');
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ ...now }));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
