'use strict';
// Draws the app icon of the paper style: the same robot as in make-icons.js, with a pen. Writes icon-paper.svg and its
// PNG files, without any other program. Run: node tools/make-paper-icons.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const OUT = path.join(__dirname, '..', 'public');
const box = vm.createContext({ matchMedia: () => ({ matches: false }) }); box.window = box;
vm.runInContext(fs.readFileSync(path.join(OUT, 'ink.js'), 'utf8'), box);
const { hand, put, ring } = vm.runInContext('Ink', box);

const WALL = '#ffd566', INK = '#2b2a28', PAPER = '#ffffff', GREY = '#c3ccd6', SUIT = '#8fa3bd';
// In a box of 128 x 128: [path, fill, line width]. The color sits a little to one side of its line, as in the characters.
const HEAD = 'M20 50C20 35 26 30 40 29C56 27 74 27 90 29C103 30 108 36 108 50C109 60 109 68 107 76C105 85 99 88 89 88C72 90 56 90 40 88C28 88 22 85 21 76C19 67 19 59 20 50Z';
const FACE = 'M32 53C32 45 35 41 43 41C57 39 71 39 85 41C93 41 96 45 96 53C97 59 96 65 95 70C94 76 90 78 83 78C70 79 57 79 45 78C37 78 34 76 33 70C31 65 31 59 32 53Z';
const BODY = 'M32 87C52 90 76 90 96 87C100 95 101 104 98 112C82 116 46 116 30 112C27 104 28 95 32 87Z';
const SHIRT = 'M54 89L74 89L72 104L56 104Z';
const FEET = ['M37 113L56 114L55 121L36 121Z', 'M72 114L91 113L92 121L73 121Z'];
const NOSE = 'M57 67C61 65 67 65 71 67C70 72 67 75 64 77C61 75 58 72 57 67Z';
const DRAWING = [
  ...['M43 29L40 16', 'M85 29L88 16'].map((d) => [d, null, 4.4]),
  ...[39, 89].map((x) => put(ring(0, 0, 6.5), x, 12, 1, -1)).map((d) => [d, PAPER, 3.6]),
  ...FEET.map((d) => [d, INK, 3]),
  [BODY, PAPER, 0], [put(BODY, 3, 2), SUIT, 0], [BODY, null, 4.4], [SHIRT, PAPER, 3],
  [HEAD, PAPER, 0], [put(HEAD, 3, 2), GREY, 0], [HEAD, null, 4.4], [FACE, PAPER, 3],
  [ring(48, 57, 6, 7.5), INK, 0], [ring(80, 57, 6, 7.5), INK, 0], [ring(50.5, 53.5, 2.2), PAPER, 0], [ring(82.5, 53.5, 2.2), PAPER, 0],
  [NOSE, '#f3b64c', 2.6],
].map(([d, c, w]) => [put(d, 6.4, 7, 0.9), c, w]); // with some wall around
const lines = (d, i) => [0, 1].map((n) => hand(d, 11 + i * 131 + n * 977, 0.7)); // twice, as a pen does
const SHEET = 'M26 0L102 0C116.4 0 128 11.6 128 26L128 102C128 116.4 116.4 128 102 128L26 128C11.6 128 0 116.4 0 102L0 26C0 11.6 11.6 0 26 0Z';

function svg() {
  const fill = (d, c) => `<path d="${d}" fill="${c}" stroke="none"/>`;
  const body = DRAWING.map(([d, c, w], i) => (c ? fill(d, c) : '') + (w ? `<path d="${lines(d, i).join('')}" stroke-width="${w}"/>` : '')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${fill(SHEET, WALL)}<g fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>\n`;
}

/* ---------- PNG: each point of the picture is looked at in 16 places ---------- */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function flat(d) { // a path as lists of points
  const all = []; let p = null, x = 0, y = 0;
  for (const [, k, rest] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const v = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (k === 'M') { p = [[x, y] = v]; all.push(p); } else if (k === 'Z') p.push(p[0]);
    else for (let i = 0, m = { L: 2, Q: 4, C: 6 }[k]; i < v.length; i += m) {
      const q = [x, y, ...v.slice(i, i + m)], end = [v[i + m - 2], v[i + m - 1]];
      if (k !== 'L') for (let j = 1; j < 16; j++) { const t = j / 16, u = 1 - t, w = m === 6 ? [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] : [u * u, 2 * u * t, t * t]; p.push([0, 1].map((o) => w.reduce((a, b, n) => a + b * q[n * 2 + o], 0))); }
      p.push([x, y] = end);
    }
  }
  return all;
}
function png(size, room, bare) { // room: how much of the picture the drawing takes. bare: the wall fills the square
  const N = size * 4, px = Buffer.alloc(N * N * 4), k = (N / 128) * room, o = (N - 128 * k) / 2;
  const dot = (x, y, c) => { const i = (y * N + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  const place = (d) => flat(d).map((p) => p.map(([x, y]) => [x * k + o, y * k + o]));
  const fill = (shapes, c) => {
    for (let y = 0; y < N; y++) {
      const at = [], h = y + 0.5;
      for (const p of shapes) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; if ((a[1] <= h) !== (b[1] <= h)) at.push(a[0] + ((h - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
      at.sort((a, b) => a - b);
      for (let i = 0; i + 1 < at.length; i += 2) for (let x = Math.max(0, Math.ceil(at[i] - 0.5)); x < Math.min(N, at[i + 1] - 0.5); x++) dot(x, y, c);
    }
  };
  const stroke = (shapes, width, c) => {
    const r = (width * k) / 2;
    for (const p of shapes) for (let i = 1; i < p.length; i++) {
      const [[ax, ay], [bx, by]] = [p[i - 1], p[i]], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y <= Math.min(N - 1, Math.max(ay, by) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(N - 1, Math.max(ax, bx) + r); x++) {
        const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / l));
        if (Math.hypot(x + 0.5 - ax - dx * t, y + 0.5 - ay - dy * t) <= r) dot(x, y, c);
      }
    }
  };
  if (bare) fill([[[0, 0], [N, 0], [N, N], [0, N], [0, 0]]], hex(WALL)); else fill(place(SHEET), hex(WALL));
  DRAWING.forEach(([d, c, w], i) => { if (c) fill(place(d), hex(c)); if (w) stroke(lines(d, i).flatMap(place), w, hex(INK)); });
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x++) {
      const s = [0, 0, 0, 0];
      for (let j = 0; j < 16; j++) { const i = ((y * 4 + (j >> 2)) * N + x * 4 + (j & 3)) * 4; if (px[i + 3]) { s[0] += px[i]; s[1] += px[i + 1]; s[2] += px[i + 2]; s[3]++; } }
      if (s[3]) for (let n = 0; n < 3; n++) row[1 + x * 4 + n] = Math.round(s[n] / s[3]);
      row[4 + x * 4] = Math.round((s[3] / 16) * 255);
    }
    rows.push(row);
  }
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), end = Buffer.alloc(4); len.writeUInt32BE(data.length); end.writeUInt32BE(crc(b)); return Buffer.concat([len, b, end]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function crc(buf) { let c = ~0; for (const b of buf) { c ^= b; for (let n = 0; n < 8; n++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }

fs.writeFileSync(path.join(OUT, 'icon-paper.svg'), svg());
for (const [name, size, room, bare] of [['180', 180, 0.96, true], ['192', 192, 1, false], ['512', 512, 1, false], ['maskable-512', 512, 0.78, true]]) fs.writeFileSync(path.join(OUT, `icon-paper-${name}.png`), png(size, room, bare));
