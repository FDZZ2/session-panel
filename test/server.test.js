'use strict';
// Starts the real server on a throwaway port and folder, with the invented chats of the demo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { send, scene, halfDone, choose, extras, cleanEnv, SECRET } = require('../src/demo.js');

const PANEL = path.join(__dirname, '..', 'bin', 'panel.js'), PORT = 20000 + (process.pid % 20000);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')), data = path.join(dir, 'data'), projects = path.join(dir, 'projects');
const env = { ...cleanEnv(), PANEL_DATA: data, PANEL_PORT: String(PORT), PANEL_USAGE: '0', PANEL_UPDATES: '0', PANEL_CLAUDE_HOME: path.join(data, 'claude') };
let child;

function ask(route, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((done, fail) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path: route, method, headers: { Host: `localhost:${PORT}`, ...headers } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c)).on('end', () => done({ code: res.statusCode, headers: res.headers, text: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('error', fail); req.end(body);
  });
}
const post = (route, o, headers = {}) => ask(route, { method: 'POST', headers: { Origin: `http://localhost:${PORT}`, 'Content-Type': 'application/json', ...headers }, body: typeof o === 'string' ? o : JSON.stringify(o) });
const cards = async () => JSON.parse((await ask('/api/sessions')).text);
const boss = (args, input = '', id = 'demo-boss') => spawnSync(process.execPath, [PANEL, 'boss', ...args], { input, encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: id } });

