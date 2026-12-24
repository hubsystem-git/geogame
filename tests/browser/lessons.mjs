// Learn It: every lesson from start to finish, the order they lead on in, and leaving one halfway.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lesson, open } from './lib.mjs';
import { PLACES } from '../../js/places.js';
import { REGIONS } from '../../js/lessons.js';

const word = (id, ask) => (ask === 'capitals' ? PLACES[id].capital : PLACES[id].name);
// Goes through a lesson's places and both rounds of its quiz. With `slips`, it gets one wrong in each round, and those have to come back.
async function finish(g, region, ask, { slips = false } = {}) {
  for (const id of region.ids) { assert.equal(await g.text('.lesson h1'), word(id, ask)); await g.click('#next'); }
  const slipped = { names: false, map: false }; let asked = 0;
  for (; !await g.count('#again'); asked++) {
    assert.ok(asked < 40, `${region.id} never ends`);
    if (/1 of 2/.test(await g.text('.score'))) {
      const id = await g.asked(), choices = await g.texts('.choice:visible'), slip = slips && !slipped.names; await g.click(`#choice-${choices.findIndex(c => (c === word(id, ask)) !== slip) + 1}`); await g.wait(60);
      if (slip) { slipped.names = true; assert.ok(await g.text('.hook'), 'a miss shows the memory hook'); await g.click('#next'); } else await g.wait(830);
    } else {
      const id = await g.asked(), slip = slips && !slipped.map; await g.tapOn(slip ? region.ids.find(i => i !== id) : id);
      if (slip) { slipped.map = true; assert.equal((await g.places('wrong')).length, 1); await g.click('#next'); }
    }
    await g.wait(30);
  }
  assert.equal(asked, region.ids.length * 2 + (slips ? 2 : 0)); assert.equal(await g.text('.lesson h1'), `You know ${region.said || region.name}`);
}

for (const size of ['iPad, landscape', 'phone']) test(`all 22 lessons in a row, using only the main button: ${size}`, async () => {
  const g = await open(size); await g.start({ game: 'learn', map: 'na' }); await g.click('#region-west'); await g.click('#next');
  for (const [i, region] of REGIONS.entries()) {
    await finish(g, region, 'names', { slips: true }); assert.equal(await g.text('#next-lesson'), 'Next: the capitals'); await g.click('#next-lesson'); assert.equal(await g.text('.score'), 'Capitals');
    await finish(g, region, 'capitals'); const after = REGIONS[i + 1]; if (!after) break;
    assert.equal(await g.text('#next-lesson'), `Next: ${after.name}`); await g.click('#next-lesson'); assert.equal(await g.text('.lesson h1'), after.name); assert.ok(await g.page.isChecked('#learn-names')); await g.click('#next');
  }
  assert.match(await g.text('.lesson'), /last lesson/); assert.ok(await g.count('#play-place')); await g.click('#all-regions'); assert.match(await g.text('.region-list .best'), /^All 22 lessons finished/); await g.close();
});

test('capitals can be skipped for now, or done on their own', async () => {
  const [west, east, north] = REGIONS, g = await open('iPad, portrait'); await g.start({ game: 'learn', map: 'ca' }); await g.click('#region-west'); await g.click('#next'); await finish(g, west, 'names');
  await g.click('#skip'); assert.equal(await g.text('.lesson h1'), east.name); await g.quit(); await g.click('#start'); assert.equal(await g.text('.region-list .best'), '1 of 6 lessons finished.'); assert.equal(await g.text('#region-west em'), '✓ Names');
  await g.click('#region-west'); assert.ok(await g.page.isChecked('#learn-capitals'), 'a region opens on the lesson that\'s left'); await g.quit(); await g.click('#start');
  await g.click('#region-north'); await g.click('label:has(#learn-capitals)'); await g.click('#next'); await finish(g, north, 'capitals'); assert.equal(await g.text('#next-lesson'), 'Next: Western Canada capitals');
  await g.click('#its-names'); assert.equal(await g.text('.lesson h1'), 'Yukon'); await g.close();
});

test('leaving a lesson asks only when there\'s something to lose', async () => {
  const g = await open('iPad, landscape'), begin = async pages => { await g.start({ game: 'learn', map: 'na' }); await g.click('#region-north'); for (let i = 0; i < pages; i++) await g.click('#next'); };
  for (const pages of [0, 1]) { await begin(pages); await g.click('#quit'); assert.equal(await g.screen(), 'start'); assert.equal(await g.count('#resume'), 0); }
  await begin(2); await g.click('#quit'); assert.equal(await g.text('dialog[open] h2'), 'Quit this lesson?'); await g.click('#quit-yes'); assert.equal(await g.text('#resume small'), 'Learn It, Northern Canada'); await g.close();
  const end = await open('iPad, landscape', { saved: lesson({ region: 'north', stage: 'place', step: 2, queue: ['YT'], got: ['NT', 'NU'] }) }); await end.click('#resume'); await end.wait(850); await end.tapOn('YT'); await end.page.waitForSelector('#again'); await end.click('#quit'); assert.equal(await end.screen(), 'start'); await end.close();
});

test('the map zooms to the region on its introduction, with and without Reduce Motion', async () => {
  for (const region of ['pacific', 'new-england', 'north']) {
    const sizes = []; for (const calm of [true, false]) { const g = await open('iPad, landscape', { calm }); await g.start({ game: 'learn', map: 'na' }); await g.click(`#region-${region}`); await g.wait(calm ? 80 : 2200); assert.ok(await g.zoomed(), `${region}, calm: ${calm}`); sizes.push(await g.run(() => document.querySelector('.sheet .map:not(.back) > g').getAttribute('transform'))); await g.close(); }
    assert.equal(sizes[0], sizes[1]);
  }
});
