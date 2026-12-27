'use strict';
// Plan limits, only through each program's own official way of asking. None of them spends tokens, and the panel
// never reads a credential: each program uses the session the person already opened.
//   Claude Code: claude -p "/usage"     Antigravity: agy usage     Codex: codex app-server, account/rateLimits/read
// If a program is not installed there is no bar. If an answer has no number, no number is invented.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { USAGE, HISTORY, SESSIONS } = require('./paths.js');
const { readJson, writeJson, list } = require('./files.js');
const { find } = require('./programs.js');
const { load } = require('./config.js');
const { record, pace, keyOf } = require('./pace.js');

const EVERY = 5 * 60e3, RETRY = [60e3, 2 * 60e3, 5 * 60e3];
const SOON = 60e3;   // a source with `active` waits only this long when its chats moved, or when the person comes back to look
const SETTLE = 30e3; // a reading this close to the last activity may miss it: one more is needed
const AWAY = 15e3;   // the page asks every few seconds; a longer silence means that nobody was looking
const FOLDER = path.join(os.tmpdir(), 'session-panel-usage'); // empty; a chat opened here is not shown
const BASIC = ['5 hours', 'Week'];

function parseClaude(text) {
  let report = null, result = null;
  for (const line of String(text).split('\n')) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o && o.usage_report) report = o.usage_report.rate_limits;
    if (o && o.type === 'result') result = o;
  }
  const u = (result && result.usage) || {}, cost = !!result && (result.total_cost_usd > 0 || u.input_tokens > 0 || u.output_tokens > 0);
  if (result && (result.api_error === 'no_credential' || result.api_error === 'authentication_failed' || /not logged in|\/login/i.test(result.result || ''))) return { state: 'login', cost };
  const name = (l) => (l.kind === 'session' ? '5 hours' : l.kind === 'weekly_all' ? 'Week'
    : l.group === 'weekly' && l.scope && l.scope.model && /^[\w .-]{2,30}$/.test(l.scope.model.display_name) ? `Week · ${l.scope.model.display_name}` : null);
  return toResult(((report && report.limits) || []).map((l) => ({ name: name(l), used: l.percent, resetsAt: Date.parse(l.resets_at) || null })), cost);
}
function toResult(windows, cost = false) {
  const good = windows.filter((w) => w.name && Number.isFinite(w.used) && w.used >= 0);
  return good.length ? { state: 'ok', windows: good, cost } : { state: 'none', cost };
}

// `agy usage` says what is left; the panel shows what was used, like the others. Its plan has a
// separate limit for the Claude and GPT models that come with it: those windows carry a group.
// Two things change in its answer when a limit runs out:
//   - A spent limit can come without any `remaining_…`. With the time when it returns, that means nothing is left.
//   - When the week is spent, the 5 hours of that group come as `disabled`, with an old number that looks almost free.
//     That number is dropped, and visible() shows them as spent.
const OTHERS = 'Claude and GPT';
const ANTIGRAVITY = [['gemini-5h', '5 hours'], ['gemini-weekly', 'Week'], ['3p-5h', '5 hours', OTHERS], ['3p-weekly', 'Week', OTHERS]];
function antigravityWindow(bucket) {
  if (!bucket || bucket.disabled) return null;
  const resetsAt = Date.parse(bucket.reset_time) || null, silent = !Object.keys(bucket).some((k) => k.startsWith('remaining'));
  const left = silent && resetsAt > Date.now() ? 0 : bucket.remaining_fraction;
  return typeof left === 'number' && left >= 0 && left <= 1 ? { used: Math.round((1 - left) * 1000) / 10, resetsAt } : null;
}
function parseAntigravity(text) {
  let o = null;
  try { o = JSON.parse(text); } catch { /* no data */ }
  const login = (s) => /not (signed|logged) in|agy login/i.test(String(s));
  if (!o) return { state: login(text) ? 'login' : 'none', cost: false };
  const cost = !!(o.usage && o.usage.total_tokens > 0);
  const buckets = ((o.command && o.command.data && o.command.data.groups) || []).flatMap((g) => g.buckets || []);
  const r = toResult(ANTIGRAVITY.map(([id, name, group]) => {
    const w = antigravityWindow(buckets.find((b) => b && b.id === id));
    return w && { name, ...(group ? { group } : {}), ...w };
  }).filter(Boolean), cost);
  return r.state === 'none' && login(`${o.response} ${o.error}`) ? { state: 'login', cost } : r;
}

