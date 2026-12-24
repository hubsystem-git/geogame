// One drawn map: the main sheet or an enlarged box. Handles sizing, zoom, names, stars and hit-testing.
import { svg, calm } from './dom.js';
import { PLACES, shortName } from './places.js';

const SERIF = '"Caslon Text", Georgia, serif';
const pen = document.createElement('canvas').getContext('2d');
const widths = new Map();
function textWidth(text, size) {
  if (!widths.has(text)) { pen.font = `100px ${SERIF}`; widths.set(text, pen.measureText(text).width / 100); }
  return widths.get(text) * size;
}
const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const STAR = 'M0-5.6 1.4-1.8 5.4-1.7 2.2.8 3.4 4.7 0 2.4-3.4 4.7-2.2.8-5.4-1.7-1.4-1.8z';

export class MapView {
  // ids: places in play. quiet: places drawn faintly, for bearings only. enlarged: places that also have a bigger copy in a box beside this map.
  constructor(host, drawing, { ids, quiet = [], zoomable = false, water = false, enlarged = new Set(), onTap } = {}) {
    Object.assign(this, { host, drawing, zoomable, water, enlarged, onTap });
    this.view = { z: 1, x: 0, y: 0 };
    this.spotlight = null; // a place to ring when it's too small to notice
    this.home = { k: 0.1, x: 0, y: 0 };
    this.paths = new Map(); this.states = new Map(); this.names = new Map();
    const inset = new Set(drawing.insets.map(i => i.id)), playable = new Set(ids), faint = new Set(quiet);
    this.tags = []; // region names for the Learn It picker: { text, at }
    const place = id => {
      const p = svg('path', { class: 'place', 'data-id': id, d: drawing.places[id].d });
      this.paths.set(id, p);
      return p;
    };
    const mainland = Object.keys(drawing.places).filter(id => !inset.has(id));
    const land = drawing.land + mainland.map(id => drawing.places[id].d).join('');
    this.hot = svg('path', { class: 'hot' });
    this.glow = svg('path', { class: 'lit' });
    // The shoreline tint is slow to draw, so it sits on a layer of its own that's only redrawn once the map settles.
    this.sea = svg('g', null, svg('path', { class: 'grid', d: drawing.grid }), svg('path', { class: 'shore', d: land }));
    this.back = svg('svg', { class: 'map back', 'aria-hidden': 'true', focusable: 'false' }, this.sea);
    this.world = svg('g', null,
      svg('path', { class: 'land', d: drawing.land }),
      mainland.filter(id => !playable.has(id)).map(id => svg('path', { class: faint.has(id) ? 'land quiet' : 'land', d: drawing.places[id].d })),
      mainland.filter(id => playable.has(id)).map(place),
      svg('path', { class: 'ribbon', d: drawing.border }), svg('path', { class: 'border', d: drawing.border }),
      drawing.insets.filter(i => playable.has(i.id)).map(i => {
        const [x, y, r, b] = i.rect, box = { x, y, width: r - x, height: b - y };
        // The whole inset counts as its place, so small islands are easy to hit.
        return svg('g', { class: 'inset' },
          svg('rect', { class: 'sea', 'data-id': i.id, ...box }),
          svg('path', { class: 'shore', d: i.land + drawing.places[i.id].d }), svg('path', { class: 'land', d: i.land }),
          place(i.id), svg('path', { class: 'ribbon', d: i.border }), svg('path', { class: 'border', d: i.border }),
          svg('rect', { class: 'frame', ...box }));
      }),
      this.glow, this.hot);
    this.over = svg('g', { class: 'notes' });
    this.svg = svg('svg', { class: 'map', 'aria-hidden': 'true', focusable: 'false' }, this.world, this.over);
    host.append(this.back, this.svg);
    if (zoomable) this.listen();
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(host);
    this.resize();
  }
  destroy() { this.watch.disconnect(); cancelAnimationFrame(this.frame); clearTimeout(this.settling); this.back.remove(); this.svg.remove(); }

