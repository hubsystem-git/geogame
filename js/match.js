// Match It: draw a line from each place to its capital. Nothing is marked until Check.
import { h, svg } from './dom.js';
import { PLACES } from './places.js';
import { checkMatches, link, tally, unlink } from './rules.js';
import { count } from './words.js';
import { gameBar } from './parts.js';

export function matchGame(ctx, g) {
  const { go, save } = ctx;
  let picked = null, sure = false;
  const bar = gameBar(g, ctx), lines = svg('svg', { class: 'lines', 'aria-hidden': 'true' }), draft = svg('path', { class: 'line draft' });
  const item = (side, id, text) => h('button', { type: 'button', class: 'end', id: `${side}-${id}`, 'data-side': side, 'data-id': id }, h('span', null, text));
  const left = g.ids.map(id => item('place', id, PLACES[id].name)), right = g.right.map(id => item('capital', id, PLACES[id].capital));
  const ends = [...left, ...right], find = (side, id) => ends.find(e => e.dataset.side === side && e.dataset.id === id);
  const board = h('div', { class: 'match', style: `--rows:${g.ids.length}` }, h('div', { class: 'col' }, left), lines, h('div', { class: 'col' }, right));
  const say = h('p', { class: 'say', role: 'status', 'aria-live': 'polite' }, 'Draw a line from each place to its capital, or tap one and then the other. You can change any line until you check.');
  const check = h('button', { type: 'button', class: 'main-button', id: 'check', onclick: press }, 'Check');
  const el = h('main', { class: 'matching' }, bar.el, h('section', { class: 'sheet plate' }, h('div', { class: 'paper' }, board)), h('footer', { class: 'under' }, say, check));

  // The inner end of an item, in the board's own coordinates.
  function port(end) { const b = lines.getBoundingClientRect(), r = end.getBoundingClientRect(); return [(end.dataset.side === 'place' ? r.right : r.left) - b.left, r.top + r.height / 2 - b.top]; }
  const curve = ([x1, y1], [x2, y2]) => { const m = (x2 - x1) * 0.35; return `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`; };

  function paint() {
    const out = [], over = g.phase === 'over';
    if (over) for (const id of g.ids) if (g.links[id] !== id) out.push(svg('path', { class: 'line', 'data-state': 'missed', d: curve(port(find('place', id)), port(find('capital', id))) }));
    for (const [p, c] of Object.entries(g.links)) out.push(svg('path', { class: 'line', 'data-state': over ? (p === c ? 'right' : 'wrong') : null, d: curve(port(find('place', p)), port(find('capital', c))) }));
    lines.replaceChildren(...out, draft);
    const linked = new Set(Object.values(g.links));
    ends.forEach(e => {
      const { side, id } = e.dataset, joined = side === 'place' ? id in g.links : linked.has(id);
      e.toggleAttribute('data-joined', joined);
      e.toggleAttribute('data-picked', picked === e);
      if (over) { e.disabled = true; e.dataset.state = side === 'place' ? (g.results[id].right ? 'right' : 'wrong') : (g.results[id].right ? 'right' : 'missed'); }
    });
    if (!over) check.textContent = sure ? 'Check anyway' : 'Check';
    bar.update();
  }
  function join(a, b) {
    const place = a.dataset.side === 'place' ? a : b, capital = place === a ? b : a;
    link(g, place.dataset.id, capital.dataset.id);
    picked = null; sure = false; say.textContent = progress(); save(g); paint();
  }
  const progress = () => { const n = Object.keys(g.links).length; return n === g.ids.length ? 'Everything has a line. Check when you\'re ready.' : `${n} of ${g.ids.length} have a line.`; };

  function press() {
    if (g.phase === 'over') return go('results', g);
    const missing = g.ids.length - Object.keys(g.links).length;
    if (missing && !sure) { sure = true; say.textContent = `${count(missing, 'place has', 'places have')} no line yet and would count as wrong.`; return paint(); }
    checkMatches(g); save(g); picked = null;
    const t = tally(g);
    say.textContent = t.missed.length ? `${t.points} of ${t.outOf} right. Yellow lines show the correct matches.` : `All ${t.outOf} right.`;
    check.textContent = 'See your score';
    paint();
  }

  board.addEventListener('pointerdown', e => {
    const from = e.target.closest('.end');
    if (!from || g.phase === 'over' || e.button > 0) return;
    e.preventDefault(); from.setPointerCapture(e.pointerId);
    const start = [e.clientX, e.clientY]; let dragging = false, over = null;
    const under = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.end'); return t && t.dataset.side !== from.dataset.side ? t : null; };
    const move = ev => {
      if (!dragging && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 8) return;
      if (!dragging) { dragging = true; picked = from; paint(); }
      const t = under(ev), b = lines.getBoundingClientRect();
      if (over !== t) { over?.removeAttribute('data-over'); t?.setAttribute('data-over', ''); over = t; }
      const tip = t ? port(t) : [ev.clientX - b.left, ev.clientY - b.top], a = port(from);
      draft.setAttribute('d', from.dataset.side === 'place' ? curve(a, tip) : curve(tip, a));
    };
    const up = ev => {
      from.removeEventListener('pointermove', move); from.removeEventListener('pointerup', up); from.removeEventListener('pointercancel', up);
      draft.setAttribute('d', ''); over?.removeAttribute('data-over');
      if (dragging) {
        const t = ev.type === 'pointerup' ? under(ev) : null;
        if (t) join(from, t); else { picked = null; paint(); }
      } else if (ev.type === 'pointerup') tap(from);
    };
    from.addEventListener('pointermove', move); from.addEventListener('pointerup', up); from.addEventListener('pointercancel', up);
  });
  // Tapping works too: one side, then the other. Tapping a picked item again removes its line.
  function tap(end) {
    if (picked && picked !== end && picked.dataset.side !== end.dataset.side) return join(picked, end);
    if (picked === end) {
      const { side, id } = end.dataset, place = side === 'place' ? id : Object.keys(g.links).find(p => g.links[p] === id);
      if (place) { unlink(g, place); save(g); say.textContent = progress(); }
      picked = null;
    } else picked = end;
    sure = false; paint();
  }
  board.addEventListener('keydown', e => { const end = e.target.closest('.end'); if (end && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tap(end); } });

  const watch = new ResizeObserver(() => paint());
  return { el, begin() { watch.observe(board); paint(); }, end() { watch.disconnect(); } };
}
