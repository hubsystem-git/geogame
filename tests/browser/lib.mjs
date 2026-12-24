// Plays the real game in Chrome the way a person would: with fingers, a mouse or a keyboard, on screens the size of real devices.
// `open` starts one device with the game on it. Each test file gets its own small web server and browser.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { after } from 'node:test';
import { chromium } from 'playwright-core';
import { PLACES } from '../../js/places.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
export const KEY = 'canada-us-map-game'; // where the game keeps things in the browser
export const LIFT = 46; // while a finger drags a name, the name floats this far above it

// Width and height of what Safari leaves for the page, then the height that's left with the keyboard up.
export const SIZES = {
  'iPad, landscape': [1180, 735, 337],
  'iPad, landscape, from the Home Screen': [1180, 820, 420],
  'iPad, portrait': [820, 1095, 760],
  'iPad mini, landscape': [1133, 660, 300],
  'iPad mini, portrait': [744, 1030, 700],
  'large iPad, landscape': [1366, 940, 480],
  'older iPad, landscape': [1024, 690, 300],
  'older iPad with tabs, landscape': [1024, 640, 270],
  'half of an iPad': [585, 735, 337],
  'half of an iPad mini': [561, 660, 300],
  'half of a large iPad': [678, 940, 480],
  'third of an iPad': [375, 735, 337],
  'nearly square window': [744, 770, 360],
  phone: [390, 690, 390],
  'small phone': [375, 560, 300],
  'smallest phone': [320, 560, 290],
  'phone, sideways': [844, 390, 180],
  computer: [1440, 860],
};

// ---------- the server and the browser ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Serves the project folder. `change(url, file)` can send something else instead, to act out a problem.
export const serve = (change = (url, file) => file, caching = 'no-store') => new Promise(done => {
  const server = http.createServer((request, reply) => {
    const url = decodeURIComponent(request.url.split('?')[0]).replace(/\/$/, '/index.html');
    fs.readFile(path.join(ROOT, url), (error, file) => {
      const body = change(url, error ? null : file);
      reply.writeHead(body ? 200 : 404, { 'content-type': TYPES[path.extname(url)] || 'application/octet-stream', 'cache-control': caching });
      reply.end(body || '');
    });
  }).listen(0, () => { server.home = `http://localhost:${server.address().port}/`; done(server); });
});

// These hold promises, so two devices opening at once share one of each.
let server, browser;
export function chrome() {
  const root = process.getuid?.() === 0; // Chrome won't run its sandbox as root, as in a container
  return browser ??= chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--disable-background-networking', ...(root ? ['--no-sandbox'] : [])] });
}
export const home = async () => (await (server ??= serve())).home;
after(async () => { await (await browser)?.close(); (await server)?.close(); });

// One device with the start screen on it.
// saved: what's in the browser already, like a returning player's. at: something to add to the address.
// standalone: only iPhones and iPads have this. true is the Home Screen icon, and false is Safari.
export async function open(size = 'iPad, landscape', { touch = true, dark = false, calm = false, saved, standalone, at = '', from } = {}) {
  const [width, height, withKeyboard] = SIZES[size] || size;
  const context = await (await chrome()).newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: touch, colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference' });
  const page = await context.newPage(), g = new Game({ page, context, size: String(size), width, height, withKeyboard });
  page.on('pageerror', e => g.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') g.errors.push(m.text()); });
  if (saved) await page.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, [KEY, JSON.stringify(saved)]);
  if (standalone != null) await page.addInitScript(value => Object.defineProperty(navigator, 'standalone', { value }), standalone);
  await page.goto((from || await home()) + at);
  await page.waitForSelector('#start');
  return g;
}

class Game {
  constructor(device) { Object.assign(this, device, { errors: [], problems: [] }); }

