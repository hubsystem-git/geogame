// Starting up: just after an update, without a connection, and on a slow device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chrome, open, serve } from './lib.mjs';

// GitHub Pages lets browsers keep files for ten minutes, so just after an update they can hold a mix of old and new ones.
const visit = async (change, caching) => { const server = await serve(change, caching), context = await (await chrome()).newContext({ viewport: { width: 1180, height: 735 } }), page = await context.newPage(); await page.goto(server.home); await page.waitForTimeout(2500); return { page, close: async () => { await context.close(); server.close(); } }; };
const OLD = 'export const nothing = 1;'; // a file without what the others need from it

test('one leftover file from the last version: the game fetches everything again and starts', async () => {
  let sent = 0; const { page, close } = await visit((url, file) => (url === '/js/parts.js' && !sent++ ? OLD : file), 'max-age=600'); assert.ok(await page.locator('#start').isVisible()); assert.equal(sent, 2); await close();
});
test('a file that\'s really broken: it tries once more, and doesn\'t keep reloading', async () => {
  let pages = 0; const { page, close } = await visit((url, file) => { if (url === '/index.html') pages++; return url === '/js/parts.js' ? OLD : file; }, 'max-age=600'); assert.ok(!await page.locator('#start').count()); assert.equal(pages, 2); await close();
});
test('the maps don\'t load: it says so', async () => {
  const { page, close } = await visit((url, file) => (url === '/data/maps.json' ? null : file)); assert.match(await page.locator('#loading').innerText(), /^The maps didn't load\. Check your connection/); await close();
});
test('it still works where the browser won\'t save anything', async () => {
  const g = await open('iPad, landscape'); await g.page.addInitScript(() => { for (const store of ['localStorage', 'sessionStorage']) Object.defineProperty(window, store, { get() { throw new Error('blocked'); } }); }); await g.page.reload(); await g.start({ game: 'place', map: 'ca' }); await g.dropOn(await g.asked()); assert.equal(await g.text('.score'), 'Score 3'); await g.close();
});
test('a device four times slower than this one opens the biggest game quickly and zooms smoothly', async () => {
  const g = await open('iPad, landscape'), slow = await g.context.newCDPSession(g.page); await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await g.choose({ game: 'place', map: 'na', length: 'full' }); const began = Date.now(); await g.click('#start'); await g.page.waitForSelector('.tile'); const opened = Date.now() - began;
  const frames = await g.run(async () => { const v = document.querySelector('.sheet .view'), r = v.getBoundingClientRect(), times = []; let last = performance.now(); for (let i = 0; i < 50; i++) { v.dispatchEvent(new WheelEvent('wheel', { deltaY: i < 25 ? -40 : 40, clientX: r.left + 400, clientY: r.top + 300, bubbles: true, cancelable: true })); await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - last); last = now; } return times.sort((a, b) => a - b); });
  console.log(`opened in ${opened} ms, half the frames took ${Math.round(frames[25])} ms or less`); assert.ok(opened < 2500 && frames[25] < 60, `${opened} ms, ${frames[25]} ms`); await g.close();
});
