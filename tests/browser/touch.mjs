// Fingers on the map: tapping, dragging, pinching, turning the iPad. And the same with a mouse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY, LIFT, SIZES, lesson, open, underWay } from './lib.mjs';
import { REGIONS } from '../../js/lessons.js';
import { MAPS, PLACES } from '../../js/places.js';

const question = g => g.run(() => { const e = document.querySelector('.confirm'), r = e.getBoundingClientRect(); return { open: !e.hidden, box: [r.left, r.top, r.right, r.bottom], lit: [...document.querySelectorAll('.lit')].some(l => l.getAttribute('d')) }; });
const sea = [80, 430], guesses = g => g.count('.pips .on');

test('tapping a place lights it up and asks, and nothing counts until you say yes', async () => {
  const g = await open('iPad, landscape'); await g.start({ game: 'place', map: 'na', ask: 'names', length: 'full' });
  let id = await g.asked(); await g.tapOn(id, { yes: false }); assert.equal(await g.text('#pick-question'), `Put ${PLACES[id].name} here?`); assert.ok((await question(g)).lit); assert.deepEqual([await g.text('.score'), await guesses(g)], ['Score 0', 3]);
  await g.tap('#pick-no'); assert.deepEqual([(await question(g)).open, (await question(g)).lit, await guesses(g)], [false, false, 3]);
  await g.tapOn(id); assert.deepEqual([await g.text('.score'), (await question(g)).open], ['Score 3', false]); const done = id;
  await g.tapOn(done); assert.match(await g.say(), /already finished/); assert.ok(!(await question(g)).open);
  // Tapping somewhere else moves the light there, and tapping the sea puts it out.
  id = await g.asked(); const [a, b] = await g.others(2); await g.tapOn(a, { yes: false }); await g.tapOn(b, { yes: false, where: 'main' }); await g.tap('#pick-yes'); assert.deepEqual([await g.places('wrong'), await guesses(g)], [[b], 2]);
  await g.tapOn(b); assert.match(await g.say(), /already tried/); assert.equal(await guesses(g), 2);
  await g.tapOn(a, { yes: false }); await g.tap(sea); assert.ok(!(await question(g)).open);
  // The question stays with its place while the map moves, and dragging the name takes over from it.
  await g.tapOn(a, { yes: false }); await g.click('[aria-label="Zoom in"]'); await g.wait(450); const before = (await question(g)).box; await g.drag([420, 420], [470, 450]); const after = await question(g); assert.ok(after.lit && (!after.open || Math.abs(after.box[0] - before[0] - 50) < 30));
  await g.click('[aria-label="Zoom out"]'); await g.wait(450); await g.tapOn(a, { yes: false }); const [x, y] = await g.find(id); await g.drag('.tile', [x, y + LIFT], { held: async () => assert.ok(!(await question(g)).open) }); assert.equal(await g.text('.score'), 'Score 5');
  await g.tap('.tile'); assert.match(await g.say(), /tap its place/);
  await g.close();
});

for (const size of ['iPad, landscape', 'phone']) test(`every place can be tapped, with the question on screen and clear of the finger: ${size}`, async () => {
  const g = await open(size); await g.start({ game: 'place', map: 'na', length: 'full' }); const trouble = [];
  for (const id of MAPS.na.ids) for (const where of ['main', 'box']) {
    const at = await g.spot(id, where); if (!at) { if (where === 'main' && !await g.spot(id)) trouble.push(`${id} can't be reached`); continue; }
    await g.tap(at); const q = await question(g); if (!q.open) { trouble.push(`${id} ${where}: no question`); continue; }
    const [l, t, r, b] = q.box; if (l < 4 || t < 4 || r > g.width - 4 || b > g.height - 4) trouble.push(`${id} ${where}: off the screen`); if (at[0] > l && at[0] < r && at[1] > t - 2 && at[1] < b + 2) trouble.push(`${id} ${where}: under the finger`);
    await g.tap('#pick-no');
  }
  assert.deepEqual(trouble, []); await g.close();
});

