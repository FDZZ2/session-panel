'use strict';
// Which character each chat gets.
// - The BOSS always wears a look that nobody else can have.
// - Every project of the main AI (the BOSS's AI) gets its own redesign of that AI's character, for good.
// - Helpers from other AIs, and chats of the main AI without a project, use the base character.
const crypto = require('crypto');
const { PROJECTS } = require('./paths.js');
const { readJson, writeJson } = require('./files.js');

const COLORS = ['blue', 'brown', 'sky', 'magenta', 'purple', 'red', 'green', 'mustard', 'slate', 'pink', 'navy', 'olive'];
const HATS = ['cap', 'hardhat', 'beret', 'beanie', 'headphones', 'bow', 'visor', 'leaf'];
const TOOLS = ['laptop', 'sketch', 'book', 'paint', 'blocks', 'calculator', 'magnifier', 'toolbox'];
const ROOMS = ['ledger', 'blueprint', 'web', 'trophy', 'monitor', 'library', 'drafting', 'house', 'map'];

const hash = (s) => crypto.createHash('sha256').update(s).digest();
const base = (character) => ({ character, kind: 'base', room: character === 'dew' ? 'space' : 'plain' });
const boss = (character) => ({ character, kind: 'boss', room: 'clock' });

// The least used option; if several are tied, the project's own hash decides. So the first projects never look alike.
function pick(options, used, seed) {
  const count = options.map((o) => used.filter((u) => u === o).length), min = Math.min(...count);
  const free = options.filter((_, i) => count[i] === min);
  return free[seed % free.length];
}

let known = null;
const load = () => (known ||= readJson(PROJECTS) || {});
// root: the project's folder. Only its fingerprint is stored.
function project(character, root) {
  const all = load(), h = hash(root), key = h.toString('hex').slice(0, 24);
  if (!all[key]) {
    const v = Object.values(all), used = (k) => v.map((x) => x[k]);
    all[key] = {
      n: v.length, color: pick(COLORS, used('color'), h[24]), hat: pick(HATS, used('hat'), h[25]),
      tool: pick(TOOLS, used('tool'), h[26]), room: pick(ROOMS, used('room'), h[27]),
    };
    try { writeJson(PROJECTS, all); } catch { /* next time */ }
  }
  const { color, hat, tool, room } = all[key];
  return { character, kind: 'project', color, hat, tool, room };
}
const recent = (character, max) => Object.values(load()).sort((a, b) => b.n - a.n).slice(0, max)
  .map(({ color, hat, tool, room }) => ({ character, kind: 'project', color, hat, tool, room }));

module.exports = { COLORS, HATS, TOOLS, ROOMS, base, boss, project, recent, forget: () => { known = null; } };