// Shape from the schema that Codex publishes for GetAccountRateLimitsResponse. resetsAt comes in seconds.
function windowName(mins) {
  if (mins === 300) return '5 hours';
  if (mins === 10080) return 'Week';
  if (!Number.isFinite(mins) || mins <= 0) return null;
  return mins % 1440 === 0 ? `${mins / 1440} days` : mins % 60 === 0 ? `${mins / 60} hours` : `${mins} min`;
}
function parseCodex(text) {
  for (const line of String(text).split('\n')) {
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (!o || o.id !== 1) continue;
    if (o.error) return { state: /auth|log ?in|sign/i.test(String(o.error.message)) ? 'login' : 'none', cost: false };
    const r = (o.result && o.result.rateLimits) || {};
    return toResult([r.primary, r.secondary].filter(Boolean).map((w) => ({ name: windowName(w.windowDurationMins), used: w.usedPercent, resetsAt: w.resetsAt ? w.resetsAt * 1000 : null })));
  }
  return { state: 'none', cost: false };
}
const say = (o) => JSON.stringify(o) + '\n';
const CODEX_START = say({ method: 'initialize', id: 0, params: { clientInfo: { name: 'session_panel', title: 'Session Panel', version: require('../package.json').version } } })
  + say({ method: 'initialized', params: {} });
const CODEX_HELLO = CODEX_START + say({ method: 'account/rateLimits/read', id: 1 });

const SOURCES = [
  { id: 'claude', provider: 'Claude', program: 'claude', basic: BASIC, read: parseClaude,
    // Started without a shell: a shell could turn "/usage" into a path, and that would be a normal question that does cost.
    args: ['-p', '/usage', '--output-format', 'stream-json', '--verbose', '--settings', '{"disableAllHooks":true}', '--setting-sources', '', '--no-session-persistence', '--strict-mcp-config', '--tools', ''] },
  { id: 'codex', provider: 'ChatGPT', program: 'codex', basic: [], read: parseCodex, args: ['app-server'], input: CODEX_HELLO, until: /^\{.*"id"\s*:\s*1[,}]/m },
  { id: 'antigravity', provider: 'Gemini', program: 'agy', basic: BASIC, read: parseAntigravity, args: ['usage', '--output-format', 'json'], active: () => lastActivity('antigravity') },
];

