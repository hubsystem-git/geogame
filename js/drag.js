// Putting a name on a map, by dragging it there or by tapping the place. Used by Place It, Race It and Learn It.
import { h, wait, calm } from './dom.js';

// page: the element the floating label and the question are added to. views: maps to drop on, enlarged boxes first.
// ready(): whether a name can be placed now. land(id): handles a guess and returns true if it was right.
// blocked(id): a message if that place can't be guessed. say(text): shows a message.
// askFirst: whether a tapped place waits for a yes. Without it, a tap is a guess straight away.
export function nameTile({ page, views, ready, land, blocked, say, askFirst = true }) {
  const word = h('span', { class: 'word' });
  const el = h('button', { type: 'button', class: 'tile', id: 'tile' }, h('span', { class: 'grip', 'aria-hidden': 'true' }), word);
  const every = fn => views.forEach(fn);
  const spot = (x, y, slop) => { for (const view of views) { const id = view.hit(x, y, slop); if (id) return { view, id }; } return null; };
  const find = (x, y, slop) => spot(x, y, slop)?.id || null;
  page.classList.add('tappable');

  // ---------- tapping: the place lights up, and a question beside it asks if that's the one ----------
  let picked = null; // { view, id, at: the point tapped, on the drawing's own scale }
  const question = h('p', { id: 'pick-question' });
  const no = h('button', { type: 'button', class: 'plain-button', id: 'pick-no', onclick: () => pick(null) }, 'No');
  const yes = h('button', { type: 'button', class: 'main-button', id: 'pick-yes', onclick: () => confirm() }, 'Yes');
  const box = h('div', { class: 'confirm', role: 'group', 'aria-labelledby': 'pick-question', hidden: true }, question, h('div', { class: 'row' }, no, yes));
  page.append(box);
  every(v => { v.onMove = follow; });

  function pick(p) {
    picked = p;
    every(v => v.light(p ? p.id : null));
    box.hidden = !p;
    if (!p) return;
    question.textContent = `Put ${word.textContent} here?`;
    follow();
  }
  function confirm() {
    const p = picked;
    pick(null);
    if (p && ready()) land(p.id);
  }
  // Keep the question beside the place while the map moves: above it when there's room, otherwise below.
  function follow() {
    if (!picked) return;
    const { view, id, at } = picked, sheet = view.host.getBoundingClientRect(), [x, y] = view.onScreen(...at), [, top, , bottom] = view.edges(id);
    box.hidden = x < sheet.left || x > sheet.right || y < sheet.top || y > sheet.bottom;
    if (box.hidden) return;
    const w = box.offsetWidth, tall = box.offsetHeight, gap = 13;
    // Clear a small place completely. On a big one, stay near the finger.
    const over = (y - top < 70 ? Math.min(y, Math.max(top, sheet.top)) : y - 12) - gap - tall, under = (bottom - y < 70 ? Math.max(y, Math.min(bottom, sheet.bottom)) : y + 12) + gap;
    const above = over >= page.firstChild.getBoundingClientRect().bottom - 4 || under + tall > innerHeight - 6;
    const left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2));
    box.dataset.side = above ? 'above' : 'below';
    box.style.transform = `translate(${left}px, ${Math.max(6, above ? over : under)}px)`;
    box.style.setProperty('--tip', `${Math.max(16, Math.min(w - 16, x - left))}px`);
  }
  const keys = e => {
    if (!picked || e.target.closest?.('dialog')) return;
    if (e.key === 'Escape') pick(null);
    else if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); confirm(); }
  };
  addEventListener('keydown', keys);

  // ---------- dragging ----------
  const hint = () => say('Drag it onto the map, or tap its place there.');
  el.addEventListener('pointerdown', e => {
    if (!ready() || e.button > 0) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    // Keep the drop point clear of the fingertip.
    const finger = e.pointerType === 'touch', lift = finger ? 46 : 0, slop = finger ? 14 : 7, from = [e.clientX, e.clientY];
    let ghost = null, tip = null;
    const move = ev => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 6) return;
        pick(null);
        ghost = h('div', { class: 'ghost' }, h('span', null, word.textContent));
        page.append(ghost); el.classList.add('away');
      }
      tip = [ev.clientX, ev.clientY - lift];
      ghost.style.transform = `translate(${tip[0]}px, ${tip[1]}px)`;
      // Slide the label sideways near an edge so the whole name stays readable; the point doesn't move.
      const half = ghost.firstChild.offsetWidth / 2, over = Math.max(0, half + 6 - tip[0]) - Math.max(0, tip[0] + half + 6 - innerWidth);
      ghost.style.setProperty('--slide', `${over}px`);
      const id = find(tip[0], tip[1], slop);
      every(v => v.hover(id));
    };
    const up = ev => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      every(v => v.hover(null));
      if (!ghost) { if (ev.type === 'pointerup') hint(); return; }
      const was = ghost, home = el.getBoundingClientRect();
      el.classList.remove('away');
      const back = () => { was.classList.add('back'); was.style.transform = `translate(${home.left + home.width / 2}px, ${home.top + home.height / 2}px)`; wait(calm() ? 0 : 220).then(() => was.remove()); };
      if (ev.type !== 'pointerup' || !ready()) return back();
      if (document.elementFromPoint(...tip)?.closest('.tray, .bar')) { say(''); return back(); }
      if (land(find(tip[0], tip[1], slop))) was.remove(); else back();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !picked) { e.preventDefault(); if (ready()) hint(); } });

  return {
    el,
    // A tap on one of the maps. Tapping another place moves the light there; tapping the sea puts it out.
    tapped(x, y, kind) {
      if (!ready()) return;
      const found = spot(x, y, kind === 'mouse' ? 6 : 14), why = found && blocked(found.id);
      if (why) say(why);
      if (!askFirst) { if (found && !why) land(found.id); return; }
      pick(found && !why ? { ...found, at: found.view.onDrawing(x, y) } : null);
      if (picked && kind === 'mouse') yes.focus({ preventScroll: true });
    },
    set(text, fresh) {
      pick(null);
      word.textContent = text; el.setAttribute('aria-label', `${text}. Drag it onto the map, or tap its place there.`);
      if (fresh) { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); }
    },
    end() { removeEventListener('keydown', keys); },
  };
}
