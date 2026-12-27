'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { compute, HIDE, NO_SIGNAL, RESTS } = require('../src/state.js');
const { modelName, modelOf } = require('../src/models.js');
const { sanitize } = require('../src/sanitize.js');

const NOW = 1e12, at = (s, extra = {}) => ({ ts: NOW - s * 1000, ...extra });
const state = (ev, record = null, open = null) => { const r = compute(ev, record, open, NOW); return r && r.state; };

test('working, waiting, done and idle', () => {
  assert.equal(state({ turn: at(5) }), 'working');
  assert.equal(state({ turn: at(9), step: at(5, { step: 'Reading files' }) }), 'working');
  assert.equal(state({ turn: at(9), step: at(5), permission: at(4, { step: 'x' }) }), 'waiting');
  assert.equal(state({ turn: at(9), step: at(5), permission: at(4), batch: at(2) }), 'working');
  assert.equal(state({ turn: at(9), step: at(5, { waits: true }) }), 'waiting');
  assert.equal(state({ turn: at(9), end: at(1) }), 'done');
  assert.equal(state({ turn: at(9), end: at(1, { question: true }) }), 'waiting');
  assert.equal(state({ turn: at(9), error: at(1, { limit: true }) }), 'waiting');
  assert.equal(state({ turn: at(9), interrupted: at(1) }), 'idle');
  assert.equal(state({ start: at(1) }), 'idle');
  assert.equal(state({}), null);
});
test('an answered question stops waiting', () => {
  const end = at(9, { question: true });
  assert.equal(state({ turn: at(20), end, seen: { ts: end.ts } }), 'done');
  assert.equal(state({ turn: at(3), end }), 'working');
});
test('"Got it" also ends the wait of an error or a limit, until something new happens', () => {
  const see = (ev) => { const r = compute(ev, null, null, NOW); return [r.state, r.step, !!r.error, !!r.limit]; };
  for (const [limit, step, after] of [[false, 'Stopped by an error', 'Stopped by an error'], [true, 'Reached the usage limit', 'Stopped at the usage limit']]) {
    const error = at(9, { limit });
    assert.deepEqual(see({ turn: at(20), error }), ['waiting', step, !limit, limit]);
    assert.deepEqual(see({ turn: at(20), error, seen: { ts: error.ts } }), ['idle', after, false, false]);
    assert.deepEqual(see({ turn: at(20), error, seen: { ts: error.ts - 1 } })[0], 'waiting', 'it was for an earlier one');
    assert.equal(state({ turn: at(3), error, seen: { ts: error.ts } }), 'working');
  }
});
test('an error that the AI tries again by itself only counts if nothing better follows', () => {
  const error = (s) => at(s, { limit: false, retries: true }), step = (ev) => { const r = compute(ev, null, null, NOW); return [r.state, r.step]; };
  assert.equal(state({ turn: at(200), error: error(9) }), 'working');
  assert.deepEqual(step({ turn: at(200), error: error(125) }), ['waiting', 'Stopped by an error']);
  assert.deepEqual(step({ turn: at(200), error: error(9), exit: at(8) }), ['waiting', 'Stopped by an error'], 'the program closed: it will not try again');
  assert.equal(state({ turn: at(300), error: error(200), recovered: at(190) }), 'working');
  assert.equal(state({ turn: at(300), error: error(200), recovered: at(190), end: at(189) }), 'done');
  assert.equal(state({ turn: at(300), end: at(190), recovered: at(189.9) }), 'done', 'the notices of the end may arrive in another order');
  assert.deepEqual(step({ turn: at(9), error: at(1, { limit: true }) }), ['waiting', 'Reached the usage limit'], 'a limit is not tried again');
});
test('old news is not believed', () => {
  assert.equal(state({ turn: at(NO_SIGNAL / 1000 + 5) }), 'idle');
  assert.equal(state({ turn: at(RESTS / 1000 + 9), end: at(RESTS / 1000 + 5) }), 'idle');
  assert.equal(state({ turn: at(HIDE / 1000 + 9), end: at(HIDE / 1000 + 5) }), null);
  assert.equal(state({ turn: at(5) }, null, false), 'idle');
});
test('the local record of Claude Code fills the gaps', () => {
  assert.equal(state({}, { state: 'busy', ts: NOW - 5000 }, true), 'working');
  assert.equal(state({ turn: at(60) }, { state: 'idle', ts: NOW - 5000 }, true), 'done');
});
test('the plan gives the current and the next step', () => {
  const r = compute({ turn: at(9), step: at(2, { step: 'Editing files' }), plan: at(5, { steps: [{ t: 'A', s: 'completed' }, { t: 'B', s: 'in_progress' }, { t: 'C', s: 'pending' }] }) }, null, null, NOW);
  assert.deepEqual([r.step, r.detail, r.next, r.plan], ['B', 'Editing files', 'C', { done: 1, total: 3 }]);
});
test('model names, without guessing', () => {
  assert.equal(modelName('claude-opus-5-6'), 'Opus 5.6');
  assert.equal(modelName('claude-haiku-5-5-20260101'), 'Haiku 5.5');
  assert.equal(modelName('gpt-5-codex'), 'GPT-5 Codex');
  assert.equal(modelName('gemini-4-neon-high'), 'Gemini 4 Neon · high');
  assert.equal(modelName('something-else'), null);
  assert.equal(modelOf({ a: { ts: 1, model: 'claude-opus-5-6', effort: 'high' }, b: { ts: 2, model: 'claude-opus-5-6' } }), 'Opus 5.6 · high');
});
test('sanitize hides private data', () => {
  assert.equal(sanitize('Mail a@b.com about $1,200 and 1234567'), 'Mail … about $… and …');
  assert.equal(sanitize('key sk1234567890abcdefghijklmnop end'), 'key … end');
  assert.equal(sanitize('Fix page 12'), 'Fix page 12');
  assert.equal(sanitize('x'.repeat(200), 20).length, 20);
});

test('a chat called by another AI leaves 30 minutes after becoming free, and never before', () => {
  const { leaves } = require('../src/state.js'), M = 60e3, now = 1e12, at = (state, min, step = '') => leaves({ state, step, ts: now - min * M }, now);
  assert.deepEqual([at('done', 29), at('done', 30), at('idle', 29), at('idle', 31)], [false, true, false, true]);
  assert.deepEqual([at('working', 600), at('waiting', 600)], [false, false], 'only the free ones');
  assert.deepEqual([at('idle', 31, 'No news for a while'), at('idle', 60, 'No news for a while')], [false, true]);
});

test('an ordinary chat stays for 7 days, but after 12 hours it stops asking for attention', () => {
  const day = 864e5, now = 1e12, ev = (ms, more = {}) => ({ turn: { ts: now - ms - 5000 }, end: { ts: now - ms, ...more } });
  for (const open of [null, false]) {
    assert.equal(compute(ev(6.9 * day), null, open, now).state, 'idle');
    assert.equal(compute(ev(7.1 * day), null, open, now), null);
    const asks = (ms) => compute(ev(ms, { question: true }), null, open, now);
    assert.equal(asks(11 * 3600e3).state, 'waiting');
    assert.deepEqual([asks(13 * 3600e3).state, asks(13 * 3600e3).step, asks(13 * 3600e3).question], ['idle', 'Left you a question', undefined]);
  }
  assert.equal(compute(ev(2 * day, { question: true }), null, true, now).state, 'waiting', 'one that is open still waits');
});
