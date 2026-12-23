import test from 'node:test';
import assert from 'node:assert/strict';
import { qr } from '../js/qr.js';

const LINK = 'https://hubsystem-git.github.io/geogame/#';
// Each row of a code that three separate readers (jsQR, ZXing and OpenCV) read back correctly, as a number in base 36.
const READ_BACK = '3xdxlz3 20izd4x 2v8zcyl 2vjoc4d 2veefz1 206s7y9 3xbl6yn a4phc 2tk6lor 2ul1a3x 1f1mubf 1o6fd49 2mexvlm 1jnuzaa 2ikvmuw 2ssn8ws sa8mvw 2j60qfv 3vcnugm 3635lsi 3m9r3pp 2jzkjm1 88yhbb 1jouyzc 2tb6vw1 jn4t4 3xevck2 20h0ffj 2vcwjqu 2vlqo8b 2vm3boo 205pqi9 3xhurmc';

test('a code that is known to scan comes out the same', () => {
  assert.equal(qr(LINK, 'V845KKV70821HV00252E').map(row => BigInt('0b' + row.map(Number).join('')).toString(36)).join(' '), READ_BACK);
});
test('it grows with the code, and always has its three corners', () => {
  let last = 0;
  for (let n = 8; n <= 240; n += 8) {
    const dark = qr(LINK, 'A1'.repeat(n / 2)), size = dark.length;
    assert.ok(size >= last && size <= 57 && (size - 17) % 4 === 0, `${size} squares for ${n}`); last = size;
    for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) assert.equal(dark.slice(y, y + 7).map(row => row.slice(x, x + 7).map(Number).join('')).join(' '), '1111111 1000001 1011101 1011101 1011101 1000001 1111111');
  }
});
test('no picture at all when there is too much to scan easily', () => { assert.equal(qr(LINK, 'A'.repeat(600)), null); });
