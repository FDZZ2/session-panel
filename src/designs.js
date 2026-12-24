'use strict';
// The look that the BOSS designs for each project (docs/character-design.md). It is only data: every value is checked
// when it is saved and again when it is read, and what is not valid is ignored.
const fs = require('fs');
const crypto = require('crypto');
const { DESIGNS } = require('./paths.js');
const { readJson, writeJson } = require('./files.js');

const COLORS = ['blue', 'brown', 'sky', 'magenta', 'purple', 'red', 'green', 'mustard', 'slate', 'pink', 'navy', 'olive'];
const HATS = ['cap', 'hardhat', 'beret', 'beanie', 'headphones', 'bow', 'visor', 'leaf'];
const TOOLS = ['laptop', 'sketch', 'book', 'paint', 'blocks', 'calculator', 'magnifier', 'toolbox'];
const ROOMS = ['ledger', 'blueprint', 'web', 'trophy', 'monitor', 'library', 'drafting', 'house', 'map'];
// The space of each piece, in pixels of the 40x40 character. `least` avoids a piece that cannot be seen.
const SIZE = { hat: { width: 16, height: 11, least: 6 }, tool: { width: 24, height: 11, least: 20 } };
const HEX = /^#[0-9a-f]{6}$/i, MOST = 500;

const keyOf = (root) => crypto.createHash('sha256').update(root).digest('hex').slice(0, 24);
const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
function light(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function piece(value, kind, names) {
  if (names.includes(value)) return value;
  const { width, height, least } = SIZE[kind], bad = (why) => { throw new Error(`${kind}: ${why}`); };
  if (!plain(value)) bad(`use one of ${names.join(', ')}, or your own piece: { "palette": { "a": "#rrggbb" }, "rows": ["..aa.."] }`);
  const extra = Object.keys(value).find((k) => !['palette', 'rows', 'frames', ...(kind === 'hat' ? ['down'] : [])].includes(k));
  if (extra) bad(`"${extra.slice(0, 20)}" is not used`);
  const colors = plain(value.palette) ? Object.entries(value.palette) : [];
  if (!colors.length || colors.length > 8 || !colors.every(([k, v]) => /^[A-Za-z0-9]$/.test(k) && HEX.test(v))) bad('"palette" needs 1 to 8 colors, each with one letter or digit and "#rrggbb"');
  if (!value.rows === !value.frames) bad('use "rows" for a still piece or "frames" (2 to 4 lists of rows) for one that moves');
  const frames = value.frames || [value.rows], known = new Set(['.', ...colors.map(([k]) => k)]);
  if (!Array.isArray(frames) || frames.length > 4 || (value.frames && frames.length < 2)) bad('"frames" needs 2 to 4 lists of rows');
  for (const rows of frames) {
    if (!Array.isArray(rows) || !rows.length || rows.length > height || !rows.every((r) => typeof r === 'string' && r.length > 0 && r.length <= width && r.length === rows[0].length)) bad(`at most ${width} wide and ${height} high, and every row with the same length`);
    if (rows.length !== frames[0].length || rows[0].length !== frames[0][0].length) bad('every frame needs the same size');
    const wrong = [...rows.join('')].find((c) => !known.has(c));
    if (wrong) bad(`"${wrong}" is not in the palette (a dot is transparent)`);
    if (rows.join('').replace(/\./g, '').length < least) bad(`it needs at least ${least} painted pixels`);
  }
  const down = value.down === undefined ? 0 : value.down;
  if (!Number.isInteger(down) || down < 0 || down > 3) bad('"down" goes from 0 to 3');
  if (kind === 'hat' && frames[0].length - down > 8) bad('at most 8 rows above the head; the others go in "down"');
  return { palette: Object.fromEntries(colors), ...(value.frames ? { frames } : { rows: value.rows }), ...(down ? { down } : {}) };
}
// Returns a clean copy, or throws with a reason that the AI can fix.
function check(d) {
  if (!plain(d)) throw new Error('a design is an object with color, hat, tool and room');
  if (!COLORS.includes(d.color)) {
    if (typeof d.color !== 'string' || !HEX.test(d.color)) throw new Error(`color: use "#rrggbb" or one of ${COLORS.join(', ')}`);
    const l = light(d.color);
    if (l < 0.03 || l > 0.62) throw new Error(`color: ${d.color} is too ${l < 0.03 ? 'dark' : 'light'}; the face and the outline would not be clear`);
  }
  if (!ROOMS.includes(d.room)) throw new Error(`room: use one of ${ROOMS.join(', ')}`);
  return { color: d.color.toLowerCase(), hat: piece(d.hat, 'hat', HATS), tool: piece(d.tool, 'tool', TOOLS), room: d.room };
}

// The command saves and the server reads, in different processes: the file is read again when it changes.
let known = {}, stamp = '';
function all() {
  let now = '';
  try { const s = fs.statSync(DESIGNS); now = `${s.mtimeMs}:${s.size}`; } catch { /* there is none yet */ }
  if (now !== stamp) {
    stamp = now; known = {};
    for (const [k, d] of Object.entries((now && readJson(DESIGNS)) || {}).slice(0, MOST)) try { if (/^[0-9a-f]{24}$/.test(k)) known[k] = check(d); } catch { /* the automatic look */ }
  }
  return known;
}
const of = (key) => all()[key] || null;
function save(changes) { // { key: design, or null to go back to the automatic look }
  const next = { ...all() };
  for (const [k, d] of Object.entries(changes)) if (d) next[k] = check(d); else delete next[k];
  writeJson(DESIGNS, next);
}
module.exports = { COLORS, HATS, TOOLS, ROOMS, SIZE, keyOf, check, of, save };
