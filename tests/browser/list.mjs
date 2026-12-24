// List It: typing names, hints, giving up, coming back, and the score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './lib.mjs';
import { MAPS, PLACES, STATES } from '../../js/places.js';

const tally = g => g.text('.where'), listed = g => g.page.locator('.roll li').evaluateAll(all => all.map(e => e.dataset.id)), say = g => g.text('.notes .say'), clue = g => g.text('.clue');
// "Washington" waits a moment in case "DC" is coming, so this presses Return after it.
const typeAll = async (g, ids, word) => { for (const id of ids) { await g.type(word(PLACES[id])); if (id === 'WA') await g.page.keyboard.press('Enter'); } await g.wait(40); };

test('a whole name goes on by itself, and everything else says why not', async () => {
  const g = await open('computer', { touch: false }); await g.start({ game: 'list', map: 'us', ask: 'names' }); assert.equal(await tally(g), '0/50 states'); assert.equal(await g.focused(), 'typed');
  await g.type('Montana'); assert.deepEqual([await tally(g), await say(g), await g.page.inputValue('#typed')], ['1/50 states', 'Added Montana.', '']); await g.page.keyboard.press('Enter'); assert.equal(await tally(g), '1/50 states');
  for (const t of ['Virginia', 'West Virginia', 'Arkansas', 'Kansas']) await g.type(t); assert.deepEqual(await listed(g), ['AR', 'KS', 'MT', 'VA', 'WV'], 'names inside other names');
  for (const [typed, answer] of [['N Dakota', 'Added North Dakota.'], ['Massachusets', 'Added. It\'s spelled Massachusetts.'], ['montana', 'Montana is already on the list.'], ['Ontario', 'Ontario is in Canada. This list is US states.'], ['Boston', 'Boston is a city. This list is US states.'],
    ['Washington DC', 'Washington, DC isn\'t a state, so it isn\'t on the list.'], ['TX', 'Type the full name. Postal codes don\'t count.'], ['Dakota', 'That doesn\'t match anything on the list. Check the spelling.']]) { await g.enter(typed); assert.equal(await say(g), answer); }
  assert.equal(await tally(g), '7/50 states'); await g.type('Washington'); assert.equal(await tally(g), '7/50 states', 'it waits, in case DC is coming'); await g.wait(700); assert.equal(await tally(g), '8/50 states'); await g.close();
});

test('hints say more each time, are only about what\'s missing, and cost the point', async () => {
  const g = await open('iPad, landscape'); await g.start({ game: 'list', map: 'us', ask: 'names' }); const steps = []; for (let i = 0; i < 4; i++) { await g.click('#hint'); steps.push(await clue(g)); }
  const id = STATES.find(i => steps[3].endsWith(`It's ${PLACES[i].name}.`)); assert.ok(id && steps.every((s, i) => !i || s.startsWith(steps[i - 1])) && !steps[2].includes(PLACES[id].name), steps.join(' / ')); assert.equal(await g.text('#hint'), 'Hint');
  const other = STATES.find(i => i !== id && i !== 'WA'); await g.type(PLACES[other].name); assert.equal(await clue(g), steps[3], 'it stays until its place is named'); await g.type(PLACES[id].name); if (id === 'WA') await g.page.keyboard.press('Enter'); await g.wait(30); assert.equal(await clue(g), ''); assert.equal(await g.count(`.roll [data-id=${id}] .hinted`), 1);
  await g.click('#hint'); const next = await clue(g), before = await tally(g); await g.quit(); assert.match(await g.text('#resume small'), /List It, United States, 2 of 50 named/); await g.page.reload(); await g.click('#resume'); await g.wait(60); assert.deepEqual([await tally(g), await clue(g)], [before, next], 'picked up again, hint and all');
  await typeAll(g, STATES.filter(i => i !== id && i !== other), p => p.name); assert.match(await g.text('.finish'), /That's all 50 states\. You got 48 on your own and 2 with a hint\./); const shown = await g.page.locator('.roll li').evaluateAll(all => all.map(e => e.firstChild.textContent)); assert.deepEqual(shown, [...shown].sort());
  await g.click('#check'); await g.page.waitForSelector('.score-line'); assert.equal(await g.text('.score-line'), '48 of 50'); await g.click('#change'); assert.equal(await g.text('.best'), 'Your best: 48 of 50'); await g.close();
});

test('stopping early shows the rest in yellow, and a replay asks only for those', async () => {
  const g = await open('iPad, portrait'); await g.start({ game: 'list', map: 'ca', ask: 'names' }); await g.click('#quit'); assert.equal(await g.screen(), 'start', 'nothing named yet, so it just leaves'); await g.click('#start');
  await typeAll(g, ['ON', 'QC', 'YT', 'AB', 'MB', 'NU', 'BC', 'SK'], p => p.name); for (const t of ['PEI', 'Newfoundland', 'nwt']) await g.enter(t); assert.equal(await tally(g), '11/13 provinces and territories');
  await g.click('#stop'); assert.match(await g.text('dialog[open]'), /The 2 you haven't named/); await g.click('#stop-no'); assert.equal(await g.focused(), 'typed'); await g.click('#stop'); await g.click('#stop-yes'); await g.wait(50);
  assert.deepEqual(await g.page.locator('.roll [data-state=missed]').evaluateAll(all => all.map(e => e.dataset.id)), ['NB', 'NS']); await g.click('#check'); await g.click('#replay'); await g.wait(60); assert.equal(await tally(g), '0/2 provinces and territories');
  await g.enter('Ontario'); assert.equal(await say(g), 'Ontario isn\'t one of the ones you missed.'); await typeAll(g, ['NS', 'NB'], p => p.name); await g.click('#check'); assert.match(await g.text('.results'), /Replays don't count/); await g.close();
});

for (const [size, ask, noun] of [['iPad mini, portrait', 'names', 'places'], ['phone', 'capitals', 'capitals']]) test(`all 63 ${ask}, typed straight through: ${size}`, async () => {
  const g = await open(size); await g.start({ game: 'list', map: 'na', ask });
  if (ask === 'capitals') for (const [typed, answer] of [['Ottawa', /but not of a province/], ['Los Angeles', /a big city, but not a capital/], ['Vermont', /is a state/], ['Washington DC', /but not of a state/]]) { await g.enter(typed); assert.match(await say(g), answer); }
  await typeAll(g, MAPS.na.ids, p => (ask === 'capitals' ? p.capital : p.name)); assert.equal(await tally(g), `63/63 ${noun}`); assert.deepEqual(await g.texts('.rolls h2'), ['Canada 13/13', 'United States 50/50']); await g.click('#check'); await g.page.waitForSelector('.score-line'); assert.equal(await g.text('.score-line'), '63 of 63'); await g.close();
});
