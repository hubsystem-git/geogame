// The start screen: a map sheet beside its key, where the key is the list of games and settings.
import { h, svg } from './dom.js';
import { MapView } from './mapview.js';
import { MAPS } from './places.js';
import { MODES, applies, gameSize, isShort } from './rules.js';
import { clock } from './words.js';
import { REGION, regionsOn } from './lessons.js';
import { progressMenu } from './progress.js';
import * as store from './store.js';

// Symbols for the key, drawn on a 32-unit square.
const SYMBOLS = {
  learn: ['M16 9c-3-2.4-7-3-12-2.7V24c5-.3 9 .3 12 2.7 3-2.4 7-3 12-2.7V6.3C23 6 19 6.6 16 9z', 'M16 9v17.5'],
  place: ['M4 5h17v9H4z', 'M12.5 14v7m-3.5-3.2 3.5 3.7 3.5-3.7', 'M7 27l6-2 6 2 8-3'],
  race: ['M16 8a10 10 0 1 1 0 20 10 10 0 0 1 0-20z', 'M16 12v6l4 2.5', 'M13 4h6M16 4v4'],
  name: ['M6 9l7-4 6 3 7-1 1 11-5 8-9 2-8-5z', 'M13 13.5c.2-3.6 6-3.2 5.6.2-.3 2-2.7 2-2.7 4.3', 'M15.9 21.6v.3'],
  list: ['M5.5 8h.1M5.5 16h.1M5.5 24h.1', 'M11 8h15M11 16h15M11 24h8', 'M22 27.5l6-6'],
  match: ['M7 8h.1M7 16h.1M7 24h.1M25 8h.1M25 16h.1M25 24h.1', 'M9 8.5 23 23.5M9 16 23 8.5M9 24l14-7.5'],
  capital: ['M10 5l1.8 4.3 4.6.3-3.5 3 1.1 4.5L10 14.6 6 17.1l1.1-4.5-3.5-3 4.6-.3z', 'M18 26h11', 'M12 22c1 3 3 4 5 4'],
  reverse: ['M22 5l1.8 4.3 4.6.3-3.5 3 1.1 4.5-4-2.5-4 2.5 1.1-4.5-3.5-3 4.6-.3z', 'M3 26h11', 'M20 22c-1 3-3 4-5 4'],
};
const symbol = key => svg('svg', { class: 'symbol', viewBox: '0 0 32 32', 'aria-hidden': 'true' }, SYMBOLS[key].map(d => svg('path', { d })));