test.before(async () => {
  scene(data, projects);
  extras(data);
  child = spawn(process.execPath, [PANEL, 'serve'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((done, fail) => { child.stdout.once('data', done); child.once('exit', () => fail(new Error('The server did not start'))); });
});
test.after(async () => {
  if (child.exitCode === null) { const gone = new Promise((r) => child.once('exit', r)); child.kill(); await gone; }
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

test('without a BOSS there is an invitation', async () => {
  const o = await cards();
  assert.equal(o.boss.set, false);
  assert.match(o.boss.invite, /boss claim$/);
  assert.ok(o.sessions.every((s) => s.look.kind === 'base'), 'without a main AI, everybody wears the base character');
  assert.equal((await post('/api/boss', { text: 'Hello' })).code, 409);
});

test('the BOSS is chosen from its own chat, and its AI gets a character per project', async () => {
  assert.equal(choose(data, 'claude', 'demo-boss').status, 0);
  const o = await cards(), of = (name) => o.sessions.find((s) => s.name === name);
  assert.equal(o.sessions.filter((s) => s.boss).length, 1);
  assert.deepEqual(of('Front desk').look, { character: 'quill', kind: 'boss', room: 'clock' });
  const mine = o.sessions.filter((s) => s.look.kind === 'project');
  assert.equal(mine.length, 5);
  assert.equal(new Set(mine.map((s) => s.look.color)).size, 5, 'the first projects have different colors');
  assert.ok(mine.every((s) => s.look.character === 'quill'));
  assert.equal(of('Quick question').look.kind, 'base');
  assert.equal(o.sessions.find((s) => s.ai === 'ChatGPT').look.character, 'echo');
  assert.equal(o.sessions.find((s) => s.ai === 'ChatGPT').look.kind, 'base');
  assert.deepEqual(o.sessions.find((s) => s.ai === 'Antigravity').look, { character: 'dew', kind: 'base', room: 'space' });
  assert.deepEqual((await cards()).sessions.map((s) => s.look), o.sessions.map((s) => s.look), 'looks do not change');
});

test('states, steps and nothing private', async () => {
  const r = await ask('/api/sessions'), o = JSON.parse(r.text), of = (name) => o.sessions.find((s) => s.name === name);
  assert.ok(!r.text.includes(SECRET));
  assert.ok(!r.text.includes('demo-recipes') && !r.text.includes('_key'), 'chat ids stay inside');
  assert.equal(of('Recipe search').state, 'working');
  assert.deepEqual(of('Recipe search').plan, { done: 1, total: 4 });
  assert.equal(of('Recipe search').model, 'Opus 5.6 · medium');
  assert.equal(of('Watering calendar').state, 'waiting');
  assert.equal(of('Map of sightings').question, true);
  assert.equal(of('New drum sounds').state, 'done');
});

test('"Got it" only dismisses a question', async () => {
  const o = await cards(), q = o.sessions.find((s) => s.question), p = o.sessions.find((s) => s.name === 'Watering calendar');
  assert.equal((await post('/api/seen', { id: p.id, ts: p.ts })).code, 409, 'a permission cannot be dismissed');
  assert.equal((await post('/api/seen', { id: q.id, ts: q.ts - 1 })).code, 409);
  assert.equal((await post('/api/seen', { id: 'zz', ts: 1 })).code, 400);
  assert.equal((await post('/api/seen', { id: q.id, ts: q.ts })).code, 200);
  assert.equal((await cards()).sessions.find((s) => s.id === q.id).state, 'done');
});

test('"Got it" on a chat that an error or a limit stopped: a helper leaves, another one rests, and both come back if they work', async () => {
  const agy = (id, e, more = {}) => send(data, 'antigravity', { conversationId: id, rootConversationId: id, cwd: path.join(projects, 'pond-app'), workspacePaths: [path.join(projects, 'pond-app')], modelName: 'gemini-4-neon-high', ...e }, more);
  const start = { hookEventName: 'PreInvocation', invocationNum: 0 }, stop = (error) => ({ hookEventName: 'Stop', terminationReason: 'ERROR', error }), helper = { CLAUDE_CODE_SESSION_ID: 'demo-atlas' };
  const before = (await cards()).sessions.map((s) => s.id), of = async () => (await cards()).sessions.filter((s) => !before.includes(s.id));
  agy('pond-helper', start, helper); agy('pond-helper', stop('Third-party quota reached.'), helper);
  agy('pond-normal', start); agy('pond-normal', stop(`${SECRET} broke`));
  const list = await of(), a = list.find((s) => s.caller), b = list.find((s) => !s.caller);
  assert.deepEqual([a.state, a.step, a.limit, a.error], ['waiting', 'Reached the usage limit', true, undefined]);
  assert.deepEqual([b.state, b.step, b.limit, b.error], ['waiting', 'Stopped by an error', undefined, true]);
  for (const c of [a, b]) { assert.equal((await post('/api/seen', { id: c.id, ts: c.ts - 1 })).code, 409); assert.equal((await post('/api/seen', { id: c.id, ts: c.ts })).code, 200); }
  const left = await of();
  assert.deepEqual(left.map((s) => [s.id, s.state, s.step, s.error, s.dismissed]), [[b.id, 'idle', 'Stopped by an error', undefined, undefined]]);
  agy('pond-helper', start, helper); agy('pond-normal', start);
  assert.deepEqual((await of()).map((s) => s.state), ['working', 'working']);
  for (const id of ['pond-helper', 'pond-normal']) fs.rmSync(path.join(data, 'sessions', 'antigravity', id), { recursive: true });
});

test('only this computer and only its own page', async () => {
  for (const Host of ['evil.example', '192.168.1.5', 'localhost.evil.example', `my-pc.tail1.ts.net`]) assert.equal((await ask('/api/sessions', { headers: { Host } })).code, 403, Host);
  assert.equal((await ask('/', { headers: { 'X-Forwarded-For': '1.2.3.4' } })).code, 403);
  assert.equal((await ask('/', { headers: { 'Tailscale-User-Login': 'a@b.c' } })).code, 403);
  assert.equal((await ask('/', { headers: { Host: 'my-pc.tail1.ts.net', 'Tailscale-User-Login': 'a@b.c' } })).code, 403);
  for (const headers of [{ Origin: 'https://evil.example' }, { Origin: 'null' }, { 'Content-Type': 'text/plain' }, { 'Sec-Fetch-Site': 'cross-site' }]) assert.equal((await post('/api/boss', { text: 'x' }, headers)).code, 403);
  assert.equal((await ask('/api/boss', { method: 'POST', body: '{}' })).code, 403, 'without Origin');
  assert.equal((await ask('/api/sessions', { method: 'DELETE' })).code, 405);
  assert.equal((await post('/api/update', { to: 'a'.repeat(40) }, { Origin: 'https://evil.example' })).code, 403);
  assert.equal((await post('/api/update', { to: 'a'.repeat(40) })).code, 409, 'only a version that the panel found');
  assert.equal((await post('/api/pending', { key: 'a' }, { Origin: 'https://evil.example' })).code, 403);
  assert.equal((await post('/api/pending', { key: 'a' })).code, 409, 'only a notice that is there');
});

test('files: only the ones in public, with a strict policy', async () => {
  const r = await ask('/');
  assert.equal(r.code, 200);
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
  assert.ok(!/unsafe|\bdata:/.test(r.headers['content-security-policy']));
  assert.equal(r.headers['access-control-allow-origin'], undefined);
  for (const p of ['/../package.json', '/..%2fpackage.json', '/data/config.json', '/.env', '/server.js', '/public/index.html', '//x']) assert.equal((await ask(p)).code, 404, p);
  for (const [f, type] of [['app.webmanifest', 'application/manifest+json'], ['app-paper.webmanifest', 'application/manifest+json'], ['sw.js', 'text/javascript'], ['icon-512.png', 'image/png'], ['icon.svg', 'image/svg+xml']]) {
    const x = await ask(`/${f}`); assert.equal(x.code, 200, f); assert.ok(x.headers['content-type'].startsWith(type));
  }
});

test('the commands that the page gives work when pasted in any terminal, from any folder', async () => {
  const page = await ask('/offline.html'), text = /<code>(.+)<\/code>/.exec(page.text)[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  assert.equal(page.code, 200); assert.equal(text, `node "${PANEL}" start`); assert.ok(!page.text.includes('{{'));
  const shells = process.platform === 'win32' ? [['cmd.exe', '/d', '/s', '/c'], ['powershell.exe', '-NoProfile', '-Command']] : [['sh', '-c']];
  for (const [sh, ...args] of shells) {
    const r = spawnSync(sh, [...args, sh === 'cmd.exe' ? `"${text} --no-open"` : `${text} --no-open`], { cwd: os.tmpdir(), encoding: 'utf8', windowsVerbatimArguments: sh === 'cmd.exe', env });
    assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /already running/, sh);
  }
  const sw = await ask('/sw.js'); assert.match(sw.text, /'panel-off-[0-9a-f]{8}'/); assert.ok(sw.text.includes("'/offline-copy.js'"));
  const { fingerprint } = require('../src/access.js'), config = path.join(data, 'config.json'), before = fs.existsSync(config) ? fs.readFileSync(config, 'utf8') : null;
  try { // the phone: the same page and list, without the folder of the computer
    fs.writeFileSync(config, JSON.stringify({ ...JSON.parse(before || '{}'), owner: fingerprint('a@b.c') }));
    const headers = { Host: 'my-pc.tail1.ts.net', 'Tailscale-User-Login': 'a@b.c' }, away = await ask('/offline.html', { headers });
    assert.equal(away.code, 200); assert.ok(!away.text.includes(PANEL)); assert.match(away.text, /in the folder of the panel/); assert.ok(!away.text.includes('{{'));
    assert.notEqual((await ask('/sw.js', { headers })).text, sw.text);
  } finally { if (before === null) fs.rmSync(config, { force: true }); else fs.writeFileSync(config, before); }
});

test('the server only listens on this computer', async () => {
  const other = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal);
  if (!other) return;
  const answered = await new Promise((done) => { const q = http.get({ host: other.address, port: PORT, timeout: 1500 }, () => done(true)); q.on('error', () => done(false)).on('timeout', () => { q.destroy(); done(false); }); });
  assert.equal(answered, false);
});

test('mailbox of the BOSS, there and back', async () => {
  assert.equal((await post('/api/boss', { text: '  ' })).code, 400);
  assert.equal((await post('/api/boss', 'nope')).code, 400);
  assert.equal((await post('/api/boss', { text: 'x'.repeat(4001) })).code, 413);
  assert.equal((await post('/api/boss', { text: 'How is it going?' })).code, 200);
  assert.match(boss(['check'], '', 'demo-music').stdout, /Only the BOSS chat/);
  const wait = boss(['wait']);
  assert.equal(wait.status, 0);
  assert.match(wait.stdout, /How is it going\?/);
  assert.match(wait.stdout, /cannot approve permissions/);
  assert.match(boss(['check']).stdout, /No new messages/);

  const good = path.join(projects, 'result.txt'), bad = path.join(projects, '.env'), html = path.join(projects, 'page.html');
  fs.mkdirSync(projects, { recursive: true }); fs.writeFileSync(good, 'fine'); fs.writeFileSync(bad, 'A=1'); fs.writeFileSync(html, '<script>1</script>');
  assert.match(boss(['reply', '--file', bad], 'x').stdout, /cannot be sent/);
  assert.equal(boss(['reply', '--file', bad], 'x').status, 1);
  assert.match(boss(['reply', '--file', PANEL], 'x').stdout, /cannot be sent/);
  assert.equal(boss(['reply', '--file', good, '--file', html], 'All good: ñ ✓').status, 0);
  const o = JSON.parse((await ask('/api/boss')).text), last = o.messages.at(-1);
  assert.equal(last.text, 'All good: ñ ✓');
  assert.ok(!JSON.stringify(o).includes('projects'), 'no folders of the computer');
  const [a, b] = last.files;
  const x = await ask(`/api/boss/file/${a.id}`), y = await ask(`/api/boss/file/${b.id}`);
  assert.equal(x.text, 'fine'); assert.match(x.headers['content-disposition'], /^inline/);
  assert.match(y.headers['content-disposition'], /^attachment/); assert.equal(y.headers['content-type'], 'application/octet-stream');
  assert.equal((await ask('/api/boss/file/../session.json')).code, 404);
});

test('a few messages per minute at most', async () => {
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await post('/api/boss', { text: `m${i}` })).code);
  assert.ok(codes.includes(429));
});

test('another AI can be the BOSS, and the characters follow it', async () => {
  assert.equal(choose(data, 'codex', 'demo-codex-1').status, 0);
  const o = await cards(), chief = o.sessions.find((s) => s.boss);
  assert.deepEqual(chief.look, { character: 'echo', kind: 'boss', room: 'clock' });
  assert.equal(o.boss.wakes, false);
  assert.ok(o.sessions.filter((s) => s.ai === 'Claude').every((s) => s.look.kind === 'base'));
  assert.match(spawnSync(process.execPath, [PANEL, 'boss', 'release'], { encoding: 'utf8', env: { ...env, CODEX_THREAD_ID: 'demo-codex-1' } }).stdout, /no longer/);
  assert.equal((await cards()).boss.set, false);
});

test('a chat that a limit stopped is marked as half done, until the person says that it is not needed', async () => {
  halfDone(data, projects);
  const of = async (name) => (await cards()).sessions.find((s) => s.name === name), press = (s) => post('/api/seen', { id: s.id, ts: s.ts });
  const see = (s) => [s.state, !!s.limit, s.half];
  assert.deepEqual(see(await of('seed-library')), ['waiting', true, {}], 'without its limits, nothing is said of when it returns');
  assert.deepEqual(see(await of('tide-tables')), ['idle', false, {}]);
  assert.equal((await press(await of('seed-library'))).code, 200); // "Got it"
  assert.deepEqual(see(await of('seed-library')), ['idle', false, {}]);
  assert.equal((await press(await of('seed-library'))).code, 200); // "Not needed"
  const last = await of('seed-library');
  assert.deepEqual(see(last), ['idle', false, undefined]);
  assert.equal((await press(last)).code, 409);
});

test('status and stop see this panel', () => {
  const run = (c) => spawnSync(process.execPath, [PANEL, c], { encoding: 'utf8', env });
  assert.match(run('status').stdout, /^Running/);
  assert.match(run('stop').stdout, /Stopped/);
  assert.match(run('status').stdout, /^Not running/);
});
test('a notice closed in the page stays closed when the panel starts again', async () => {
  const own = path.join(dir, 'again'), codex = path.join(own, 'codex'), e = { ...env, PANEL_DATA: path.join(own, 'data'), PANEL_HOME: own, PANEL_CODEX_HOME: codex, PANEL_ONLY_PATH: '1', PATH: own, Path: own };
  for (const [file, o] of [[path.join(own, 'data', 'config.json'), { connected: ['codex'] }], [path.join(codex, 'hooks.json'), {}]]) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(o)); }
  const visit = async (work) => {
    const p = spawn(process.execPath, [PANEL, 'serve'], { env: e, stdio: ['ignore', 'pipe', 'inherit'] });
    try { await new Promise((done, fail) => { p.stdout.once('data', done); p.once('exit', () => fail(new Error('The server did not start'))); }); return await work((await cards()).pending); } finally { if (p.exitCode === null) { const gone = new Promise((r) => p.once('exit', r)); p.kill(); await gone; } }
  };
  await visit(async (n) => { assert.deepEqual(n.names, ['Codex']); assert.equal((await post('/api/pending', { key: n.key })).code, 200); assert.equal((await cards()).pending, null); });
  await visit((n) => assert.equal(n, null));
  assert.match(spawnSync(process.execPath, [PANEL, 'status'], { encoding: 'utf8', env: e }).stdout, /One more step for Codex: node ".*panel\.js" install codex/, 'it can still be found');
  fs.writeFileSync(path.join(own, 'data', 'config.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(own, 'data', 'config.json'), 'utf8')), connected: ['codex', 'gemini'] }));
  await visit((n) => assert.deepEqual(n.names, ['Gemini CLI']));
});
