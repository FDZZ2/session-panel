'use strict';
// Tells the BOSS, in its own chat, that a new project has no design yet. The server notes which ones are missing; the
// hook reads that when the person writes to the BOSS. Each project is mentioned once to each BOSS. It never starts an AI.
const path = require('path');
const { BOSS, ROOT } = require('./paths.js');
const { readJson, writeJson } = require('./files.js');
const { of } = require('./designs.js');

const DUE = path.join(BOSS, 'to-design.json'), TOLD = path.join(BOSS, 'told.json');
const COMMAND = `node "${path.join(ROOT, 'bin', 'panel.js')}" design`;
const keysIn = (file, chief) => { const o = readJson(file); return o && o.source === chief.source && (!o.id || o.id === chief.id) && Array.isArray(o.keys) ? o.keys.filter((k) => typeof k === 'string') : []; };

let last = null;
function note(source, keys) { // from the server, every time it looks at the chats
  const now = JSON.stringify({ source, keys: [...new Set(keys)].filter((k) => !of(k)).sort() });
  if (now === last) return;
  writeJson(DUE, JSON.parse(now)); last = now;
}
function told(chief, keys) { writeJson(TOLD, { source: chief.source, id: chief.id, keys: [...new Set([...keysIn(TOLD, chief), ...keys])].slice(-500) }); }
function take(chief) {
  const before = new Set(keysIn(TOLD, chief)), fresh = keysIn(DUE, chief).filter((k) => !before.has(k) && !of(k));
  if (!fresh.length) return '';
  told(chief, fresh); // first this: better never than in every message
  return `Session Panel: ${fresh.length === 1 ? 'a new project has' : `${fresh.length} new projects have`} no character design yet. You are the BOSS, so designing it is your part. First take care of what the person asked; then run this and follow what it prints: ${COMMAND}`;
}
module.exports = { note, told, take };