  // ---------- reading the screen ----------
  text = async what => (await this.page.locator(what).first().innerText()).replace(/\s+/g, ' ').trim();
  texts = what => this.page.locator(what).allInnerTexts();
  shows = what => this.page.locator(what).first().isVisible();
  count = what => this.page.locator(what).count();
  say = () => this.text('.say');
  run = (fn, ...args) => this.page.evaluate(fn, ...args);
  saved = () => this.run(key => JSON.parse(localStorage.getItem(key) || '{}'), KEY);
  focused = () => this.run(() => document.activeElement.id);
  screen = () => this.run(() => document.getElementById('app').dataset.screen);
  // Every place in a state: 'right', 'wrong', 'missed' or 'ask'.
  places = state => this.run(state => [...new Set([...document.querySelectorAll(`.place[data-state=${state}]`)].map(e => e.dataset.id))], state);
  // The place being asked about: the one lit in blue, the one whose name is waiting to be placed, or the one in the sentence.
  async asked() {
    const { lit, word, sentence, reverse } = await this.run(() => ({
      lit: document.querySelector('.place[data-state=ask]')?.dataset.id, word: document.querySelector('.tile:not([hidden]) .word')?.textContent,
      sentence: document.querySelector('.sentence')?.textContent || '', reverse: / is the capital of /.test(document.querySelector('.sentence')?.textContent),
    }));
    if (lit) return lit;
    const part = reverse ? 'capital' : 'name', all = Object.values(PLACES);
    return (word ? all.find(p => p.name === word || p.capital === word)
      : all.filter(p => new RegExp(`\\b${p[part]}\\b`, 'i').test(sentence)).sort((a, b) => b[part].length - a[part].length)[0])?.id;
  }

  // ---------- the start screen ----------
  async choose({ map, game, ask, by, length, spelling, type, coach }) {
    const pick = id => this.page.click(`label:has(#${id})`);
    if (map) await pick(`map-${map}`);
    if (game) await pick(`mode-${game}`);
    if (length && await this.shows('[data-setting=length]')) await pick(`length-${length}`);
    if (ask) await pick(`ask-${ask}`);
    if (by) await pick(`by-${by}`);
    if (spelling) await pick(`strict-${spelling === 'strict'}`);
    for (const [id, on] of [['set-type', type], ['set-coach', coach]]) if (on != null && await this.page.isChecked(`#${id}`) !== on) await this.page.click(`label[for=${id}]`);
  }
  async start(options = {}) {
    await this.choose(options);
    await this.page.click('#start');
    if (options.game === 'race') await this.page.waitForSelector('.countdown', { state: 'detached' });
    await this.wait(options.game === 'name' ? 700 : 80); // Name It moves in on the place first
  }
  async quit() {
    await this.page.click('#quit');
    if (await this.shows('#quit-yes')) await this.page.click('#quit-yes');
    await this.page.waitForSelector('#start');
  }

