'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.PANEL_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-'));
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/pace.js'), H = require('../src/halfdone.js'), U = require('../src/usage.js');
const { HISTORY } = require('../src/paths.js');
const { compute } = require('../src/state.js');
test.after(() => fs.rmSync(process.env.PANEL_DATA, { recursive: true, force: true }));

const T = 1.8e12, min = 60e3, h = 60 * min, day = 24 * h;
// readings: [minutes or hours after T, used]. Returns what the last one says.
function follow(name, resetsAt, unit, ...readings) {
  let r = {}, w = null, ts = 0;
  for (const [t, used] of readings) { ts = T + t * unit; w = { name, used, resetsAt }; r = P.record(r, [w], ts); }
  return { h: r[name], at: (later = 0) => P.pace(r[name], w, ts + later) };
}
const about = (p, ts, off = min) => assert.ok(p && Math.abs(p.out - ts) <= off, JSON.stringify([p, ts]));

test('the length comes from the name, and an unknown name has no pace', () => {
  assert.deepEqual(['5 hours', 'Week', 'Week · Opus', '3 days', '90 min', 'Month'].map(P.lengthOf), [5 * h, 7 * day, 7 * day, 3 * day, 90 * min, null]);
  assert.deepEqual(P.record({}, [{ name: 'Month', used: 5, resetsAt: T + day }, { name: 'Week', used: 5, resetsAt: null }, { name: '5 hours', used: 5, resetsAt: T - 1 }], T), {}, 'nor one without the time of its reset');
});
test('with one reading it counts from the beginning of the period', () => {
  about(follow('5 hours', T + 3 * h, min, [0, 50]).at(), T + 2 * h); // 50 in 2 hours
  assert.deepEqual(follow('5 hours', T + 3 * h, min, [0, 30]).at(), { lasts: true });
  about(follow('Week', T + 3 * day, h, [0, 80]).at(), T + day); // 80 in 4 days
});
test('too soon to tell: 20 minutes of a short limit, a whole day of a long one', () => {
  assert.deepEqual(follow('5 hours', T + 5 * h - 10 * min, min, [0, 9]).at(), { soon: true });
  assert.deepEqual(follow('Week', T + 7 * day - 20 * h, h, [0, 30]).at(), { soon: true });
  assert.equal(follow('Week', T + 7 * day - 20 * h, h, [0, 0]).at(), null, 'nothing used: nothing to say');
});
test('with readings, only the last hour or the last day counts', () => {
  const steps = (n, every, used) => Array.from({ length: n }, (_, i) => [i * every, used(i)]);
  // Quiet for 2 hours and then 50 % in the last hour.
  about(follow('5 hours', T + 5 * h, min, ...steps(37, 5, (i) => (i < 24 ? 10 : 10 + (i - 24) * (50 / 12)))).at(), T + 180 * min + 40 / 50 * h, 5 * min);
  // It used a lot, but it stopped more than an hour ago.
  assert.deepEqual(follow('5 hours', T + 5 * h, min, ...steps(37, 5, (i) => Math.min(80, i * 8))).at(), { lasts: true });
  // The week: 60 % the first two days, and then 5 % a day.
  assert.deepEqual(follow('Week', T + 7 * day, h, ...steps(97, 1, (i) => (i < 48 ? i * 1.25 : 60 + (i - 48) * 5 / 24))).at(), { lasts: true });
});
test('a gap without looking counts from the last reading before it', () => {
  about(follow('5 hours', T + 5 * h, min, [0, 0], [30, 10], [150, 60]).at(), T + 150 * min + 96 * min); // 50 in 2 hours
});
test('a new period, or a limit that somebody gave back, starts again', () => {
  let r = P.record({}, [{ name: '5 hours', used: 90, resetsAt: T + h }], T);
  r = P.record(r, [{ name: '5 hours', used: 4, resetsAt: T + 7 * h }], T + 2 * h);
  assert.deepEqual(r['5 hours'], { resetsAt: T + 7 * h, points: [[T + 2 * h, 4]] });
  const back = follow('Week', T + 4 * day, h, [0, 90], [1, 0], [2, 1]);
  assert.equal(back.h.cut, true);
  assert.deepEqual(back.at(), { soon: true }, 'the 90 of before does not count');
  assert.deepEqual(follow('5 hours', T + 3 * h, min, [0, 30], [5, 30]).h.points.length, 2, 'the same number is not a new period');
});
test('what is kept is short', () => {
  const week = follow('Week', T + 7 * day, min, ...Array.from({ length: 2000 }, (_, i) => [i * 5, i / 25])).h.points, hours = follow('5 hours', T + 5 * h, min, ...Array.from({ length: 290 }, (_, i) => [i, i / 4])).h.points;
  assert.ok(week.length <= 50 && week.length > 40, week.length);
  assert.ok(hours.length <= 20 && hours.length > 10, hours.length);
});
test('nothing is said of an old reading, a spent limit or another period', () => {
  const x = follow('5 hours', T + 4 * h, min, [0, 50]);
  assert.ok(x.at(59 * min).out); assert.equal(x.at(61 * min), null);
  assert.equal(follow('5 hours', T + 3 * h, min, [0, 100]).at(), null);
  assert.equal(P.pace(x.h, { name: '5 hours', used: 50, resetsAt: T + 9 * h }, T), null);
  assert.equal(P.pace(null, { name: '5 hours', used: 50, resetsAt: T + 9 * h }, T), null);
});

