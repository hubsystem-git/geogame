// Draws a QR code, following the standard (ISO/IEC 18004), for a link with a progress code at the end of it.
// The link itself goes in byte by byte, and the code in the tighter form meant for capitals and numbers.

// The two lower levels of error correction, for sizes 1 to 12: check bytes in each block, and how many blocks.
const LOW = { bits: 1, check: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24], blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4] };
const MEDIUM = { bits: 0, check: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22], blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8] };
const TIGHT = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

function room(v) { // how many squares of a size are free for data and checks
  let n = (16 * v + 128) * v + 64;
  if (v > 1) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; }
  return n;
}
const dataBytes = (v, level) => Math.floor(room(v) / 8) - level.check[v - 1] * level.blocks[v - 1];

function pack(link, code, v) {
  const bits = [], put = (n, size) => { for (let i = size - 1; i >= 0; i--) bits.push((n >> i) & 1); };
  const bytes = new TextEncoder().encode(link);
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
  put(2, 4); put(code.length, v < 10 ? 9 : 11);
  for (let i = 0; i < code.length; i += 2) { const a = TIGHT.indexOf(code[i]); if (i + 1 < code.length) put(a * 45 + TIGHT.indexOf(code[i + 1]), 11); else put(a, 6); }
  return bits;
}

// Reed-Solomon check bytes, in arithmetic where every byte has an inverse.
function times(a, b) { let r = 0; for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 0x11d) ^ (((b >> i) & 1) * a); return r; }
function checks(data, size) {
  const by = Array(size).fill(0); by[size - 1] = 1;
  for (let i = 0, root = 1; i < size; i++, root = times(root, 2)) for (let j = 0; j < size; j++) by[j] = times(by[j], root) ^ (by[j + 1] || 0);
  const left = Array(size).fill(0);
  for (const b of data) { const f = b ^ left.shift(); left.push(0); by.forEach((c, i) => { left[i] ^= times(c, f); }); }
  return left;
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];

// Returns rows of true (dark) and false (light), or null when there's too much for a size that's easy to scan.
export function qr(link, code) {
  // A screen doesn't get smudged or torn, so big squares help more than extra checks. Extra checks only fill room that's left.
  let v = 1;
  const fits = level => pack(link, code, v).length <= dataBytes(v, level) * 8;
  while (v <= 12 && !fits(LOW)) v++;
  if (v > 12) return null;
  const level = fits(MEDIUM) ? MEDIUM : LOW, bits = pack(link, code, v);

  // Fill up the space, split it into blocks, add each block's checks, and weave the blocks together.
  const space = dataBytes(v, level) * 8;
  for (let i = 0; i < 4 && bits.length < space; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < space / 8; pad ^= 0xec ^ 0x11) data.push(pad);
  const n = level.blocks[v - 1], extra = level.check[v - 1], total = Math.floor(room(v) / 8), short = Math.floor(total / n) - extra, shorts = n - (total % n), blocks = [];
  for (let i = 0, at = 0; i < n; i++) { const size = short + (i < shorts ? 0 : 1), d = data.slice(at, at + size); at += size; blocks.push([d, checks(d, extra)]); }
  const woven = [];
  for (let i = 0; i <= short; i++) for (const [d] of blocks) if (i < d.length) woven.push(d[i]);
  for (let i = 0; i < extra; i++) for (const [, c] of blocks) woven.push(c[i]);

  // The fixed patterns. `taken` marks squares that data can't use.
  const size = 17 + 4 * v, dark = Array.from({ length: size }, () => Array(size).fill(false)), taken = dark.map(r => [...r]);
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { dark[y][x] = !!on; taken[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const spots = [6];
  if (v > 1) { const count = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (count * 2 - 2)) * 2; for (let at = size - 7; spots.length < count; at -= step) spots.splice(1, 0, at); } else spots.length = 0;
  spots.forEach((cy, i) => spots.forEach((cx, j) => {
    const last = spots.length - 1; if ((!i && !j) || (!i && j === last) || (i === last && !j)) return;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }));
  if (v > 6) { let rest = v; for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >> 11) * 0x1f25); const all = (v << 12) | rest; for (let i = 0; i < 18; i++) { const on = (all >> i) & 1, a = size - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, on); set(b, a, on); } }
  const label = mask => { // which level and mask are in use, written twice
    const d = (level.bits << 3) | mask; let rest = d; for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
    const all = ((d << 10) | rest) ^ 0x5412, on = i => (all >> i) & 1;
    for (let i = 0; i < 6; i++) set(8, i, on(i)); set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, on(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, on(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, on(i)); set(8, size - 8, true);
  };
  label(0);

  // Data zigzags up and down in columns two wide, from the bottom right.
  let i = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - k : k;
      if (!taken[y][x] && i < woven.length * 8) { dark[y][x] = !!((woven[i >> 3] >> (7 - (i & 7))) & 1); i++; }
    }
  }
  // Of the eight masks, use the one that leaves the fewest shapes that could confuse a camera.
  const flip = mask => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!taken[y][x] && !MASKS[mask](x, y)) dark[y][x] = !dark[y][x]; };
  let best = 0, least = Infinity;
  for (let mask = 0; mask < 8; mask++) { flip(mask); label(mask); const p = clutter(dark); if (p < least) { least = p; best = mask; } flip(mask); }
  flip(best); label(best);
  return dark;
}

function clutter(dark) {
  const size = dark.length; let score = 0, on = 0;
  for (const turned of [false, true]) for (let y = 0; y < size; y++) {
    const line = Array.from({ length: size }, (_, x) => (turned ? dark[x][y] : dark[y][x]) ? '1' : '0').join('');
    for (const run of line.match(/0+|1+/g)) if (run.length >= 5) score += run.length - 2;
    for (let x = 0; x + 11 <= size; x++) { const s = line.slice(x, x + 11); if (s === '10111010000' || s === '00001011101') score += 40; }
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { if (dark[y][x]) on++; if (x && y && dark[y][x] === dark[y - 1][x] && dark[y][x] === dark[y][x - 1] && dark[y][x] === dark[y - 1][x - 1]) score += 3; }
  return score + Math.floor(Math.abs(on * 20 - size * size * 10) / (size * size)) * 10;
}
