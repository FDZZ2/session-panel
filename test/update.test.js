'use strict';
// Updates, with a repository and a copy made for the test: the network and the real repository are not used.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-'));
process.env.PANEL_DATA = path.join(dir, 'own-data');
const U = require('../src/update.js');
const { cleanEnv } = require('../src/demo.js');

const ROOT = path.join(__dirname, '..');
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const put = (d, file, text) => { fs.mkdirSync(path.dirname(path.join(d, file)), { recursive: true }); fs.writeFileSync(path.join(d, file), text); };
const commit = (d, message) => { git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', message); return git(d, 'rev-parse', 'HEAD'); };
function pair(name) { // the official repository, and the copy of a person
  const home = path.join(dir, `${name}-home`), copy = path.join(dir, `${name}-copy`);
  fs.mkdirSync(home, { recursive: true });
  git(home, 'init', '-q', '-b', 'main'); put(home, 'a.txt', 'one\n');
  return { home, copy, first: commit(home, 'one'), clone: () => { git(dir, 'clone', '-q', home, copy); git(copy, 'config', 'remote.origin.url', home); } };
}
const kept = [];
test.after(async () => {
  for (const stop of kept) await stop();
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('it finds a new version, installs exactly that one and can go back', async () => {
  const { home, copy, first, clone } = pair('plain'); clone();
  assert.equal((await U.look(copy, home)).state, 'current');
  put(home, 'a.txt', 'two\n'); const second = commit(home, 'two');
  put(home, 'b.txt', 'new\n'); const third = commit(home, 'three');
  assert.deepEqual(await U.look(copy, home), { state: 'new', to: third, changes: 2, blocked: false });
  assert.equal(git(copy, 'rev-parse', 'HEAD'), first, 'looking changes nothing');
  assert.equal(await U.apply(second, copy), first);
  assert.equal(git(copy, 'rev-parse', 'HEAD'), second);
  assert.equal(await U.back(first, copy), true);
  assert.equal(fs.readFileSync(path.join(copy, 'a.txt'), 'utf8').trim(), 'one');
  for (const bad of ['', null, 'main', '--help', 'f'.repeat(40)]) assert.equal(await U.apply(bad, copy), null);
  assert.equal(git(copy, 'rev-parse', 'HEAD'), first);
});
test('a copy with changes, commits of its own, another branch or another origin is left alone', async () => {
  const { home, copy, clone } = pair('own'); clone();
  put(home, 'a.txt', 'two\n'); const to = commit(home, 'two');
  put(copy, 'a.txt', 'mine\n');
  assert.equal((await U.look(copy, home)).blocked, true);
  assert.equal(await U.apply(to, copy), null);
  assert.equal(fs.readFileSync(path.join(copy, 'a.txt'), 'utf8'), 'mine\n');
  commit(copy, 'mine');
  assert.deepEqual(await U.look(copy, home), { state: 'none' });
  assert.equal(await U.apply(to, copy), null);
  git(copy, 'reset', '-q', '--hard', 'HEAD~1'); git(copy, 'checkout', '-q', '-b', 'other');
  assert.deepEqual(await U.look(copy, home), { state: 'none' });
  git(copy, 'checkout', '-q', 'main');
  assert.deepEqual(await U.look(copy), { state: 'none' }, 'its origin is not the official repository');
  put(copy, 'inside/x.txt', 'x');
  assert.deepEqual(await U.look(path.join(copy, 'inside'), home), { state: 'none' }, 'a folder inside another repository');
  fs.renameSync(home, `${home}-gone`);
  assert.deepEqual(await U.look(copy, home), { state: 'offline' });
});
test('the page can only accept the version that the panel found, and only once', async () => {
  const to = 'a'.repeat(40), started = [];
  let checks = 0, answer = { state: 'new', to, changes: 3, blocked: false }, over = null;
  const p = U.create(async () => { checks++; return answer; }, (x) => { started.push(x); const c = { on: (_n, f) => { over = f; return c; }, unref() {} }; return c; });
  const now = Date.now(), soon = () => new Promise((r) => setImmediate(r));
  assert.equal(p.press(to), 409, 'nothing was found yet');
  await soon();
  assert.deepEqual(p.news(now), { to, changes: 3 });
  p.news(now + 60e3); assert.equal(checks, 1);
  for (const bad of ['b'.repeat(40), undefined, { to }, `${to} --x`]) assert.equal(p.press(bad), 409);
  assert.equal(p.press(to), 200); assert.equal(p.press(to), 409);
  assert.deepEqual(started, [to]);
  assert.deepEqual(p.news(now), { to, running: true });
  over(1);
  assert.deepEqual(p.news(now), { to, failed: true }); assert.equal(p.press(to), 409);
  const q = U.create(async () => ({ state: 'new', to, changes: 1 }), () => { const c = { on: (_n, f) => { over = f; return c; }, unref() {} }; return c; });
  q.news(now); await soon(); q.press(to); over(0);
  assert.deepEqual(q.news(now), { to, restart: true }, 'installed, but nobody restarted it: that is not a failure'); assert.equal(q.press(to), 409);
  answer = { state: 'offline' }; p.news(now + 31 * 60e3); await soon();
  assert.equal(p.news(now + 31 * 60e3).to, to, 'without a connection, what was known stays');
  answer = { state: 'new', to: 'c'.repeat(40), changes: 4, blocked: true }; p.news(now + 62 * 60e3); await soon();
  assert.deepEqual(p.news(now + 62 * 60e3), { to: 'c'.repeat(40), changes: 4, blocked: true }); assert.equal(p.press('c'.repeat(40)), 409);
  process.env.PANEL_UPDATES = '0'; assert.equal(p.news(now), null); delete process.env.PANEL_UPDATES;
});

// The whole way, with a real panel: the button, the restart, and going back when the new version does not start.
test('the button updates the panel and restarts it, and a version that does not start is undone', { timeout: 180e3 }, async () => {
  const { home, copy, clone } = pair('real'), port = 10000 + (process.pid % 9000), data = path.join(dir, 'data'), address = `http://localhost:${port}`;
  for (const d of ['bin', 'src', 'hooks', 'public', 'package.json', '.gitignore']) fs.cpSync(path.join(ROOT, d), path.join(home, d), { recursive: true });
  const file = path.join(home, 'src', 'update.js'), code = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, code.replace(`'${U.HOME}'`, () => JSON.stringify(home)));
  assert.notEqual(fs.readFileSync(file, 'utf8'), code);
  // In this copy, a file makes the panel stop answering for 4 seconds, once.
  const server = path.join(home, 'src', 'server.js');
  fs.appendFileSync(server, "setInterval(() => { try { require('fs').unlinkSync(path.join(require('./paths.js').DATA, 'busy')); } catch { return; } require('./files.js').pause(4000); }, 20).unref();\n");
  commit(home, 'the panel'); clone();
  const env = { ...cleanEnv(), PANEL_DATA: data, PANEL_PORT: String(port), PANEL_USAGE: '0', PANEL_CLAUDE_HOME: path.join(dir, 'claude'), PANEL_HOME: dir };
  delete env.PANEL_UPDATES;
  const panel = path.join(copy, 'bin', 'panel.js');
  const ask = (route, body) => new Promise((done) => {
    const req = http.request({ host: '127.0.0.1', port, path: route, method: body ? 'POST' : 'GET', timeout: 3000, headers: { Host: `localhost:${port}`, ...(body ? { Origin: address, 'Content-Type': 'application/json' } : {}) } }, (res) => {
      let s = ''; res.setEncoding('utf8').on('data', (c) => { s += c; }).on('end', () => done({ code: res.statusCode, text: s }));
    });
    req.on('error', () => done(null)).on('timeout', () => req.destroy()); req.end(body && JSON.stringify(body));
  });
  const log = () => { try { return fs.readFileSync(path.join(data, 'panel.log'), 'utf8'); } catch { return ''; } };
  // The new panel answers a moment before the process that updates it has finished. Stopping it in between would look like a version that does not start.
  const finished = async (n) => { for (const end = Date.now() + 20e3; (log().match(/^Updated\.$/gm) || []).length < n; await new Promise((r) => setTimeout(r, 50))) assert.ok(Date.now() < end, log()); };
  const until = async (what, good) => {
    let last = null;
    for (const end = Date.now() + 75e3; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) { const r = await ask('/api/sessions'); last = r && r.code === 200 ? JSON.parse(r.text) : null; if (last && good(last)) return last; }
    return assert.fail(`${what}: ${JSON.stringify(last && last.update)}\n${log()}`);
  };
  kept.push(() => { spawnSync(process.execPath, [panel, 'stop'], { env, encoding: 'utf8' }); });

  put(home, 'public/hello.js', "'use strict';\n"); const good = commit(home, 'a good version');
  // Not spawnSync with pipes: on Windows the panel that stays open would keep them open.
  await new Promise((done) => spawn(process.execPath, [panel, 'start', '--no-open'], { env, stdio: 'ignore' }).on('exit', done));
  const before = await until('it finds the version', (o) => o.update && o.update.to === good);
  assert.equal((await ask('/hello.js')).code, 404);
  assert.equal((await ask('/api/update', { to: 'b'.repeat(40) })).code, 409);
  assert.equal((await ask('/api/update', { to: good })).code, 200);
  const after = await until('it restarts', (o) => o.boot !== before.boot);
  assert.equal(git(copy, 'rev-parse', 'HEAD'), good, log());
  assert.equal((await ask('/hello.js')).code, 200);
  assert.equal(after.update, null);
  await finished(1);

  // The panel is too busy to answer for a while, and its note is gone: it is still the one to restart.
  put(home, 'public/hello.js', "'use strict'; // 2\n"); const second = commit(home, 'another good version');
  spawnSync(process.execPath, [panel, 'stop'], { env });
  await new Promise((done) => spawn(process.execPath, [panel, 'start', '--no-open'], { env, stdio: 'ignore' }).on('exit', done));
  const calm = await until('it finds the second one', (o) => o.update && o.update.to === second);
  fs.rmSync(path.join(data, `server-${port}.json`));
  assert.equal((await ask('/api/update', { to: second })).code, 200);
  fs.writeFileSync(path.join(data, 'busy'), '');
  await until('it restarts although it was busy', (o) => o.boot !== calm.boot);
  await finished(2);
  assert.equal(git(copy, 'rev-parse', 'HEAD'), second, log());

  put(home, 'src/server.js', "throw new Error('broken');\n"); const broken = commit(home, 'a broken version');
  spawnSync(process.execPath, [panel, 'stop'], { env }); // so that it looks again now
  await new Promise((done) => spawn(process.execPath, [panel, 'start', '--no-open'], { env, stdio: 'ignore' }).on('exit', done));
  const third = await until('it finds the broken one', (o) => o.update && o.update.to === broken);
  assert.equal((await ask('/api/update', { to: broken })).code, 200);
  const last = await until('it goes back', (o) => o.boot !== third.boot && o.update);
  assert.deepEqual(last.update, { to: broken, failed: true });
  assert.equal(git(copy, 'rev-parse', 'HEAD'), second);
});
