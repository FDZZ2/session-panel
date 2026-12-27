'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.PANEL_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-'));
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../src/usage.js');
test.after(() => fs.rmSync(process.env.PANEL_DATA, { recursive: true, force: true }));

const claude = (limits, result = {}) => [{ usage_report: { rate_limits: { limits } } }, { type: 'result', total_cost_usd: 0, usage: { input_tokens: 0 }, ...result }].map((x) => JSON.stringify(x)).join('\n');
const LIMITS = [{ kind: 'session', percent: 12, resets_at: '2030-01-01T00:00:00Z' }, { kind: 'weekly_all', percent: 40, resets_at: '2030-01-05T00:00:00Z' }];

test('Claude Code', () => {
  assert.deepEqual(U.parseClaude(claude(LIMITS)).windows.map((w) => [w.name, w.used]), [['5 hours', 12], ['Week', 40]]);
  assert.equal(U.parseClaude(claude([], { api_error: 'no_credential' })).state, 'login');
  assert.equal(U.parseClaude('garbage').state, 'none');
  assert.equal(U.parseClaude(claude(LIMITS, { total_cost_usd: 0.01 })).cost, true);
});
test('Antigravity says what is left; the panel shows what was used', () => {
  const o = { command: { data: { groups: [{ buckets: [{ id: 'gemini-5h', remaining_fraction: 0.75, reset_time: '2030-01-01T00:00:00Z' }] }] } } };
  assert.deepEqual(U.parseAntigravity(JSON.stringify(o)).windows.map((w) => [w.name, w.used]), [['5 hours', 25]]);
  assert.equal(U.parseAntigravity('You are not signed in').state, 'login');
});
test('Antigravity: the limit of its Claude and GPT models goes apart, and only if it exists', () => {
  const now = Date.now(), at = (h) => new Date(now + h * 3600e3).toISOString(), b = (id, left, h) => ({ id, remaining_fraction: left, reset_time: at(h) });
  const text = (...groups) => JSON.stringify({ command: { data: { groups: groups.map((buckets) => ({ buckets })) } } }), gemini = [b('gemini-weekly', 0.4, 50), b('gemini-5h', 0.9, 2)], others = [b('3p-weekly', 0.94, 60), b('3p-5h', 0.88, 1)];
  const read = (answer, id) => { const r = U.create({ ...U.SOURCES[2], id }, () => ({ file: 'x', args: [] }), (_c, _s, done) => done(answer, false)); r(now); return r; };
  const r = read(text(gemini, others), 'g1'), see = (list) => list.map((p) => [p.provider, p.group, p.windows.map((w) => [w.name, w.used, w.group])]);
  assert.deepEqual(see(r(now)), [['Gemini', undefined, [['5 hours', 10, undefined], ['Week', 60, undefined]]], ['Gemini', 'Claude and GPT', [['5 hours', 12, undefined], ['Week', 6, undefined]]]]);
  const later = r(now + 90 * 60e3)[1].windows[0];
  assert.deepEqual([later.used, later.renewed], [null, true]);
  assert.equal(read(text(gemini), 'g2')(now).length, 1);
});
test('Antigravity: a spent limit shows as spent, whichever way it is told', () => {
  const at = (h) => new Date(Date.now() + h * 3600e3).toISOString(), week = at(50), see = (...buckets) => {
    const r = U.parseAntigravity(JSON.stringify({ command: { data: { groups: [{ buckets }] } } }));
    return (r.windows || []).map((w) => [w.name, w.group, w.used, w.resetsAt]);
  };
  const O = 'Claude and GPT', soon = at(2);
  assert.deepEqual(see({ id: '3p-weekly', remaining_fraction: 0.7, reset_time: week }, { id: '3p-5h', remaining_fraction: 0, reset_time: soon }), [['5 hours', O, 100, Date.parse(soon)], ['Week', O, 30, Date.parse(week)]]);
  assert.deepEqual(see({ id: '3p-weekly', remaining_fraction: 0.7, reset_time: week }, { id: '3p-5h', reset_time: soon })[0], ['5 hours', O, 100, Date.parse(soon)], 'without the number');
  // The week is over: the 5 hours keep an old number and are disabled. That number is not used (visible() says the rest).
  assert.deepEqual(see({ id: '3p-weekly', remaining_fraction: 0, reset_time: week }, { id: '3p-5h', remaining_fraction: 0.99, disabled: true }), [['Week', O, 100, Date.parse(week)]]);
  // Nothing says why: no number is invented.
  assert.deepEqual(see({ id: '3p-weekly', remaining_fraction: 0.7, reset_time: week }, { id: '3p-5h', remaining_fraction: 0.99, disabled: true }), [['Week', O, 30, Date.parse(week)]]);
  for (const b of [{}, { remaining_fraction: null, reset_time: soon }, { reset_time: at(-1) }, { remaining_amount: '5', reset_time: soon }]) assert.deepEqual(see({ id: '3p-5h', ...b }), []);
});
test('with the week spent, the 5 hours of that same group show as spent too, until the week returns', () => {
  const now = Date.now(), h = 3600e3, W = (used, at) => ({ name: 'Week', used, resetsAt: at }), F = (used, at) => ({ name: '5 hours', used, resetsAt: at }), basic = ['5 hours', 'Week'];
  const five = (...windows) => { const w = U.visible(windows, basic, now)[0]; return [w.name, w.used, w.resetsAt]; };
  assert.deepEqual(five(F(3, now + h), W(100, now + 50 * h)), ['5 hours', 100, now + 50 * h]);
  assert.deepEqual(five(W(100, now + 50 * h)), ['5 hours', 100, now + 50 * h], 'also without a number of its own');
  assert.deepEqual(five(F(100, now + 3 * h), W(100, now + h)), ['5 hours', 100, now + 3 * h], 'both spent: until the last one returns');
  assert.deepEqual(five(F(3, now + h), W(99, now + 50 * h)), ['5 hours', 3, now + h]);
  assert.deepEqual(five(F(3, now + h), W(100, now - 1)), ['5 hours', 3, now + h], 'the week already returned');
  assert.deepEqual(five(F(3, now + h), W(20, now + 50 * h), { name: 'Week · Opus', used: 100, resetsAt: now + 50 * h }), ['5 hours', 3, now + h], 'the week of one model does not stop the others');
  // From the answers of the programs. Each group of Antigravity goes on its own.
  const at = (n) => new Date(now + n * h).toISOString(), b = (id, left, n, more) => ({ id, remaining_fraction: left, ...(n ? { reset_time: at(n) } : {}), ...more });
  const read = (source, id, answer) => { const x = U.create({ ...source, id, active: null }, () => ({ file: 'x', args: [] }), (_c, _s, done) => done(answer, false)); x(now); return x(now).map((p) => p.windows.map((w) => w.used)); };
  const agy = (...buckets) => JSON.stringify({ command: { data: { groups: [{ buckets }] } } });
  assert.deepEqual(read(U.SOURCES[2], 'w1', agy(b('gemini-weekly', 0.5, 50), b('gemini-5h', 0.9, 2), b('3p-weekly', 0, 60), b('3p-5h', 0.99, 0, { disabled: true }))), [[10, 50], [100, 100]]);
  assert.deepEqual(read(U.SOURCES[2], 'w2', agy(b('gemini-weekly', 0, 50), b('gemini-5h', 0.9, 2), b('3p-weekly', 0.4, 60), b('3p-5h', 0.8, 2))), [[100, 100], [20, 60]]);
  assert.deepEqual(read(U.SOURCES[0], 'w3', claude([{ kind: 'session', percent: 12, resets_at: at(2) }, { kind: 'weekly_all', percent: 100, resets_at: at(50) }])), [[100, 100]]);
});
test('Codex, with the shape it publishes', () => {
  const o = { id: 1, result: { rateLimits: { primary: { usedPercent: 30, windowDurationMins: 300, resetsAt: 1893456000 }, secondary: { usedPercent: 5, windowDurationMins: 10080, resetsAt: null } } } };
  const r = U.parseCodex(`${JSON.stringify({ id: 0, result: {} })}\n${JSON.stringify(o)}\n`);
  assert.deepEqual(r.windows, [{ name: '5 hours', used: 30, resetsAt: 1893456000000 }, { name: 'Week', used: 5, resetsAt: null }]);
  assert.equal(U.parseCodex(JSON.stringify({ id: 1, error: { message: 'login required' } })).state, 'login');
});
test('it asks at most every 5 minutes, and stops for good if asking costs', () => {
  let calls = 0, answer = claude(LIMITS);
  const read = U.create({ ...U.SOURCES[0], id: 'test' }, () => ({ file: 'x', args: [] }), (_c, _s, done) => { calls++; done(answer, false); });
  const now = Date.now();
  assert.equal(read(now)[0].windows[0].used, 12);
  read(now + 60e3); read(now + 290e3); assert.equal(calls, 1);
  answer = claude(LIMITS, { total_cost_usd: 1 });
  read(now + 5.1 * 60e3); read(now + 60 * 60e3); assert.equal(calls, 2);
  assert.deepEqual(U.create(U.SOURCES[0], () => null)(now), [], 'no program, no bar');
});
test('with news of its chats it asks after a minute, not after 5, and until the last use is counted', () => {
  let calls = 0, used = 0;
  const now = Date.now(), read = U.create({ ...U.SOURCES[0], id: 'active', active: () => used }, () => ({ file: 'x', args: [] }), (_c, _s, done) => { calls++; done(claude(LIMITS), false); });
  const look = (from, to) => { for (let t = from; t <= to; t += 5) read(now + t * 1000); return calls; }; // the page, open all the time
  assert.equal(look(0, 290), 1, 'nobody uses it: it waits');
  used = now + 200e3;
  assert.equal(look(292, 292), 2);
});
test('coming back to the panel asks again, but not more than once a minute', () => {
  const make = (id, extra) => { const o = { calls: 0 }; o.read = U.create({ ...U.SOURCES[0], id, ...extra }, () => ({ file: 'x', args: [] }), (_c, _s, done) => { o.calls++; done(claude(LIMITS), false); }); return o; };
  const now = Date.now(), a = make('back', { active: () => 0 }), b = make('slow', {});
  for (const x of [a, b]) for (const s of [0, 5, 40]) x.read(now + s * 1000);
  assert.deepEqual([a.calls, b.calls], [1, 1], 'the answer is still new');
  for (const x of [a, b]) x.read(now + 65e3);
  assert.deepEqual([a.calls, b.calls], [2, 1], 'the other AIs keep their 5 minutes');
});
test('the last activity comes from the folders of the chats, and the check itself does not count', () => {
  const { SESSIONS } = require('../src/paths.js'), dir = (id, folder, s) => {
    const d = path.join(SESSIONS, 'antigravity', id); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'origin.json'), JSON.stringify({ ts: 1, folder })); fs.utimesSync(d, s, s);
  };
  assert.equal(U.lastActivity('antigravity'), 0);
  dir('chat-one', '/work/recipes', 1000); dir('chat-two', '/work/garden', 2000); dir('the-check', U.FOLDER, 3000);
  assert.equal(U.lastActivity('antigravity'), 2000e3);
  fs.rmSync(SESSIONS, { recursive: true, force: true });
});
test('nothing is asked for an AI that the person did not connect', () => assert.deepEqual(U.usage(), []));
test('the demo shows invented limits of the three AIs, without asking any program', () => {
  const { USAGE } = require('../src/paths.js'); // an earlier test leaves this file: it must not change
  const saved = fs.readFileSync(USAGE, 'utf8');
  process.env.PANEL_USAGE = 'demo';
  const list = U.usage(); delete process.env.PANEL_USAGE;
  assert.deepEqual(list.map((u) => u.provider), ['Claude', 'ChatGPT', 'Gemini', 'Gemini']);
  for (const u of list) for (const w of u.windows) assert.ok(w.used <= 100 && w.resetsAt > Date.now());
  assert.equal(fs.readFileSync(USAGE, 'utf8'), saved);
});
