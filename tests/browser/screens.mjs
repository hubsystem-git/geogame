// Every screen, on every size: nothing cut off, off the screen, on top of something else or too small to tap, with the longest words there are.
// To look at them all yourself: SHOTS=some/folder npm run test:browser -- screens
import fs from 'node:fs';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { KEY, SIZES, home, lesson, open, underWay } from './lib.mjs';
import { ITEMS, toCode } from '../../js/code.js';
import { cluesFor } from '../../js/clues.js';
import { REGION, REGIONS } from '../../js/lessons.js';
import { MAPS, PLACES } from '../../js/places.js';
import { answersAre, fiveChoices } from '../../js/rules.js';

const lists = JSON.parse(fs.readFileSync(new URL('../../data/maps.json', import.meta.url), 'utf8'));
const LONG = { names: { na: 'NL', us: 'MA', ca: 'SK' }, capitals: { na: 'UT', us: 'MO', ca: 'PE' } }; // the longest names and capitals, or the ones that can't break onto a second line
const others = (map, id, n) => MAPS[map].ids.filter(i => i !== id).slice(0, n);
// A game under way with `id` up next, and five choices if it needs them. With `slips`, some of what's done was missed.
function game({ id, slips, ...o }, more = {}) {
  const s = underWay({ map: 'na', ...o, done: others(o.map || 'na', id, 9), next: [id, ...others(o.map || 'na', id, 12).slice(9)] }, more);
  if ((o.by || 'pick') === 'pick' && ['name', 'capital', 'reverse'].includes(o.game)) s.game.choices = fiveChoices(id, answersAre(s.setup), lists);
  if (slips) for (const i of s.game.ids.slice(0, 7)) s.game.results[i] = { right: false, tries: 1, points: 0 };
  return s;
}

