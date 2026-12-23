// Place It, Race It and Name It: everything played on the map.
import { h, wait, calm } from './dom.js';
import { MapView } from './mapview.js';
import { PLACES, MAPS } from './places.js';
import { GUESSES, answer, current, drop, next } from './rules.js';
import { afterDrop, afterNaming, clock } from './words.js';
import { gameBar, choiceList, typeBox } from './parts.js';

// The small places each enlarged box is there for.
export const ENLARGED = { ne: ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD'], mar: ['PE', 'NS', 'NB'] };
const BOX_NAMES = { ne: 'Northeast, enlarged', mar: 'Maritimes, enlarged' };

export function mapGame(ctx, g) {
  const { data, go, save } = ctx, s = g.setup, map = MAPS[s.map];
  const naming = s.mode === 'name', racing = s.mode === 'race', capitals = s.ask === 'capitals';
  const label = id => (capitals ? PLACES[id].capital : PLACES[id].name);
  const enlarged = new Set(map.boxes.flatMap(b => ENLARGED[b]));
  let live = true, busy = racing, held = false;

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

  const main = new MapView(mainHost, data[s.map], { ids: map.ids, zoomable: true, water: true, enlarged, onTap: (x, y, kind) => { if (held && !busy) land(find(x, y, kind === 'mouse' ? 6 : 14)); } });
  const boxes = map.boxes.map((b, i) => new MapView(boxHosts[i].querySelector('.view'), data[b], { ids: map.ids }));
  boxes.forEach((b, i) => boxHosts[i].addEventListener('click', e => { if (held && !busy) land(find(e.clientX, e.clientY, 12)); }));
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
  const tile = h('button', { type: 'button', class: 'tile', id: 'tile' }, h('span', { class: 'grip', 'aria-hidden': 'true' }), h('span', { class: 'word' }));
  const pips = racing ? null : h('div', { class: 'pips', role: 'img' });
  function find(x, y, slop) { for (const v of [...boxes, main]) { const id = v.hit(x, y, slop); if (id) return id; } return null; }

  function setTile() {
    tile.querySelector('.word').textContent = label(current(g));
    tile.setAttribute('aria-label', `${label(current(g))}. Drag onto the map, or press and then tap a place.`);
    setPips();
  }
  function setPips() {
    if (!pips) return;
    const left = GUESSES - g.wrong.length;
    pips.replaceChildren(h('span', null, 'Guesses left'), ...Array.from({ length: GUESSES }, (_, i) => h('i', { class: i < left ? 'on' : '' })));
    pips.setAttribute('aria-label', `Guesses left: ${left}`);
  }
  function hold(on) { held = on; tile.classList.toggle('held', on); el.classList.toggle('aiming', on); }

  function land(guess) {
    const target = current(g), result = drop(g, guess);
    say.textContent = afterDrop(g, result, target, guess);
    say.dataset.kind = result.kind;
    refresh();
    if (result.kind === 'right') { save(g); advance(); }
    else if (result.kind === 'missed') { save(g); setPips(); hold(false); tile.hidden = true; nextButton.hidden = false; reveal([target]); }
    else { save(g); setTile(); }
    return result;
  }

  tile.addEventListener('pointerdown', e => {
    if (busy || g.phase !== 'ask' || e.button > 0) return;
    e.preventDefault();
    tile.setPointerCapture(e.pointerId);
    // Keep the drop point clear of the fingertip.
    const lift = e.pointerType === 'touch' ? 46 : 0, slop = e.pointerType === 'touch' ? 14 : 7;
    const from = [e.clientX, e.clientY];
    let ghost = null, tip = null;
    const move = ev => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 6) return;
        hold(false);
        ghost = h('div', { class: 'ghost' }, h('span', null, label(current(g))));
        el.append(ghost); tile.classList.add('away');
      }
      tip = [ev.clientX, ev.clientY - lift];
      ghost.style.transform = `translate(${tip[0]}px, ${tip[1]}px)`;
      // Slide the label sideways near an edge so the whole name stays readable; the point doesn't move.
      const half = ghost.firstChild.offsetWidth / 2, over = Math.max(0, half + 6 - tip[0]) - Math.max(0, tip[0] + half + 6 - innerWidth);
      ghost.style.setProperty('--slide', `${over}px`);
      const id = find(tip[0], tip[1], slop);
      every(v => v.hover(id));
      ghost.toggleAttribute('data-over', !!id);
    };
    const up = ev => {
      tile.removeEventListener('pointermove', move); tile.removeEventListener('pointerup', up); tile.removeEventListener('pointercancel', up);
      every(v => v.hover(null));
      if (!ghost) { if (ev.type === 'pointerup') { hold(!held); if (held) say.textContent = 'Now tap its place on the map.'; } return; }
      const was = ghost, home = tile.getBoundingClientRect();
      tile.classList.remove('away');
      const back = () => { was.classList.add('back'); was.style.transform = `translate(${home.left + home.width / 2}px, ${home.top + home.height / 2}px)`; wait(calm() ? 0 : 220).then(() => was.remove()); };
      if (ev.type !== 'pointerup' || !live || g.phase !== 'ask') return back();
      const overTray = document.elementFromPoint(...tip)?.closest('.tray, .bar');
      if (overTray) { say.textContent = ''; return back(); }
      const result = land(find(tip[0], tip[1], slop));
      if (result.kind === 'right') was.remove(); else back();
    };
    tile.addEventListener('pointermove', move); tile.addEventListener('pointerup', up); tile.addEventListener('pointercancel', up);
  });
  // Keyboard and switch users can press the tile, then tap a place.
  tile.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hold(!held); } });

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
      tile.hidden = false; tile.classList.remove('fresh'); void tile.offsetWidth; tile.classList.add('fresh');
      setTile(); refresh(); main.goHome();
    }
  }

  if (naming) {
    picker = s.by === 'pick' ? choiceList(reply) : typeBox(reply, () => advance(), capitals ? 'Name its capital' : 'Name this place');
    tray.append(h('h2', { class: 'prompt' }, capitals ? 'What\'s the capital of the blue place?' : 'What\'s the blue place called?'), picker.el, say, nextButton);
  } else {
    tray.append(...[pips, tile, say, nextButton].filter(Boolean));
    say.textContent = capitals ? 'Drag the capital onto the place it belongs to.' : 'Drag the name onto its place.';
  }

  // ---------- Race It ----------
  let raf = 0;
  async function race() {
    const big = h('div', { class: 'countdown', role: 'status' }); sheet.append(big);
    tile.querySelector('.word').textContent = 'Get ready'; tile.disabled = true;
    for (const n of [3, 2, 1]) { big.replaceChildren(h('span', null, String(n))); await wait(800); if (!live) return; }
    big.remove(); tile.disabled = false; busy = false; ask();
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
        const id = current(g); if (naming) { picker.ask(g); picker.show(g.last, id); say.textContent = afterNaming(g, g.last, id); } else { tile.hidden = true; setPips(); say.textContent = `${PLACES[id].name} is shown in yellow.`; }
        nextButton.hidden = false; refresh();
      } else ask();
    },
    end() { live = false; cancelAnimationFrame(raf); removeEventListener('keydown', keys); every(v => v.destroy()); },
  };
}
