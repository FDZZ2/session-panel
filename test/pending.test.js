'use strict';
// What is left to do in an AI after an update. Throwaway folders, and a pretend Codex.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-'));
Object.assign(process.env, { PANEL_DATA: path.join(dir, 'data'), PANEL_HOME: dir, PANEL_CLAUDE_HOME: path.join(dir, 'claude'), PANEL_CODEX_HOME: path.join(dir, 'codex'), PANEL_GEMINI_HOME: path.join(dir, 'gemini') });
const { create, outdated, untrusted } = require('../src/setup/pending.js');
const { CHANGES, lacks, NAME } = require('../src/setup/hooks.js');
const { FILES, IDS } = require('../src/setup/install.js');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const copy = (o) => JSON.parse(JSON.stringify(o));
const put = (id, o) => { fs.mkdirSync(path.dirname(FILES[id]()), { recursive: true }); fs.writeFileSync(FILES[id](), typeof o === 'string' ? o : JSON.stringify(o)); };
const answer = (...status) => `${JSON.stringify({ id: 0, result: {} })}\n${JSON.stringify({ id: 1, result: { data: [{ cwd: '/x', hooks: status.map(([command, trustStatus, enabled = true]) => ({ command, trustStatus, enabled })) }] } })}\n`;
const OURS = 'node /x/panel/hooks/event.js codex';

test('settings made by this version lack nothing; without a hook, or with an older form, they do', () => {
  for (const id of IDS) {
    const good = copy(CHANGES[id].add({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'my-own-hook' }] }] } })), events = (o) => (id === 'antigravity' ? o[NAME] : o.hooks);
    assert.deepEqual(lacks(id, good), [], id);
    const moved = copy(good), walk = (o) => { for (const [k, v] of Object.entries(o)) if (k === 'command' && v !== 'my-own-hook' && id !== 'claude') o[k] = `/other/node "/old place/hooks/event.js" ${id}`; else if (v && typeof v === 'object') walk(v); };
    walk(moved); assert.deepEqual(lacks(id, moved), [], `${id}: another folder is not a missing hook`);
    const less = copy(good), first = Object.keys(events(CHANGES[id].add({})))[0]; delete events(less)[first]; assert.deepEqual(lacks(id, less), [first], id);
    const old = copy(good), h = events(old)[first].at(-1); (h.hooks ? h.hooks.at(-1) : h).timeout = 99; assert.deepEqual(lacks(id, old), [first], id);
    assert.ok(lacks(id, {}).length > 3, id);
  }
});
test('a file that cannot be understood says nothing', () => {
  put('claude', '{ // comment'); assert.equal(outdated('claude'), false);
  put('claude', '\uFEFF{}'); assert.equal(outdated('claude'), true);
  put('claude', CHANGES.claude.add({})); assert.equal(outdated('claude'), false);
  assert.equal(outdated('gemini'), true, 'the file is gone');
});
test('Codex says which hooks of the panel wait for the person', () => {
  assert.equal(untrusted(answer([OURS, 'trusted'], ['someone-else', 'untrusted'])), false);
  assert.equal(untrusted(answer([OURS, 'trusted'], [OURS, 'untrusted'])), true);
  assert.equal(untrusted(answer([OURS, 'modified'])), true);
  assert.equal(untrusted(answer([OURS, 'untrusted', false])), false, 'turned off by the person');
  for (const text of ['', 'garbage', JSON.stringify({ id: 1, error: { message: 'unknown method' } })]) assert.equal(untrusted(text), null);
});
test('from the update until it is done: install, then /hooks, then nothing', () => {
  const less = copy(CHANGES.codex.add({})); delete less.hooks.PostModelRequest; put('codex', less); put('claude', CHANGES.claude.add({}));
  let calls = 0, says = answer([OURS, 'trusted'], [OURS, 'untrusted']), t = Date.now();
  const look = create({ connected: () => ['claude', 'codex'], locate: () => ({ file: 'x', args: [] }), start: (_c, s, done) => { calls++; assert.match(s.input, /"hooks\/list"/); done(says); } });
  const first = look(t);
  assert.deepEqual([first.names, first.trust, calls], [['Codex'], true, 0]);
  assert.match(first.command, /^node ".*panel\.js" install codex$/);
  put('codex', CHANGES.codex.add({}));
  look(t += 6e3); const second = look(t += 100);
  assert.deepEqual([second, calls], [{ names: ['Codex'], command: null, trust: true }, 1]);
  look(t += 5e3); assert.equal(calls, 1);
  says = answer([OURS, 'trusted']);
  look(t += 11e3); assert.equal(look(t += 100), null); assert.equal(calls, 2);
  look(t += 5 * 60e3); assert.equal(calls, 2); look(t += 6 * 60e3); assert.equal(calls, 3);
  put('claude', '{}'); assert.deepEqual([look(t += 6e3).names, look(t).trust], [['Claude Code'], false]);
});
test('nobody is told about an AI that they did not connect, and an old Codex that cannot say is not a problem', () => {
  const t = Date.now(), none = () => assert.fail('it asked');
  for (const list of [undefined, []]) assert.equal(create({ connected: () => list, old: () => true, start: none })(t), null);
  let calls = 0; const look = create({ connected: () => ['codex'], old: () => false, locate: () => ({ file: 'x', args: [] }), start: (_c, _s, done) => { calls++; done(''); } });
  look(t); assert.equal(look(t + 20e3), null); assert.equal(calls, 1);
  assert.equal(create({ connected: () => ['codex'], old: () => false, locate: () => null, start: none })(t), null);
});
