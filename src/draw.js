'use strict';
// Draws the characters without a browser, with the same files as the page, and writes them as a PNG image.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const { PUBLIC } = require('./paths.js');
const { Pen, Path2D } = require('./pen.js');

const pages = {}, night = { matches: false };
function characters(style = 'pixel') {
  if (!pages[style]) {
    const paper = style === 'paper', page = vm.createContext(paper ? { Path2D, matchMedia: () => night, Skin: { paper: () => true } } : {}); page.window = page;
    for (const f of [...(paper ? ['ink', 'trace', 'cast'] : []), 'gear', 'echo', 'quill', 'dew', 'characters']) vm.runInContext(fs.readFileSync(path.join(PUBLIC, `${f}.js`), 'utf8'), page);
    pages[style] = vm.runInContext('Characters', page);
  }
  return pages[style];
}
function rgba(s) {
  if (/^#[0-9a-f]{6}$/i.test(s)) return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(1);
  if (/^#[0-9a-f]{3}$/i.test(s)) return [1, 2, 3].map((i) => parseInt(s[i] + s[i], 16)).concat(1);
  const m = /^rgba?\(([^)]+)\)$/.exec(s), v = m ? m[1].split(',').map(Number) : [0, 0, 0, 0];
  return [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]];
}
// Only what the characters use of a canvas.
class Canvas {
  constructor(w, h, back) { this.w = w; this.h = h; this.fillStyle = '#000000'; this.globalAlpha = 1; this.saved = []; this.px = new Float64Array(w * h * 4); if (back) { this.fillStyle = back; this.fillRect(0, 0, w, h); } }
  save() { this.saved.push([this.fillStyle, this.globalAlpha]); }
  restore() { if (this.saved.length) [this.fillStyle, this.globalAlpha] = this.saved.pop(); }
  clearRect() { this.px.fill(0); }
  fillRect(x, y, w, h) {
    const [r, g, b, a0] = rgba(this.fillStyle), a = a0 * this.globalAlpha;
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.blend(i, j, r, g, b, a);
  }
  blend(i, j, r, g, b, a) {
    const p = (j * this.w + i) * 4, d = this.px, under = d[p + 3] * (1 - a), out = a + under;
    if (!out) return;
    [r, g, b].forEach((c, n) => { d[p + n] = (c * a + d[p + n] * under) / out; });
    d[p + 3] = out;
  }
  paste(from, x, y, k) {
    for (let j = 0; j < from.h * k; j++) for (let i = 0; i < from.w * k; i++) {
      const p = (Math.floor(j / k) * from.w + Math.floor(i / k)) * 4, s = from.px;
      if (s[p + 3] && x + i < this.w && y + j < this.h) this.blend(x + i, y + j, s[p], s[p + 1], s[p + 2], s[p + 3]);
    }
  }
}
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]), out = Buffer.alloc(body.length + 8);
  let c = 0xffffffff; for (const b of body) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
function png(c) {
  const head = Buffer.alloc(13); head.writeUInt32BE(c.w, 0); head.writeUInt32BE(c.h, 4); head.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((c.w * 4 + 1) * c.h);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w * 4; x++) { const v = c.px[y * c.w * 4 + x]; raw[y * (c.w * 4 + 1) + 1 + x] = Math.round(x % 4 === 3 ? v * 255 : v); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function one(look, state, frame, gesture = false) { const c = new Canvas(40, 40); characters().paint(c, look, state, frame, gesture); return c; }
function inked(look, state, frame, dark, k) {
  const c = new Canvas(40 * k, 40 * k), pen = new Pen(c);
  pen.scale(k, k); night.matches = dark;
  characters('paper').paint(pen, look, state, frame);
  return c;
}
// One row for each look: at work (two moments), waiting for you, finished and asleep. On a light and on a dark background.
const MOMENTS = [['working', 2], ['working', 10], ['waiting', 2], ['done', 2], ['idle', 2]];
function sheet(looks, k = 4, moments = MOMENTS) {
  const c = new Canvas(40 * k * moments.length, 40 * k * looks.length, '#e9e4da');
  if (moments === MOMENTS) { c.fillStyle = '#23282b'; c.fillRect(40 * k * 3, 0, 40 * k * 2, c.h); }
  looks.forEach((look, j) => moments.forEach(([s, f], i) => c.paste(one(look, s, f), i * 40 * k, j * 40 * k, k)));
  return png(c);
}
// The same moments in both styles, for the designs: first in pixels, then drawn by hand.
function both(looks, k = 4) {
  const side = 40 * k, half = side * MOMENTS.length, gap = 4 * k, c = new Canvas(half * 2 + gap, side * looks.length, '#808080');
  [['#e9e4da', '#23282b'], ['#ffffff', '#1f1e1d']].forEach((back, n) => back.forEach((color, i) => { c.fillStyle = color; c.fillRect((half + gap) * n + (i ? side * 3 : 0), 0, side * (i ? 2 : 3), c.h); }));
  looks.forEach((look, j) => MOMENTS.forEach(([s, f], i) => {
    c.paste(one(look, s, f), i * side, j * side, k);
    c.paste(inked(look, s, f, i > 2, k), half + gap + i * side, j * side, 1);
  }));
  return png(c);
}
// How low the portrait of a character reaches in its picture, from 0 to 1.
function feet(look, style) {
  const c = style === 'paper' ? inked(look, 'done', 2, true, 4) : one(look, 'done', 2, true);
  for (let y = c.h - 1; y >= 0; y--) for (let x = 0; x < c.w; x++) if (c.px[(y * c.w + x) * 4 + 3] > 0.25) return (y + 1) / c.h;
  return 0;
}
// The same drawing as text, one letter for each color, for an AI that cannot open images.
function bare(character) {
  const c = one({ character, kind: 'project', color: 'brown', hat: null, tool: null }, 'working', 2), names = new Map(), rows = [];
  for (let y = 0; y < 40; y++) {
    let row = '';
    for (let x = 0; x < 40; x++) {
      const p = (y * 40 + x) * 4, v = c.px;
      if (v[p + 3] < 0.99) { row += '.'; continue; }
      const hex = `#${[0, 1, 2].map((n) => Math.round(v[p + n]).toString(16).padStart(2, '0')).join('')}`;
      if (!names.has(hex)) names.set(hex, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[names.size] || '?');
      row += names.get(hex);
    }
    rows.push(row);
  }
  return `${[...names].map(([hex, n]) => `${n} ${hex}`).join('\n')}\n\n     ${'0123456789'.repeat(4)}\n${rows.map((r, y) => `${String(y).padStart(3)}  ${r}`).join('\n')}\n`;
}
module.exports = { sheet, both, bare, feet };
