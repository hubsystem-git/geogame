// The first screen of Learn It: pick a region from the map or the list.
import { h } from './dom.js';
import { MapView } from './mapview.js';
import { PLACES, MAPS } from './places.js';
import { regionsOn } from './lessons.js';
import { newLesson } from './learning.js';
import * as store from './store.js';

export const placeWord = (region, n = region.ids.length) => {
  const type = PLACES[region.ids[0]].type;
  return n === 1 ? type : { state: 'states', province: 'provinces', territory: 'territories' }[type];
};

export function regionsScreen({ data, go }, { map, ask }) {
  const list = regionsOn(map), done = store.learned(ask), left = list.filter(r => !done.includes(r.id)).length;
  const pick = r => go('game', newLesson(r.id, map, ask));
  const host = h('div', { class: 'view' });
  const row = r => h('button', { type: 'button', class: 'region', id: `region-${r.id}`, onclick: () => pick(r) },
    h('i', { 'data-tint': r.tint, 'aria-hidden': 'true' }), h('b', null, r.name),
    done.includes(r.id) ? h('em', null, '\u2713 Learned') : h('small', null, `${r.ids.length} ${placeWord(r)}`));
  const el = h('main', { class: 'play', 'data-kind': 'pick' },
    h('header', { class: 'bar' }, h('button', { type: 'button', class: 'plain-button', id: 'back', onclick: () => go('start') }, 'Back'),
      h('h1', { class: 'bar-title' }, `Pick a region to learn its ${ask === 'capitals' ? 'capitals' : 'names'}`)),
    h('section', { class: 'sheet' }, host),
    h('section', { class: 'tray region-list', 'aria-label': 'Regions' },
      h('p', { class: 'best' }, !left ? `All ${list.length} learned. Pick any to go over it again.` : done.length && left < list.length ? `${list.length - left} of ${list.length} learned so far.` : 'Tap one on the map or in the list.'), h('div', { class: 'rows', 'data-many': list.length > 3 }, list.map(row))));

  const view = new MapView(host, data[map], { ids: MAPS[map].ids, onTap: null });
  const home = {};
  for (const r of list) for (const id of r.ids) { home[id] = r; view.setTint(id, r.tint); }
  view.tags = list.map(r => ({ text: r.name, at: r.at, done: done.includes(r.id) }));
  view.annotate();
  host.addEventListener('click', e => { const r = home[view.hit(e.clientX, e.clientY, 10)]; if (r) pick(r); });
  return { el, end() { view.destroy(); } };
}