test('the zoom buttons never sit on a place', async () => {
  // Places with more than an eighth of themselves under the buttons, or so close that a finger would hit a button instead.
  // The ones that are also in an enlarged box can be tapped there.
  const covered = ids => {
    const zoom = document.querySelector('.play .zoom'); if (!zoom?.offsetParent) return [];
    const z = zoom.getBoundingClientRect(), v = document.querySelector('.sheet .view').getBoundingClientRect(), near = {}, all = {};
    const scan = (l, t, r, b, step, count) => { for (let x = l; x < r; x += step) for (let y = t; y < b; y += step) { const id = document.elementFromPoint(x, y)?.dataset?.id; if (ids.includes(id)) count[id] = (count[id] || 0) + step * step; } };
    zoom.style.visibility = 'hidden'; scan(z.left - 8, z.top - 8, Math.min(z.right + 8, v.right), Math.min(z.bottom + 8, v.bottom), 3, near);
    for (const id of Object.keys(near)) { const p = document.querySelector(`.sheet path.place[data-id="${id}"]`).getBoundingClientRect(), one = {}; scan(Math.max(p.left, v.left), Math.max(p.top, v.top), Math.min(p.right, v.right), Math.min(p.bottom, v.bottom), 3, one); all[id] = one[id]; }
    zoom.style.visibility = ''; const boxed = id => [...document.querySelectorAll(`.box path.place[data-id="${id}"]`)].some(e => e.closest('.box').offsetParent);
    return Object.keys(near).filter(id => near[id] / all[id] > 0.125 && !boxed(id));
  };
  for (const size of Object.keys(SIZES)) {
    const g = await open(size); for (const map of ['ca', 'us', 'na']) { await g.start({ game: 'place', map, length: 'full' }); assert.deepEqual(await g.run(covered, MAPS[map].ids), [], `${map} on ${size}`); await g.quit(); }
    for (const r of REGIONS) { await g.run(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [KEY, lesson({ region: r.id, stage: 'place', step: 5, queue: [r.ids[0]] })]); await g.page.reload(); await g.click('#resume'); await g.wait(430); assert.deepEqual(await g.run(covered, r.ids), [], `${r.name} on ${size}`); }
    await g.close();
  }
});

test('Race It never asks: a tap is a guess straight away', async () => {
  const g = await open('iPad, landscape'); await g.choose({ game: 'race', map: 'na', length: 'full' }); await g.click('#start');
  for (const at of [[400, 350], [300, 480], [500, 520]]) await g.tap(at); await g.page.waitForSelector('.countdown', { state: 'detached' }); assert.deepEqual([await g.text('.where'), await g.places('wrong')], ['1 of 63', []], 'taps during the countdown do nothing');
  const done = await g.asked(); await g.tapOn(done); assert.equal(await g.text('.where'), '2 of 63');
  const [wrong] = await g.others(1); await g.tapOn(wrong); assert.deepEqual([await g.text('.where'), await g.places('wrong')], ['2 of 63', [wrong]]); await g.tapOn(wrong); assert.match(await g.say(), /already tried/); await g.tapOn(done); assert.match(await g.say(), /already finished/);
  await g.tap(sea); await g.drag([300, 300], [360, 340]); await g.pinch([420, 380], 80, 260); assert.deepEqual([await g.text('.where'), (await g.places('wrong')).length], ['2 of 63', 1], 'moving the map is never a guess');
  await g.tapOn(await g.asked()); assert.equal(await g.text('.where'), '3 of 63'); await g.close();
});
for (const [size, map, ask] of [['iPad, portrait', 'na', 'names'], ['iPad mini, portrait', 'us', 'capitals'], ['phone', 'ca', 'names']]) test(`a whole race by tapping: ${map} ${ask} on ${size}`, async () => {
  const g = await open(size), n = MAPS[map].ids.length; await g.start({ game: 'race', map, ask, length: 'full' });
  for (let i = 0; i < n; i++) await g.tapOn(await g.asked());
  await g.page.waitForSelector('.score-line'); assert.match(await g.text('.results'), new RegExp(`${n} right first time\\.`)); await g.close();
});

