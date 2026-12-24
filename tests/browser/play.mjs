// Every game, played the way a person would: right answers, wrong answers, the end of a game, and coming back to one later.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './lib.mjs';
import { PLACES } from '../../js/places.js';
import { said } from '../../js/words.js';

const name = (id, ask) => (ask === 'capitals' ? PLACES[id].capital : PLACES[id].name);
const notThis = right => Object.values(PLACES).find(p => p.name !== right && p.capital !== right && p.country === 'us');

for (const [size, map, ask] of [['iPad, landscape', 'na', 'capitals'], ['iPad, portrait', 'us', 'names'], ['phone', 'ca', 'names']]) test(`Place It by dragging: ${map} ${ask} on ${size}`, async () => {
  const g = await open(size); await g.start({ game: 'place', map, ask, length: 'full' });
  for (let i = 0; i < 6; i++) { await g.dropOn(await g.asked()); assert.equal(await g.say(), 'Right. 3 points.'); }
  assert.equal(await g.text('.score'), 'Score 18');
  // Three misses: two reds with coaching, then the answer in yellow. The reds clear when the next name comes up, and the yellow stays.
  const target = await g.asked(), wrong = await g.others(3), extra = id => (ask === 'capitals' ? `, and its capital is ${PLACES[id].capital}` : '');
  await g.dropOn(wrong[0]); assert.equal(await g.say(), `That's ${said(wrong[0])}${extra(wrong[0])}. 2 guesses left.`);
  await g.dropOn(wrong[1]); assert.equal(await g.say(), `That's ${said(wrong[1])}${extra(wrong[1])}. 1 guess left.`); assert.equal(await g.count('.pips .on'), 1);
  await g.dropOn(wrong[2]); assert.match(await g.say(), /shown in yellow\.$/); assert.deepEqual([await g.places('missed'), (await g.places('wrong')).sort()], [[target], [...wrong].sort()]);
  await g.click('#next'); await g.wait(100); assert.deepEqual([await g.places('wrong'), await g.places('missed')], [[], [target]]); assert.match(await g.text('.where'), /^8 of/);
  await g.close();
});

