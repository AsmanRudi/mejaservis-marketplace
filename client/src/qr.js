// Pembuat kode QR kecil untuk tautan di nota: mode byte, koreksi kesalahan M, versi 1 sampai 10.
const blocksOf = [
  [10, 16], [16, 28], [26, 44], [18, 32, 32], [24, 43, 43], [16, 27, 27, 27, 27], [18, 31, 31, 31, 31],
  [22, 38, 38, 39, 39], [22, 36, 36, 36, 37, 37], [26, 43, 43, 43, 43, 44],
];
const alignment = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const masks = [
  (r, c) => (r + c) % 2, (r) => r % 2, (_r, c) => c % 3, (r, c) => (r + c) % 3,
  (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3),
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2,
];
const times = (a, b) => {
  let out = 0;
  for (; b; b >>= 1, a = (a << 1) ^ (a & 128 ? 0x11d : 0)) if (b & 1) out ^= a;
  return out;
};
function correction(data, size) {
  let generator = [1];
  for (let i = 0, root = 1; i < size; i++, root = times(root, 2))
    generator = [...generator, 0].map((v, k) => v ^ times(k ? generator[k - 1] : 0, root));
  const rest = [...data, ...Array(size).fill(0)];
  data.forEach((_, i) => {
    const lead = rest[i];
    generator.forEach((v, k) => (rest[i + k] ^= times(v, lead)));
  });
  return rest.slice(data.length);
}
// Kode BCH untuk informasi format dan versi.
const bch = (value, poly, bits) => {
  let rest = value << bits;
  for (let i = 31 - Math.clz32(rest); i >= bits; i--) if ((rest >> i) & 1) rest ^= poly << (i - bits);
  return (value << bits) | rest;
};
function codewords(bytes, version) {
  const [ecSize, ...sizes] = blocksOf[version - 1];
  const capacity = sizes.reduce((a, b) => a + b);
  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  push(4, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach((byte) => push(byte, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xfd) data.push(pad);
  let start = 0;
  const blocks = sizes.map((size) => data.slice(start, (start += size)));
  const extra = blocks.map((block) => correction(block, ecSize));
  const weave = (rows) => Array.from({ length: Math.max(...rows.map((r) => r.length)) }, (_, i) => rows.flatMap((r) => (i < r.length ? [r[i]] : []))).flat();
  return [...weave(blocks), ...weave(extra)];
}
function penalty(grid) {
  const lines = [...grid, ...grid.map((_, c) => grid.map((row) => row[c]))].map((line) => line.map(Number).join(''));
  let score = 0;
  for (const line of lines) {
    for (const run of line.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
    score += 40 * (line.match(/(?=00001011101|10111010000)/g) || []).length;
  }
  for (let r = 1; r < grid.length; r++)
    for (let c = 1; c < grid.length; c++)
      if (grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r - 1][c - 1]) score += 3;
  return score;
}

export function qrGrid(text, forcedMask) {
  const bytes = new TextEncoder().encode(text);
  const version = 1 + blocksOf.findIndex(([, ...sizes], i) => sizes.reduce((a, b) => a + b) >= bytes.length + (i < 9 ? 2 : 3));
  if (!version) throw new Error('Tautan terlalu panjang untuk kode QR.');
  const size = 17 + version * 4;
  const bits = codewords(bytes, version).flatMap((word) => Array.from({ length: 8 }, (_, i) => Boolean((word >> (7 - i)) & 1)));
  const draw = (mask) => {
    const grid = Array.from({ length: size }, () => Array(size).fill(null));
    const put = (r, c, dark) => {
      if (r >= 0 && c >= 0 && r < size && c < size) grid[r][c] = Boolean(dark);
    };
    for (const [top, left] of [[0, 0], [0, size - 7], [size - 7, 0]])
      for (let r = -1; r < 8; r++)
        for (let c = -1; c < 8; c++) {
          const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
          put(top + r, left + c, ring !== 2 && ring !== 4);
        }
    for (const r of alignment[version - 1])
      for (const c of alignment[version - 1])
        if (grid[r][c] === null)
          for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) put(r + y, c + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
    for (let i = 8; i < size - 8; i++) {
      put(6, i, i % 2 === 0);
      put(i, 6, i % 2 === 0);
    }
    const format = bch(mask, 0x537, 10) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const dark = (format >> i) & 1;
      put(i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, 8, dark);
      put(8, i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, dark);
    }
    put(size - 8, 8, true);
    if (version > 6) {
      const info = bch(version, 0x1f25, 12);
      for (let i = 0; i < 18; i++) {
        put(Math.floor(i / 3), (i % 3) + size - 11, (info >> i) & 1);
        put((i % 3) + size - 11, Math.floor(i / 3), (info >> i) & 1);
      }
    }
    let next = 0;
    for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right--;
      for (let i = 0; i < size; i++)
        for (const c of [right, right - 1]) {
          const r = up ? size - 1 - i : i;
          if (grid[r][c] === null) grid[r][c] = Boolean(bits[next++]) !== (masks[mask](r, c) === 0);
        }
    }
    return grid;
  };
  if (forcedMask !== undefined) return draw(forcedMask);
  return masks.map((_, mask) => draw(mask)).reduce((best, grid) => (penalty(grid) < penalty(best) ? grid : best));
}
