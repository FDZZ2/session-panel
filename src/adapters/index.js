'use strict';
// One adapter per AI. To support another one, add a file here and its hooks in src/setup/hooks.js.
const ADAPTERS = [require('./claude.js'), require('./codex.js'), require('./antigravity.js'), require('./gemini.js'), require('./other.js')];
const byId = new Map(ADAPTERS.map((a) => [a.id, a]));

// When one AI starts another with a command, the second one inherits the variable that names the first one's chat.
// Only a different AI counts, and only if there is no doubt about which one.
function callerOf(id, env = process.env) {
  const found = ADAPTERS.filter((a) => a.id !== id && a.sessionEnv && /^[\w-]{6,64}$/.test(env[a.sessionEnv] || ''));
  return found.length === 1 ? { source: found[0].id, id: env[found[0].sessionEnv] } : null;
}
module.exports = { callerOf, ADAPTERS, get: (id) => byId.get(id) || null };
