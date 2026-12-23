// Place It, Race It and Name It: everything played on the map.
import { h, wait, calm } from './dom.js';
import { MapView } from './mapview.js';
import { PLACES, MAPS } from './places.js';
import { GUESSES, answer, current, drop, next, spent } from './rules.js';
import { afterDrop, afterNaming, clock } from './words.js';
import { gameBar, choiceList, typeBox } from './parts.js';
import { nameTile } from './drag.js';

// The small places each enlarged box is there for.
export const ENLARGED = { ne: ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD'], mar: ['PE', 'NS', 'NB'] };
const BOX_NAMES = { ne: 'Northeast, enlarged', mar: 'Maritimes, enlarged' };

export function mapGame(ctx, g) {
  const { data, go, save } = ctx, s = g.setup, map = MAPS[s.map];
  const naming = s.mode === 'name', racing = s.mode === 'race', capitals = s.ask === 'capitals';
  const label = id => (capitals ? PLACES[id].capital : PLACES[id].name);
  const enlarged = new Set(map.boxes.flatMap(b => ENLARGED[b]));
  let live = true, busy = racing;

  // ---------- the page ----------
  const bar = gameBar(g, ctx);
  const mainHost = h('div', { class: 'view' });
  const zoom = h('div', { class: 'zoom' },
    h('button', { type: 'button', 'aria-label': 'Zoom in', onclick: () => main.zoomAbout(1.8, undefined, undefined, 260) }, '+'),
    h('button', { type: 'button', 'aria-label': 'Zoom out', onclick: () => main.zoomAbout(1 / 1.8, undefined, undefined, 260) }, '\u2212'));
  const sheet = h('section', { class: 'sheet', 'aria-label': `Map of ${map.name}` }, mainHost, zoom);
  const boxHosts = map.boxes.map(b => h('figure', { class: 'box', 'data-box': b }, h('div', { class: 'view' }), h('figcaption', null, BOX_NAMES[b])));
  const say = h('p', { class: 'say', role: 'status', 'aria-live': 'polite' });
  const nextButton = h('button', { type: 'button', class: 'main-button', id: 'next', hidden: true, onclick: () => advance() }, 'Next');
  const tray = h('section', { class: 'tray' });
  const el = h('main', { class: 'play', 'data-kind': naming ? 'name' : 'drag', 'data-by': naming ? s.by : null, 'data-boxes': naming ? 1 : boxHosts.length },
    bar.el, sheet, h('div', { class: 'boxes' }, boxHosts), tray);

  const main = new MapView(mainHost, data[s.map], { ids: map.ids, zoomable: true, water: true, enlarged, onTap: (x, y, kind) => tile?.tapped(x, y, kind) });
  const boxes = map.boxes.map((b, i) => new MapView(boxHosts[i].querySelector('.view'), data[b], { ids: map.ids }));
  boxHosts.forEach(b => b.addEventListener('click', e => tile?.tapped(e.clientX, e.clientY, e.pointerType)));
  const views = [main, ...boxes], every = fn => views.forEach(fn);
  // When a keyboard opens or the iPad is turned, keep the place being asked about in view.
  main.onResize = () => { if (naming && g.phase === 'ask' && main.view.z === 1) main.goHome(0, current(g)); };

  function refresh() {
    every(v => {
      v.clear();
      for (const [id, r] of Object.entries(g.results)) {
        v.setState(id, r.right ? 'right' : 'missed');
        if (!naming || g.phase === 'over') v.setName(id, capitals ? 'capital' : 'name');
      }
      for (const id of g.wrong) v.setState(id, 'wrong');
      if (naming && g.phase === 'ask') v.setState(current(g), 'ask');
      if (naming && g.phase === 'shown' && !g.last.right && s.coach && g.last.other && g.last.other !== current(g)) v.setState(g.last.other, 'wrong');
      v.spotlight = naming || g.phase === 'shown' ? current(g) || null : null;
      v.annotate();
    });
    bar.update();
  }
  const boxOf = id => map.boxes.findIndex(b => ENLARGED[b].includes(id));
  const boxShown = i => i >= 0 && boxHosts[i].offsetParent !== null && boxHosts[i].clientHeight > 60;

  // Make sure a place can be seen: in its box, or by zooming the map to it.
  function reveal(ids) {
    main.resize(); // an explanation may have just changed the room for the map
    const small = ids.filter(id => main.sizeOf(id) < (naming ? 40 : 26) && !boxShown(boxOf(id)));
    if (small.length) main.zoomTo(ids, ids.length > 1 ? 0.55 : 0.2, 6); else main.goHome(undefined, ids[0]);
  }

  function advance() {
    if (!live || g.phase !== 'shown') return;
    next(g, data); save(g);
    if (g.phase === 'over') { refresh(); busy = true; wait(calm() ? 0 : 650).then(() => live && go('results', g)); return; }
    ask();
  }

  // ---------- Place It and Race It ----------
  const tile = naming ? null : nameTile({ page: el, views: [...boxes, main], ready: () => live && !busy && g.phase === 'ask', askFirst: !racing,
    land: id => land(id).kind === 'right', blocked: id => spent(g, id) && afterDrop(g, { kind: spent(g, id) }, current(g), id),
    say: text => { say.textContent = text; say.dataset.kind = 'nothing'; } });
  const pips = racing ? null : h('div', { class: 'pips', role: 'img' });

  function setPips() {
    if (!pips) return;
    const left = GUESSES - g.wrong.length;
    pips.replaceChildren(h('span', null, 'Guesses left'), ...Array.from({ length: GUESSES }, (_, i) => h('i', { class: i < left ? 'on' : '' })));
    pips.setAttribute('aria-label', `Guesses left: ${left}`);
  }
  function land(guess) {
    const target = current(g), result = drop(g, guess);
    say.textContent = afterDrop(g, result, target, guess);
    say.dataset.kind = result.kind;
    refresh(); save(g); setPips();
    if (result.kind === 'right') advance();
    else if (result.kind === 'missed') { tile.el.hidden = true; nextButton.hidden = false; reveal([target]); }
    return result;
  }

  // ---------- Name It ----------
  let picker = null;
  function reply(r) {
    if (busy || g.phase !== 'ask') return;
    const id = current(g), last = answer(g, r);
    if (last.empty) return;
    if (last.code) { say.textContent = 'Type the full name. Postal codes don\'t count, but that didn\'t use up your guess.'; say.dataset.kind = 'nothing'; return; }
    say.textContent = afterNaming(g, last, id); say.dataset.kind = last.right ? 'right' : 'missed';
    refresh(); save(g); picker.show(last, id);
    if (last.right) wait(last.typo ? 1900 : 850).then(() => live && advance());
    else {
      nextButton.hidden = false;
      if (s.coach && last.other && last.other !== id && map.ids.includes(last.other)) reveal([id, last.other]);
      if (s.by === 'pick') nextButton.focus({ preventScroll: true });
    }
  }

  // ---------- each question ----------
  function ask() {
    nextButton.hidden = true;
    if (naming) {
      say.textContent = ''; delete say.dataset.kind;
      const id = current(g), i = Math.max(0, boxOf(id));
      boxHosts.forEach((b, j) => { b.hidden = j !== i; });
      picker.ask(g);
      refresh();
      main.goHome(260, id);
      requestAnimationFrame(() => { if (!live || current(g) !== id) return; const tiny = main.sizeOf(id) < 40 && !boxShown(boxOf(id)); if (tiny) wait(calm() ? 0 : 420).then(() => live && current(g) === id && g.phase === 'ask' && main.zoomTo([id], 0.2, 6)); });
    } else {
      tile.el.hidden = false; tile.set(label(current(g)), true);
      setPips(); refresh(); main.goHome();
    }
  }

  if (naming) {
    picker = s.by === 'pick' ? choiceList(reply) : typeBox(reply, () => advance(), capitals ? 'Name its capital' : 'Name this place');
    tray.append(h('h2', { class: 'prompt' }, capitals ? 'What\'s the capital of the blue place?' : 'What\'s the blue place called?'), picker.el, say, nextButton);
  } else {
    tray.append(...[pips, tile.el, say, nextButton].filter(Boolean));
    say.textContent = capitals ? 'Drag the capital onto the place it belongs to, or tap that place.' : 'Drag the name onto its place, or tap the place.';
  }

  // ---------- Race It ----------
  let raf = 0;
  async function race() {
    const big = h('div', { class: 'countdown', role: 'status' }); sheet.append(big);
    tile.set('Get ready'); tile.el.disabled = true;
    for (const n of [3, 2, 1]) { big.replaceChildren(h('span', null, String(n))); await wait(800); if (!live) return; }
    big.remove(); tile.el.disabled = false; busy = false; ask();
    const began = performance.now() - g.ms;
    const tick = () => { if (!live || g.phase === 'over') return; g.ms = performance.now() - began; bar.time(clock(g.ms)); raf = requestAnimationFrame(tick); };
    tick();
  }

  const keys = e => {
    if (e.target.closest?.('input') || !naming || s.by !== 'pick') return;
    if (/^[1-5]$/.test(e.key) && g.phase === 'ask') reply({ choice: +e.key - 1 });
  };
  addEventListener('keydown', keys);

  return {
    el,
    begin() {
      if (racing) race();
      else if (g.phase === 'shown') { // picked up again after a reload, mid-answer
        const id = current(g); if (naming) { picker.ask(g); picker.show(g.last, id); say.textContent = afterNaming(g, g.last, id); } else { tile.el.hidden = true; setPips(); say.textContent = `${PLACES[id].name} is shown in yellow.`; }
        nextButton.hidden = false; refresh();
      } else ask();
    },
    end() { live = false; cancelAnimationFrame(raf); removeEventListener('keydown', keys); tile?.end(); every(v => v.destroy()); },
  };
}
