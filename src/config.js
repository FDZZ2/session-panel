'use strict';
// Choices of the person, kept in data/config.json: { mainAi, connected: [ids], usage: true|false, owner: hash,
// seen: [the notices of src/setup/pending.js that they closed] }
const { CONFIG } = require('./paths.js');
const { readJson, writeJson } = require('./files.js');

const load = () => readJson(CONFIG) || {};
function save(changes) {
  const next = { ...load(), ...changes };
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  writeJson(CONFIG, next);
  return next;
}
module.exports = { load, save };
