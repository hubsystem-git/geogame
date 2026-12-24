// The Spelling setting, forgiving or strict, in every game with typed answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, underWay } from './lib.mjs';
import { MAPS, PLACES, STATES } from '../../js/places.js';

// Answers one question about `id` and says what came of it.
async function answer(setup, id, text, type) {
  const g = await open('iPad mini, portrait', { saved: underWay({ by: 'type', strict: true, ...setup, done: ['MB'], next: [id, 'ON'] }) }); await g.click('#resume'); await g.page.waitForSelector('#typed');
  if (type) await g.click(`#type-${type}`); await g.enter(text); const result = { say: await g.say(), counted: !await g.shows('#answer'), kept: await g.page.inputValue('#typed'), red: await g.count('#typed[data-state=wrong]') === 1 }; await g.close(); return result;
}

test('the setting is there only where answers are typed, and it\'s remembered', async () => {
  const g = await open('iPad, landscape'), there = () => g.shows('.spelling'); await g.choose({ game: 'name', by: 'pick' }); assert.ok(!await there()); await g.choose({ by: 'type' }); assert.ok(await there() && await g.page.isChecked('#strict-false'));
  for (const [game, yes] of Object.entries({ learn: false, place: false, race: false, list: true, match: false, capital: true, reverse: true })) { await g.choose({ game }); assert.equal(await there(), yes, game); }
  await g.choose({ spelling: 'strict' }); await g.page.reload(); await g.page.waitForSelector('#start'); assert.ok(await g.page.isChecked('#strict-true')); await g.close();
});

test('strict: a typo is wrong, and what was typed stays in red beside the right spelling', async () => {
  for (const [setup, text, right] of [[{ game: 'name', map: 'ca' }, 'Prince Edwards Island', 'Prince Edward Island'], [{ game: 'capital', map: 'ca' }, 'Charlotetown', 'Charlottetown'], [{ game: 'reverse', map: 'ca' }, 'Prince Edward Iland', 'Prince Edward Island']])
    assert.deepEqual(await answer(setup, 'PE', text), { say: `Close, but it's spelled ${right}.`, counted: true, kept: text, red: true });
});
test('strict: small letters and capitals are fine, and a short form doesn\'t use up the guess', async () => {
  for (const [setup, text] of [[{ game: 'name', map: 'ca' }, 'prince edward island'], [{ game: 'capital', map: 'ca' }, 'CHARLOTTETOWN'], [{ game: 'reverse', map: 'ca' }, 'PRINCE EDWARD ISLAND'], [{ game: 'name', map: 'ca', strict: false }, 'PEI']]) assert.equal((await answer(setup, 'PE', text)).say, 'Right.', text);
  for (const game of ['name', 'reverse']) { const r = await answer({ game, map: 'ca' }, 'PE', 'P.E.I.'); assert.equal(r.say, 'Type the full name. Strict spelling doesn\'t take short forms, but that didn\'t use up your guess.'); assert.ok(!r.counted); }
});
test('strict, with the state, province or territory question', async () => {
  for (const [game, type, text, says] of [['capital', 'state', 'Montpellier', 'State is right, but it\'s spelled Montpelier.'], ['capital', 'province', 'Montpellier', 'Close, but it\'s spelled Montpelier, and Vermont is a state.'], ['reverse', 'territory', 'Vermontt', 'Close, but it\'s spelled Vermont, and it\'s a state.'], ['capital', 'state', 'montpelier', 'Right.']])
    assert.equal((await answer({ game, map: 'na', type: true }, 'VT', text, type)).say, says);
});

test('strict, in List It: a near miss stays off the list until it\'s put right', async () => {
  const g = await open('iPad, landscape'), tally = () => g.text('.where'), say = () => g.text('.notes .say'); await g.start({ game: 'list', map: 'us', ask: 'names', spelling: 'strict' });
  await g.enter('N Dakota'); assert.equal(await say(), 'Type the full name. Strict spelling doesn\'t take short forms.'); await g.enter('Massachusets'); assert.deepEqual([await say(), await tally(), await g.page.inputValue('#typed')], ['Almost. Check the spelling.', '0/50 states', 'Massachusets']);
  for (const key of ['ArrowLeft', 'ArrowLeft', 't']) await g.page.keyboard.press(key); await g.wait(40); assert.deepEqual([await say(), await tally()], ['Added Massachusetts.', '1/50 states'], 'it goes on as soon as it\'s right');
  await g.enter('Masachusetts'); assert.match(await say(), /already on the list/); await g.enter('Ontaro'); assert.match(await say(), /Ontario is in Canada/);
  for (const id of STATES.filter(i => i !== 'MA')) { await g.type(PLACES[id].name.toLowerCase()); if (id === 'WA') await g.page.keyboard.press('Enter'); } await g.click('#check'); await g.click('#change');
  assert.equal(await g.text('.best'), 'Your best: 50 of 50'); await g.choose({ spelling: 'forgiving' }); assert.equal(await g.text('.best'), '50 states', 'strict keeps its own best score'); await g.close();
});
test('strict takes every capital without its accents, apostrophes or periods', async () => {
  const g = await open('iPad, portrait'); await g.start({ game: 'list', map: 'na', ask: 'capitals', spelling: 'strict' }); for (const id of MAPS.na.ids) await g.type(PLACES[id].capital.replace(/['.]/g, '')); assert.equal(await g.text('.where'), '63/63 capitals'); await g.close();
});