export function startScreen({ data, go, begin }) {
  let s = store.setup(), map = null;
  const host = h('div', { class: 'view', 'aria-hidden': 'true' });
  const kept = store.keptGame();
  const form = h('form', { class: kept ? 'key has-resume' : 'key', onsubmit: e => { e.preventDefault(); store.saveSetup(s); begin(s); } });
  const menu = progressMenu(() => go('start'));
  const el = h('main', { class: 'start' }, h('section', { class: 'sheet' }, host, menu.button), form, menu.dialog);
  const change = part => { s = { ...s, ...part }; store.saveSetup(s); paint(); };

  const radio = (group, value, body, cls) => h('label', { class: cls },
    h('input', { type: 'radio', name: group, value: String(value), id: `${group}-${value}`, onchange: () => change({ [group]: value }) }), body);
  const maps = h('fieldset', { class: 'maps' }, h('legend', null, 'Map'), Object.entries(MAPS).map(([key, m]) => {
    const o = data.outline[key];
    return radio('map', key, [svg('svg', { viewBox: `-3 -3 ${o.w + 6} ${o.h + 6}`, 'aria-hidden': 'true' }, svg('path', { d: o.d })), h('span', null, m.name)], 'map-choice');
  }));
  const modes = h('fieldset', { class: 'modes' }, h('legend', null, 'Game'), Object.entries(MODES).map(([key, m]) =>
    radio('mode', key, [symbol(key), h('span', null, h('b', null, m.name), h('small', null, m.line))], 'mode-choice')));
  const pair = (group, title, options) => h('fieldset', { class: 'seg', 'data-setting': group }, h('legend', null, title), options.map(([v, text]) => radio(group, v, h('span', null, text), 'seg-choice')));
  const toggle = (group, title, line) => h('label', { class: 'toggle', 'data-setting': group, for: `set-${group}` }, h('span', null, h('b', null, title), h('small', null, line)),
    h('input', { type: 'checkbox', role: 'switch', id: `set-${group}`, onchange: e => change({ [group]: e.target.checked }) }), h('i', { 'aria-hidden': 'true' }));
  const settings = h('div', { class: 'settings' },
    pair('length', 'Length', [['short', '15 places'], ['full', 'All']]),
    pair('ask', 'Ask for', [['names', 'Names'], ['capitals', 'Capitals']]),
    pair('by', 'Answer by', [['pick', 'Pick from 5'], ['type', 'Type it']]),
    h('div', { class: 'spelling', 'data-setting': 'strict' }, h('span', null, h('b', { 'aria-hidden': 'true' }, 'Spelling'), h('small', null, 'Strict takes no typos')), pair('strict', 'Spelling', [[false, 'Forgiving'], [true, 'Strict']])),
    toggle('coach', 'Coaching', 'Explains each wrong guess'),
    toggle('type', 'State, province or territory', 'Pick the type as well, for no extra points'),
    h('p', { class: 'note', 'data-setting': 'lessons' }, 'Each region has two lessons: its names, then its capitals.'));
  const bestLine = h('p', { class: 'best' }), startButton = h('button', { type: 'submit', class: 'main-button', id: 'start' });
  const resume = kept && h('button', { type: 'button', class: 'resume', id: 'resume', onclick: () => go('game', kept) },
    h('b', null, 'Pick up where you left off'), h('small', null, kept.setup.mode === 'learn' ? `Learn It, ${REGION[kept.region].name}${kept.setup.ask === 'capitals' ? ' capitals' : ''}` : `${MODES[kept.setup.mode].name}, ${MAPS[kept.setup.map].name}, ${kept.setup.mode === 'match' ? Object.keys(kept.links).length + ' of ' + kept.ids.length + ' joined' : Object.keys(kept.results).length + ' of ' + kept.ids.length + (kept.setup.mode === 'list' ? ' named' : ' done')}`));

  form.append(h('header', null, h('h1', null, 'Canada & US Map Game'), h('p', null, '13 provinces and territories, 50 states, 63 capitals.')),
    ...[resume].filter(Boolean), maps, modes, settings, h('footer', null, bestLine, startButton));

  function paint() {
    for (const input of form.querySelectorAll('input[type=radio]')) input.checked = String(s[input.name]) === input.value;
    for (const key of ['type', 'coach']) form.querySelector(`#set-${key}`).checked = s[key];
    const on = { ...applies(s), lessons: s.mode === 'learn' };
    for (const row of settings.children) row.hidden = !on[row.dataset.setting];
    settings.toggleAttribute('data-pair', on.strict && on.coach);
    form.querySelector('#length-full').nextSibling.textContent = `All ${MAPS[s.map].ids.length}`;
    startButton.textContent = s.mode === 'learn' ? 'Pick a region' : `Start ${MODES[s.mode].name}`;
    if (s.mode === 'learn') {
      const list = regionsOn(s.map), done = ['names', 'capitals'].reduce((sum, ask) => sum + list.filter(r => store.learned(ask).includes(r.id)).length, 0);
      bestLine.textContent = done ? `${done} of ${list.length * 2} lessons finished` : `${list.length * 2} short lessons, no score`;
    }
    const b = store.best(s), size = gameSize(s);
    if (s.mode !== 'learn') bestLine.textContent = b ? (s.mode === 'race' ? `Your best time: ${clock(b.ms)}` : `Your best: ${b.points} of ${b.outOf}`)
      : `${size} ${s.map === 'ca' ? 'provinces and territories' : s.map === 'us' ? 'states' : isShort(s) ? 'places, 5 Canadian and 10 American' : 'places'}`;
    if (map?.key !== s.map) { map?.view.destroy(); map = { key: s.map, view: new MapView(host, data[s.map], { ids: MAPS[s.map].ids, water: true }) }; }
  }
  return { el, begin() { paint(); menu.arrive(); }, end() { map?.view.destroy(); } };
}
