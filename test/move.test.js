'use strict';
// Moving the panel to another folder, with a real copy: what the person has goes along, and everything points to the new place.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { cleanEnv } = require('../src/demo.js');
const { HOME: OFFICIAL } = require('../src/update.js');

const ROOT = path.join(__dirname, '..');
test('after moving the folder and installing again, nothing is lost and it still updates', { timeout: 180e3 }, async (t) => {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-'))), official = path.join(dir, 'official'), old = path.join(dir, 'projects', 'panel'), moved = path.join(dir, 'Programs', 'session-panel');
  const port = 20000 + (process.pid % 9000), at = (...p) => path.join(dir, ...p);
  const env = { ...cleanEnv(), PANEL_PORT: String(port), PANEL_USAGE: '0', PANEL_HOME: dir, PANEL_CLAUDE_HOME: at('claude'), PANEL_CODEX_HOME: at('codex'), PANEL_GEMINI_HOME: at('gemini') };
  delete env.PANEL_DATA; delete env.PANEL_UPDATES; // the data is inside the folder, like the person's
  const git = (cwd, ...args) => { const r = spawnSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const panel = (root, ...args) => { const { input = '', more = {} } = typeof args.at(-1) === 'object' ? args.pop() : {}; const r = spawnSync(process.execPath, [path.join(root, 'bin', 'panel.js'), ...args], { env: { ...env, ...more }, encoding: 'utf8', input }); return { code: r.status, out: r.stdout + r.stderr }; };
  const start = (root) => new Promise((done) => spawn(process.execPath, [path.join(root, 'bin', 'panel.js'), 'start', '--no-open'], { env, stdio: 'ignore' }).on('exit', done));
  const ask = (route, body) => new Promise((done) => {
    const req = http.request({ host: '127.0.0.1', port, path: route, method: body ? 'POST' : 'GET', timeout: 3000, headers: { Host: `localhost:${port}`, ...(body ? { Origin: `http://localhost:${port}`, 'Content-Type': 'application/json' } : {}) } }, (res) => { let s = ''; res.setEncoding('utf8').on('data', (c) => { s += c; }).on('end', () => done({ code: res.statusCode, text: s })); });
    req.on('error', () => done(null)).on('timeout', () => req.destroy()); req.end(body && JSON.stringify(body));
  });
  const until = async (good) => { let o = null; for (const end = Date.now() + 60e3; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) { const r = await ask('/api/sessions'); o = r && r.code === 200 ? JSON.parse(r.text) : null; if (o && good(o)) return o; } return assert.fail(JSON.stringify(o)); };
  const read = (f) => fs.readFileSync(f, 'utf8'), slash = (p) => p.replace(/\\/g, '/');
  // The event goes through the command that the installer left in the settings of Claude Code.
  const event = (id, name, more = {}) => {
    const h = JSON.parse(read(at('claude', 'settings.json'))).hooks[name].flatMap((g) => g.hooks).find((x) => /event\.js$/.test((x.args || [])[0] || ''));
    const r = spawnSync(h.command, h.args, { env, encoding: 'utf8', input: JSON.stringify({ session_id: id, cwd: at('garden'), hook_event_name: name, ...more }) });
    assert.equal(r.status, 0, r.stderr);
  };
  t.after(async () => { panel(moved, 'stop'); panel(old, 'stop'); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

  for (const d of ['bin', 'src', 'hooks', 'public', 'docs', 'package.json', '.gitignore']) fs.cpSync(path.join(ROOT, d), path.join(official, d), { recursive: true });
  const update = path.join(official, 'src', 'update.js');
  fs.writeFileSync(update, read(update).replace(`'${OFFICIAL}'`, () => JSON.stringify(official)));
  git(official, 'init', '-q', '-b', 'main'); git(official, 'add', '-A'); git(official, 'commit', '-q', '-m', 'the panel');
  for (const d of ['projects', 'Programs', 'Desktop', 'garden', 'claude']) fs.mkdirSync(at(d));
  fs.mkdirSync(at('garden', '.git')); // a project
  git(dir, 'clone', '-q', official, old);

  assert.equal(panel(old, 'install', 'claude', 'codex', '--yes').code, 0); assert.equal(panel(old, 'autostart', 'on', '--yes').code, 0);
  await start(old);
  event('chat-before', 'UserPromptSubmit');
  assert.match(panel(old, 'boss', 'claim', { more: { CLAUDE_CODE_SESSION_ID: 'chat-before' } }).out, /now the BOSS/);
  assert.match(panel(old, 'design', 'save', { input: JSON.stringify({ project: 'garden', color: 'mustard', hat: 'leaf', tool: 'toolbox', room: 'house' }) }).out, /Saved/);
  assert.equal((await ask('/api/boss', { text: 'hello' }) || {}).code, 200);
  const first = (await until((o) => o.sessions.length === 1)).sessions[0];

  assert.match(panel(old, 'stop').out, /Stopped/);
  const files = () => fs.readdirSync(path.join(fs.existsSync(moved) ? moved : old, 'data'), { recursive: true }).filter((f) => !/server-|panel\.log|open-panel/.test(f)).sort();
  const had = files(), config = read(path.join(old, 'data', 'config.json')), designs = read(path.join(old, 'data', 'designs.json'));
  // Windows lets go of the folder of a program a moment after it closes, and until then it refuses to move any of it.
  for (const end = Date.now() + 15e3; ; await new Promise((r) => setTimeout(r, 200))) try { fs.renameSync(old, moved); break; } catch (e) { if (!/^(EBUSY|EPERM|EACCES)$/.test(e.code) || Date.now() > end) throw e; }
  assert.deepEqual(files(), had); assert.equal(read(path.join(moved, 'data', 'config.json')), config); assert.equal(read(path.join(moved, 'data', 'designs.json')), designs);

  assert.equal(panel(moved, 'install', 'claude', 'codex', '--yes').code, 0); assert.equal(panel(moved, 'autostart', 'on', '--yes').code, 0);
  for (const f of [at('claude', 'settings.json'), at('codex', 'hooks.json')]) { assert.ok(read(f).includes(slash(moved)), f); assert.ok(!read(f).includes(slash(old)), f); }
  // The icon, and the file that starts it with the computer. On Windows both hold UTF-16.
  const spots = fs.readdirSync(dir, { recursive: true }).filter((f) => !/^(official|Programs|claude|codex)([\\/]|$)/.test(f)).map((f) => at(f)).filter((f) => /Session Panel|session-panel\.(vbs|plist|desktop)$/.test(f) && fs.statSync(f).isFile());
  if (process.platform === 'win32') spots.push(path.join(moved, 'data', 'open-panel.vbs'));
  const has = (f, text) => { const b = fs.readFileSync(f); return b.includes(Buffer.from(text)) || b.includes(Buffer.from(text, 'utf16le')); };
  assert.ok(spots.some((f) => has(f, moved))); assert.ok(spots.length >= 2, spots.join()); for (const f of spots) assert.ok(!has(f, old), f);

  await start(moved);
  event('chat-after', 'UserPromptSubmit');
  const now = await until((o) => o.sessions.length === 2), same = now.sessions.find((s) => s.id === first.id);
  assert.deepEqual([same.look, same.boss], [first.look, true]);
  assert.match(panel(moved, 'boss', 'check', { more: { CLAUDE_CODE_SESSION_ID: 'chat-before' } }).out, /hello/, 'the same BOSS, with its message');
  assert.equal(fs.existsSync(old), false, 'nothing makes the old folder again');

  fs.writeFileSync(path.join(official, 'public', 'hello.js'), "'use strict';\n"); git(official, 'add', '-A'); git(official, 'commit', '-q', '-m', 'a new version');
  const to = git(official, 'rev-parse', 'HEAD');
  panel(moved, 'stop'); await start(moved); // so that it looks again now
  const before = await until((o) => o.update && o.update.to === to);
  assert.equal((await ask('/api/update', { to })).code, 200);
  await until((o) => o.boot !== before.boot && o.boot !== now.boot);
  assert.equal(git(moved, 'rev-parse', 'HEAD'), to); assert.equal((await ask('/hello.js')).code, 200);
  assert.deepEqual(files().filter((f) => had.includes(f)), had); assert.equal(read(path.join(moved, 'data', 'designs.json')), designs);
  for (const end = Date.now() + 20e3; !/^Updated\.$/m.test(read(path.join(moved, 'data', 'panel.log'))); await new Promise((r) => setTimeout(r, 50))) assert.ok(Date.now() < end);
});
