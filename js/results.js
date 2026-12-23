// The end of a game: the score, what was missed, and the finished map for map modes.
import { h } from './dom.js';
import { MapView } from './mapview.js';
import { PLACES, MAPS } from './places.js';
import { MODES, tally } from './rules.js';
import { clock, said } from './words.js';
import { ENLARGED } from './mapgame.js';

export function resultsScreen({ data, go, begin }, g) {
  const s = g.setup, t = tally(g), onMap = MODES[s.mode].onMap, map = MAPS[s.map], capitals = s.ask === 'capitals';
  const { before, isBest } = g.recorded || { before: null, isBest: false };
  const score = t.timed ? clock(t.ms) : `${t.points} of ${t.outOf}`;
  const listing = s.mode === 'list';
  const parts = [listing ? `${t.firstTry} on your own` : `${t.firstTry} right${s.mode === 'place' || t.timed ? ' first time' : ''}`, t.later && `${t.later} ${listing ? 'with a hint' : 'on a later guess'}`, !t.timed && t.missed.length && `${t.missed.length} missed`].filter(Boolean);
  const beat = before && (t.timed ? `your best time was ${clock(before.ms)}` : `your best was ${before.points}`);
  const bestText = g.replay ? 'Replays don\'t count toward your best.'
    : isBest ? (before ? `A new best. Before this, ${beat}.` : 'Your first score for this game, so it\'s your best so far.')
      : `Your best is ${t.timed ? clock(before.ms) : `${before.points} of ${before.outOf}`}.`;
  const info = h('p', { class: 'say', role: 'status' }, onMap ? 'Tap any place to see its name and capital.' : '');
  const panel = h('section', { class: 'tray results' },
    h('h1', { class: 'score-line' }, score),
    h('p', { class: 'sub' }, `${MODES[s.mode].name}, ${map.name}. ${parts.join(', ')}.`), h('p', { class: 'sub' }, bestText),
    t.missed.length ? h('div', { class: 'missed' }, h('h2', null, t.timed ? 'Took more than one guess' : 'What you missed'),
      h('ul', null, t.missed.map(id => h('li', null, h('b', null, PLACES[id].name), h('span', null, PLACES[id].capital))))) : h('p', { class: 'perfect' }, t.timed ? 'Every one right on the first guess.' : 'You got every one.'),
    onMap ? info : null,
    h('div', { class: 'row' },
      t.missed.length ? h('button', { type: 'button', class: 'main-button', id: 'replay', onclick: () => begin(s, { ids: t.missed, replay: true }) }, `Replay the ${t.missed.length === 1 ? 'one' : t.missed.length} you missed`) : null,
      h('button', { type: 'button', class: t.missed.length ? 'plain-button' : 'main-button', id: 'again', onclick: () => begin(s) }, 'Play again'),
      h('button', { type: 'button', class: 'plain-button', id: 'change', onclick: () => go('start') }, 'Change game')));

  if (!onMap) return { el: h('main', { class: 'quiz done' }, h('section', { class: 'sheet plate' }, h('div', { class: 'paper' }, panel))) };

  const mainHost = h('div', { class: 'view' }), boxHosts = map.boxes.map(b => h('figure', { class: 'box', 'data-box': b }, h('div', { class: 'view' })));
  const zoom = h('div', { class: 'zoom' }, h('button', { type: 'button', 'aria-label': 'Zoom in', onclick: () => views[0].zoomAbout(1.8, undefined, undefined, 260) }, '+'), h('button', { type: 'button', 'aria-label': 'Zoom out', onclick: () => views[0].zoomAbout(1 / 1.8, undefined, undefined, 260) }, '\u2212'));
  const el = h('main', { class: 'play over', 'data-kind': 'drag', 'data-boxes': boxHosts.length }, h('section', { class: 'sheet' }, mainHost, zoom), h('div', { class: 'boxes' }, boxHosts), panel);
  const tell = (x, y) => { for (const v of [...views].reverse()) { const id = v.hit(x, y, 12); if (id) { const name = said(id); info.textContent = `${name[0].toUpperCase()}${name.slice(1)}. The capital is ${PLACES[id].capital}.`; views.forEach(w => w.hover(id)); return; } } };
  const enlarged = new Set(map.boxes.flatMap(b => ENLARGED[b]));
  const views = [new MapView(mainHost, data[s.map], { ids: map.ids, zoomable: true, water: true, enlarged, onTap: tell }), ...map.boxes.map((b, i) => new MapView(boxHosts[i].firstChild, data[b], { ids: map.ids }))];
  boxHosts.forEach(b => b.addEventListener('click', e => tell(e.clientX, e.clientY)));
  for (const v of views) {
    for (const id of map.ids) v.setName(id, capitals ? 'capital' : 'name');
    for (const [id, r] of Object.entries(g.results)) v.setState(id, t.timed ? (r.tries > 1 ? 'missed' : 'right') : r.right ? 'right' : 'missed');
    v.annotate();
  }
  return { el, end() { views.forEach(v => v.destroy()); } };
}