const VISITS = {
  // ---------- the start screen ----------
  async start(g) {
    const fits = async what => { if (g.wholeTablet) { const hidden = await g.run(() => { const k = document.querySelector('.key'); return k.scrollHeight - k.clientHeight; }); if (hidden) g.problems.push(`${what}: ${hidden}px of the settings are out of sight`); } };
    for (const saved of [{}, lesson({ region: 'new-england', step: 2 })]) { await g.into({ ...saved, setup: undefined }, 'start');
      for (const map of saved.game ? ['na'] : ['ca', 'us', 'na']) { await g.choose({ map }); for (const [mode, by] of [['learn'], ['place'], ['name', 'pick'], ['name', 'type'], ['list'], ['match'], ['capital', 'type'], ['reverse', 'pick']]) { await g.choose({ game: mode, by }); const what = `start${saved.game ? ', with a game to resume' : ''}, ${map}, ${mode} ${by || ''}`.trim(); await g.look(what); await fits(what); } } }
  },
  // ---------- on the map ----------
  async 'Place It'(g) {
    for (const [map, ask] of [['na', 'names'], ['us', 'names'], ['ca', 'names'], ['us', 'capitals'], ['ca', 'capitals']]) {
      const id = LONG[ask][map], what = `Place It, ${map} ${ask}`; await g.into(game({ game: 'place', map, ask, id }), what); const [a, b, c] = await g.others(3); await g.tapOn(a, { yes: false }); await g.look(`${what}, the question`); if (ask === 'names' && map === 'us') continue;
      await g.tap('#pick-yes'); await g.tapOn(b); await g.look(`${what}, two wrong`); await g.tapOn(c); await g.look(`${what}, missed`);
    }
    await g.click('#quit'); await g.look('Quit');
  },
  async 'Name It'(g) {
    for (const ask of ['names', 'capitals']) for (const by of ['pick', 'type']) for (const map of by === 'pick' ? ['na', 'us'] : ['na']) {
      const what = `Name It, ${map} ${ask}, ${by}`; await g.into(game({ game: 'name', map, ask, by, id: LONG[ask][map] }), what);
      if (by === 'type') { if (g.withKeyboard) { await g.keyboard(); await g.look(`${what}, keyboard up`); await g.enter('TX'); await g.look(`${what}, a message, keyboard up`); await g.enter(ask === 'names' ? 'Mississippi' : 'Burlington'); await g.look(`${what}, wrong, keyboard up`); await g.keyboard(false); } else await g.enter('Mississippi'); }
      else { const right = ask === 'names' ? PLACES[LONG[ask][map]].name : PLACES[LONG[ask][map]].capital, choices = await g.texts('.choice'); await g.click(`#choice-${choices.findIndex(t => t !== right) + 1}`); }
      await g.wait(60); await g.look(`${what}, wrong`);
    }
  },
  // ---------- without a map ----------
  async 'the quizzes'(g) {
    for (const mode of ['capital', 'reverse']) for (const [by, map, type] of [['pick', 'na', true], ['type', 'na', true], ['pick', 'us', false], ['type', 'us', false]]) {
      const id = mode === 'capital' ? (map === 'na' ? 'NL' : 'MO') : map === 'na' ? 'NT' : 'MA', what = `${mode}, ${map}, ${by}${type ? ', with the type' : ''}`; await g.into(game({ game: mode, map, by, type, id }), what); if (type) await g.click('.types button:nth-child(1)');
      if (by === 'type') { if (g.withKeyboard) { await g.keyboard(); await g.look(`${what}, keyboard up`); await g.enter('TX'); await g.look(`${what}, a message, keyboard up`); } await g.enter('Springfield'); await g.wait(60); if (g.withKeyboard) { await g.look(`${what}, wrong, keyboard up`); await g.keyboard(false); } } else { await g.click('#choice-5'); if (type) await g.click('#check'); }
      await g.wait(60); await g.look(`${what}, answered`);
    }
  },
  async 'Match It'(g) {
    for (const map of ['na', 'ca']) { const ids = ['NL', 'PE', 'NT', 'SK', 'NB', 'MA', 'SC', 'MO', 'UT', 'OK', 'NC', 'CT', 'NH', 'LA', 'WV'].filter(i => MAPS[map].ids.includes(i)), s = underWay({ game: 'match', map, next: ids }, { right: [...ids].reverse(), links: Object.fromEntries(ids.slice(0, -1).map((id, i) => [id, i < 2 ? ids[1 - i] : id])) });
      await g.into(s, `Match It, ${map}`); await g.click('#check'); await g.look(`Match It, ${map}, one line missing`); await g.click('#check'); await g.wait(150); await g.look(`Match It, ${map}, checked`); await g.click('#check'); await g.wait(150); await g.look(`Match It, ${map}, results`); }
  },
  async 'List It'(g) {
    for (const [map, ask] of [['us', 'names'], ['na', 'names'], ['ca', 'names'], ['na', 'capitals']]) {
      const hint = MAPS[map].ids.toSorted((a, b) => cluesFor(b, ask).slice(0, 3).join('').length - cluesFor(a, ask).slice(0, 3).join('').length)[0], done = MAPS[map].ids.filter((id, i) => i % 2 && id !== hint), what = `List It, ${map} ${ask}`;
      await g.into(underWay({ game: 'list', map, ask, done, next: MAPS[map].ids.filter(id => !done.includes(id)) }, { hinted: [hint], hint: { id: hint, step: ask === 'names' ? 3 : 2 } }), what); await g.enter('Washington DC'); await g.look(`${what}, a message and a hint`);
      if (g.withKeyboard) { await g.keyboard(); await g.look(`${what}, keyboard up`); await g.keyboard(false); }
      await g.click('#stop'); await g.look(`${what}, giving up`); await g.click('#stop-yes'); await g.wait(60); await g.look(`${what}, the rest`); await g.click('#check'); await g.wait(60); await g.look(`${what}, results`);
    }
  },
  async 'Learn It'(g) {
    for (const map of ['na', 'us', 'ca']) { await g.into({}, 'start'); await g.start({ game: 'learn', map }); await g.look(`regions, ${map}`); }
    for (const [region, ask] of [['east', 'names'], ['southeast', 'names'], ['mountain-west', 'capitals'], ['north', 'capitals']]) {
      const { ids } = REGION[region], what = `lesson, ${region} ${ask}`, longest = ids.toSorted((a, b) => PLACES[b].name.length - PLACES[a].name.length)[0], round = (stage, more) => lesson({ region, ask, stage, step: ids.length - 1, queue: [longest, ...ids.filter(i => i !== longest)].slice(0, 2), got: ids.filter(i => i !== longest).slice(1), ...more });
      await g.into({}, 'start'); await g.start({ game: 'learn', map: 'na' }); await g.click(`#region-${region}`); await g.wait(60); await g.look(`${what}, introduction`); for (const [i] of ids.entries()) { await g.into(lesson({ region, ask, step: Math.max(i, 1) }), `${what}, place ${i + 1}`); }
      const first = round('name'); first.game.choices = ids.slice(0, 5).map(id => ({ id, text: ask === 'capitals' ? PLACES[id].capital : PLACES[id].name })); if (!first.game.choices.some(c => c.id === longest)) first.game.choices[0] = { id: longest, text: ask === 'capitals' ? PLACES[longest].capital : PLACES[longest].name };
      await g.into(first, `${what}, round 1`); await g.click(`#choice-${first.game.choices.findIndex(c => c.id !== longest) + 1}`); await g.wait(60); await g.look(`${what}, round 1, wrong`);
      await g.into(round('place'), `${what}, round 2`); const wrong = ids.find(i => i !== longest && !first.game.got.includes(i)); await g.tapOn(wrong, { yes: false }); await g.look(`${what}, round 2, the question`); await g.tap('#pick-yes'); await g.look(`${what}, round 2, wrong`);
      await g.into(round('place', { queue: [longest], got: ids.filter(i => i !== longest) }), `${what}, the last one`); await g.tapOn(longest); await g.page.waitForSelector('#again'); await g.look(`${what}, finished`);
    }
  },
  // ---------- the end of a game, and the menu ----------
  async results(g) {
    for (const [mode, map] of [['place', 'na'], ['place', 'ca'], ['name', 'us'], ['capital', 'na']]) { const s = game({ game: mode, map, by: 'type', id: LONG.names[map], slips: true }); s.game.ids = s.game.ids.slice(0, 10); await g.into(s, `last of ${mode}`); if (mode === 'place') await g.tapOn(LONG.names[map]); else { await g.enter(mode === 'name' ? PLACES[LONG.names[map]].name : PLACES[LONG.names[map]].capital); } await g.page.waitForSelector('.score-line'); await g.wait(60); await g.look(`results, ${mode} ${map}`); }
  },
  async 'Your progress'(g) {
    const all = { learned: { names: REGIONS.map(r => r.id), capitals: REGIONS.map(r => r.id) }, best: Object.fromEntries(ITEMS.filter(i => i.key).map(i => [i.key, { points: Math.round(i.outOf * 0.7), outOf: i.outOf, ms: 3e5 }])) };
    const some = { learned: { names: ['west', 'north', 'east', 'plains'], capitals: ['west'] }, best: Object.fromEntries(Object.entries(all.best).slice(0, 12)), game: lesson({ region: 'plains', step: 3 }).game };
    for (const [much, p] of [['a little', some], ['everything', all]]) {
      const what = `progress, ${much}`, code = toCode(p).replaceAll('-', ''); await g.into({ ...p, setup: undefined }, 'start', { stay: true }); await g.click('#progress'); await g.look(what);
      await g.page.locator('.qr').scrollIntoViewIfNeeded(); const png = PNG.sync.read(await g.page.locator('.qr').screenshot()); if (jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data !== `${await home()}#${code}`) g.problems.push(`${what}: the QR code can't be read`);
      if (g.withKeyboard) { await g.page.focus('#load-code'); await g.keyboard(); await g.type('1234', '#load-code'); await g.click('#load'); await g.wait(30); await g.look(`${what}, a problem, keyboard up`); await g.keyboard(false); }
      await g.page.locator('#delete').scrollIntoViewIfNeeded(); await g.click('#delete'); await g.look(`${what}, delete`); await g.into({ setup: undefined, learned: { names: ['pacific'], capitals: [] } }, 'start', { stay: true }); await g.run(hash => { location.hash = hash; }, code); await g.page.waitForSelector('#add-yes'); await g.look(`${what}, from a link`);
    }
  },
};

