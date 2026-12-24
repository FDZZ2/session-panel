'use strict';
// One adapter per AI. To support another one, add a file here and its hooks in src/setup/hooks.js.
const ADAPTERS = [require('./claude.js'), require('./codex.js'), require('./antigravity.js'), require('./gemini.js'), require('./other.js')];
const byId = new Map(ADAPTERS.map((a) => [a.id, a]));
module.exports = { ADAPTERS, get: (id) => byId.get(id) || null };