test('a whole game: the score, the best score, and a replay of what was missed, which doesn\'t count', async () => {
  const g = await open('iPad, landscape'); await g.start({ game: 'place', map: 'ca', ask: 'names' });
  const [first, second, third] = await g.others(3), missed = await g.asked(); for (const id of [first, second, third]) await g.dropOn(id); await g.click('#next');
  const [slip] = await g.others(1); await g.dropOn(slip); await g.dropOn(await g.asked()); assert.equal(await g.say(), 'Right on the second guess. 2 points.');
  for (let i = 2; i < 13; i++) await g.dropOn(await g.asked());
  await g.page.waitForSelector('.score-line'); assert.equal(await g.text('.score-line'), '35 of 39'); assert.match(await g.text('.results'), /Place It, Canada\. 11 right first time, 1 on a later guess, 1 missed\./); assert.ok((await g.text('.missed')).includes(PLACES[missed].name));
  await g.tap(await g.find('MB')); assert.equal(await g.say(), 'Manitoba. The capital is Winnipeg.');
  await g.click('#replay'); await g.wait(100); assert.equal(await g.text('.where'), '1 of 1'); await g.dropOn(missed); await g.page.waitForSelector('.score-line'); assert.match(await g.text('.results'), /Replays don't count/);
  await g.click('#change'); assert.equal(await g.text('.best'), 'Your best: 35 of 39');
  await g.close();
});

test('Race It: a wrong guess turns red and costs nothing but time', async () => {
  const g = await open('iPad mini, landscape'); await g.start({ game: 'race', map: 'ca' });
  const slips = []; for (let i = 0; i < 13; i++) {
    const id = await g.asked(); if (i === 2 || i === 6) { slips.push(id); for (const wrong of await g.others(3)) await g.dropOn(wrong); assert.equal((await g.places('wrong')).length, 3); assert.match(await g.text('.where'), new RegExp(`^${i + 1} of 13`)); }
    await g.dropOn(id);
  }
  await g.page.waitForSelector('.score-line'); assert.match(await g.text('.score-line'), /^\d:\d\d\.\d$/); assert.match(await g.text('.results'), /11 right first time, 2 on a later guess/);
  await g.click('#replay'); await g.page.waitForSelector('.countdown', { state: 'detached' }); assert.equal(await g.text('.where'), '1 of 2');
  await g.close();
});

for (const [size, map, ask, by] of [['iPad, landscape', 'na', 'capitals', 'pick'], ['iPad, portrait', 'us', 'names', 'type'], ['phone', 'us', 'names', 'pick'], ['phone', 'na', 'names', 'type']]) test(`Name It, ${by === 'pick' ? 'picking' : 'typing'}: ${map} ${ask} on ${size}`, async () => {
  const g = await open(size); await g.start({ game: 'name', map, ask, by, length: 'full' });
  for (let i = 0; i < 4; i++) {
    const id = await g.asked(), right = name(id, ask), miss = i === 3, choices = by === 'pick' ? await g.texts('.choice') : [];
    if (by === 'pick') { assert.equal(new Set(choices).size, 5); await g.click(`#choice-${choices.findIndex(c => (c === right) !== miss) + 1}`); } else await g.enter(miss ? name(notThis(right).id, ask) : right.toLowerCase());
    await g.wait(60);
    if (!miss) { assert.equal(await g.say(), 'Right.'); await g.wait(1200); continue; }
    assert.ok((await g.say()).startsWith(ask === 'capitals' ? `This is ${said(id)}, and its capital is ${PLACES[id].capital}.` : `This is ${said(id)}.`), await g.say()); assert.deepEqual(await g.places('missed'), [id]);
    assert.ok(await g.shows('#next')); assert.equal(await g.text('.score'), 'Score 3');
  }
  await g.close();
});

for (const [size, map] of [['iPad, landscape', 'na'], ['iPad, portrait', 'us'], ['phone', 'ca']]) test(`Match It: lines can change until you check: ${map} on ${size}`, async () => {
  const g = await open(size); await g.start({ game: 'match', map });
  const ids = await g.page.locator('.end[data-side=place]').evaluateAll(all => all.map(e => e.dataset.id)), n = ids.length, last = ids.at(-1);
  // Everything right but two that are crossed over. The last pair waits, to see what Check says.
  for (const [i, id] of ids.slice(0, -1).entries()) await g.drag(`#place-${id}`, `#capital-${i === 1 ? ids[2] : i === 2 ? ids[1] : id}`);
  assert.equal(await g.text('.where'), `${n - 1} of ${n} joined`);
  await g.click('#check'); assert.equal(await g.say(), '1 place has no line yet and would count as wrong.');
  await g.tap(`#capital-${last}`); await g.tap(`#place-${last}`); assert.match(await g.say(), /Everything has a line/); assert.equal(await g.count('.end[data-state], .line[data-state]'), 0);
  await g.click('#check'); await g.wait(200); assert.equal(await g.say(), `${n - 2} of ${n} right. Yellow lines show the correct matches.`); assert.equal(await g.text('.score'), `Score ${n - 2}`);
  await g.click('#check'); await g.page.waitForSelector('.score-line'); assert.equal(await g.text('.score-line'), `${n - 2} of ${n}`);
  await g.close();
});

for (const [size, game, map, by] of [['iPad, landscape', 'capital', 'na', 'pick'], ['iPad, portrait', 'reverse', 'na', 'type'], ['phone', 'capital', 'ca', 'type'], ['iPad mini, landscape', 'reverse', 'us', 'pick']]) test(`${game === 'capital' ? 'Capital Quiz' : 'Reverse Quiz'}, ${by === 'pick' ? 'picking' : 'typing'}: ${map} on ${size}`, async () => {
  const withType = map !== 'us', g = await open(size); await g.start({ game, map, by, length: 'full', ...(withType && { type: true }) });
  for (const [typeRight, blankRight] of [[true, true], [false, true], [true, false], [false, false]]) {
    const id = await g.asked(), p = PLACES[id], right = game === 'capital' ? p.capital : p.name, choices = by === 'pick' ? await g.texts('.choice') : [];
    if (withType) await g.click(`#type-${typeRight ? p.type : p.type === 'province' ? 'territory' : 'province'}`);
    if (by === 'pick') { await g.click(`#choice-${choices.findIndex(c => (c === right) === blankRight) + 1}`); if (withType) await g.click('#check'); } else await g.enter(blankRight ? right : game === 'capital' ? (id === 'NH' ? 'Boston' : 'Concord') : (id === 'TX' ? 'Ohio' : 'Texas'));
    await g.wait(60);
    if (blankRight && (typeRight || !withType)) { assert.equal(await g.say(), 'Right.'); await g.wait(950); continue; }
    if (!blankRight) assert.ok((await g.say()).includes(right), await g.say());
    if (blankRight) assert.match(await g.say(), new RegExp(`is right, but .* a ${p.type}\\.$`));
    await g.click('#next'); await g.wait(60);
  }
  assert.equal(await g.text('.score'), `Score ${withType ? 1 : 2}`);
  await g.close();
});

test('a game can be left and picked up again, even after the page reloads', async () => {
  const g = await open('iPad, landscape', { dark: true }); await g.start({ game: 'place', map: 'us', length: 'short' });
  for (let i = 0; i < 5; i++) await g.dropOn(await g.asked()); const wrong = (await g.others(1))[0]; await g.dropOn(wrong);
  await g.click('#quit'); assert.equal(await g.text('dialog[open] h2'), 'Quit this game?'); await g.click('#quit-no'); await g.quit(); assert.equal(await g.text('#resume small'), 'Place It, United States, 5 of 15 done');
  await g.page.reload(); await g.click('#resume'); await g.wait(100); assert.deepEqual([await g.text('.where'), await g.text('.score'), await g.places('wrong')], ['6 of 15', 'Score 15', [wrong]]);
  await g.close();
});
