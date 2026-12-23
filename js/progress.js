// The "Your progress" menu on the start screen: what's saved, a code to copy or load, and a way to delete it all.
import { h, wait } from './dom.js';
import { fromCode, toCode } from './code.js';
import { count } from './words.js';
import * as store from './store.js';

const PROBLEMS = {
  empty: 'Paste or type a code first.',
  letters: 'Codes only use the numbers 0 to 9 and the letters A to F.',
  mistake: 'That code has a mistake, or part of it is missing. Check it and try again.',
  newer: 'That code is from a newer version of the game. Reload this page, then try again.',
};
const list = parts => parts.filter(Boolean).join(' and ');

// refresh(): redraws the start screen after something has changed.
export function progressMenu(refresh) {
  let changed = false;
  const dialog = h('dialog', { class: 'ask saved', 'aria-labelledby': 'progress-title',
    onclose: () => { if (changed) refresh(); },
    onclick: e => { // a tap outside closes it
      const r = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
    } });
  const title = text => h('h2', { id: 'progress-title' }, text);
  const button = (id, text, onclick, main) => h('button', { type: 'button', id, class: main ? 'main-button' : 'plain-button', onclick }, text);
  const focusDone = () => dialog.querySelector('#progress-done').focus({ preventScroll: true });

  function main(message) {
    const p = store.progress(), lessons = p.learned.names.length + p.learned.capitals.length, scores = Object.keys(p.best).length, total = lessons + scores;
    const done = list([lessons && `finished ${count(lessons, 'lesson')}`, scores && `set ${count(scores, 'best score')}`]);
    const summary = total ? `You've ${done}. ${total === 1 ? 'It\'s' : 'They\'re'} saved in this browser, on this device only.`
      : p.game ? 'You have an unfinished game, saved in this browser, on this device only.'
        : 'Nothing yet. Your best scores and finished lessons will be saved in this browser, on this device only.';

    const parts = [title('Your progress'), h('p', null, summary)];
    // Only iPhones and iPads say whether the page was opened from the Home Screen.
    if ((total || p.game) && navigator.standalone === false) parts.push(h('p', { class: 'small' }, 'Safari can clear this if you go a week without playing. Adding the game to your Home Screen prevents that, and a code will move your progress there.'));

    if (total) {
      const code = h('output', { class: 'code', id: 'code' }, toCode(p));
      const copy = button('copy', 'Copy code', async () => {
        try { await navigator.clipboard.writeText(code.textContent); copy.textContent = 'Copied'; } catch {
          getSelection().selectAllChildren(code); copy.textContent = 'Now press and hold the code to copy it';
        }
        await wait(2600); copy.textContent = 'Copy code';
      });
      parts.push(h('section', { class: 'take' }, h('h3', null, 'Take it to another device'), code, copy,
        h('p', { class: 'small' }, `Load it in the same menu there, or keep it as a backup.${p.game ? ' Your unfinished game stays here.' : ''}`)));
    }

    const box = h('textarea', { id: 'load-code', rows: '2', 'aria-label': 'Code to load', placeholder: 'Paste or type a code', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go' });
    const status = h('p', { class: 'status', role: 'status' }, message || '');
    const load = () => {
      const found = fromCode(box.value);
      if (found.problem) { status.textContent = PROBLEMS[found.problem]; status.dataset.kind = 'problem'; box.focus(); return; }
      const added = store.addProgress(found), news = list([added.lessons && count(added.lessons, 'lesson'), added.scores && count(added.scores, 'best score')]);
      if (news) changed = true;
      main(news ? `Added ${news}.${added.kept ? ' Scores that were already as good stayed as they were.' : ''}` : 'You already have everything in that code.');
      focusDone();
    };
    box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); load(); } });
    parts.push(h('section', null, h('h3', null, 'Load a code'), h('div', { class: 'load' }, box, button('load', 'Load', load)), status));

    parts.push(h('div', { class: 'row' }, total || p.game ? button('delete', 'Delete progress', () => sure(total)) : null, button('progress-done', 'Done', () => dialog.close(), true)));
    dialog.replaceChildren(...parts);
  }

  function sure(hasCode) {
    dialog.replaceChildren(...[title('Delete your progress?'),
      h('p', null, 'This erases your best scores, your finished lessons and any unfinished game from this device. You can\'t undo it.'),
      hasCode ? h('p', null, 'If you might want your scores and lessons back, copy the code first.') : null,
      h('div', { class: 'row' }, button('delete-no', 'Keep it', () => main()), button('delete-yes', 'Delete', () => { store.deleteProgress(); changed = true; main('Deleted.'); focusDone(); }, true))].filter(Boolean));
    dialog.querySelector('#delete-no').focus();
  }

  function open() {
    changed = false;
    // Filled in only once it's open. Otherwise the text box can take the focus and bring up a keyboard.
    dialog.replaceChildren(); dialog.showModal(); main(); focusDone();
  }
  return { dialog, button: h('button', { type: 'button', class: 'plain-button corner', id: 'progress', onclick: open }, 'Your progress') };
}
