'use strict';
// Draws the app icon (the neutral robot in its amber room) and writes the SVG, PNG, ICO (Windows) and ICNS (macOS) files. Run: node tools/make-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const OUT = path.join(__dirname, '..', 'public');

const COLORS = { a: '#ffb524', k: '#1c282c', g: '#a9b7bb', d: '#7c8d93', c: '#f3f8f6' };
// 16x16. "." is the amber wall.
const ART = [
  '................',
  '....cc....cc....',
  '....kk....kk....',
  '...kkkkkkkkkk...',
  '..kggggggggggk..',
  '..kgccccccccgk..',
  '..kgckkcckkcgk..',
  '..kgckkcckkcgk..',
  '..kgccccccccgk..',
  '..kggccccccggk..',
  '...kkkkkkkkkk...',
  '...kdddccdddk...',
  '...kdddccdddk...',
  '...kddddddddk...',
  '....kkk..kkk....',
  '................',
];

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function crc(buf) { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), end = Buffer.alloc(4);
  len.writeUInt32BE(data.length); end.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, end]);
}
// margin: extra wall around the drawing, in cells, so that round masks do not cut it.
function png(size, margin) {
  const cells = 16 + margin * 2, px = Math.floor(size / cells), pad = Math.floor((size - px * cells) / 2), rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      const ch = (ART[Math.floor((y - pad) / px) - margin] || '')[Math.floor((x - pad) / px) - margin];
      hex(COLORS[ch] || COLORS.a).forEach((v, i) => { row[1 + x * 3 + i] = v; });
    }
    rows.push(row);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// The drawing alone, for the files with many sizes: they must be RGBA. A size that is not a multiple of 16 mixes its edges.
function square(size) {
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4, 255); row[0] = 0;
    for (let x = 0; x < size; x++) {
      const at = [0, 1, 2, 3].flatMap((j) => [0, 1, 2, 3].map((i) => hex(COLORS[ART[Math.floor(((y + (j + 0.5) / 4) * 16) / size)][Math.floor(((x + (i + 0.5) / 4) * 16) / size)]] || COLORS.a)));
      for (let i = 0; i < 3; i++) row[1 + x * 4 + i] = Math.round(at.reduce((a, c) => a + c[i], 0) / 16);
    }
    rows.push(row);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function ico(sizes) {
  const all = sizes.map(square), top = Buffer.alloc(6 + 16 * all.length);
  top.writeUInt16LE(1, 2); top.writeUInt16LE(all.length, 4);
  let at = top.length;
  all.forEach((b, i) => { const o = 6 + 16 * i; top[o] = top[o + 1] = sizes[i] % 256; top.writeUInt16LE(1, o + 4); top.writeUInt16LE(32, o + 6); top.writeUInt32LE(b.length, o + 8); top.writeUInt32LE(at, o + 12); at += b.length; });
  return Buffer.concat([top, ...all]);
}
function icns(list) {
  const part = (type, data) => { const h = Buffer.alloc(8); h.write(type, 'latin1'); h.writeUInt32BE(data.length + 8, 4); return Buffer.concat([h, data]); };
  const parts = list.map(([type, size]) => part(type, square(size)));
  return part('icns', Buffer.concat([part('TOC ', Buffer.concat(parts.map((p) => p.subarray(0, 8)))), ...parts]));
}
function svg() {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="${COLORS.a}" d="M0 0h16v16H0z"/>`;
  for (const k of ['k', 'g', 'd', 'c']) {
    let d = '';
    ART.forEach((r, y) => { for (const m of r.matchAll(new RegExp(`${k}+`, 'g'))) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; });
    s += `<path fill="${COLORS[k]}" d="${d}"/>`;
  }
  return `${s}</svg>\n`;
}
fs.writeFileSync(path.join(OUT, 'icon.svg'), svg());
for (const [name, size, margin] of [['icon-180', 180, 1], ['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 3]]) fs.writeFileSync(path.join(OUT, `${name}.png`), png(size, margin));
fs.writeFileSync(path.join(OUT, 'icon.ico'), ico([16, 24, 32, 48, 64, 256]));
fs.writeFileSync(path.join(OUT, 'icon.icns'), icns([['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024], ['ic11', 32], ['ic12', 64], ['ic13', 256], ['ic14', 512]]));
