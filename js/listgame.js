// List It: type every name from memory. They join the list in alphabetical order, and hints help with the ones that won't come.
import { h } from './dom.js';
import { PLACES, MAPS } from './places.js';
import { addToList, endList, isStrict, takeHint, tally, unlisted } from './rules.js';
import { findAnswer, wholeAnswer } from './answers.js';
import { cluesFor } from './clues.js';
import { afterListing } from './words.js';
import { topBar } from './parts.js';

export function listGame({ go, save }, g) {
  const { ask, map } = g.setup, capitals = ask === 'capitals', strict = isStrict(g.setup), n = g.ids.length;
  const label = id => (capitals ? PLACES[id].capital : PLACES[id].name), noun = capitals ? 'capitals' : MAPS[map].what;
  const named = ids => ids.filter(id => g.results[id]?.right).length;
  // Both countries at once get a list each.
  const groups = [['Canada', 'ca'], ['United States', 'us']].map(([title, country]) => ({ title, ids: g.ids.filter(id => PLACES[id].country === country).sort((a, b) => label(a).localeCompare(label(b), 'en')) })).filter(x => x.ids.length);
  let fresh = null, waiting = 0;

  // ---------- the page ----------
  const bar = topBar({ go, quitText: 'You can pick it up again from the start screen.', nothingToLose: () => g.phase === 'over' || !named(g.ids) });
  const sure = h('dialog', { class: 'ask', 'aria-labelledby': 'stop-title' });
  const stop = h('button', { type: 'button', class: 'plain-button', id: 'stop', onclick: () => {
    const left = unlisted(g).length;
    sure.replaceChildren(h('h2', { id: 'stop-title' }, 'Show the rest?'), h('p', null, `This ends the game. The ${left === 1 ? 'one' : left} you haven't named will go on the list in yellow.`),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'plain-button', id: 'stop-yes', onclick: () => { sure.close(); endList(g); save(g); fresh = null; over(); } }, 'Show the rest'), h('button', { type: 'button', class: 'main-button', id: 'stop-no', onclick: () => { sure.close(); input.focus({ preventScroll: true }); } }, 'Keep going')));
    sure.showModal();
  } }, 'Show the rest');
  bar.side.replaceWith(stop);

  const what = capitals ? 'a capital' : { us: 'a state', ca: 'a province or territory', na: 'a state, province or territory' }[map];
  const input = h('input', { type: 'text', id: 'typed', 'aria-label': `Type ${what}`, placeholder: capitals ? 'Type a capital' : 'Type a name', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'enter' });
  const hintButton = h('button', { type: 'button', class: 'plain-button', id: 'hint', onclick: () => { takeHint(g, cluesFor(g.ids[0], ask).length); save(g); say.textContent = ''; showHint(); top(); input.focus({ preventScroll: true }); } });
  const say = h('p', { class: 'say', role: 'status', 'aria-live': 'polite' }), clue = h('p', { class: 'clue', 'aria-live': 'polite' });
  const form = h('form', { class: 'typing', onsubmit: e => { e.preventDefault(); enter(); } }, input, hintButton);
  const entry = h('div', { class: 'entry' }, form, h('div', { class: 'notes' }, say, clue)), rolls = h('div', { class: 'rolls', 'data-groups': groups.length });
  const paper = h('div', { class: 'paper' }, entry, rolls), top = () => { paper.scrollTop = 0; }; // on a phone, hints and messages can be scrolled out of sight
  const el = h('main', { class: 'listing', 'data-ask': ask }, bar.el, h('section', { class: 'sheet plate' }, paper), sure);

  function paint() {
    const total = named(g.ids);
    bar.show(`${total}/${n} ${n === 1 && noun.endsWith('s') ? noun.slice(0, -1) : noun}`, total / n);
    rolls.replaceChildren(...groups.map(({ title, ids }) => {
      const shown = ids.filter(id => g.results[id]);
      return h('section', null, groups.length > 1 && h('h2', null, `${title} ${named(ids)}/${ids.length}`),
        shown.length ? h('ul', { class: 'roll' }, shown.map(id => h('li', { class: id === fresh ? 'fresh' : null, 'data-id': id, 'data-state': g.results[id].right ? null : 'missed' }, label(id),
          capitals && h('small', null, `, ${PLACES[id].name}`), g.results[id].tries > 1 && h('small', { class: 'hinted' }, ' (hint)'))))
          : groups.length === 1 && h('p', { class: 'empty' }, 'They\'ll go here in alphabetical order.'));
    }));
    if (fresh) rolls.querySelector('.fresh')?.scrollIntoView({ block: 'nearest' });
  }
  function showHint() {
    const clues = g.hint && cluesFor(g.hint.id, ask), step = g.hint?.step || 0;
    clue.textContent = clues ? clues.slice(0, step).join(' ') : '';
    hintButton.textContent = !clues || step === clues.length ? 'Hint' : step === clues.length - 1 ? 'Tell me' : 'Another hint';
  }

  // ---------- typing ----------
  function add(found) {
    // With strict spelling, a missing name that's nearly right stays off the list until it's spelled in full.
    const refused = strict && (found.typo || found.short) && g.ids.includes(found.id) && !g.results[found.id];
    const result = refused ? 'refused' : found.id ? addToList(g, found.id) : null;
    say.textContent = afterListing(g, found, result); say.dataset.kind = result === 'added' ? 'right' : 'nothing';
    if (result !== 'added') { top(); return false; }
    input.value = ''; fresh = found.id; save(g);
    if (g.phase === 'over') over(); else { showHint(); paint(); }
    return true;
  }
  function enter() {
    clearTimeout(waiting);
    if (g.phase !== 'ask') return;
    const found = findAnswer(input.value, ask, strict);
    if (found.empty) { input.value = ''; return; } // often just a Return after a name that has already gone on
    if (!add(found) && !(strict && (found.typo || found.short))) input.select(); // a name that's nearly right only needs a letter or two changed
  }
  // A whole name goes on as soon as it's typed. One that's already there waits, in case more is coming.
  input.addEventListener('input', e => {
    if (e.isComposing || g.phase !== 'ask') return;
    clearTimeout(waiting);
    const whole = wholeAnswer(input.value, ask, strict), put = () => { if (g.phase === 'ask' && !g.results[whole.id]) add({ id: whole.id, typo: false }); };
    if (!whole || !g.ids.includes(whole.id) || g.results[whole.id]) return;
    if (whole.wait) waiting = setTimeout(put, 600); else put();
  });

  // ---------- the end ----------
  function over() {
    const t = tally(g), all = !t.missed.length;
    stop.disabled = true; stop.style.visibility = 'hidden'; paint(); // keeps its place, so the tally doesn't shift
    const got = [t.firstTry && `${t.firstTry === n ? 'all of them' : t.firstTry} on your own`, t.later && `${t.later === n ? 'all of them' : t.later} with a hint`].filter(Boolean).join(' and ');
    entry.replaceChildren(h('div', { class: 'finish' }, h('h1', null, all ? `That's all ${n} ${noun}.` : `You named ${n - t.missed.length} of ${n}.`),
      h('p', null, all ? `You got ${got}.` : `The other ${t.missed.length === 1 ? 'one is' : `${t.missed.length} are`} in yellow.`)),
    h('button', { type: 'button', class: 'main-button', id: 'check', onclick: () => go('results', g) }, 'See your score'));
    if (!all) rolls.querySelector('[data-state=missed]')?.scrollIntoView({ block: 'nearest' });
  }

  return {
    el,
    begin() {
      if (g.phase === 'over') return over();
      showHint(); paint(); input.focus({ preventScroll: true });
    },
    end() { clearTimeout(waiting); },
  };
}