const claude = (...limits) => [{ usage_report: { rate_limits: { limits: limits.map(([kind, percent, at]) => ({ kind, percent, resets_at: new Date(at).toISOString() })) } } }, { type: 'result', total_cost_usd: 0, usage: {} }].map((x) => JSON.stringify(x)).join('\n');
test('the pace goes with each limit, and the readings outlive a restart', () => {
  const now = Date.now(), reader = (answer, id = 'p1') => U.create({ ...U.SOURCES[0], id }, () => ({ file: 'x', args: [] }), (_c, _s, done) => done(answer, false));
  const a = reader(claude(['session', 50, now + 3 * h], ['weekly_all', 40, now + 3 * day])); a(now);
  const [five, week] = a(now)[0].windows;
  about(five.pace, now + 2 * h); assert.deepEqual(week.pace, { lasts: true });
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(HISTORY, 'utf8')).p1), ['5 hours', 'Week']);
  about(reader('')(now + 1000)[0].windows[0].pace, now + 2 * h); // another panel, that has not asked yet
  assert.equal(a(now + 3.5 * h)[0].windows[0].pace, undefined, 'the period ended');
  const b = reader(claude(['session', 50, now + 3 * h], ['weekly_all', 100, now + 3 * day]), 'p2'); b(now);
  assert.deepEqual(b(now)[0].windows.map((w) => [w.used, w.pace]), [[100, undefined], [100, undefined]], 'the week is spent');
});
test('Antigravity: the limits with the same name do not mix', () => {
  const now = Date.now(), b = (id, left, hours) => ({ id, remaining_fraction: left, reset_time: new Date(now + hours * h).toISOString() });
  const text = JSON.stringify({ command: { data: { groups: [{ buckets: [b('gemini-5h', 0.5, 3), b('gemini-weekly', 0.9, 72), b('3p-5h', 0.9, 3), b('3p-weekly', 0.1, 72)] }] } } });
  const r = U.create({ ...U.SOURCES[2], id: 'p3', active: null }, () => ({ file: 'x', args: [] }), (_c, _s, done) => done(text, false)); r(now);
  assert.deepEqual(r(now).map((p) => p.windows.map((w) => (w.pace.out ? 'out' : 'lasts'))), [['out', 'lasts'], ['lasts', 'out']]);
});

test('a chat that a limit stopped stays half done until it goes on or the person drops it', () => {
  const at = (s, more) => ({ ts: T - s * 1000, ...more }), see = (ev) => { const r = compute(ev, null, null, T); return [r.state, !!r.half]; }, error = at(60, { limit: true }), turn = at(90);
  assert.deepEqual(see({ turn, error }), ['waiting', true]);
  assert.deepEqual(see({ turn, error, exit: at(30) }), ['waiting', true], 'also closed');
  assert.deepEqual(see({ turn, error, seen: { ts: error.ts } }), ['idle', true]);
  assert.deepEqual(see({ turn, error, seen: { ts: error.ts, dropped: true } }), ['idle', false]);
  assert.deepEqual(see({ turn: at(13 * 3600 + 9), error: at(13 * 3600, { limit: true }) }), ['idle', true], 'it rests after 12 hours');
  assert.deepEqual(see({ turn: at(5), error }), ['working', false]);
  assert.deepEqual(see({ turn: at(50), error, end: at(9) }), ['done', false]);
  assert.deepEqual(see({ turn, error: at(60, { limit: false }) }), ['waiting', false], 'another error is not a limit');
});
test('when a half done chat can go on', () => {
  const w = (name, used, hours) => ({ name, used, resetsAt: T + hours * h }), plan = (provider, ts, windows, group) => ({ provider, state: 'ok', ts, windows, ...(group ? { group } : {}) });
  const card = { ts: T - h, model: 'Opus 5.6 · high' }, see = (usage, source = 'claude', c = card) => H.when(c, source, usage, T);
  assert.deepEqual(see([plan('Claude', T, [w('5 hours', 100, 2), w('Week', 50, 90)])]), { until: T + 2 * h });
  assert.deepEqual(see([plan('Claude', T, [w('5 hours', 100, 2), w('Week', 100, 90)])]), { until: T + 90 * h }, 'the last one');
  assert.deepEqual(see([plan('Claude', T, [w('5 hours', 3, 2), w('Week', 50, 90)])]), { back: true });
  assert.deepEqual(see([plan('Claude', T - 2 * h, [w('5 hours', 97, 2), w('Week', 50, 90)])]), {}, 'an answer from before it stopped');
  assert.deepEqual(see([plan('Claude', T - 1.5 * h, [w('5 hours', 3, 2)])], 'claude', { ...card, ts: T - 3 * h }), {}, 'an old answer');
  assert.deepEqual(see([]), {}); assert.deepEqual(see([{ provider: 'Claude', state: 'login' }]), {}); assert.deepEqual(see([plan('Claude', T, [])], 'gemini'), {});
  const opus = [plan('Claude', T, [w('5 hours', 3, 2), w('Week', 50, 90), w('Week · Opus', 100, 90)])];
  assert.deepEqual(see(opus), { until: T + 90 * h });
  assert.deepEqual(see(opus, 'claude', { ...card, model: 'Sonnet 5.6' }), { back: true });
  assert.deepEqual(see(opus, 'claude', { ts: card.ts }), {}, 'the model is not known');
  const agy = [plan('Gemini', T, [w('5 hours', 3, 2)]), plan('Gemini', T, [w('5 hours', 100, 4)], 'Claude and GPT')];
  assert.deepEqual(see(agy, 'antigravity', { ...card, model: 'Gemini 4 Neon · high' }), { back: true });
  assert.deepEqual(see(agy, 'antigravity', { ...card, model: 'Sonnet 5.6' }), { until: T + 4 * h });
  assert.deepEqual(see(agy, 'antigravity', { ts: card.ts }), {});
});