test('pinching and dragging move the map, not the page, and the map goes home for the next name', async () => {
  const g = await open('iPad, landscape'); await g.start({ game: 'place', map: 'us', length: 'full' });
  const at = () => g.run(() => document.querySelector('.sheet .map:not(.back) > g').getAttribute('transform')), home = await at();
  await g.pinch([550, 330], 80, 320); const pinched = await at(); assert.notEqual(pinched, home); await g.drag([300, 300], [420, 330]); assert.notEqual(await at(), pinched); assert.equal(await g.run(() => visualViewport.scale), 1);
  await g.dropOn(await g.asked()); await g.wait(500); assert.equal(await at(), home); await g.close();
});
test('dropping a name on water, on a finished place or on the same wrong place doesn\'t use a guess', async () => {
  const g = await open('iPad, landscape'); await g.start({ game: 'place', map: 'na', length: 'full' }); const done = await g.asked(); await g.dropOn(done);
  await g.drag('.tile', [sea[0], sea[1] + LIFT]); assert.match(await g.say(), /didn't land on a place/); await g.dropOn(done); assert.match(await g.say(), /already finished/); assert.equal(await guesses(g), 3);
  const [wrong] = await g.others(1); await g.dropOn(wrong); await g.dropOn(wrong); assert.match(await g.say(), /already tried/); assert.equal(await guesses(g), 2);
  await g.resize(820, 1095); await g.wait(250); await g.dropOn(await g.asked()); assert.equal(await g.say(), 'Right on the second guess. 2 points.', 'after turning the iPad'); await g.close();
});
test('on a phone, a finger scrolls the start screen', async () => {
  const g = await open('phone'), top = () => g.run(() => document.getElementById('app').scrollTop); assert.equal(await top(), 0); await g.drag([200, 560], [200, 200], { steps: 12 }); await g.wait(250); assert.ok(await top() > 200); await g.close();
});

test('a mouse can drag, click and use the wheel, and the keyboard can answer the question', async () => {
  const g = await open('computer', { touch: false }), { mouse, keyboard } = g.page; await g.start({ game: 'place', map: 'ca', ask: 'capitals' });
  let id = await g.asked(), at = await g.find(id); await mouse.click(...at); await g.wait(60); assert.equal(await g.text('#pick-question'), `Put ${PLACES[id].capital} here?`);
  await keyboard.press('Escape'); assert.ok(!(await question(g)).open); await mouse.click(...at); await keyboard.press('Enter'); await g.wait(60); assert.equal(await g.text('.score'), 'Score 3');
  for (let i = 1; i < 13; i++) { at = await g.find(await g.asked()); const from = await g.point('.tile'); await mouse.move(...from); await mouse.down(); await mouse.move(at[0] - 20, at[1] - 10, { steps: 3 }); await mouse.move(...at, { steps: 2 }); await mouse.up(); await g.wait(20); }
  await g.page.waitForSelector('.score-line'); assert.equal(await g.text('.score-line'), '39 of 39'); await mouse.move(500, 400); await mouse.wheel(0, -600); await g.wait(100); assert.ok(await g.zoomed()); await g.close();
});

test('Name It: with the keyboard up, the place being asked about can always be seen', async () => {
  for (const [size, map] of [['iPad, landscape', 'na'], ['iPad, portrait', 'na'], ['phone', 'na'], ['iPad mini, landscape', 'us']]) for (const id of ['RI', 'PE', 'HI', 'AK', 'NU', 'DE', 'FL', 'NL'].filter(i => MAPS[map].ids.includes(i))) {
    const g = await open(size, { saved: underWay({ game: 'name', map, by: 'type', done: ['TX'], next: [id, 'OH'] }) }); await g.click('#resume'); await g.keyboard(); await g.wait(1200);
    const share = await g.run(() => Math.max(...[...document.querySelectorAll('.place[data-state=ask]')].filter(e => e.closest('.sheet, .box').offsetParent).map(e => { const v = e.closest('.view').getBoundingClientRect(), r = (e.closest('.inset') || e).getBoundingClientRect(), w = Math.min(r.right, v.right) - Math.max(r.left, v.left), h = Math.min(r.bottom, v.bottom) - Math.max(r.top, v.top); return w > 0 && h > 0 ? (w / r.width) * (h / r.height) : 0; })));
    assert.ok(share > 0.75, `${id} on ${size}: only ${Math.round(share * 100)}% in view`); await g.close();
  }
});