  // ---------- fingers and keys ----------
  click = what => this.page.click(what);
  wait = ms => this.page.waitForTimeout(ms);
  async type(text, what = '#typed') { await this.page.fill(what, ''); await this.page.locator(what).pressSequentially(text); await this.wait(20); }
  async enter(text) { await this.type(text); await this.page.keyboard.press('Enter'); await this.wait(30); }
  async finger(type, points) {
    this.touches ??= await this.context.newCDPSession(this.page);
    await this.touches.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 12, radiusY: 12, force: 1 })) });
  }
  // A point on the screen, or the middle of something.
  async point(at) { if (Array.isArray(at)) return at; const b = await this.page.locator(at).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }
  async tap(at) { const p = await this.point(at); await this.finger('touchStart', [p]); await this.finger('touchEnd', []); await this.wait(50); }
  async drag(from, to, { steps = 6, held } = {}) {
    const a = await this.point(from), b = await this.point(to);
    await this.finger('touchStart', [a]);
    for (let i = 1; i <= steps; i++) { await this.finger('touchMove', [[a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps]]); await this.wait(8); }
    await held?.();
    await this.finger('touchEnd', []); await this.wait(40);
  }
  async pinch([x, y], from, to, steps = 8) {
    for (let i = 0; i <= steps; i++) { const half = (from + (to - from) * i / steps) / 2; await this.finger(i ? 'touchMove' : 'touchStart', [[x - half, y], [x + half, y]]); await this.wait(10); }
    await this.finger('touchEnd', []); await this.wait(80);
  }

  // ---------- the map ----------
  // A point that's really on a place, away from its edges if it can be. It prefers the enlarged box, unless only a sliver of the place is in it.
  spot(id, where = 'any') {
    return this.run(([id, where]) => {
      const on = (x, y) => document.elementFromPoint(x, y)?.getAttribute('data-id') === id;
      const shapes = [...document.querySelectorAll(`path.place[data-id="${id}"]`)].filter(e => e.closest('.box, .sheet')?.offsetParent).sort((a, b) => !!b.closest('.box') - !!a.closest('.box'));
      let sliver = null;
      for (const e of shapes) {
        if (where !== 'any' && (where === 'box') !== !!e.closest('.box')) continue;
        const v = e.closest('.view').getBoundingClientRect(), r = e.getBoundingClientRect();
        const left = Math.max(r.left, v.left), top = Math.max(r.top, v.top), right = Math.min(r.right, v.right), bottom = Math.min(r.bottom, v.bottom);
        let best = null;
        for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
          const x = left + (right - left) * i / 24, y = top + (bottom - top) * j / 24;
          if (right <= left || bottom <= top || !on(x, y)) continue;
          const edge = ![[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => on(x + a, y + b)), d = Math.hypot(x - (left + right) / 2, y - (top + bottom) / 2) + (edge ? 1000 : 0);
          if (!best || d < best.d) best = { x, y, d };
        }
        if (best?.d < 1000) return [best.x, best.y];
        sliver ||= best && [best.x, best.y];
      }
      return sliver;
    }, [id, where]);
  }
  async find(id, where) {
    for (let i = 0; i < 4; i++) { const at = await this.spot(id, where); if (at) return at; await this.page.click('[aria-label="Zoom out"]'); await this.wait(350); }
    throw new Error(`${id} can't be reached on ${this.size}`);
  }
  // Puts the waiting name on a place, by dragging it there or by tapping the place.
  async dropOn(id) { const [x, y] = await this.find(id); await this.drag('.tile', [x, y + LIFT]); }
  async tapOn(id, { yes = true, where } = {}) { await this.tap(await this.find(id, where)); if (yes && await this.shows('.confirm')) await this.tap('#pick-yes'); }
  // Unfinished places that aren't the one asked for, biggest first.
  others = async (n, ...not) => this.run(([n, not]) => [...document.querySelectorAll('.sheet path.place')].filter(e => !e.dataset.state && !not.includes(e.dataset.id))
    .sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width).slice(0, n).map(e => e.dataset.id), [n, [await this.asked(), ...not]]);
  zoomed = () => this.run(() => document.querySelector('.sheet .view').hasAttribute('data-zoomed'));

  // ---------- acting out Safari ----------
  // The keyboard covers the page without resizing it. Only visualViewport says how much is left.
  async keyboard(up = true) {
    await this.run(height => { if (height) Object.defineProperty(visualViewport, 'height', { value: height, configurable: true }); else delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); }, up ? this.withKeyboard : 0);
    this.up = up; await this.wait(60);
  }
  async resize(width, height) {
    Object.assign(this, { width, height }); await this.page.setViewportSize({ width, height });
    await this.page.waitForFunction(h => innerHeight === h && document.getElementById('app').style.height === `${h}px`, height); await this.wait(60); // once the game has noticed
  }

  // ---------- checking a screen ----------
  // Notes anything that's cut off, off the screen, on top of something else or too small to tap. With SHOTS=some/folder, it also saves a picture.
  async look(what) {
    const found = await this.run(findProblems, this.up ? this.withKeyboard : 0);
    this.problems.push(...found.map(p => `${what}: ${p}`)); this.looked = (this.looked || 0) + 1;
    if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await this.page.screenshot({ path: path.join(process.env.SHOTS, `${this.size} - ${what}.png`.replace(/[^\w ,.-]/g, '')) }); }
  }
  // Every test ends with this. It fails if the page reported an error or `look` found something.
  async close() { await this.context.close(); assert.deepEqual(this.errors, []); assert.deepEqual(this.problems, [], this.size); }
}

