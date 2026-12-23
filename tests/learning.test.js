import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/learning.js';
import { REGIONS, HOOKS, regionsOn, hookFor } from '../js/lessons.js';
import { PLACES, MAPS } from '../js/places.js';

test('the 11 regions cover all 63 places once each, 3 to 8 at a time', () => {
  assert.equal(REGIONS.length, 11);
  assert.deepEqual(REGIONS.flatMap(r => r.ids).sort(), Object.keys(PLACES).sort());
  for (const r of REGIONS) { assert.ok(r.ids.length >= 3 && r.ids.length <= 8, r.id); assert.ok(r.ids.includes(r.at)); assert.ok(r.ids.every(id => MAPS[r.map].ids.includes(id)), r.id); }
  assert.deepEqual([regionsOn('ca').length, regionsOn('us').length, regionsOn('na').length], [3, 8, 11]);
});
test('every place and every capital has a short, finished hook', () => {
  for (const id of Object.keys(PLACES)) for (const ask of ['names', 'capitals']) {
    const h = hookFor(id, ask); assert.ok(h && h.length <= 150, `${id} ${ask}: ${h?.length}`); assert.match(h, /[.!?]["”]?$/, h); assert.doesNotMatch(h, /  |undefined/);
  }
  assert.equal(Object.keys(HOOKS).length, 63);
  for (const r of REGIONS) assert.ok(r.intro.length <= 200, r.id);
});
test('pages run from the introduction to the last place and no further', () => {
  const g = L.newLesson('north', 'ca', 'names');
  L.turnPage(g, -1); assert.equal(g.step, -1);
  for (let i = 0; i < 9; i++) L.turnPage(g, 1);
  assert.equal(g.step, 2); assert.ok(L.lastPage(g));
});
test('choices come only from the region, include the answer, and never repeat', () => {
  for (const r of REGIONS) for (const ask of ['names', 'capitals']) {
    const g = L.newLesson(r.id, r.map, ask); L.startRound(g, 'name');
    while (g.stage === 'name') {
      assert.equal(g.choices.length, Math.min(5, r.ids.length));
      assert.ok(g.choices.every(c => r.ids.includes(c.id))); assert.equal(g.choices.filter(c => c.id === L.asked(g)).length, 1);
      assert.equal(new Set(g.choices.map(c => c.text)).size, g.choices.length);
      L.reply(g, L.asked(g)); L.carryOn(g);
    }
  }
});
test('misses come back until everything is right, in both rounds', () => {
  for (const r of REGIONS) {
    const g = L.newLesson(r.id, r.map, 'names'); L.startRound(g, 'name');
    const missed = new Set(); let asks = 0;
    while (g.stage !== 'done') {
      const id = L.asked(g), key = g.stage + id; asks++;
      const wrong = r.ids.find(o => o !== id);
      if (!missed.has(key)) { missed.add(key); assert.equal(L.reply(g, wrong), false); } else assert.equal(L.reply(g, id), true);
      const before = g.queue.length, stage = g.stage; L.carryOn(g);
      // A missed place never comes straight back unless it's the only one left.
      if (g.stage === stage && before > 1 && g.queue.length === before) assert.notEqual(L.asked(g), id);
      assert.ok(asks < 200);
    }
    assert.equal(asks, r.ids.length * 4); // each place: missed once and right once, in two rounds
    assert.deepEqual([...g.got].sort(), [...r.ids].sort());
  }
});
test('the next region skips ones already learned, and runs out when all are done', () => {
  assert.equal(L.nextRegion('new-england', 'us', ['new-england']).id, 'mid-atlantic');
  assert.equal(L.nextRegion('pacific', 'us', ['pacific']).id, 'new-england');
  assert.equal(L.nextRegion('west', 'ca', ['west', 'east', 'north']), null);
});
