// "Your progress": moving it between devices with a QR code, a link or a code, and deleting it.
import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { KEY, home, lesson, open } from './lib.mjs';
import { toCode } from '../../js/code.js';

const status = g => g.text('.saved .status'), menu = g => g.text('.saved'), menuOpen = g => g.run(() => document.querySelector('.saved').open), codes = g => g.context.grantPermissions(['clipboard-read', 'clipboard-write']), copied = g => g.run(() => navigator.clipboard.readText());
const paste = (g, text) => g.run(t => { navigator.clipboard.readText = t == null ? () => Promise.reject(new Error('not allowed')) : async () => t; }, text);
// What a camera would see on this screen.
const scan = async g => { const png = PNG.sync.read(await g.page.screenshot()); return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data; };

const PLACE = 'place/ca/-/names/-/true/-', MATCH = 'match/ca/-/-/-/-/-', setup = { mode: 'learn', map: 'ca' };
const MINE = { setup, learned: { names: ['north'], capitals: [] }, best: { [PLACE]: { points: 38, outOf: 39, ms: 0 } } }, CODE = toCode(MINE), PLAIN = CODE.replaceAll('-', '');
const OTHER = { ...lesson({ map: 'ca', region: 'east', step: 3 }), setup, learned: { names: ['west'], capitals: [] }, best: { [PLACE]: { points: 20, outOf: 39, ms: 0 }, [MATCH]: { points: 12, outOf: 13, ms: 0 } } };

test('the menu says what\'s saved, and the QR code, the link and the code all hold it', async () => {
  const g = await open('iPad, landscape', { saved: MINE }); await codes(g); await g.click('#progress'); assert.match(await menu(g), /You've finished 1 lesson and set 1 best score, saved only in this browser\./); assert.equal(await g.text('#code'), CODE);
  await g.click('#copy'); await g.wait(60); assert.deepEqual([await copied(g), await g.text('#copy')], [CODE, 'Copied']); const link = `${await home()}#${PLAIN}`; assert.equal(await scan(g), link);
  assert.equal(await g.text('#link'), 'Copy link'); await g.click('#link'); await g.wait(60); assert.equal(await copied(g), link); await g.wait(2700); assert.deepEqual([await g.text('#copy'), await g.text('#link')], ['Copy code', 'Copy link']);
  // With a share sheet, as on an iPad, the link goes there instead. Closing the sheet does nothing, and if sharing isn't allowed, the link is copied.
  await g.run(() => { window.sent = []; navigator.share = async what => { window.sent.push(what); }; }); await g.click('#progress-done'); await g.click('#progress'); await g.click('#link'); assert.deepEqual(await g.run(() => window.sent), [{ title: 'Canada & US Map Game', url: link }]);
  for (const [name, then] of [['AbortError', 'Send a link'], ['NotAllowedError', 'Copied']]) { await g.run(name => { navigator.share = async () => { throw new DOMException('no', name); }; }, name); await g.click('#link'); await g.wait(60); assert.equal(await g.text('#link'), then); }
  await g.tap([20, 20]); await g.page.mouse.click(20, 20); assert.ok(!await menuOpen(g), 'a tap outside closes it'); await g.close();
});
test('with nothing saved, the menu only offers loading, and an unfinished game can only be deleted', async () => {
  const g = await open('phone'); await g.click('#progress'); assert.match(await menu(g), /^Your progress Nothing yet\./); assert.deepEqual([await g.count('.take'), await g.count('#delete'), await g.count('#load-code')], [0, 0, 1]); await g.close();
  const u = await open('phone', { saved: { setup, game: OTHER.game } }); await u.click('#progress'); assert.match(await menu(u), /You have an unfinished game, saved only in this browser\./); assert.equal(await u.count('#code'), 0); await u.click('#delete'); await u.click('#delete-yes'); await u.page.keyboard.press('Escape'); await u.wait(80); assert.equal(await u.count('#resume'), 0); await u.close();
});

test('opening a link asks first, adds once, and then leaves the address alone', async () => {
  const at = `#${PLAIN}`, g = await open('phone', { at }), fresh = async () => { await g.page.goto('about:blank'); await g.page.goto(await home() + at); await g.page.waitForSelector('#progress-title'); };
  assert.match(await menu(g), /Add this progress\? This link has 1 finished lesson and 1 best score\. Not now Add it/); assert.deepEqual([(await g.saved()).best, g.page.url()], [undefined, await home()]);
  await g.click('#add-no'); await g.page.reload(); await g.page.waitForSelector('#start'); assert.ok(!await menuOpen(g)); await fresh(); await g.click('#add-yes'); assert.match(await menu(g), /Progress added This device now has 1 finished lesson and 1 best score\./); assert.equal((await g.saved()).best[PLACE].points, 38); await g.click('#progress-done');
  await fresh(); assert.match(await menu(g), /Nothing new in that link/); await g.close();
  const cut = await open('phone', { at: '#V845KKV70821HV002' }); assert.match(await menu(cut), /That link is incomplete/); await cut.close(); const plain = await open('phone', { at: '#map' }); assert.ok(!await menuOpen(plain)); await plain.close();
});
test('a link opened in the middle of a game keeps the game to come back to', async () => {
  const g = await open('iPad, landscape'); await g.start({ game: 'name', map: 'ca', by: 'pick' }); await g.click('#choice-1'); await g.wait(100); await g.run(hash => { location.hash = hash; }, PLAIN); await g.page.waitForSelector('#add-yes'); assert.equal(await g.screen(), 'start'); await g.click('#add-yes'); await g.click('#progress-done'); await g.wait(60);
  assert.match(await g.text('#resume small'), /Name It, Canada, 1 of 13 done/); await g.click('#resume'); await g.run(() => { location.hash = '#other'; }); await g.wait(100); assert.equal(await g.screen(), 'game'); await g.close();
});

test('loading a code keeps the better of two scores, and nothing here is lost', async () => {
  const g = await open('phone', { saved: OTHER }); await g.click('#progress'); assert.match(await menu(g), /Your unfinished game stays here/); await g.type(CODE.toLowerCase().replaceAll('-', ' ').slice(0, -1), '#load-code'); assert.equal(await status(g), ''); await g.page.keyboard.press(CODE.at(-1).toLowerCase()); await g.wait(40);
  assert.equal(await status(g), 'Added 1 lesson and 1 best score.', 'it loads by itself with the last letter'); assert.equal(await g.focused(), 'progress-done'); const now = await g.saved(); assert.deepEqual([now.best[PLACE].points, now.best[MATCH].points, now.learned.names.sort(), now.game.region], [38, 12, ['north', 'west'], 'east']);
  const both = await g.text('#code'); await g.page.fill('#load-code', `${await home()}#${PLAIN}`); await g.wait(40); assert.match(await status(g), /You already have everything/, 'a link works in the box too'); await g.click('#progress-done'); await g.wait(80); assert.match(await g.text('.best'), /2 of 6/);
  // Delete it all, then bring it back with the Paste button, and with a slip in the code.
  const wipe = async () => { await g.click('#delete'); await g.click('#delete-yes'); await g.wait(40); }; await g.click('#progress'); await g.click('#delete'); await g.click('#delete-no'); assert.equal(await g.text('#code'), both); await wipe(); const left = await g.saved(); assert.deepEqual([left.best, left.learned, left.game, left.setup.mode], [undefined, undefined, undefined, 'learn']);
  await paste(g, both); assert.equal(await g.text('#load'), 'Paste'); await g.click('#load'); await g.wait(60); assert.equal(await status(g), 'Added 2 lessons and 2 best scores.'); await wipe(); await g.page.fill('#load-code', both.slice(0, 5) + (both[5] === '7' ? '8' : '7') + both.slice(6)); await g.wait(200); assert.match(await status(g), /after fixing a typing mistake in the code\.$/); await g.close();
});
test('a code that\'s wrong stays in the box, and pasting still works where the button isn\'t allowed to', async () => {
  const g = await open('phone'); await g.click('#progress'); await paste(g, null); await g.click('#load'); await g.wait(40); assert.deepEqual([await status(g), await g.focused()], ['Paste it into the box, or type it.', 'load-code']);
  await g.type('maple', '#load-code'); assert.deepEqual([await status(g), await g.text('#load')], ['', 'Load']); await g.page.keyboard.press('Enter'); assert.match(await status(g), /has a mistake/); assert.equal(await g.page.inputValue('#load-code'), 'maple'); await g.close();
  const c = await open('iPad mini, portrait', { saved: MINE }); await c.run(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('not allowed')); }); await c.click('#progress'); await c.click('#copy'); await c.wait(60); assert.equal(await c.run(() => getSelection().toString().trim()), CODE); assert.match(await c.text('#copy'), /press and hold/); await c.close();
});