function findProblems(visible) {
  const found = new Set(), W = innerWidth, H = visible || innerHeight, dialog = document.querySelector('dialog[open]');
  const name = e => (e.id ? `#${e.id}` : `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 28)}"`);
  const seen = e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 1 && (e.textContent.trim() || /INPUT|TEXTAREA|BUTTON|I/.test(e.tagName));
  const scrolls = e => { for (let up = e.parentElement; up; up = up.parentElement) { if (/auto|scroll/.test(getComputedStyle(up).overflowY) && up.scrollHeight > up.clientHeight + 1) return true; if (up === dialog) return false; } return false; };
  for (const e of (dialog || document).querySelectorAll('button, textarea, input[type=text], h1, h2, h3, p, output, .where, .seg-choice, .mode-choice b, .mode-choice small, .map-choice span, .toggle b, .toggle small, .spelling small, .roll li')) {
    if (!seen(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.left < -1 || r.right > W + 1 || (!scrolls(e) && (r.top < -1 || r.bottom > H + 1))) found.add(`${name(e)} is off the screen (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    if (e.scrollWidth > e.clientWidth + 2 && !/INPUT|TEXTAREA/.test(e.tagName) && !e.classList.contains('end') && getComputedStyle(e).display !== 'inline') found.add(`${name(e)} is cut off`);
    if ((e.tagName === 'BUTTON' && !e.closest('.zoom') && !e.classList.contains('end') && r.height < 40) || (e.classList.contains('seg-choice') && r.height < 35.5)) found.add(`${name(e)} is only ${Math.round(r.height)}px tall`);
  }
  // The words themselves, rather than the boxes they're in, mustn't touch.
  const box = e => { if (/BUTTON|INPUT|^I$/.test(e.tagName)) return e.getBoundingClientRect(); const words = document.createRange(); words.selectNodeContents(e); return words.getBoundingClientRect(); };
  for (const group of dialog ? ['.row > button'] : ['.bar button, .bar .where, .bar .score', '.settings .seg-choice span, .settings b, .settings small, .settings i', '.tray:not(.results) :is(p, h1, h2, button, input), .tray .pips', '.quiz[data-by] .paper :is(p, button, input)']) {
    const parts = [...(dialog || document).querySelectorAll(group)].filter(seen).map(e => ({ e, r: box(e) })).filter(p => p.r.width);
    parts.forEach((a, i) => parts.slice(i + 1).forEach(b => { if (!a.e.contains(b.e) && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) found.add(`${name(a.e)} runs into ${name(b.e)}`); }));
    for (const { e, r } of parts) { const p = e.closest('.tray, .paper')?.getBoundingClientRect(); if (p && !scrolls(e) && (r.left < p.left - 1 || r.right > p.right + 1 || r.top < p.top - 1 || r.bottom > p.bottom + 1)) found.add(`${name(e)} sticks out of its panel`); }
  }
  // What matters most has to be in view, even where the panel scrolls.
  if (!dialog) for (const e of document.querySelectorAll('#typed, #next, #check:enabled, .quiz .say, .tray:not(.results) .say')) {
    const p = e.closest('.tray, .paper')?.getBoundingClientRect(), r = box(e);
    if (seen(e) && p && (r.top < p.top - 1 || r.bottom > p.bottom + 1)) found.add(`${name(e)} is out of sight`);
  }
  const typed = document.getElementById('typed'); if (typed && seen(typed) && typed.clientWidth < 140) found.add(`there's only ${typed.clientWidth}px to type in`);
  const map = document.querySelector('.play .sheet .view');
  if (map && !visible && map.getBoundingClientRect().height < 150) found.add(`the map is only ${Math.round(map.getBoundingClientRect().height)}px tall`);
  if (document.documentElement.scrollWidth > W + 1 || (dialog && dialog.scrollWidth > dialog.clientWidth + 1)) found.add('it scrolls sideways');
  return [...found];
}

// A game that's already under way, to put in `saved` and pick up with #resume.
// done: ids to mark as right already. next: the ids still to come.
export const underWay = ({ game = 'place', map = 'na', ask = 'names', done = [], next, points = 1, ...setup }, more = {}) => {
  const s = { mode: game, map, ask, length: 'full', by: 'pick', strict: false, coach: true, type: false, ...setup };
  return { setup: s, game: { setup: s, ids: [...done, ...next], at: done.length, results: Object.fromEntries(done.map(id => [id, { right: true, tries: 1, points }])), wrong: [], phase: 'ask', ms: 0, replay: false, choices: null, last: null, ...more } };
};
export const lesson = ({ map = 'na', region, ask = 'names', stage = 'lesson', step = 1, queue = [], got = [] }) => {
  const setup = { mode: 'learn', map, ask };
  return { setup, game: { setup, region, stage, step, queue, got, picked: null, phase: 'ask', choices: null } };
};
