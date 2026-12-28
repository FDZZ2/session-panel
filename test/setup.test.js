'use strict';
// The installer, always on throwaway folders: it never sees the settings of the person who runs the tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { shellCommand, isOurs } = require('../src/setup/hooks.js');

const PANEL = path.join(__dirname, '..', 'bin', 'panel.js');
function setup(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const env = { ...process.env, PANEL_DATA: path.join(d, 'data'), PANEL_HOME: d, PANEL_CLAUDE_HOME: path.join(d, 'claude'), PANEL_CODEX_HOME: path.join(d, 'codex'), PANEL_GEMINI_HOME: path.join(d, 'gemini'), PANEL_ONLY_PATH: '1', PATH: '', Path: '' };
  const run = (...args) => { const r = spawnSync(process.execPath, [PANEL, ...args], { encoding: 'utf8', env, input: '' }); return { code: r.status, out: r.stdout + r.stderr }; };
  const file = { claude: path.join(d, 'claude', 'settings.json'), codex: path.join(d, 'codex', 'hooks.json'), antigravity: path.join(d, 'gemini', 'config', 'hooks.json'), gemini: path.join(d, 'gemini', 'settings.json') };
  const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  return { d, run, file, put, read: (f) => fs.readFileSync(f, 'utf8'), config: () => JSON.parse(fs.readFileSync(path.join(d, 'data', 'config.json'), 'utf8')) };
}
const MINE = { model: 'opus', env: { MY_TOKEN: 'abc123' }, permissions: { deny: ['Read(.env)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'my-own-hook' }] }], PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'check' }] }] } };

test('the preview and a missing yes change nothing', (t) => {
  const s = setup(t), text = JSON.stringify(MINE, null, 4);
  s.put(s.file.claude, text);
  const a = s.run('install', 'claude', '--dry-run');
  assert.equal(a.code, 0); assert.match(a.out, /only a preview/); assert.match(a.out, /event\.js/);
  const b = s.run('install', 'claude');
  assert.equal(b.code, 1); assert.match(b.out, /needs a yes/); assert.match(b.out, /Nothing was changed/);
  assert.equal(s.read(s.file.claude), text);
  assert.deepEqual(fs.readdirSync(path.dirname(s.file.claude)), ['settings.json']);
});

test('it adds the hooks, keeps everything else and undoes itself', (t) => {
  const s = setup(t), text = JSON.stringify(MINE, null, 2) + '\n';
  s.put(s.file.claude, text);
  assert.equal(s.run('install', 'claude', '--yes').code, 0);
  const now = JSON.parse(s.read(s.file.claude));
  assert.deepEqual([now.model, now.env, now.permissions], [MINE.model, MINE.env, MINE.permissions]);
  assert.deepEqual(now.hooks.Stop[0], MINE.hooks.Stop[0]);
  assert.equal(now.hooks.Stop.length, 2);
  assert.ok(Object.values(now.hooks).flat().flatMap((g) => g.hooks).filter(isOurs).every((h) => h.async || h.timeout <= 3), 'nothing makes the chat wait');
  const backup = fs.readdirSync(path.dirname(s.file.claude)).find((f) => f.includes('.backup-'));
  assert.equal(s.read(path.join(path.dirname(s.file.claude), backup)), text);
  assert.deepEqual(s.config(), { connected: ['claude'], mainAi: 'claude' });

  assert.match(s.run('install', 'claude', '--yes').out, /already connected/);
  assert.equal(s.run('uninstall', 'claude', '--yes').code, 0);
  assert.equal(s.read(s.file.claude), text, 'the file is as it was');
  assert.deepEqual(s.config(), { connected: [] });
});

test('every AI, starting without a file', (t) => {
  const s = setup(t);
  assert.equal(s.run('install', 'claude', 'codex', 'antigravity', 'gemini', '--yes').code, 0);
  const codex = JSON.parse(s.read(s.file.codex)), agy = JSON.parse(s.read(s.file.antigravity)), gemini = JSON.parse(s.read(s.file.gemini));
  assert.match(codex.hooks.Stop[0].hooks[0].command, /event\.js"? codex$/);
  assert.equal(codex.hooks.SessionEnd[0].hooks[0].async, undefined); assert.match(codex.hooks.PostModelRequest[0].hooks[0].command, /codex$/); assert.equal(codex.hooks.PostModelRequest[0].hooks[0].async, undefined, 'the last one would be lost');
  assert.match(agy['session-panel'].PreToolUse[0].hooks[0].command, /antigravity$/);
  assert.match(agy['session-panel'].Stop[0].command, /antigravity$/);
  assert.match(gemini.hooks.BeforeTool[0].hooks[0].command, /gemini$/);
  assert.equal(s.config().mainAi, undefined, 'with several, the BOSS decides');
  assert.equal(s.run('uninstall', '--yes').code, 0);
  for (const f of Object.values(s.file)) assert.equal(s.read(f), '{}\n');
});

test('a file it does not understand is left alone', (t) => {
  const s = setup(t);
  for (const text of ['{ // comment\n "a": 1 }', '[1]', '{"hooks":{"Stop":{"odd":true}}}']) {
    s.put(s.file.claude, text);
    assert.equal(s.run('install', 'claude', '--yes').code, 1);
    assert.equal(s.read(s.file.claude), text);
  }
});

test('the preview hides saved keys', (t) => {
  const s = setup(t);
  s.put(s.file.claude, '{"hooks":{}, "env":{"MY_TOKEN":"abc123"}}');
  const r = s.run('install', 'claude', '--dry-run');
  assert.ok(!r.out.includes('abc123')); assert.match(r.out, /hidden/);
});

test('without any AI, or with an unknown one, it says so', (t) => {
  const s = setup(t);
  assert.match(s.run('install', '--yes').out, /No AI was found/);
  assert.match(s.run('install', 'something').out, /Unknown AI/);
});

test('the installed command works in the shell of this system', (t) => {
  const s = setup(t), payload = JSON.stringify({ session_id: 'session-1', cwd: s.d, hook_event_name: 'UserPromptSubmit' });
  const shells = process.platform === 'win32' ? [['cmd.exe', '/d', '/s', '/c'], ['powershell.exe', '-NoProfile', '-Command']] : [['sh', '-c']];
  for (const [i, [sh, ...args]] of shells.entries()) {
    const dir = path.join(s.d, `out-${i}`), command = shellCommand('codex');
    const r = spawnSync(sh, [...args, sh === 'cmd.exe' ? `"${command}"` : command], { input: payload, encoding: 'utf8', windowsVerbatimArguments: sh === 'cmd.exe', env: { ...process.env, PANEL_DATA: dir } });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(dir, 'sessions', 'codex', 'session-1', 'turn.json')), sh);
  }
});

test('paths that a shell could misread are refused', () => {
  for (const script of ['/x/$(id)/hooks/event.js', '/x/a&b/hooks/event.js', '/x/a`b/hooks/event.js', '/x/100%/hooks/event.js', "/x/it's/hooks/event.js"]) assert.throws(() => shellCommand('codex', { script }));
  assert.equal(shellCommand('codex', { node: 'C:/Program Files/nodejs/node.exe', script: 'C:/My Apps/panel/hooks/event.js', win: true }), 'node "C:/My Apps/panel/hooks/event.js" codex');
  assert.equal(shellCommand('codex', { node: '/usr/bin/node', script: '/home/x/panel/hooks/event.js', win: false }), '/usr/bin/node /home/x/panel/hooks/event.js codex');
});

test('on Windows, a panel that only one app can see is not installed', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')), { hidden } = require('../src/programs.js'), env = { APPDATA: path.join(d, 'Roaming'), LOCALAPPDATA: path.join(d, 'Local') };
  const root = path.join(d, 'Local', 'Programs', 'session-panel'), inside = path.join(d, 'Local', 'Packages', 'Some.App_abc123', 'LocalCache', 'Local', 'Programs', 'session-panel');
  try {
    fs.mkdirSync(path.join(d, 'Local', 'Packages', 'Some.App_abc123'), { recursive: true }); assert.equal(hidden(root, env), null);
    fs.mkdirSync(path.join(inside, 'bin'), { recursive: true }); fs.writeFileSync(path.join(inside, 'bin', 'panel.js'), '');
    assert.equal(hidden(root, env), inside); assert.equal(hidden(path.join(d, 'home', 'session-panel'), env), null); assert.equal(hidden(root, {}), null);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('starting with the computer', (t) => {
  const s = setup(t), { entry } = require('../src/setup/autostart.js');
  assert.match(s.run('autostart', 'on').out, /Nothing was changed/);
  const all = () => fs.readdirSync(s.d, { recursive: true }).filter((f) => /session-panel\./.test(f));
  assert.deepEqual(all(), []);
  assert.equal(s.run('autostart', 'on', '--yes').code, 0); assert.equal(all().length, 1);
  assert.equal(s.run('autostart', 'off', '--yes').code, 0); assert.deepEqual(all(), []);
  assert.match(entry('darwin', '/Users/x', '/usr/bin/node', '/Users/x/a&b/panel.js').text, /<string>\/Users\/x\/a&amp;b\/panel\.js<\/string>/);
  assert.match(entry('linux', '/home/x', '/usr/bin/node', '/home/x/my panel/panel.js').text, /Exec="\/usr\/bin\/node" "\/home\/x\/my panel\/panel\.js" start/);
});

test('installing puts an icon on the desktop, and uninstalling takes only that one away', (t) => {
  const s = setup(t), desk = path.join(s.d, 'Desktop'), all = () => fs.readdirSync(desk); s.put(s.file.claude, '{}'); fs.mkdirSync(desk);
  assert.match(s.run('install', '--dry-run').out, /icon on the desktop/); assert.deepEqual(all(), []);
  assert.equal(s.run('install').code, 1); assert.deepEqual(all(), []);
  assert.equal(s.run('install', '--yes', '--no-desktop').code, 0); assert.deepEqual(all(), []);
  let r = s.run('install', '--yes');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /is on the desktop/); assert.equal(all().length, 1); assert.match(all()[0], /^Session Panel\.(lnk|app|desktop)$/);
  assert.doesNotMatch(s.run('install', '--yes').out, /icon/, 'nothing to do the second time');
  assert.equal(s.run('uninstall', 'codex', '--yes').code, 0); assert.equal(all().length, 1);
  assert.equal(s.run('uninstall', '--yes').code, 0); assert.deepEqual(all(), []);

  const other = path.join(desk, process.platform === 'win32' ? 'Session Panel.lnk' : process.platform === 'darwin' ? 'Session Panel.app' : 'Session Panel.desktop');
  fs.writeFileSync(other, 'of the browser');
  r = s.run('install', '--yes'); assert.equal(r.code, 0); assert.match(r.out, /something else/);
  s.run('desktop', 'on', '--yes'); s.run('desktop', 'off', '--yes'); s.run('uninstall', '--yes');
  assert.equal(s.read(other), 'of the browser');
});
