'use strict';
// What the person still has to do in an AI that they connected. A new version of the panel may need hooks that an older one
// did not install, and nobody would notice: the panel would only miss things. It looks and says it; it changes nothing.
//   1. The settings of the AI lack a hook, or have it in an older form: `install` again.
//   2. Codex skips each hook until the person trusts it in /hooks. Codex itself says which ones wait: codex app-server, hooks/list.
const fs = require('fs');
const path = require('path');
const { ROOT } = require('../paths.js');
const { lacks, isOurs } = require('./hooks.js');
const { FILES } = require('./install.js');
const { get } = require('../adapters/index.js');
const { find } = require('../programs.js');
const { load } = require('../config.js');
const { run, CODEX_START } = require('../usage.js');

const LOOK = 5e3, CALM = 10 * 60e3, WAITING = 15e3; // the files; Codex, when all was well; Codex, when a hook waits
const REQUEST = { args: ['app-server'], input: CODEX_START + JSON.stringify({ method: 'hooks/list', id: 1, params: { cwds: [] } }) + '\n', until: /^\{.*"id"\s*:\s*1[,}]/m };

// true: this AI needs `install` again. A file that cannot be understood says nothing.
function outdated(id) {
  let text = '';
  try { text = fs.readFileSync(FILES[id](), 'utf8'); } catch (e) { if (e.code !== 'ENOENT') return false; }
  try { return lacks(id, text.trim() ? JSON.parse(text.replace(/^\uFEFF/, '')) : {}).length > 0; } catch { return false; }
}
// true if a hook of the panel waits for the person in Codex, false if none, null if Codex did not say. One turned off is their choice.
function untrusted(text) {
  for (const line of String(text).split('\n')) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (!o || o.id !== 1 || !o.result || !Array.isArray(o.result.data)) continue;
    return o.result.data.flatMap((d) => d.hooks || []).some((h) => isOurs(h) && h.enabled !== false && (h.trustStatus === 'untrusted' || h.trustStatus === 'modified'));
  }
  return null;
}

function create({ connected = () => load().connected, old = outdated, locate = () => find('codex'), start = run } = {}) {
  let looked = 0, ids = [], waits = null, asked = 0, asking = false, was = false;
  // Called on each visit. null, or { names, command, trust }: the command to run, if any, and whether /hooks of Codex comes next.
  return (now = Date.now()) => {
    const mine = connected(), all = Array.isArray(mine) ? mine.filter((id) => FILES[id]) : [];
    if (now - looked > LOOK || now < looked) { looked = now; ids = all.filter(old); }
    const codexOld = ids.includes('codex');
    if (was && !codexOld) asked = 0; // it was just installed: ask Codex now
    was = codexOld;
    if (all.includes('codex') && !codexOld && !asking && now - asked > (waits ? WAITING : CALM)) {
      const cmd = locate();
      asked = now;
      if (cmd) {
        asking = true;
        const finish = (text) => { asking = false; waits = untrusted(text); };
        try { start(cmd, REQUEST, finish); } catch { finish(''); }
      }
    }
    if (ids.length) return { names: ids.map((id) => get(id).product), command: `node "${path.join(ROOT, 'bin', 'panel.js')}" install ${ids.join(' ')}`, trust: codexOld };
    return all.includes('codex') && waits ? { names: [get('codex').product], command: null, trust: true } : null;
  };
}
module.exports = { create, outdated, untrusted };
