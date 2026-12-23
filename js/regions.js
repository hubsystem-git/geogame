// The first screen of Learn It: pick a region from the map or the list. It opens on whichever of its two lessons comes next.
import { h } from './dom.js';
import { MapView } from './mapview.js';
import { PLACES, MAPS } from './places.js';
import { regionsOn } from './lessons.js';
import { lessonFor, newLesson } from './learning.js';
import * as store from './store.js';

export const placeWord = (region, n = region.ids.length) => {
  const type = PLACES[region.ids[0]].type;
  return n === 1 ? type : { state: 'states', province: 'provinces', territory: 'territories' }[type];
};

export function regionsScreen({ data, go }, { map }) {
  const list = regionsOn(map), has = (r, ask) => store.learned(ask).includes(r.id), all = r => has(r, 'names') && has(r, 'capitals');
  const total = list.length * 2, done = list.reduce((sum, r) => sum + has(r, 'names') + has(r, 'capitals'), 0);
  const pick = r => go('game', newLesson(r.id, map, lessonFor(r.id, store.learned)));
  const host = h('div', { class: 'view' });
  const row = r => h('button', { type: 'button', class: 'region', id: `region-${r.id}`, onclick: () => pick(r) },
    h('i', { 'data-tint': r.tint, 'aria-hidden': 'true' }), h('b', null, r.name),
    all(r) ? h('em', null, '\u2713 Learned') : has(r, 'names') || has(r, 'capitals') ? h('em', { 'data-half': 'yes' }, `\u2713 ${has(r, 'names') ? 'Names' : 'Capitals'}`) : h('small', null, `${r.ids.length} ${placeWord(r)}`));
  const el = h('main', { class: 'play', 'data-kind': 'pick' },
    h('header', { class: 'bar' }, h('button', { type: 'button', class: 'plain-button', id: 'back', onclick: () => go('start') }, 'Back'),
      h('h1', { class: 'bar-title' }, 'Pick a region to learn')),
    h('section', { class: 'sheet' }, host),
    h('section', { class: 'tray region-list', 'aria-label': 'Regions' },
      h('p', { class: 'best' }, done === total ? `All ${total} lessons finished. Pick any region to go over it again.` : done ? `${done} of ${total} lessons finished.` : 'Tap one on the map or in the list.'), h('div', { class: 'rows', 'data-many': list.length > 3 }, list.map(row))));

  const view = new MapView(host, data[map], { ids: MAPS[map].ids, onTap: null });
  const home = {};
  for (const r of list) for (const id of r.ids) { home[id] = r; view.setTint(id, r.tint); }
  view.tags = list.map(r => ({ text: r.name, at: r.at, done: all(r) }));
  view.annotate();
  host.addEventListener('click', e => { const r = home[view.hit(e.clientX, e.clientY, 10)]; if (r) pick(r); });
  return { el, end() { view.destroy(); } };
}