function run(cmd, source, done) {
  let out = '', err = '', over = false, slow = false;
  fs.mkdirSync(FOLDER, { recursive: true });
  const child = spawn(cmd.file, [...cmd.args, ...source.args], { cwd: FOLDER, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const finish = () => { if (over) return; over = true; clearTimeout(timer); done(out || err, slow); };
  const timer = setTimeout(() => { slow = true; child.kill(); finish(); }, 45e3);
  child.on('error', finish);
  child.on('close', finish);
  child.stdin.on('error', () => {});
  child.stdout.setEncoding('utf8').on('data', (c) => {
    if (out.length < 4e6) out += c;
    if (source.until && source.until.test(out)) { child.stdin.end(); child.kill(); finish(); }
  });
  child.stderr.setEncoding('utf8').on('data', (c) => { if (err.length < 1e5) err += c; });
  if (source.input) child.stdin.write(source.input); else child.stdin.end();
}

// A window that already ended shows as renewed, without a percentage: the old one belonged to the previous period.
function visible(windows, basic, now) {
  const v = windows.map((w) => (w.resetsAt && w.resetsAt <= now ? { ...w, used: null, resetsAt: null, renewed: true } : w));
  const first = basic.map((n) => v.find((w) => w.name === n) || { name: n, used: null, resetsAt: null });
  // With the week spent, the 5 hours cannot be used either, whatever their number says: spent until the week returns.
  const spent = (w) => !!w && w.used >= 99.5, week = first.find((w) => w.name === 'Week'), i = first.findIndex((w) => w.name === '5 hours');
  if (i >= 0 && spent(week)) first[i] = { name: '5 hours', used: 100, resetsAt: week.resetsAt && spent(v.find((w) => w.name === '5 hours')) ? Math.max(week.resetsAt, first[i].resetsAt || 0) : week.resetsAt };
  return [...first, ...v.filter((w) => !basic.includes(w.name))];
}

// When a chat of this AI last did something: each event of the hooks touches the folder of its chat.
function lastActivity(id) {
  let last = 0;
  for (const d of list(path.join(SESSIONS, id))) {
    const dir = path.join(SESSIONS, id, d);
    let ts = 0; try { ts = fs.statSync(dir).mtimeMs; } catch { continue; }
    if (ts > last && path.basename(String((readJson(path.join(dir, 'origin.json')) || {}).folder)) !== path.basename(FOLDER)) last = ts;
  }
  return last;
}

function create(source, locate = find, start = run) {
  let data = null, history = null, tried = 0, running = false, stopped = false, failures = 0, loaded = false, visited = 0, back = false;
  function ask(cmd) {
    running = true; tried = Date.now(); back = false;
    const finish = (text, slow) => {
      running = false;
      const r = source.read(text);
      failures = r.state === 'ok' ? 0 : failures + 1;
      if (r.cost) { stopped = true; console.error(`Usage of ${source.provider}: the check spent tokens, so it stopped`); }
      if (r.state === 'ok') {
        data = { state: 'ok', windows: r.windows, ts: Date.now() };
        try { writeJson(USAGE, { ...(readJson(USAGE) || {}), [source.id]: data }); } catch { /* the panel goes on */ }
        // The pace needs the earlier answers: as they came, before visible() changes anything.
        history = record(history, r.windows, data.ts);
        try { writeJson(HISTORY, { ...(readJson(HISTORY) || {}), [source.id]: history }); } catch { /* the panel goes on */ }
      } else if (r.state === 'login' || !data || data.state !== 'ok') data = { state: r.state, reason: r.cost ? 'cost' : slow ? 'slow' : 'answer' };
      // If it only failed this time, the last good data stays with its time, and the page says how old it is.
    };
    try { start(cmd, source, finish); } catch { finish('', false); }
  }
  // Called on each visit: it asks only while someone looks at the panel, and at most every 5 minutes.
  // With `active`, every minute while its chats are being used, and also when the person comes back to the panel.
  return (now) => {
    if (now - visited > AWAY) back = true;
    visited = now;
    const cmd = locate(source.program);
    if (!cmd) return [];
    if (!loaded) {
      loaded = true;
      const d = (readJson(USAGE) || {})[source.id];
      if (d && d.state === 'ok' && d.ts <= now && Array.isArray(d.windows)) { data = d; tried = d.ts; }
      history = (readJson(HISTORY) || {})[source.id] || null;
    }
    if (!running && !stopped && now - tried > (RETRY[failures - 1] || (source.active && now - tried > SOON && (back || source.active() + SETTLE > tried) ? SOON : EVERY))) ask(cmd);
    if (!data) return [];
    if (!data.windows) return [{ provider: source.provider, ...data }];
    const groups = [...new Set(data.windows.map((w) => w.group).filter(Boolean))];
    return [undefined, ...groups].map((group) => ({ provider: source.provider, ...data, ...(group ? { group } : {}),
      windows: visible(data.windows.filter((w) => w.group === group).map(({ group: _, ...w }) => w), source.basic, now).map((w) => {
        const p = pace((history || {})[keyOf({ ...w, group })], w, now);
        return p ? { ...w, pace: p } : w;
      }) }));
  };
}
const readers = SOURCES.map((s) => ({ id: s.id, read: create(s) }));

// The demo has nobody's limits: these are invented, like its chats.
function invented(now) {
  const hour = 3600e3, lasts = { lasts: true }, out = (h) => ({ out: STARTED + h * hour });
  const one = (provider, [hours, a], [week, b], group) => ({ provider, ...(group ? { group } : {}), state: 'ok', ts: now, windows: [{ name: '5 hours', used: hours, resetsAt: STARTED + 2 * hour, ...(a ? { pace: a } : {}) }, { name: 'Week', used: week, resetsAt: STARTED + 75 * hour, ...(b ? { pace: b } : {}) }] });
  return [one('Claude', [34, lasts], [72, out(43)]), one('ChatGPT', [12, lasts], [41, lasts]), one('Gemini', [88, out(0.7)], [63, lasts]), one('Gemini', [100], [48, lasts], OTHERS)];
}
const STARTED = Date.now();

// Only for the AIs the person connected with the installer, and never if they turned it off.
function usage(now = Date.now()) {
  if (process.env.PANEL_USAGE === 'demo') return invented(now);
  const { connected, usage: on } = load();
  if (process.env.PANEL_USAGE === '0' || on === false || !Array.isArray(connected)) return [];
  return readers.filter((r) => connected.includes(r.id)).flatMap((r) => r.read(now));
}
module.exports = { usage, parseClaude, parseAntigravity, parseCodex, create, visible, run, lastActivity, CODEX_START, FOLDER, SOURCES };
