// Learn It: a lesson on one region, then two gentle rounds on the same places. The rules are in learning.js.
import { h, svg, wait, calm } from './dom.js';
import { MapView } from './mapview.js';
import { PLACES, MAPS } from './places.js';
import { REGION, hookFor } from './lessons.js';
import { asked, carryOn, lastPage, newLesson, nextLesson, reply, startRound, turnPage } from './learning.js';
import { said } from './words.js';
import { topBar, choiceList } from './parts.js';
import { nameTile } from './drag.js';
import { placeWord } from './regions.js';
import * as store from './store.js';

const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const start = text => text[0].toUpperCase() + text.slice(1);

export function lessonScreen({ data, go, save }, g) {
  const region = REGION[g.region], { ids } = region, n = ids.length, { map } = g.setup;
  let { ask } = g.setup, capitals = ask === 'capitals'; // can still change on the introduction
  const label = id => (capitals ? PLACES[id].capital : PLACES[id].name);
  let live = true;

  // ---------- the page ----------
  const bar = topBar({ go, what: 'lesson', quitText: 'You can pick it up again from the start screen.', nothingToLose: () => g.stage === 'done' || (g.stage === 'lesson' && g.step < 1) });
  const host = h('div', { class: 'view' });
  const zoom = h('div', { class: 'zoom' },
    h('button', { type: 'button', 'aria-label': 'Zoom in', onclick: () => main.zoomAbout(1.8, undefined, undefined, 260) }, '+'),
    h('button', { type: 'button', 'aria-label': 'Zoom out', onclick: () => main.zoomAbout(1 / 1.8, undefined, undefined, 260) }, '\u2212'));
  const panel = h('section', { class: 'tray lesson' });
  const el = h('main', { class: 'play', 'data-kind': 'learn' }, bar.el, h('section', { class: 'sheet', 'aria-label': `Map of ${region.name}` }, host, zoom), panel);
  const main = new MapView(host, data[region.map], { ids, quiet: MAPS[region.map].ids.filter(id => !ids.includes(id)), zoomable: true, water: true, onTap: (x, y, kind) => tile.tapped(x, y, kind) });

  const say = h('p', { class: 'say', role: 'status', 'aria-live': 'polite' });
  const hook = h('p', { class: 'hook' });
  const next = h('button', { type: 'button', class: 'main-button', id: 'next', onclick: () => forward() }, 'Next');
  const back = h('button', { type: 'button', class: 'plain-button', id: 'page-back', onclick: () => { turnPage(g, -1); save(g); page(); } }, 'Back');
  const list = choiceList(r => name(r.choice));
  const tile = nameTile({ page: el, views: [main], ready: () => live && g.stage === 'place' && g.phase === 'ask', land: drop,
    blocked: id => g.got.includes(id) && 'That one\'s already done. Try another.', say: text => { say.textContent = text; say.dataset.kind = 'nothing'; } });

  ids.forEach(id => main.setTint(id, region.tint));
  const frame = (ms = 700) => { main.framed = true; main.zoomTo(ids, 0.86, 14, ms); };
  main.onResize = () => { if (main.framed) frame(0); };

  // Colors and names: the current place in blue, a miss in yellow, a wrong pick in red.
  function paint() {
    main.clear();
    const kind = capitals ? 'capital' : 'name';
    if (g.stage === 'lesson') {
      if (g.step < 0) ids.forEach(id => main.setState(id, 'region'));
      ids.slice(0, g.step + 1).forEach(id => main.setName(id, kind));
      if (g.step >= 0) main.setState(ids[g.step], 'ask');
      main.spotlight = ids[g.step] || null;
    } else if (g.stage === 'done') ids.forEach(id => { main.setState(id, 'right'); main.setName(id, kind); });
    else {
      const id = asked(g), shown = g.phase === 'shown', right = g.picked === id;
      for (const got of g.got) { main.setState(got, 'right'); if (g.stage === 'place') main.setName(got, kind); }
      if (g.stage === 'name' && !shown) main.setState(id, 'ask');
      if (shown) {
        main.setState(id, right ? 'right' : 'missed'); main.setName(id, kind);
        if (!right && g.picked) { main.setState(g.picked, 'wrong'); main.setName(g.picked, kind); }
      }
      main.spotlight = g.stage === 'name' || shown ? id : null;
    }
    main.annotate();
    el.classList.toggle('tappable', g.stage === 'place' && g.phase === 'ask');
    const round = g.stage === 'name' ? 'Round 1 of 2' : g.stage === 'place' ? 'Round 2 of 2' : '';
    if (g.stage === 'lesson') bar.show(g.step < 0 ? `${n} ${placeWord(region)}` : `${g.step + 1} of ${n}`, (g.step + 1) / n, capitals ? 'Capitals' : 'Names');
    else bar.show(`${g.got.length} of ${n} learned`, g.got.length / n, round);
  }

  // ---------- the lesson ----------
  const choice = a => h('label', { class: 'seg-choice' }, h('input', { type: 'radio', name: 'which', id: `learn-${a}`, checked: a === ask, onchange: () => { ask = g.setup.ask = a; capitals = a === 'capitals'; page(false); } }),
    h('span', null, `${store.learned(a).includes(region.id) ? '\u2713 ' : ''}${a === 'capitals' ? 'Capitals' : 'Names'}`));
  function page(move = true) {
    const id = ids[g.step], p = PLACES[id];
    back.disabled = g.step < 0;
    next.textContent = g.step < 0 ? 'Show me the first one' : lastPage(g) ? 'Try the quiz' : 'Next';
    if (!id) {
      hook.textContent = region.intro;
      const had = document.activeElement?.name === 'which';
      panel.replaceChildren(h('div', { class: 'words' }, h('h1', null, region.name), hook), h('fieldset', { class: 'seg' }, h('legend', null, 'What to learn'), choice('names'), choice('capitals')), next);
      if (had) panel.querySelector(':checked').focus();
    } else {
      hook.textContent = hookFor(id, ask);
      const star = svg('svg', { viewBox: '-7 -7 14 14', 'aria-hidden': 'true' }, svg('path', { d: 'M0-5.6 1.4-1.8 5.4-1.7 2.2.8 3.4 4.7 0 2.4-3.4 4.7-2.2.8-5.4-1.7-1.4-1.8z' }));
      panel.replaceChildren(h('div', { class: 'words', role: 'status' },
        h('h1', null, label(id)),
        h('p', { class: 'fact' }, capitals ? `The capital of ${said(id)}` : [star, `${p.capital}, the ${{ state: 'state', province: 'provincial', territory: 'territorial' }[p.type]} capital`]), hook), h('div', { class: 'row' }, back, next));
    }
    paint(); if (move) frame();
  }
  function forward() {
    if (g.stage === 'lesson') { if (lastPage(g)) { startRound(g, 'name'); save(g); question(); } else { turnPage(g, 1); save(g); page(); } return; }
    if (g.phase !== 'shown') return;
    const was = g.stage; carryOn(g); save(g);
    if (g.stage === 'done') { store.markLearned(region.id, ask); return finished(); }
    question(g.stage !== was);
  }

  // ---------- the two rounds ----------
  function question(newRound) {
    say.textContent = ''; delete say.dataset.kind; hook.textContent = ''; next.textContent = 'Next'; next.hidden = true;
    if (g.stage === 'name') {
      panel.replaceChildren(h('h2', { class: 'prompt' }, capitals ? 'What\'s the capital of the blue place?' : 'What\'s the blue place called?'), list.el, say, hook, next);
      list.ask(g);
    } else {
      panel.replaceChildren(h('h2', { class: 'prompt' }, capitals ? 'Drag the capital onto the place it belongs to, or tap that place.' : 'Drag the name onto its place, or tap the place.'), tile.el, say, hook, next);
      tile.el.hidden = false; tile.set(label(asked(g)), true);
      if (newRound) say.textContent = `You\'ve named all ${NUMBER[n]}. Now put them on the map.`;
    }
    paint(); frame();
  }
  function shown(right, lead) {
    save(g); paint();
    say.textContent = right ? 'Right.' : lead; say.dataset.kind = right ? 'right' : 'missed';
    if (right) return;
    hook.textContent = hookFor(asked(g), ask); next.hidden = false;
    if (calm() || !matchMedia('(pointer: coarse)').matches) next.focus({ preventScroll: true });
  }
  function name(i) {
    if (g.stage !== 'name' || g.phase !== 'ask') return;
    const id = asked(g), right = reply(g, g.choices[i].id);
    list.show({ choice: i, blankRight: right }, id);
    shown(right, capitals ? `This is ${said(id)}, and its capital is ${PLACES[id].capital}.` : `This is ${said(id)}.`);
    if (right) wait(850).then(() => live && forward());
  }
  function drop(spot) {
    const id = asked(g);
    if (!spot || g.got.includes(spot)) { say.textContent = spot ? 'That one\'s already done. Try another.' : 'That didn\'t land in this region. Try again.'; say.dataset.kind = 'nothing'; return false; }
    const right = reply(g, spot);
    if (right) { shown(true); forward(); say.textContent ||= 'Right.'; say.dataset.kind = 'right'; return true; }
    tile.el.hidden = true;
    shown(false, capitals ? `That's ${said(spot)}. ${PLACES[id].capital} is in ${said(id)}, shown in yellow.` : `That's ${said(spot)}. ${start(said(id))} is shown in yellow.`);
    return false;
  }

  // ---------- the end ----------
  function finished() {
    const after = nextLesson(g, store.learned), here = after?.region === region.id, both = capitals && store.learned('names').includes(region.id);
    const skip = here && !capitals ? nextLesson(g, store.learned, true) : null;
    // A region needs only one introduction, so its second lesson opens on the first place.
    const open = to => go('game', newLesson(to.region, map, to.ask, to.region === region.id ? 0 : -1));
    const button = (id, text, onclick, main) => h('button', { type: 'button', id, class: main ? 'main-button' : 'plain-button', onclick }, text);
    panel.replaceChildren(h('div', { class: 'words' }, h('h1', null, `You know ${region.said || region.name}`),
      h('p', { class: 'hook' }, both ? `That's all ${NUMBER[n]} ${placeWord(region)} and their capitals.` : capitals ? `That's all ${NUMBER[n]} capitals.` : `That's all ${NUMBER[n]} ${placeWord(region)}, by name and on the map.`),
      after ? null : h('p', { class: 'hook' }, 'It was the last lesson, so you\'re ready for the whole map.')),
    h('div', { class: 'row' },
      after ? button('next-lesson', `Next: ${here ? `the ${after.ask}` : `${REGION[after.region].name}${after.ask === 'capitals' ? ' capitals' : ''}`}`, () => open(after), true)
        : button('play-place', 'Try Place It', () => { store.saveSetup({ ...store.setup(), mode: 'place', map, ask }); go('start'); }, true),
      skip && skip.region !== region.id ? button('skip', 'Skip to the next region', () => open(skip)) : null,
      capitals && !both && !here ? button('its-names', 'Learn the names', () => open({ region: region.id, ask: 'names' })) : null,
      button('again', 'Go over it again', () => open({ region: region.id, ask })),
      button('all-regions', 'All regions', () => go('regions', { setup: { map } }))));
    paint(); bar.show(`${n} of ${n} learned`, 1, 'Done'); frame();
  }

  const keys = e => {
    if (e.target.closest?.('dialog, button') && (e.key === 'Enter' || e.key === ' ')) return;
    if (e.target.name === 'which' && e.key.startsWith('Arrow')) return;
    if (g.stage === 'lesson' && (e.key === 'ArrowRight' || e.key === 'Enter')) forward();
    else if (g.stage === 'lesson' && e.key === 'ArrowLeft' && g.step >= 0) back.click();
    else if (g.stage === 'name' && g.phase === 'ask' && /^[1-5]$/.test(e.key) && g.choices[+e.key - 1]) name(+e.key - 1);
  };
  addEventListener('keydown', keys);

  return {
    el,
    begin() {
      if (g.stage === 'lesson' && g.step < 0 && !calm()) { // start with the whole map, then move in
        page(false); wait(700).then(() => { if (live && !main.framed) { main.framed = true; frame(1100); } });
      } else {
        if (g.stage === 'lesson') { page(g.step > 0); if (g.step < 1) frame(0); } // straight on from this region's other lesson, so the map stays put
        else if (g.stage === 'done') finished();
        else { if (g.phase === 'shown') carryOn(g); if (g.stage === 'done') finished(); else question(); }
      }
    },
    end() { live = false; removeEventListener('keydown', keys); tile.end(); main.destroy(); },
  };
}