describe('every screen fits', { concurrency: 2 }, () => {
  for (const size of Object.keys(SIZES)) describe(size, { concurrency: 1 }, () => {
    let g;
    before(async () => {
      g = await open(size, { calm: true, standalone: size === 'computer' ? undefined : false }); g.wholeTablet = /iPad/.test(size) && !/half|third/.test(size);
      // Puts the game straight into a state, and looks at it.
      g.into = async (saved, what, { stay } = {}) => {
        await g.run(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [KEY, saved]); await g.page.reload(); await g.page.waitForSelector('#start');
        if (saved.game && what !== 'start' && !stay) { await g.click('#resume'); await g.page.waitForSelector('#app:not([data-screen=start])'); await g.wait(70); }
        if (what !== 'start') await g.look(what);
      };
    });
    for (const [name, visit] of Object.entries(VISITS)) it(name, async () => {
      try { await visit(g); } finally { if (g.up) await g.keyboard(false); }
      assert.deepEqual(g.problems.splice(0), []);
    });
    after(() => g?.close());
  });
});

describe('and in every window shape in between', { concurrency: 2 }, () => {
  // iPads can put a window at any size, so these don't stick to the list.
  const five = ids => ids.map(id => ({ id, text: PLACES[id].name })), n = ['NL', 'NS', 'PE', 'NB', 'QC'];
  it('the map gets room, and the choices and buttons stay on the screen', async () => {
    const g = await open('iPad, landscape', { calm: true }); const put = async s => { await g.resize(1180, 735); await g.run(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [KEY, s]); await g.page.reload(); await g.click('#resume'); await g.wait(100); };
    const name = underWay({ game: 'name', map: 'na', done: ['ON'], next: ['NL', 'QC'] }, { choices: five(n) }), missed = structuredClone(name); missed.game.results.NL = { right: false, tries: 1, points: 0 }; Object.assign(missed.game, { phase: 'shown', last: { right: false, typo: false, other: 'NS', trap: false, code: false, blankRight: false, typeRight: true, typeAsked: false, choice: 1, type: null, gaveUp: false } });
    for (const [what, s] of Object.entries({ 'Name It': name, 'Name It, missed': missed, 'Place It': underWay({ game: 'place', map: 'na', done: ['ON'], next: ['NL', 'QC'] }), 'Learn It': lesson({ region: 'east', stage: 'place', step: 5, queue: ['NL', 'NB'], got: ['ON'] }) })) { await put(s);
      for (const w of [320, 375, 430, 507, 561, 585, 620, 678, 700, 744, 800, 900, 1100, 1366]) for (const h of [600, 660, 735, 800, 860, 1000]) { await g.resize(w, h); await g.look(`${what}, ${w} by ${h}`); } }
    await g.close();
  });
  it('nothing runs into anything else in the bar along the top', async () => {
    const g = await open('iPad, landscape', { calm: true }), all = MAPS.ca.ids, states = { 'List It': underWay({ game: 'list', map: 'ca', done: all.slice(0, -1), next: all.slice(-1) }, { hinted: [], hint: null }), 'Learn It': lesson({ region: 'southeast', ask: 'capitals', stage: 'place', step: 7, queue: ['FL'], got: ['VA', 'WV'] }), 'Place It': underWay({ game: 'place', map: 'na', done: MAPS.na.ids.slice(0, 60), next: MAPS.na.ids.slice(60), points: 3 }) };
    for (const [what, s] of Object.entries(states)) { await g.resize(1180, 735); await g.run(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [KEY, s]); await g.page.reload(); await g.click('#resume'); await g.wait(100); for (let w = 320; w <= 1400; w += 20) { await g.resize(w, 900); await g.look(`${what}, ${w} wide`); } }
    await g.close();
  });
});