test('in Safari, it explains the Home Screen icon, which keeps its own progress', async () => {
  const g = await open('iPad mini, portrait', { standalone: false, at: `#${PLAIN}` }); assert.match(await menu(g), /icon on your Home Screen, copy this code instead/); assert.equal(await g.text('#code'), CODE); await g.click('#add-yes'); await g.click('#progress-done'); await g.click('#progress'); assert.match(await menu(g), /If you don't play for a week, Safari can clear this/); await g.close();
  const icon = await open('iPad mini, portrait', { standalone: true, saved: MINE }); await icon.click('#progress'); assert.doesNotMatch(await menu(icon), /Safari/); await icon.close();
});
test('shown inside another page, it leaves the address alone and its links lead to the public game', async () => {
  const outer = http.createServer(async (request, reply) => { reply.writeHead(200, { 'content-type': 'text/html' }); reply.end(`<body style="margin:0"><iframe src="${await home()}#${PLAIN}" style="border:0;width:1170px;height:725px"></iframe>`); }).listen(0); await new Promise(done => outer.once('listening', done));
  const g = await open('iPad, landscape'); await g.page.goto(`http://127.0.0.1:${outer.address().port}/`); let inner; while (!(inner = g.page.frames().find(f => f.url().includes('#')))) await g.wait(50); await inner.waitForSelector('#start'); await g.wait(150); assert.ok(!await inner.locator('.saved').evaluate(d => d.open));
  await inner.click('#progress'); await inner.fill('#load-code', CODE); await g.wait(100); assert.match(await inner.locator('.saved .status').innerText(), /Added 1 lesson/); assert.equal(await scan(g), `https://hubsystem-git.github.io/geogame/#${PLAIN}`); outer.close(); outer.closeAllConnections(); await g.close();
});
