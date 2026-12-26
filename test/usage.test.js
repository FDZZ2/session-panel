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
test('Codex, with the shape it publishes', () => {
  const o = { id: 1, result: { rateLimits: { primary: { usedPercent: 30, windowDurationMins: 300, resetsAt: 1893456000 }, secondary: { usedPercent: 5, windowDurationMins: 10080, resetsAt: null } } } };
  const r = U.parseCodex(`${JSON.stringify({ id: 0, result: {} })}\n${JSON.stringify(o)}\n`);
  assert.deepEqual(r.windows, [{ name: '5 hours', used: 30, resetsAt: 1893456000000 }, { name: 'Week', used: 5, resetsAt: null }]);
  assert.equal(U.parseCodex(JSON.stringify({ id: 1, error: { message: 'login required' } })).state, 'login');
});
test('it asks at most every 10 minutes, and stops for good if asking costs', () => {
  let calls = 0, answer = claude(LIMITS);
  const read = U.create({ ...U.SOURCES[0], id: 'test' }, () => ({ file: 'x', args: [] }), (_c, _s, done) => { calls++; done(answer, false); });
  const now = Date.now();
  assert.equal(read(now)[0].windows[0].used, 12);
  read(now + 60e3); assert.equal(calls, 1);
  answer = claude(LIMITS, { total_cost_usd: 1 });
  read(now + 11 * 60e3); read(now + 60 * 60e3); assert.equal(calls, 2);
  assert.deepEqual(U.create(U.SOURCES[0], () => null)(now), [], 'no program, no bar');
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