  // ---------- size and zoom ----------
  resize() {
    const W = this.host.clientWidth, H = this.host.clientHeight, { w, h } = this.drawing;
    if (!W || !H) return;
    // Fit the drawing, but never so small that the cut edge of the surrounding land would show.
    const [l, t, r, b] = this.drawing.reach, k = Math.max(Math.min(W / w, H / h), W / (2 * Math.min(w / 2 - l, r - w / 2)), H / (2 * Math.min(h / 2 - t, b - h / 2)));
    Object.assign(this, { W, H, home: { k, x: (W - w * k) / 2, y: (H - h * k) / 2 } });
    const zoom = this.zoomable && this.host.parentElement?.querySelector('.zoom'), z = zoom?.offsetParent && zoom.getBoundingClientRect(), o = z && this.host.getBoundingClientRect();
    this.buttons = z ? [z.left - o.left - 4, z.top - o.top - 4, z.right - o.left + 4, z.bottom - o.top + 4, 0] : null;
    for (const layer of [this.back, this.svg]) { layer.setAttribute('width', W); layer.setAttribute('height', H); }
    this.keepInside(); this.paint(true);
    this.onResize?.();
  }
  keepInside() {
    // On a very short or narrow screen the drawing is bigger than the view, so it can be panned even unzoomed.
    const v = this.view, o = this.home, { w, h } = this.drawing;
    v.z = Math.max(1, Math.min(v.z, 14));
    const left = Math.min(0, o.x), top = Math.min(0, o.y), right = Math.max(this.W, o.x + w * o.k), bottom = Math.max(this.H, o.y + h * o.k);
    v.x = Math.min(-v.z * left, Math.max(this.W - v.z * right, v.x));
    v.y = Math.min(-v.z * top, Math.max(this.H - v.z * bottom, v.y));
  }
  px(ux, uy) { const { view: v, home: o } = this; return [v.x + v.z * (o.x + o.k * ux), v.y + v.z * (o.y + o.k * uy)]; }
  get scale() { return this.view.z * this.home.k; }
  // Between the drawing's own scale and the screen.
  onScreen(ux, uy) { const r = this.host.getBoundingClientRect(), [x, y] = this.px(ux, uy); return [r.left + x, r.top + y]; }
  onDrawing(x, y) { const r = this.host.getBoundingClientRect(), { view: v, home: o } = this; return [((x - r.left - v.x) / v.z - o.x) / o.k, ((y - r.top - v.y) / v.z - o.y) / o.k]; }
  edges(id) { const [l, t, r, b] = this.drawing.places[id].box; return [...this.onScreen(l, t), ...this.onScreen(r, b)]; }
  paint(settled = false) {
    const [x, y] = this.px(0, 0), place = `translate(${x} ${y}) scale(${this.scale})`, v = this.view;
    this.world.setAttribute('transform', place);
    clearTimeout(this.settling);
    if (settled || !this.drawn) {
      this.sea.setAttribute('transform', place); this.back.style.transform = ''; this.drawn = { ...v };
    } else if (v.z !== this.drawn.z || v.x !== this.drawn.x || v.y !== this.drawn.y) {
      // While moving, slide and stretch the last drawing of it instead.
      const s = v.z / this.drawn.z;
      this.back.style.transform = `translate(${v.x - s * this.drawn.x}px, ${v.y - s * this.drawn.y}px) scale(${s})`;
      this.settling = setTimeout(() => this.paint(true), 140);
    }
    this.host.toggleAttribute('data-zoomed', this.view.z > 1.01);
    this.annotate();
    this.onMove?.();
  }
  // A map can be asked to move the moment its screen opens, before the browser has reported its size.
  get measured() { if (!this.W) this.resize(); return !!this.W; }
  moveTo(target, ms = 380) {
    if (!this.measured) return;
    cancelAnimationFrame(this.frame);
    const from = { ...this.view }, start = performance.now();
    const goal = { ...target }; Object.assign(this.view, goal); this.keepInside(); Object.assign(goal, this.view);
    this.goal = null;
    if (calm() || !ms) { this.paint(calm()); return; }
    this.goal = goal;
    Object.assign(this.view, from);
    const step = now => {
      const t = Math.min(1, (now - start) / ms), e = 1 - (1 - t) ** 3;
      // Ease the zoom evenly, and keep the point being zoomed to on a straight path.
      const z = from.z * (goal.z / from.z) ** e, s = goal.z === from.z ? e : (z - from.z) / (goal.z - from.z);
      Object.assign(this.view, { z, x: from.x + (goal.x - from.x) * s, y: from.y + (goal.y - from.y) * s });
      this.paint();
      if (t < 1) this.frame = requestAnimationFrame(step); else this.goal = null;
    };
    this.frame = requestAnimationFrame(step);
  }
  // The whole map, or on a very short screen, the part of it that holds `id`.
  goHome(ms, id) {
    if (!this.measured) return;
    let x = 0, y = 0;
    if (id) { const [l, t, r, b] = this.bounds([id]); if (l < 0 || r > this.W) x = this.W / 2 - (l + r) / 2; if (t < 0 || b > this.H) y = this.H / 2 - (t + b) / 2; }
    if (this.view.z !== 1 || Math.abs(this.view.x - x) > 1 || Math.abs(this.view.y - y) > 1) this.moveTo({ z: 1, x, y }, ms);
  }
  zoomAbout(factor, cx = this.W / 2, cy = this.H / 2, ms = 0) {
    const v = (ms && this.goal) || this.view, z = Math.max(1, Math.min(v.z * factor, 14)), f = z / v.z; // quick taps add up
    this.moveTo({ z, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f }, ms);
  }
  // Bounds of places on screen at the unzoomed size.
  bounds(ids) {
    const { k, x, y } = this.home, b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const id of ids) {
      const p = this.drawing.places[id]; if (!p) continue;
      const inset = this.drawing.insets.find(i => i.id === id), box = inset ? inset.rect : p.box;
      b[0] = Math.min(b[0], x + k * box[0]); b[1] = Math.min(b[1], y + k * box[1]); b[2] = Math.max(b[2], x + k * box[2]); b[3] = Math.max(b[3], y + k * box[3]);
    }
    return b;
  }
  sizeOf(id) { const b = this.bounds([id]); return Math.max(b[2] - b[0], b[3] - b[1]); }
  // Zoom so these places take up about `share` of the view.
  zoomTo(ids, share = 0.3, maxZoom = 9, ms = 700) {
    if (!this.measured) return;
    const [l, t, r, b] = this.bounds(ids);
    const z = Math.min(maxZoom, this.W * share / Math.max(r - l, 1), this.H * share / Math.max(b - t, 1));
    if (z <= 1) return this.goHome(ms);
    this.moveTo({ z, x: this.W / 2 - z * (l + r) / 2, y: this.H / 2 - z * (t + b) / 2 }, ms);
  }
  listen() {
    const active = new Map(); let moved = 0, start = null;
    const local = e => { const r = this.host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    this.host.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      cancelAnimationFrame(this.frame); this.goal = null;
      this.host.setPointerCapture(e.pointerId);
      active.set(e.pointerId, local(e));
      if (active.size === 1) { moved = 0; start = local(e); }
    });
    this.host.addEventListener('pointermove', e => {
      if (!active.has(e.pointerId)) return;
      const before = [...active.values()], was = active.get(e.pointerId), now = local(e);
      active.set(e.pointerId, now);
      moved = Math.max(moved, start ? Math.hypot(now[0] - start[0], now[1] - start[1]) : 0);
      const v = this.view;
      if (active.size === 1) { v.x += now[0] - was[0]; v.y += now[1] - was[1]; }
      else if (active.size === 2) {
        moved = 99;
        const after = [...active.values()], mid = p => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], gap = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
        const m0 = mid(before), m1 = mid(after), z = Math.max(1, Math.min(v.z * gap(after) / gap(before), 14)), f = z / v.z;
        Object.assign(v, { z, x: m1[0] - (m0[0] - v.x) * f, y: m1[1] - (m0[1] - v.y) * f });
      }
      this.keepInside(); this.paint();
    });
    const end = e => {
      if (!active.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && !active.size && moved < 9) this.onTap?.(e.clientX, e.clientY, e.pointerType);
    };
    this.host.addEventListener('pointerup', end);
    this.host.addEventListener('pointercancel', end);
    this.host.addEventListener('wheel', e => {
      e.preventDefault();
      const [x, y] = local(e);
      this.zoomAbout(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)), x, y);
    }, { passive: false });
  }

  // ---------- what's under a point ----------
  hit(x, y, slop = 0) {
    const r = this.svg.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const at = (px, py) => { const el = document.elementFromPoint(px, py); return el && this.svg.contains(el) ? el.getAttribute('data-id') : null; };
    const direct = at(x, y);
    if (direct) return direct;
    for (let d = 4; d <= slop; d += 4) for (let a = 0; a < 8; a++) {
      const id = at(x + d * Math.cos(a * Math.PI / 4), y + d * Math.sin(a * Math.PI / 4));
      if (id) return id;
    }
    return null;
  }
  hover(id) {
    if (this.hovered === id) return;
    this.hovered = id;
    this.hot.setAttribute('d', (id && this.drawing.places[id]?.d) || '');
  }
  // Lights up the place that was tapped, while it waits for a yes.
  light(id) {
    if (this.lit === id) return;
    this.lit = id;
    this.glow.setAttribute('d', (id && this.drawing.places[id]?.d) || '');
    this.annotate();
  }

  // ---------- colors, names and marks ----------
  setState(id, state) {
    if (state) this.states.set(id, state); else this.states.delete(id);
    const p = this.paths.get(id);
    if (p) { if (state) p.setAttribute('data-state', state); else p.removeAttribute('data-state'); }
  }
  setTint(id, n) { this.paths.get(id)?.setAttribute('data-tint', n); }
  // kind: 'name' writes the place's name inside it, 'capital' puts a star and the capital's name.
  setName(id, kind) { if (kind) this.names.set(id, kind); else this.names.delete(id); }
  clear() { for (const id of [...this.states.keys()]) this.setState(id, null); this.names.clear(); }

  annotate() {
    // Keep clear of the zoom buttons, wherever they are.
    const out = [], taken = this.buttons ? [this.buttons] : [], K = this.scale, small = this.W < 480, base = small ? 10.5 : this.W < 760 ? 12 : 13.5;
    const { places, caps, water } = this.drawing;
    // City names can spill over a border, so they keep dark type with a strong halo whatever they sit on.
    const text = (s, x, y, size, state, anchor = 'middle', city) => out.push(svg('text', { x, y, 'font-size': size, 'text-anchor': anchor, class: city ? 'label city' : 'label', 'data-on': city ? null : state || null }, s));
    const starAt = new Map();
    for (const [id, kind] of this.names) if (caps[id]) {
      const [x, y] = this.px(...caps[id]);
      if (kind === 'capital' || !small) { starAt.set(id, [x, y]); taken.push([x - 5, y - 5, x + 5, y + 5, id]); }
    }
    for (const [id, kind] of this.names) {
      const p = places[id]; if (!p) continue;
      const state = this.states.get(id);
      if (kind === 'capital') {
        const star = starAt.get(id); if (!star) continue;
        const s = PLACES[id].capital, size = base - (small ? 0.5 : 1), w = textWidth(s, size) + 4, [x, y] = star;
        const spots = [['start', x + 8, y + size * 0.35, [x + 7, y - size * 0.6, x + 7 + w, y + size * 0.5]], ['end', x - 8, y + size * 0.35, [x - 7 - w, y - size * 0.6, x - 7, y + size * 0.5]],
          ['middle', x, y - 9, [x - w / 2, y - 9 - size * 0.9, x + w / 2, y - 7]], ['middle', x, y + 8 + size * 0.8, [x - w / 2, y + 7, x + w / 2, y + 9 + size]]];
        const free = spots.find(([, , , r]) => r[0] > 2 && r[2] < this.W - 2 && r[1] > 2 && r[3] < this.H - 2 && !taken.some(t => t[4] !== id && overlaps(r, t)));
        if (!free) { if (this.zoomable && !this.enlarged.has(id)) { const [a, lx, ly, r] = spots.find(o => o[3][0] > 2 && o[3][2] < this.W - 2) || spots[0]; taken.push([...r, 0]); text(s, lx, ly, size, state, a, true); } continue; }
        taken.push([...free[3], 0]); text(s, free[1], free[2], size, state, free[0], true);
        continue;
      }
      // Names go inside the place, as big as they comfortably fit, on up to three lines.
      const [ux, uy, uw, uh] = p.label, [x, y] = this.px(ux, uy), aw = uw * K, ah = uh * K;
      const full = PLACES[id].name, words = full.split(' ');
      const layouts = [[full]];
      if (words.length === 2) layouts.push(words);
      if (words.length >= 3) layouts.push([words.slice(0, -1).join(' '), words.at(-1)], [words[0], words.slice(1).join(' ')], words.length === 3 ? words : null);
      let done = false;
      for (const size of small ? [12, 10.5, 9.5] : [20, 17, 15, 13.5, 12, 11]) {
        if (size > base * 1.5) continue;
        for (const lines of layouts) {
          if (!lines) continue;
          const wide = Math.max(...lines.map(l => textWidth(l, size))), lh = size * 1.08;
          const roomy = size > base ? 0.72 : size <= 11 && this.zoomable ? 1.1 : 0.96; // small type may just touch a border, as in print
          if (wide > aw * roomy || lines.length * lh > ah * (size > base ? 0.5 : 0.98)) continue;
          let dy = 0; const star = starAt.get(id), rect = d => [x - wide / 2, y + d - lines.length * lh / 2, x + wide / 2, y + d + lines.length * lh / 2];
          if (star) { const s = [star[0] - 5, star[1] - 5, star[0] + 5, star[1] + 5]; if (overlaps(rect(0), s)) { const up = star[1] - 6 - (y + lines.length * lh / 2), down = star[1] + 6 - (y - lines.length * lh / 2), room = ah / 2 - lh * 0.4; dy = [up, down].sort((a, b) => Math.abs(a) - Math.abs(b)).find(d => Math.abs(d) <= room) ?? 0; if (!dy) starAt.delete(id); } } // no room for both, so the name wins
          const r = rect(dy);
          // Skip a name that would be cut off by the edge of an enlarged box.
          if (this.zoomable || (r[0] > 0 && r[2] < this.W && r[1] > 0 && r[3] < this.H)) { lines.forEach((l, i) => text(l, x, y + dy + (i - (lines.length - 1) / 2) * lh + size * 0.34, size, state)); taken.push([...r, id]); }
          done = true; break;
        }
        if (done) break;
      }
      if (!done) {
        const s = shortName(id), size = small ? 9 : 11, w = textWidth(s, size) / 2, r = [x - w, y - size / 2, x + w, y + size / 2];
        const fits = w * 2 <= aw * 1.5 && size <= ah * 1.4, clear = !taken.some(t => t[4] !== id && overlaps(r, t));
        // The short form; places with an enlarged copy, or with no room until you zoom in, go without.
        if ((fits || !this.enlarged.has(id)) && (clear || !small)) { text(s, x, y + size * 0.34, size, state); taken.push([...r, id]); }
        starAt.delete(id);
      }
    }
    for (const [x, y] of starAt.values()) out.push(svg('path', { class: 'star', d: STAR, transform: `translate(${x} ${y})${small ? ' scale(.8)' : ''}` }));
    for (const [id, state] of this.states) {
      const p = places[id]; if (!p) continue;
      const [x, y] = this.px(p.label[0], p.label[1]), size = Math.max((p.box[2] - p.box[0]) * K, (p.box[3] - p.box[1]) * K);
      if ((state === 'ask' || state === 'missed') && this.zoomable && size < 34 && this.spotlight === id) out.push(svg('circle', { class: 'ring', 'data-state': state, cx: x, cy: y, r: Math.max(13, size * 0.75) }));
      if (state === 'wrong' || (state === 'right' && !this.names.has(id))) {
        const s = Math.max(0.55, Math.min(1.15, size / 34));
        if (size < 9 && this.enlarged.has(id)) continue;
        // Step aside when a name is already there. With no room inside the place, its color and name are enough.
        const room = p.label[3] * K / 2, dy = [0, -24, 24, -36, 36].find(d => (!d || Math.abs(d) + 8 * s < room) && !taken.some(t => overlaps([x - 8 * s, y + d - 8 * s, x + 8 * s, y + d + 8 * s], t)));
        if (dy == null) continue;
        out.push(svg('path', { class: 'mark', 'data-state': state, d: state === 'wrong' ? 'M-6-6 6 6M6-6-6 6' : 'M-7 0-2 5.5 7.5-6', transform: `translate(${x} ${y + dy}) scale(${s})` }));
      }
    }
    // Tags are nudged apart where they'd run into each other. One with nowhere to go is left out, since the list has it too.
    const kept = [];
    for (const { text: t, at, done } of this.tags) {
      const [x, y] = this.px(places[at].label[0], places[at].label[1]), size = small ? 11 : this.W < 760 ? 14 : 16, words = t.split(' '), lh = size * 1.05;
      const lines = (words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)] : words).map((l, i) => (done && i === 0 ? '\u2713\u00a0' : '') + l);
      const rects = (dx, dy) => lines.map((l, i) => { const w = textWidth(l, size) * 0.54, cy = y + dy + (i - (lines.length - 1) / 2) * lh; return [x + dx - w, cy - size * 0.42, x + dx + w, cy + size * 0.42]; });
      const free = [[0, 0], [0, -0.7], [0, 0.7], [-1, 0], [1, 0], [0, -1.4], [0, 1.4], [-1.4, -0.7], [1.4, -0.7], [-1.4, 0.7], [1.4, 0.7]].map(([a, b]) => [a * size, b * size]).find(d => rects(...d).every(r => r[0] > 1 && r[2] < this.W - 1 && !kept.some(o => overlaps(r, o))));
      if (!free) continue;
      kept.push(...rects(...free));
      lines.forEach((l, i) => out.push(svg('text', { class: 'tag', x: x + free[0], y: y + free[1] + (i - (lines.length - 1) / 2) * lh + size * 0.34, 'font-size': size, 'text-anchor': 'middle' }, l)));
    }
    if (this.lit && this.zoomable && places[this.lit]) {
      const p = places[this.lit], size = Math.max((p.box[2] - p.box[0]) * K, (p.box[3] - p.box[1]) * K), [x, y] = this.px(p.label[0], p.label[1]);
      if (size < 34) out.push(svg('circle', { class: 'ring', 'data-state': 'picked', cx: x, cy: y, r: Math.max(13, size * 0.75) }));
    }
    if (this.water) for (const [s, ux, uy, turn, size] of water) {
      const [x, y] = this.px(ux, uy), px = size * 150 * this.home.k * Math.sqrt(this.view.z), half = textWidth(s, px) * 0.62, cos = Math.cos(turn * Math.PI / 180), sin = Math.sin(turn * Math.PI / 180);
      const spots = [-1, -0.67, -0.33, 0, 0.33, 0.67, 1].map(t => { const cx = x + t * half * cos + px * 0.35 * sin, cy = y + t * half * sin - px * 0.35 * cos, r = px * 0.7; return [cx - r, cy - r, cx + r, cy + r]; });
      // Only where the whole name fits and clears every other name.
      if (px < 10 || spots.some(r => r[0] < 0 || r[1] < 0 || r[2] > this.W || r[3] > this.H || taken.some(t => overlaps(r, t)))) continue;
      out.unshift(svg('text', { class: 'water', x, y, transform: `rotate(${turn} ${x} ${y})`, 'font-size': px }, s));
    }
    this.over.replaceChildren(...out);
  }
}
