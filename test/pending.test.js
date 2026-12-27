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
const { FILES, IDS, plan, apply } = require('../src/setup/install.js');
const config = require('../src/config.js');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const copy = (o) => JSON.parse(JSON.stringify(o));
const put = (id, o) => { fs.mkdirSync(path.dirname(FILES[id]()), { recursive: true }); fs.writeFileSync(FILES[id](), typeof o === 'string' ? o : JSON.stringify(o)); };
const answer = (...status) => `${JSON.stringify({ id: 0, result: {} })}\n${JSON.stringify({ id: 1, result: { data: [{ cwd: '/x', hooks: status.map(([command, trustStatus, enabled = true, eventName = 'stop']) => ({ command, trustStatus, enabled, eventName, currentHash: 'sha256:1' })) }] } })}\n`;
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
  put('claude', '{ // comment'); assert.deepEqual(outdated('claude'), []);
  put('claude', '\uFEFF{}'); assert.ok(outdated('claude').length > 3);
  put('claude', CHANGES.claude.add({})); assert.deepEqual(outdated('claude'), []);
  assert.ok(outdated('gemini').length > 3, 'the file is gone');
});
test('Codex says which hooks of the panel wait for the person', () => {
  assert.deepEqual(untrusted(answer([OURS, 'trusted'], ['someone-else', 'untrusted'])), []);
  assert.deepEqual(untrusted(answer([OURS, 'trusted'], [OURS, 'untrusted'])), ['trust stop sha256:1']);
  assert.equal(untrusted(answer([OURS, 'modified'])).length, 1);
  assert.deepEqual(untrusted(answer([OURS, 'untrusted', false])), [], 'turned off by the person');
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
  assert.deepEqual([second, calls], [{ key: second.key, names: ['Codex'], command: null, trust: true }, 1]); assert.notEqual(second.key, first.key);
  look(t += 5e3); assert.equal(calls, 1);
  says = answer([OURS, 'trusted']);
  look(t += 11e3); assert.equal(look(t += 100), null); assert.equal(calls, 2);
  look(t += 5 * 60e3); assert.equal(calls, 2); look(t += 6 * 60e3); assert.equal(calls, 3);
  put('claude', '{}'); assert.deepEqual([look(t += 6e3).names, look(t).trust], [['Claude Code'], false]);
});
test('nobody is told about an AI that they did not connect, and an old Codex that cannot say is not a problem', () => {
  const t = Date.now(), none = () => assert.fail('it asked');
  for (const list of [undefined, []]) assert.equal(create({ connected: () => list, old: () => ['x'], start: none })(t), null);
  let calls = 0; const look = create({ connected: () => ['codex'], old: () => [], locate: () => ({ file: 'x', args: [] }), start: (_c, _s, done) => { calls++; done(''); } });
  look(t); assert.equal(look(t + 20e3), null); assert.equal(calls, 1);
  assert.equal(create({ connected: () => ['codex'], old: () => [], locate: () => null, start: none })(t), null);
});
test('hooks that do the same in another shape are not missing; the ones that do less are', () => {
  const need = () => copy(CHANGES.codex.add({})), h = (o) => o.hooks.PostModelRequest[0];
  const fine = {
    'a matcher for everything': (o) => { h(o).matcher = '*'; }, 'an empty matcher': (o) => { h(o).matcher = ''; },
    'a field that the AI or the person added': (o) => { h(o).hooks[0].statusMessage = 'Panel'; },
    'the hook of another program in the same group': (o) => { h(o).hooks.unshift({ type: 'command', command: 'mine' }); },
    'twice': (o) => { h(o).hooks.push(copy(h(o).hooks[0])); }, 'the default said aloud': (o) => { h(o).hooks[0].async = false; },
  };
  for (const [name, change] of Object.entries(fine)) { const o = need(); change(o); assert.deepEqual(lacks('codex', o), [], name); }
  const less = { 'only for some': (o) => { h(o).matcher = 'x'; }, 'in the background': (o) => { h(o).hooks[0].async = true; }, 'of another program': (o) => { h(o).hooks[0].command = 'mine'; }, 'without hooks': (o) => { o.hooks.PostModelRequest = [null, {}]; } };
  for (const [name, change] of Object.entries(less)) { const o = need(); change(o); assert.deepEqual(lacks('codex', o), ['PostModelRequest'], name); }
});
test('after `install` nothing is missing, whatever the settings were like', () => {
  const older = copy(CHANGES.codex.add({})); delete older.hooks.PostModelRequest; older.hooks.Stop[0].hooks[0].timeout = 99; older.hooks.Stop.push(copy(older.hooks.Stop[0]));
  for (const id of IDS) for (const before of [null, {}, older, { hooks: { Stop: [{ matcher: 'x', hooks: [{ type: 'command', command: 'mine' }, { type: 'command', command: `node "/old place/hooks/event.js" ${id}` }] }] } }]) {
    fs.rmSync(path.dirname(FILES[id]()), { recursive: true, force: true }); if (before) put(id, before);
    assert.ok(outdated(id).length, id); apply(plan(id)); assert.deepEqual(outdated(id), [], id);
  }
});
test('"Got it" is for good, also after a restart; another AI or a hook of a later version shows once', () => {
  const kept = fs.existsSync(path.join(dir, 'data', 'config.json')) ? config.load() : {}; config.save({ connected: ['claude', 'codex'], usage: true });
  put('claude', CHANGES.claude.add({})); const less = copy(CHANGES.codex.add({})); delete less.hooks.PostModelRequest; put('codex', less);
  let t = Date.now(), calls = 0, says = '';
  const panel = (o) => create({ locate: () => ({ file: 'x', args: [] }), start: (_c, _s, done) => { calls++; done(says); }, ...o }), later = (look, ms = 20e3) => { look(t += ms); return look(t += 100); };
  const one = panel(), n = one(t);
  assert.equal(one.close('nope'), 409); assert.equal(one.close(undefined), 409); assert.ok(one(t));
  assert.equal(one.close(n.key), 200); assert.equal(one(t), null); assert.equal(one.close(n.key), 409);
  assert.equal(later(one), null); assert.equal(later(panel()), null, 'after a restart');
  assert.equal(config.load().usage, true, 'the other choices stay');
  // Another AI: only that one is told.
  put('claude', '{}'); let look = panel(), m = later(look); assert.deepEqual([m.names, m.trust], [['Claude Code'], false]); assert.match(m.command, /install claude$/);
  assert.equal(look.close(n.key), 409, 'the page was showing the notice before'); assert.equal(look.close(m.key), 200); assert.equal(later(panel()), null);
  // A later version asks Codex for one more hook, or for the same one in another form.
  for (const extra of ['codex NewEvent 1', 'codex PostModelRequest 2']) {
    const old = (id) => [...outdated(id), ...(id === 'codex' ? [extra] : [])];
    look = panel({ old }); m = later(look); assert.deepEqual(m.names, ['Codex']); assert.equal(look.close(m.key), 200); assert.equal(later(panel({ old })), null);
  }
  // Installed: trusting it is another step, so it shows, once. Closed, Codex is not asked every few seconds.
  assert.equal(calls, 0); put('codex', CHANGES.codex.add({})); says = answer([OURS, 'untrusted'], [OURS, 'untrusted', true, 'postModelRequest']);
  look = panel(); m = later(look); assert.deepEqual([m.command, m.trust], [null, true]); assert.equal(look.close(m.key), 200);
  calls = 0; for (let i = 0; i < 10; i++) assert.equal(later(look), null); assert.equal(calls, 0);
  says = answer([OURS, 'trusted'], [OURS, 'untrusted', true, 'postModelRequest']); assert.equal(later(panel()), null, 'less than before is nothing new');
  says = answer([OURS, 'untrusted', true, 'newEvent']); assert.equal(later(panel()).trust, true);
  fs.writeFileSync(path.join(dir, 'data', 'config.json'), JSON.stringify(kept));
});
