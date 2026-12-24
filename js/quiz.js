// Capital Quiz and Reverse Quiz: finish the sentence.
import { h, wait } from './dom.js';
import { PLACES, MAPS } from './places.js';
import { answer, asksForType, current, next } from './rules.js';
import { afterQuiz, notCounted, said } from './words.js';
import { gameBar, choiceList, typeBox } from './parts.js';

export function quizGame(ctx, g) {
  const { data, go, save } = ctx, s = g.setup, capitalQuiz = s.mode === 'capital', typed = s.by === 'type', typeAsked = asksForType(s);
  let live = true, type = null, choice = null;
  const bar = gameBar(g, ctx);
  const say = h('p', { class: 'say', role: 'status', 'aria-live': 'polite' });
  const nextButton = h('button', { type: 'button', class: 'main-button', id: 'next', hidden: true, onclick: () => advance() }, 'Next');

  // The sentence keeps the same elements from question to question; only the words change.
  const lead = h('span'), middle = h('span');
  const typeButtons = MAPS[s.map].types.map(t => h('button', { type: 'button', id: `type-${t}`, 'data-type': t, 'aria-pressed': 'false', onclick: () => pickType(t) }, t));
  const types = h('span', { class: 'types', role: 'group', 'aria-label': 'State, province or territory' }, typeButtons);
  const blank = h('span', { class: 'blank' });
  const box = typed ? typeBox(reply, () => advance(), capitalQuiz ? 'Capital' : 'Name', text => { blank.textContent = text; }) : null;
  const list = typed ? null : choiceList(c => (typeAsked ? pickChoice(c.choice) : reply(c)), typeAsked);
  const check = !typed && typeAsked ? h('button', { type: 'button', class: 'main-button', id: 'check', onclick: () => reply({ choice }) }, 'Answer') : null;
  const sentence = h('p', { class: 'sentence' }, lead, typeAsked && types, middle, blank, '.');
  const paper = h('div', { class: 'paper' }, sentence, typed ? box.el : list.el, h('div', { class: 'after' }, say, check, nextButton));
  const el = h('main', { class: 'quiz', 'data-by': s.by }, bar.el, h('section', { class: 'sheet plate' }, paper));
  const down = () => { paper.scrollTop = paper.scrollHeight; }; // on a small screen, what the game says and the button after it can be out of sight

  function pickType(t) {
    if (g.phase !== 'ask') return;
    type = t; typeButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === t))); ready();
    if (typed) box.input.focus({ preventScroll: true });
  }
  function pickChoice(i) { if (g.phase !== 'ask') return; choice = i; list.select(i); blank.textContent = g.choices[i].text; ready(); }
  const ready = () => { if (!check) return; check.disabled = type == null || choice == null; if (!check.disabled) down(); };

  function reply(r) {
    if (g.phase !== 'ask') return;
    if (typeAsked && !type && !r.giveUp) { say.textContent = 'Pick the type in the sentence too.'; down(); return; }
    const id = current(g), last = answer(g, { ...r, type });
    if (last.empty) return;
    if (last.code || last.short) { say.textContent = notCounted(last); down(); return; }
    save(g); showAnswer(last, id);
    if (last.right) wait(last.typo ? 1900 : 850).then(() => live && advance());
    else if (!typed) nextButton.focus({ preventScroll: true });
  }
  function showAnswer(last, id) {
    say.textContent = afterQuiz(g, last, id); say.dataset.kind = last.right ? 'right' : 'missed';
    blank.textContent = capitalQuiz ? PLACES[id].capital : said(id);
    blank.dataset.state = last.blankRight ? 'right' : 'missed';
    if (typeAsked) typeButtons.forEach(b => {
      const mine = b.dataset.type === last.type, correct = b.dataset.type === PLACES[id].type;
      b.disabled = true;
      if (correct) b.dataset.state = mine ? 'right' : 'missed'; else if (mine) b.dataset.state = 'wrong';
    });
    (typed ? box : list).show(last, id);
    if (check) check.hidden = true;
    nextButton.hidden = last.right;
    bar.update(); down();
  }
  function advance() {
    if (!live || g.phase !== 'shown') return;
    next(g, data); save(g);
    if (g.phase === 'over') go('results', g); else ask();
  }
  function ask() {
    const id = current(g), p = PLACES[id], name = said(id), Name = name[0].toUpperCase() + name.slice(1);
    type = null; choice = null;
    lead.textContent = capitalQuiz ? (typeAsked ? `${Name} is a ` : `The capital of ${name} is `) : typeAsked ? `${p.capital} is the capital of the ` : `${p.capital} is the capital of `;
    middle.textContent = !typeAsked ? '' : capitalQuiz ? ' and its capital is ' : ' of ';
    blank.textContent = ''; delete blank.dataset.state;
    typeButtons.forEach(b => { b.disabled = false; delete b.dataset.state; b.setAttribute('aria-pressed', 'false'); });
    say.textContent = ''; delete say.dataset.kind; nextButton.hidden = true;
    if (check) { check.hidden = false; check.disabled = true; }
    (typed ? box : list).ask(g);
    bar.update(); paper.scrollTop = 0;
  }
  const keys = e => { if (e.target.closest?.('input') || typed || !/^[1-5]$/.test(e.key) || g.phase !== 'ask') return; if (typeAsked) pickChoice(+e.key - 1); else reply({ choice: +e.key - 1 }); };
  addEventListener('keydown', keys);

  return {
    el,
    begin() { const shown = g.phase === 'shown' && g.last; ask(); if (shown) showAnswer(g.last, current(g)); },
    end() { live = false; removeEventListener('keydown', keys); },
  };
}
