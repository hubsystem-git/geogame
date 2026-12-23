// The "Your progress" menu on the start screen: what's saved, ways to take it to another device, and a way to delete it.
// Also the box that comes up when the game is opened from a link with progress in it.
import { h, svg, wait } from './dom.js';
import { fromCode, isWhole, toCode } from './code.js';
import { qr } from './qr.js';
import { count } from './words.js';
import * as store from './store.js';

// Links lead to this copy of the game. A copy shown inside another page has no address of its own to give out,
// so its links lead to the public one, and it leaves its own address alone.
const PUBLIC = 'https://hubsystem-git.github.io/geogame/', alone = self === top;
const HOME = alone ? location.origin + location.pathname.replace(/index\.html$/, '') : PUBLIC;
// The code comes after a #, a part of the address that browsers never send to a server.
export const arriving = () => alone && /^#[0-9a-z-]{8}/i.test(location.hash);

const PROBLEMS = {
  empty: 'Paste or type a code first.',
  mistake: 'That code has a mistake, or part of it is missing. Check it and try again.',
};
const list = parts => parts.filter(Boolean).join(' and ');
const lessonsIn = p => p.learned.names.length + p.learned.capitals.length, scoresIn = p => Object.keys(p.best).length;

function picture(squares) {
  const n = squares.length, d = squares.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return svg('svg', { class: 'qr', viewBox: `-4 -4 ${n + 8} ${n + 8}`, role: 'img', 'aria-label': 'QR code: a link with your progress in it', 'shape-rendering': 'crispEdges' }, svg('path', { d }));
}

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
  const done = () => button('progress-done', 'Done', () => dialog.close(), true);
  const fill = (...parts) => dialog.replaceChildren(...parts.filter(Boolean));
  const focus = id => dialog.querySelector(id).focus({ preventScroll: true });

  // `shown` is the code on screen, to select when copying isn't allowed.
  async function copy(text, id, shown) {
    const b = dialog.querySelector(id), label = b.dataset.label ??= b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch {
      getSelection().selectAllChildren(shown); b.textContent = 'Now press and hold the code to copy it';
    }
    await wait(2600); b.textContent = label;
  }

  // ---------- the menu ----------
  function main(message) {
    const p = store.progress(), lessons = lessonsIn(p), scores = scoresIn(p), total = lessons + scores;
    const what = list([lessons && `finished ${count(lessons, 'lesson')}`, scores && `set ${count(scores, 'best score')}`]);
    const summary = total ? `You've ${what}, saved only in this browser.` : p.game ? 'You have an unfinished game, saved only in this browser.'
      : 'Nothing yet. Your finished lessons and best scores will be saved here, in this browser only.';
    fill(title('Your progress'), h('p', null, summary),
      // Only iPhones and iPads say whether the page was opened from the Home Screen.
      (total || p.game) && navigator.standalone === false && h('p', { class: 'small' }, `If you don't play for a week, Safari can clear this. To prevent that, add the game to your Home Screen${total ? ' and load the code below there' : ''}.`),
      h('div', { class: 'ways' }, total ? take(p) : null, bring(message)),
      h('div', { class: 'row' }, total || p.game ? button('delete', 'Delete progress', () => sure(total)) : null, done()));
  }

  function take(p) {
    const code = toCode(p), plain = code.replaceAll('-', ''), link = `${HOME}#${plain}`, squares = qr(`${HOME}#`, plain);
    const shown = h('output', { class: 'code', id: 'code' }, code);
    const send = navigator.share ? button('link', 'Send a link', async () => {
      try { await navigator.share({ title: document.title, url: link }); } catch (e) { if (e.name !== 'AbortError') copy(link, '#link', shown); }
    }) : button('link', 'Copy link', () => copy(link, '#link', shown));
    return h('section', { class: 'take' }, h('h3', null, 'Take it to another device'),
      h('div', { class: 'scan', style: squares && `--across: ${squares.length + 8}` }, squares && picture(squares),
        h('p', null, squares ? 'Point the other device\'s camera at this, or send it a link.' : 'Send the other device a link.'), h('div', null, send, button('copy', 'Copy code', () => copy(code, '#copy', shown)))),
      h('p', { class: 'small' }, `Or load this code in the same menu there.${p.game ? ' Your unfinished game stays here.' : ''}`), shown);
  }

  function bring(message) {
    const box = h('textarea', { id: 'load-code', rows: '2', 'aria-label': 'Code or link to load', placeholder: 'Paste or type it here', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go' });
    const status = h('p', { class: 'status', role: 'status' }, message || ''), canPaste = !!navigator.clipboard?.readText;
    const say = text => { status.textContent = text; status.dataset.kind = 'problem'; box.focus(); };
    const load = () => {
      const found = fromCode(box.value);
      if (found.problem) { say(PROBLEMS[found.problem]); return; }
      const added = store.addProgress(found), news = list([added.lessons && count(added.lessons, 'lesson'), added.scores && count(added.scores, 'best score')]);
      if (news) changed = true;
      main(news ? `Added ${news}${found.fixed ? ', after fixing a typing mistake in the code' : ''}.${added.kept ? ' Scores that were already as good stayed as they were.' : ''}` : 'You already have everything in that code, or better.');
      focus('#progress-done');
    };
    // With an empty box the button pastes. Some browsers ask first, and some don't allow it at all.
    const act = button('load', canPaste ? 'Paste' : 'Load', async () => {
      if (!box.value.trim() && canPaste) {
        try { box.value = await navigator.clipboard.readText(); label(); } catch { /* not allowed */ }
        if (!box.value.trim()) { say('Paste it into the box, or type it.'); return; }
      }
      load();
    });
    let size = 0;
    const label = () => { size = box.value.length; act.textContent = box.value.trim() || !canPaste ? 'Load' : 'Paste'; };
    box.addEventListener('input', () => {
      const pasted = box.value.length - size > 7; label();
      if (status.dataset.kind) { status.textContent = ''; delete status.dataset.kind; }
      if (pasted || isWhole(box.value)) load(); // no need to press anything once the whole code is in
    });
    box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); load(); } });
    return h('section', null, h('h3', null, 'Load a code or link'), h('div', { class: 'load' }, box, act), status);
  }

  function sure(hasCode) {
    fill(title('Delete your progress?'),
      h('p', null, 'This erases your best scores, your finished lessons and any unfinished game from this device. You can\'t undo it.'),
      hasCode && h('p', null, 'If you might want your scores and lessons back, copy the code first.'),
      h('div', { class: 'row' }, button('delete-no', 'Keep it', () => { main(); focus('#progress-done'); }), button('delete-yes', 'Delete', () => { store.deleteProgress(); changed = true; main('Deleted.'); focus('#progress-done'); }, true)));
    focus('#delete-no');
  }

  // Filled in only once it's open. Otherwise the text box can take the focus and bring up a keyboard.
  const show = () => { changed = false; fill(); dialog.showModal(); };
  const open = () => { show(); main(); focus('#progress-done'); };

  // ---------- opened from a link ----------
  function arrive() {
    if (!arriving()) return;
    const found = fromCode(location.hash);
    history.replaceState(null, '', location.pathname + location.search); // so reloading or bookmarking the page doesn't ask again
    show();
    if (found.problem) fill(title('That link is incomplete'), h('p', null, 'Part of it is missing, or something changed along the way. Try sending it again, or use the code instead.'), h('div', { class: 'row' }, done()));
    else {
      const adds = store.addProgress(found, { onlyLook: true });
      if (adds.lessons || adds.scores) { offer(found); return; }
      fill(title('Nothing new in that link'), h('p', null, 'This device already has everything in it, or better.'), h('div', { class: 'row' }, done()));
    }
    focus('#progress-done');
  }
  function offer(found) {
    const what = list([lessonsIn(found) && count(lessonsIn(found), 'finished lesson'), scoresIn(found) && count(scoresIn(found), 'best score')]), here = store.progress();
    // On an iPhone or iPad, links always open in the browser, even for someone who plays from the Home Screen.
    const icon = navigator.standalone === false, shown = h('output', { class: 'code', id: 'code' }, toCode(found));
    fill(title('Add this progress?'),
      h('p', null, `This link has ${what}.${lessonsIn(here) + scoresIn(here) ? ' They\'ll join what\'s already on this device, and the better of two scores is kept.' : ''}`),
      icon && h('p', { class: 'small' }, 'If you play from an icon on your Home Screen, copy this code instead, then load it there under "Your progress". The icon keeps its own progress.'), icon && shown,
      h('div', { class: 'row' }, button('add-no', 'Not now', () => dialog.close()), icon && button('copy', 'Copy code', () => copy(shown.textContent, '#copy', shown)), button('add-yes', 'Add it', () => {
        store.addProgress(found); changed = true;
        const now = store.progress(), all = list([lessonsIn(now) && count(lessonsIn(now), 'finished lesson'), scoresIn(now) && count(scoresIn(now), 'best score')]);
        fill(title('Progress added'), h('p', null, `This device now has ${all}.`), h('div', { class: 'row' }, done()));
        focus('#progress-done');
      }, true)));
    focus('#add-yes');
  }

  return { dialog, arrive, button: h('button', { type: 'button', class: 'plain-button corner', id: 'progress', onclick: open }, 'Your progress') };
}
