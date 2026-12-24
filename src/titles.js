'use strict';
// Titles of the Codex chats, asked to Codex itself: codex app-server, thread/read, only for the chats on the panel.
// `name` is the title the person sees. The answer also brings the start of the first message (`preview`): it is
// dropped at once, never shown or saved. It does not call the model, so it spends nothing.
// Antigravity has no way to ask: its hooks give no title, and `agy conversations list` leaves out the chats of the
// app and mixes titles with the first message.
const { find } = require('./programs.js');
const { load } = require('./config.js');
const { sanitize } = require('./sanitize.js');
const { run, CODEX_START } = require('./usage.js');

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const NEW = 60e3, AGAIN = 5 * 60e3, RENAMED = 30 * 60e3, FAILED = 10 * 60e3, MOST = 20;

function parse(text, ids) {
  const names = new Map();
  for (const line of String(text).split('\n')) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (!o || o.method || !ids[o.id - 1]) continue;
    const t = o.result && o.result.thread;
    names.set(ids[o.id - 1], t && typeof t.name === 'string' ? sanitize(t.name, 60) : '');
  }
  return names;
}
const request = (ids) => ({
  args: ['app-server'],
  input: CODEX_START + ids.map((threadId, i) => JSON.stringify({ method: 'thread/read', id: i + 1, params: { threadId, includeTurns: false } }) + '\n').join(''),
  until: { test: (out) => parse(out.slice(0, out.lastIndexOf('\n') + 1), ids).size === ids.length },
});

function create(locate = () => find('codex'), start = run) {
  const known = new Map(); // id: { name, asked }
  let tried = 0, running = false, failed = false;
  // chats: [{ id, ts }], ts being its last activity. Answers with what is known and asks for the rest in the background.
  return (chats, now = Date.now()) => {
    const due = chats.filter(({ id, ts }) => { const k = known.get(id); return UUID.test(id) && (!k || ts > k.asked || now - k.asked > RENAMED); });
    const wait = failed ? FAILED : due.some(({ id }) => !known.has(id)) ? NEW : AGAIN;
    if (!running && due.length && now - tried > wait) {
      tried = now;
      const cmd = locate();
      if (cmd) {
        const ids = due.sort((a, b) => known.has(a.id) - known.has(b.id) || b.ts - a.ts).slice(0, MOST).map((c) => c.id);
        const finish = (text) => {
          running = false;
          const names = parse(text, ids);
          failed = !names.size;
          for (const [id, name] of names) known.set(id, { name, asked: now });
          if (known.size > 500) known.clear();
        };
        running = true;
        try { start(cmd, request(ids), finish); } catch { finish(''); }
      }
    }
    return (id) => (known.get(id) || {}).name || '';
  };
}
const codex = create();
const none = () => '';
function titles(source, chats, now) {
  const { connected } = load();
  return source === 'codex' && chats.length && Array.isArray(connected) && connected.includes('codex') ? codex(chats, now) : none;
}
module.exports = { titles, create, parse };
