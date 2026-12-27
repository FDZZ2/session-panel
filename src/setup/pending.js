'use strict';
// What the person still has to do in an AI that they connected. A new version of the panel may need hooks that an older one
// did not install, and nobody would notice: the panel would only miss things. It looks and says it; it changes nothing.
//   1. The settings of the AI lack a hook, or have it in an older form: `install` again.
//   2. Codex skips each hook until the person trusts it in /hooks. Codex itself says which ones wait: codex app-server, hooks/list.
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { ROOT } = require('../paths.js');
const { lacks, isOurs, mark } = require('./hooks.js');
const { FILES } = require('./install.js');
const { get } = require('../adapters/index.js');
const { find } = require('../programs.js');
const { load, save } = require('../config.js');
const { run, CODEX_START } = require('../usage.js');

const LOOK = 5e3, CALM = 10 * 60e3, WAITING = 15e3; // the files; Codex, when all was well; Codex, while the notice about it is open
const REQUEST = { args: ['app-server'], input: CODEX_START + JSON.stringify({ method: 'hooks/list', id: 1, params: { cwds: [] } }) + '\n', until: /^\{.*"id"\s*:\s*1[,}]/m };

// What this AI needs from `install`, as marks; [] if nothing. A file that cannot be understood says nothing.
function outdated(id) {
  let text = '';
  try { text = fs.readFileSync(FILES[id](), 'utf8'); } catch (e) { if (e.code !== 'ENOENT') return []; }
  try { return lacks(id, text.trim() ? JSON.parse(text.replace(/^\uFEFF/, '')) : {}).map((event) => mark(id, event)); } catch { return []; }
}
// The hooks of the panel that wait for the person in Codex, as marks; null if Codex did not say. One turned off is their choice.
function untrusted(text) {
  for (const line of String(text).split('\n')) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (!o || o.id !== 1 || !o.result || !Array.isArray(o.result.data)) continue;
    return o.result.data.flatMap((d) => d.hooks || []).filter((h) => isOurs(h) && h.enabled !== false && (h.trustStatus === 'untrusted' || h.trustStatus === 'modified'))
      .map((h) => `trust ${h.eventName} ${h.currentHash}`);
  }
  return null;
}
const command = (ids) => `node "${path.join(ROOT, 'bin', 'panel.js')}" install ${ids.join(' ')}`;

// "Got it" is for good: what was in the notice is kept in data/config.json, and only something that was not there shows again.
function create({ connected = () => load().connected, old = outdated, locate = () => find('codex'), start = run, seen = () => load().seen, keep = (marks) => save({ seen: marks }) } = {}) {
  let looked = 0, needs = {}, waits = null, asked = 0, asking = false, was = false;
  const closed = () => { const s = seen(); return new Set(Array.isArray(s) ? s : []); };
  const fresh = (marks, done) => !!marks && marks.some((m) => !done.has(m));
  // What to say now, and the marks behind it.
  function notice(all) {
    const done = closed(), ids = all.filter((id) => fresh(needs[id], done));
    if (ids.length) return { marks: ids.flatMap((id) => needs[id]), names: ids.map((id) => get(id).product), command: command(ids), trust: ids.includes('codex') };
    return all.includes('codex') && !(needs.codex || []).length && fresh(waits, done) ? { marks: waits, names: [get('codex').product], command: null, trust: true } : null;
  }
  const mine = () => { const c = connected(); return Array.isArray(c) ? c.filter((id) => FILES[id]) : []; };
  const keyOf = (marks) => createHash('sha256').update(marks.join('\n')).digest('hex').slice(0, 16);
  // Called on each visit. null, or { key, names, command, trust }: the command to run, if any, and whether /hooks of Codex comes next.
  function look(now = Date.now()) {
    const all = mine();
    if (now - looked > LOOK || now < looked) { looked = now; needs = Object.fromEntries(all.map((id) => [id, old(id)])); }
    const codexOld = !!(needs.codex || []).length;
    if (was && !codexOld) asked = 0; // it was just installed: ask Codex now
    was = codexOld;
    if (all.includes('codex') && !codexOld && !asking && now - asked > (fresh(waits, closed()) ? WAITING : CALM)) {
      const cmd = locate();
      asked = now;
      if (cmd) {
        asking = true;
        const finish = (text) => { asking = false; waits = untrusted(text); };
        try { start(cmd, REQUEST, finish); } catch { finish(''); }
      }
    }
    const n = notice(all);
    if (!n) return null;
    const { marks, ...rest } = n;
    return { key: keyOf(marks), ...rest };
  }
  // The person closed it. Only the notice that is there now: what appeared in the meantime still has to be read.
  look.close = (key) => {
    const n = notice(mine());
    if (!n || keyOf(n.marks) !== key) return 409;
    keep([...new Set([...closed(), ...n.marks])].slice(-300));
    return 200;
  };
  return look;
}
module.exports = { create, outdated, untrusted, command };
