// Pieces shared by more than one mode: the bar along the top, the five choices, the typing box.
import { h } from './dom.js';
import { PLACES } from './places.js';
import { answersAre, current, tally } from './rules.js';
import { clock } from './words.js';

// quitText: what the "Quit?" box says. nothingToLose(): whether to leave without asking. show(where, share done, text on the right) updates the bar.
export function topBar({ go, quitText, timed, what = 'game', nothingToLose = () => false }) {
  const where = h('span', { class: 'where' }), fill = h('i'), side = h('output', { class: timed ? 'score time' : 'score' });
  const dialog = h('dialog', { class: 'ask', 'aria-labelledby': 'quit-title' },
    h('h2', { id: 'quit-title' }, `Quit this ${what}?`), h('p', null, quitText),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'plain-button', id: 'quit-yes', onclick: () => { dialog.close(); go('start'); } }, 'Quit'),
      h('button', { type: 'button', class: 'main-button', id: 'quit-no', onclick: () => dialog.close() }, what === 'game' ? 'Keep playing' : 'Keep going')));
  const el = h('header', { class: 'bar' },
    h('button', { type: 'button', class: 'plain-button', id: 'quit', onclick: () => (nothingToLose() ? go('start') : dialog.showModal()) }, 'Quit'),
    h('div', { class: 'progress' }, where, h('span', { class: 'track' }, fill)), side, dialog);
  return { el, side, show(text, share, right) { where.textContent = text; fill.style.width = `${100 * share}%`; if (right != null) side.textContent = right; } };
}
export function gameBar(g, { go }) {
  const { mode } = g.setup, timed = mode === 'race', n = g.ids.length;
  const bar = topBar({ go, timed, quitText: timed ? 'The clock is still running, and a race can\'t be picked up again later.' : 'You can pick it up again from the start screen.' });
  return {
    el: bar.el,
    update() {
      const matching = mode === 'match', done = Object.keys(matching ? g.links : g.results).length;
      bar.show(matching ? `${done} of ${n} joined` : `${Math.min(g.at + 1, n)} of ${n}`, done / n,
        timed ? clock(g.ms) : matching && g.phase !== 'over' ? '' : `Score ${tally(g).points}`);
    },
    time(text) { bar.side.textContent = text; },
  };
}

// Up to five buttons. With `pickOnly`, a tap selects instead of answering (used when there's a second part to answer).
export function choiceList(reply, pickOnly) {
  let g = null;
  const buttons = Array.from({ length: 5 }, (_, i) => h('button', { type: 'button', class: 'choice', id: `choice-${i + 1}`, onclick: () => reply({ choice: i }) }));
  const el = h('div', { class: 'choices', role: 'group', 'aria-label': 'Choices' }, buttons);
  return {
    el, buttons,
    ask(game) { g = game; buttons.forEach((b, i) => { b.hidden = !g.choices[i]; if (b.hidden) return; b.textContent = g.choices[i].text; b.disabled = false; b.removeAttribute('data-state'); if (pickOnly) b.setAttribute('aria-pressed', 'false'); }); },
    select(i) { buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); },
    show(last, id) {
      buttons.forEach((b, i) => {
        if (!g.choices[i]) return;
        const c = g.choices[i], isAnswer = c.id === id && !c.trap;
        b.disabled = true;
        if (isAnswer) b.setAttribute('data-state', last.blankRight ? 'right' : 'missed');
        else if (last.choice === i) b.setAttribute('data-state', 'wrong');
      });
    },
  };
}

// One text box that stays put between questions, so an on-screen keyboard doesn't keep closing.
// With `onType`, the sentence shows the answer, so a wrong one stays in the box, marked in red. So does a misspelled one, to compare.
export function typeBox(reply, onNext, label, onType) {
  let open = false, g = null;
  const input = h('input', { type: 'text', id: 'typed', 'aria-label': label, placeholder: label, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go' });
  if (onType) input.addEventListener('input', () => { if (open) onType(input.value); });
  const skip = h('button', { type: 'button', class: 'plain-button', id: 'skip', onclick: () => { if (open) reply({ giveUp: true }); input.focus(); } }, 'I don\'t know');
  const go = h('button', { type: 'submit', class: 'main-button', id: 'answer' }, 'Answer');
  const el = h('form', { class: 'typing', onsubmit: e => { e.preventDefault(); if (open) reply({ text: input.value }); else onNext(); } }, input, h('div', { class: 'row' }, skip, go));
  return {
    el, input,
    ask(game) { g = game; open = true; input.value = ''; input.enterKeyHint = 'go'; input.removeAttribute('data-state'); skip.hidden = go.hidden = false; input.focus({ preventScroll: true }); },
    show(last, id) {
      open = false; input.enterKeyHint = 'next'; skip.hidden = go.hidden = true; // Return goes on to the next one now
      if ((onType || last.misspelled) && !last.blankRight) { if (input.value.trim()) input.setAttribute('data-state', 'wrong'); return; }
      input.value = answersAre(g.setup) === 'capitals' ? PLACES[id].capital : PLACES[id].name;
      input.setAttribute('data-state', last.blankRight ? 'right' : 'missed');
    },
  };
}
