'use strict';
// The panel has to be complete with any single AI, with several and with none. Throwaway folders only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { send, cleanEnv } = require('../src/demo.js');

const ROOT = path.join(__dirname, '..'), PANEL = path.join(ROOT, 'bin', 'panel.js');
const AIS = {
  claude: { character: 'quill', product: 'Claude Code', provider: 'claude', env: 'CLAUDE_CODE_SESSION_ID', folder: 'claude',
    turn: (id, cwd) => ({ session_id: id, cwd, hook_event_name: 'UserPromptSubmit' }), stop: (id, cwd, text) => ({ session_id: id, cwd, hook_event_name: 'Stop', last_assistant_message: text }) },
  codex: { character: 'echo', product: 'Codex', provider: 'codex', env: 'CODEX_THREAD_ID', folder: 'codex',
    turn: (id, cwd) => ({ session_id: id, cwd, hook_event_name: 'UserPromptSubmit' }), stop: (id, cwd, text) => ({ session_id: id, cwd, hook_event_name: 'Stop', last_assistant_message: text }) },
  antigravity: { character: 'dew', product: 'Antigravity', provider: 'antigravity', env: 'ANTIGRAVITY_ROOT_CONVERSATION_ID', folder: 'gemini/antigravity-cli',
    turn: (id, cwd) => ({ conversationId: id, cwd, hookEventName: 'PreInvocation', invocationNum: 0 }), stop: (id, cwd) => ({ conversationId: id, cwd, hookEventName: 'Stop', terminationReason: 'DONE', fullyIdle: true }) },
};
function computer(t, ...installed) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const has = (ai) => fs.mkdirSync(path.join(d, AIS[ai].folder), { recursive: true });
  installed.forEach(has);
  const data = path.join(d, 'data');
  const env = { ...cleanEnv(), PANEL_DATA: data, PANEL_HOME: d, PANEL_CLAUDE_HOME: path.join(d, 'claude'), PANEL_CODEX_HOME: path.join(d, 'codex'), PANEL_GEMINI_HOME: path.join(d, 'gemini'), PANEL_ONLY_PATH: '1', PANEL_USAGE: '0', PANEL_UPDATES: '0', PATH: '', Path: '' };
  const node = (args, extra = {}) => { const r = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...env, ...extra }, input: '' }); return { code: r.status, out: r.stdout + r.stderr }; };
  return {
    d, has, node, panel: (...args) => node([PANEL, ...args]),
    chat: (ai, id, project, extra) => send(data, ai, AIS[ai].turn(id, path.join(d, project)), extra),
    stop: (ai, id, project, text, extra) => send(data, ai, AIS[ai].stop(id, path.join(d, project), text), extra),
    see: () => JSON.parse(node(['-e', `console.log(JSON.stringify(require(${JSON.stringify(path.join(ROOT, 'src', 'server.js'))}).overview()))`]).out),
    config: () => JSON.parse(fs.readFileSync(path.join(data, 'config.json'), 'utf8')),
  };
}

for (const [ai, a] of Object.entries(AIS)) {
  test(`only ${a.product}: nothing is missing and nothing about the others appears`, (t) => {
    const c = computer(t, ai), r = c.panel('install', '--yes');
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(c.config(), { connected: [ai], mainAi: ai });
    for (const other of Object.values(AIS)) if (other !== a) assert.ok(!r.out.includes(other.product), `${other.product} is mentioned`);

    let o = c.see();
    assert.deepEqual([o.hooks, o.tools, o.sessions, o.usage], [true, [a.product], [], []]);
    c.chat(ai, 'chat-one', 'garden'); c.chat(ai, 'chat-two', 'recipes'); c.stop(ai, 'chat-two', 'recipes', 'Done.');
    o = c.see();
    assert.deepEqual(o.sessions.map((s) => s.state).sort(), ['done', 'working']);
    assert.ok(o.sessions.every((s) => s.look.character === a.character && s.look.kind === 'project'), 'every project gets its redesign');
    assert.notEqual(o.sessions[0].look.color, o.sessions[1].look.color);

    const claim = c.node([PANEL, 'boss', 'claim'], { [a.env]: 'chat-one' });
    assert.equal(claim.code, 0, claim.out);
    o = c.see();
    assert.deepEqual(o.sessions.find((s) => s.boss).look, { character: a.character, kind: 'boss', room: 'clock' });
    assert.equal(o.boss.wakes, ai === 'claude');
    assert.match(claim.out, ai === 'claude' ? /boss wait/ : /cannot be woken up[\s\S]*boss check/);
  });
}

test('another AI can be added later without installing again', (t) => {
  const c = computer(t, 'codex');
  c.panel('install', '--yes'); c.chat('codex', 'chat-one', 'garden');
  const before = c.see().sessions[0].look;
  c.has('antigravity');
  const r = c.panel('install', '--yes');
  assert.match(r.out, /Codex: already connected/); assert.match(r.out, /Antigravity: connected/);
  assert.deepEqual(c.config(), { connected: ['codex', 'antigravity'], mainAi: 'codex' });
  c.chat('antigravity', 'chat-two', 'garden');
  const o = c.see();
  assert.deepEqual(o.sessions.find((s) => s.ai === 'ChatGPT').look, before, 'the first one keeps its characters');
  assert.equal(o.sessions.find((s) => s.ai === 'Antigravity').look.kind, 'base');
});

test('without any AI, it says how to begin', (t) => {
  const c = computer(t), o = c.see();
  assert.deepEqual([o.hooks, o.tools, o.sessions, o.usage, o.boss.set], [false, [], [], [], false]);
  assert.equal(o.connect, undefined, 'the phone does not get the folder');
  assert.match(c.node(['-e', `console.log(require(${JSON.stringify(path.join(ROOT, 'src', 'server.js'))}).overview(true).connect)`]).out, /^node ".+panel\.js" install$/m);
  assert.match(c.panel('install', '--yes').out, /One is enough/);
});

test('a task handed to another AI says who called it, and finishing never asks for the person', (t) => {
  for (const [from, to] of [['claude', 'codex'], ['claude', 'antigravity'], ['codex', 'claude'], ['codex', 'antigravity'], ['antigravity', 'claude'], ['antigravity', 'codex']]) {
    const c = computer(t), env = { [AIS[from].env]: 'chat-caller' };
    c.chat(from, 'chat-caller', 'garden'); c.chat(to, 'chat-helper', 'garden', env);
    const of = () => { const s = c.see().sessions, main = s.find((x) => !x.caller); return { main, helper: s.find((x) => x !== main) }; };
    let { main, helper } = of();
    assert.deepEqual(helper.caller, { ai: main.ai, id: main.id, name: main.name }, `${from} to ${to}`);
    assert.equal(helper.look.kind, 'base'); assert.equal(helper.state, 'working');
    c.stop(to, 'chat-helper', 'garden', 'Shall I go on?', env);
    ({ helper } = of());
    assert.deepEqual([helper.state, helper.step, helper.question], ['done', 'Finished its task', undefined]);
  }
});

test('a chat with its own variable, or with several, is not called by anybody', (t) => {
  const c = computer(t);
  c.chat('claude', 'chat-one', 'garden', { CLAUDE_CODE_SESSION_ID: 'chat-old' });
  c.chat('claude', 'chat-two', 'garden', { CODEX_THREAD_ID: 'chat-aaa', ANTIGRAVITY_ROOT_CONVERSATION_ID: 'chat-bbb' });
  assert.ok(c.see().sessions.every((s) => !s.caller));
});

test('a Codex chat without a project is not named after a stray letter', () => {
  const { projectOf } = require('../src/projects.js');
  const at = (...p) => projectOf(path.join(os.tmpdir(), 'Codex', '2026-01-31', ...p));
  assert.deepEqual(at('h'), { root: null, name: '', title: null });
  assert.equal(at('new-chat-2').title, null);
  assert.equal(at('plan-my-garden', 'work').title, 'Plan my garden');
  assert.equal(projectOf(path.join(os.tmpdir(), 'Codex', 'garden')).name, 'garden');
});
test('an Antigravity chat without a project is not named after its scratch folder', () => {
  const { projectOf } = require('../src/projects.js');
  for (const d of ['antigravity', 'antigravity-cli']) assert.deepEqual(projectOf(path.join(os.tmpdir(), '.gemini', d, 'brain', 'x1', 'scratch')), { root: null, name: '' });
  assert.equal(projectOf(path.join(os.tmpdir(), 'garden', 'scratch')).name, 'scratch');
});

const ID = (n) => `0199aaaa-bbbb-7ccc-8ddd-00000000000${n}`;
function home(t, name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')), old = process.env[name];
  process.env[name] = dir;
  t.after(() => { if (old === undefined) delete process.env[name]; else process.env[name] = old; fs.rmSync(dir, { recursive: true, force: true }); });
  return (...p) => { const f = path.join(dir, ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); return f; };
}
test('Codex: a deleted chat goes away, an archived one stays', (t) => {
  const put = home(t, 'PANEL_CODEX_HOME'), { deleted } = require('../src/adapters/codex.js'), now = Date.now();
  assert.equal(deleted(ID(1), false, now), null, 'no folder, nothing deleted');
  const day = ['sessions', '2026', '01', '31'], name = (n) => `rollout-2026-01-31T10-00-00-${ID(n)}.jsonl`;
  const one = put(...day, name(1)), two = put(...day, name(2)); put(...day, name(3));
  assert.deepEqual([1, 2, 4].map((n) => deleted(ID(n), false, now + 60e3)), [false, false, true]);
  fs.rmSync(one); fs.rmSync(two); put('archived_sessions', name(2));
  assert.deepEqual([1, 2, 3].map((n) => deleted(ID(n), false, now + 61e3)), [true, false, false]);
  put(...day, name(4));
  assert.deepEqual([deleted(ID(4), false, now + 67e3), deleted(ID(4), true, now + 67e3)], [true, false], 'a new chat is looked for sooner');
  assert.equal(deleted('demo-codex-1'), null);
});
test('Antigravity: a chat without its file, in the app or the CLI, was deleted', (t) => {
  const put = home(t, 'PANEL_GEMINI_HOME'), { deleted } = require('../src/adapters/antigravity.js');
  assert.equal(deleted(ID(1)), null, 'no folder, nothing deleted');
  put('antigravity', 'conversations', `${ID(1)}.db`); put('antigravity-cli', 'conversations', `${ID(2)}.db`);
  assert.deepEqual([1, 2, 3].map((n) => deleted(ID(n))), [false, false, true]);
});
test('a chat that has just begun is shown before its file exists', (t) => {
  const c = computer(t), put = (f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); };
  put(path.join(c.d, 'codex', 'sessions', '2026', '01', '31', `rollout-2026-01-31T10-00-00-${ID(1)}.jsonl`));
  c.chat('codex', ID(2), 'garden');
  assert.equal(c.see().sessions.length, 1);
  const dir = path.join(c.d, 'data', 'sessions', 'codex', ID(2));
  for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f), o = JSON.parse(fs.readFileSync(p, 'utf8')); fs.writeFileSync(p, JSON.stringify({ ...o, ts: o.ts - 5 * 60e3 })); }
  assert.equal(c.see().sessions.length, 0);
});
test('Codex says the title of its chats; the first message is never used', () => {
  const T = require('../src/titles.js'), asks = [];
  const titleOf = T.create(() => ({ file: 'x', args: [] }), (_c, source, done) => asks.push({ source, done }));
  const chats = [{ id: ID(1), ts: 1000 }, { id: ID(2), ts: 900 }, { id: 'demo-codex-1', ts: 1000 }], now = Date.now();
  assert.equal(titleOf(chats, now)(ID(1)), '');
  assert.ok(asks[0].source.input.includes(ID(1)) && !asks[0].source.input.includes('demo-codex-1'));
  const one = JSON.stringify({ id: 1, result: { thread: { name: 'Plan the garden', preview: 'SECRET-TEXT' } } }) + '\n', two = JSON.stringify({ id: 2, result: { thread: { name: null, preview: 'SECRET-TEXT' } } }) + '\n';
  assert.deepEqual([asks[0].source.until.test(two), asks[0].source.until.test(two + one)], [false, true], 'they can come in any order');
  asks[0].done(two + one);
  assert.deepEqual([ID(1), ID(2)].map(titleOf(chats, now + 1000)), ['Plan the garden', '']);
  titleOf(chats, now + 10 * 60e3); assert.equal(asks.length, 1, 'nothing new, nothing asked');
  titleOf([{ id: ID(1), ts: now + 1 }], now + 60e3); assert.equal(asks.length, 1, 'at most every 5 minutes');
  titleOf([{ id: ID(1), ts: now + 1 }], now + 6 * 60e3); assert.equal(asks.length, 2);
  asks[1].done(''); titleOf([{ id: ID(3), ts: now }], now + 9 * 60e3); assert.equal(asks.length, 2, 'after a failure it waits');
});
test('a chat whose file was seen goes away as soon as it is deleted, not when it is archived', (t) => {
  const c = computer(t), day = path.join(c.d, 'codex', 'sessions', '2026', '01', '31'), old = path.join(c.d, 'codex', 'archived_sessions');
  const file = (n) => `rollout-2026-01-31T10-00-00-${ID(n)}.jsonl`, db = path.join(c.d, 'gemini', 'antigravity', 'conversations');
  for (const d of [day, old, db]) fs.mkdirSync(d, { recursive: true });
  for (const n of [1, 2, 3]) fs.writeFileSync(path.join(day, file(n)), '');
  for (const n of [5, 6]) fs.writeFileSync(path.join(db, `${ID(n)}.db`), '');
  for (const n of [1, 2, 4]) c.chat('codex', ID(n), `p${n}`); // the fourth has no file yet
  c.chat('antigravity', ID(5), 'p5');
  const r = c.node(['-e', `const fs = require('fs'), { overview } = require(${JSON.stringify(path.join(ROOT, 'src', 'server.js'))}), see = () => overview().sessions.map((s) => s.project).sort().join();
    const out = [see()], [day, old, db, one, two, five] = ${JSON.stringify([day, old, db, file(1), file(2), `${ID(5)}.db`])}, j = require('path').join;
    fs.rmSync(j(day, one)); fs.renameSync(j(day, two), j(old, two)); fs.rmSync(j(db, five)); out.push(see(), see()); console.log(out.join(' '))`]);
  assert.equal(r.out.trim(), 'p1,p2,p4,p5 p2,p4 p2,p4');
});
// Where each AI keeps the file of a chat.
const FILE = {
  claude: (n) => ['claude', 'projects', '-garden', `${ID(n)}.jsonl`], codex: (n) => ['codex', 'sessions', '2026', '01', '31', `rollout-2026-01-31T10-00-00-${ID(n)}.jsonl`],
  antigravity: (n) => ['gemini', 'antigravity', 'conversations', `${ID(n)}.db`],
};
// Runs steps in one panel, with a clock that the test moves. see(seconds) says what the page would get then.
const steps = (c, body) => {
  const r = c.node(['-e', `const fs = require('fs'), start = Date.now(); let at = 0; Date.now = () => start + at * 1000;
    const { overview } = require(${JSON.stringify(path.join(ROOT, 'src', 'server.js'))}), out = [];
    const see = (s) => { at = s; const { boss: b, sessions } = overview(); out.push(b.set ? 'boss' : b.deleted && /boss claim$/.test(b.invite) ? 'deleted' : 'none'); return sessions; };
    ${body}; console.log(out.join())`]);
  return r.out.trim();
};
for (const [ai, a] of Object.entries(AIS)) {
  const setup = (t) => {
    const c = computer(t, ai), file = (n) => path.join(c.d, ...FILE[ai](n)), put = (n) => { fs.mkdirSync(path.dirname(file(n)), { recursive: true }); fs.writeFileSync(file(n), ''); };
    return { c, put, file: (n) => JSON.stringify(file(n)), claim: (n) => assert.equal(c.node([PANEL, 'boss', 'claim'], { [a.env]: ID(n) }).code, 0) };
  };
  test(`${a.product}: the BOSS is over when its chat is deleted, not when it is closed, and the page gets the message for a new one`, (t) => {
    const { c, put, file, claim } = setup(t);
    c.chat(ai, ID(1), 'garden'); put(1); claim(1); // it is the only chat of this AI
    assert.equal(steps(c, `see(0); see(3600); see(5 * 864e2); fs.rmSync(${file(1)}); see(5 * 864e2 + 1); see(5 * 864e2 + 5); const s = see(5 * 864e2 + 12); if (s.length) out.push('still there'); see(5 * 864e2 + 600)`),
      'boss,boss,boss,boss,boss,deleted,deleted');
    assert.equal(steps(c, `see(0); see(11); fs.writeFileSync(${file(1)}, ''); see(60); see(120)`), 'boss,deleted,boss,boss', 'deleted with the panel off; and back, if its file is back');
    fs.rmSync(JSON.parse(file(1)));
    c.chat(ai, ID(2), 'garden'); put(2); claim(2);
    assert.equal(steps(c, 'see(0); see(60)'), 'boss,boss', 'the new one');
  });
  test(`${a.product}: with any doubt, the BOSS stays`, (t) => {
    const { c, put, file, claim } = setup(t), session = path.join(c.d, 'data', 'boss', 'session.json');
    c.chat(ai, ID(1), 'garden'); put(1); claim(1); c.chat(ai, ID(2), 'recipes'); put(2);
    const moved = JSON.stringify(path.join(c.d, 'moved')), root = JSON.stringify(path.join(c.d, FILE[ai](1)[0]));
    assert.equal(steps(c, `see(0); fs.renameSync(${file(1)}, ${moved}); see(5); fs.renameSync(${moved}, ${file(1)}); see(12); see(60)`), 'boss,boss,boss,boss', 'only being moved');
    assert.equal(steps(c, `see(0); fs.renameSync(${root}, ${moved}); see(60); see(120); fs.renameSync(${moved}, ${root}); see(180)`), 'boss,boss,boss,boss', 'the whole folder is away');
    const saved = JSON.parse(fs.readFileSync(session, 'utf8'));
    fs.writeFileSync(session, JSON.stringify({ ...saved, home: path.join(c.d, 'another') })); fs.rmSync(JSON.parse(file(1)));
    assert.equal(steps(c, 'see(0); see(3600)'), 'boss,boss', 'its chats are in another folder');
    // Chosen with a version that did not note where the chat is.
    fs.writeFileSync(session, JSON.stringify({ source: ai, id: ID(1), ts: saved.ts }));
    assert.equal(steps(c, 'see(0); see(60); see(300); see(320)'), 'boss,boss,boss,deleted', 'not while it may have just begun');
    fs.rmSync(JSON.parse(file(2))); put(3);
    assert.equal(steps(c, 'see(300); see(320)'), 'boss,boss', 'no known chat has its file there');
  });
}
test('Codex: an archived BOSS is still the BOSS', (t) => {
  const c = computer(t, 'codex'), from = path.join(c.d, ...FILE.codex(1)), to = path.join(c.d, 'codex', 'archived_sessions', path.basename(from));
  for (const f of [from, to]) fs.mkdirSync(path.dirname(f), { recursive: true });
  c.chat('codex', ID(1), 'garden'); fs.writeFileSync(from, ''); assert.equal(c.node([PANEL, 'boss', 'claim'], { CODEX_THREAD_ID: ID(1) }).code, 0);
  assert.equal(steps(c, `see(0); fs.renameSync(${JSON.stringify(from)}, ${JSON.stringify(to)}); see(60); see(120); fs.rmSync(${JSON.stringify(to)}); see(180); see(200)`), 'boss,boss,boss,boss,deleted');
});
for (const [ai, a] of Object.entries(AIS)) test(`the ${a.product} BOSS designs its projects, and nothing changes by itself`, (t) => {
  const c = computer(t, ai); c.panel('install', '--yes');
  c.chat(ai, 'chat-one', 'garden'); c.chat(ai, 'chat-two', 'recipes');
  const cli = (order, body) => { const r = spawnSync(process.execPath, [PANEL, 'design', ...order], { encoding: 'utf8', input: body ? JSON.stringify(body) : '', env: { ...cleanEnv(), PANEL_DATA: path.join(c.d, 'data'), PANEL_HOME: c.d, PANEL_CLAUDE_HOME: path.join(c.d, 'claude'), PANEL_CODEX_HOME: path.join(c.d, 'codex'), PANEL_GEMINI_HOME: path.join(c.d, 'gemini') } }); return { code: r.status, out: r.stdout + r.stderr }; };
  const look = (name) => c.see().sessions.find((s) => s.project === name).look, before = look('recipes');
  assert.match(c.node([PANEL, 'boss', 'claim'], { [a.env]: 'chat-boss' }).out, /2 projects have no design yet[\s\S]*panel\.js" design/);
  assert.match(cli([]).out, /no design {2}garden[\s\S]*character-design\.md/);
  const mine = { project: 'garden', color: '#2f8f6b', hat: { palette: { a: '#ffffff' }, rows: ['aaaaaa', 'aaaaaa'] }, tool: 'book', room: 'house' };
  const file = path.join(c.d, 'designs.json'); fs.writeFileSync(file, JSON.stringify(mine));
  const seen = cli(['preview', file]); assert.equal(seen.code, 0); assert.match(seen.out, /both styles/); assert.ok(fs.statSync(path.join(c.d, 'data', 'design-preview.png')).size > 1000);
  assert.match(cli(['save', file + 'x']).out, /cannot be read/);
  assert.notEqual(look('garden').color, '#2f8f6b', 'a preview saves nothing');
  assert.equal(cli(['save'], [mine]).code, 0);
  assert.deepEqual([look('garden').color, look('garden').hat, look('garden').character], ['#2f8f6b', mine.hat, a.character]);
  assert.deepEqual(look('recipes'), before, 'the others stay as they were');
  assert.match(cli(['save'], { ...mine, color: 'red' }).out, /Already designed: garden/);
  assert.equal(cli(['save', '--replace'], { ...mine, color: 'red' }).code, 0); assert.equal(look('garden').color, 'red');
  assert.match(cli(['save'], { ...mine, project: 'recipes', hat: 'crown' }).out, /Nothing was saved: recipes: hat/);
  assert.match(cli(['save'], { ...mine, project: 'other' }).out, /not in the list/);
  assert.equal(cli(['reset', 'garden']).code, 0); assert.ok(typeof look('garden').hat === 'string');
});
test('a chat without a project never shows the internal folder of its AI, in any of the three', (t) => {
  const folders = {
    claude: ['Claude-Data', 'id1', 'scratch-workspaces', 'id2', 'id3', 'scratch-2026-01-31-abc123'],
    codex: ['Documents', 'Codex', '2026-01-31', 'h'],
    antigravity: ['.gemini', 'antigravity', 'brain', 'id1', 'scratch'],
  };
  for (const [ai, folder] of Object.entries(folders)) {
    const c = computer(t, ai); c.panel('install', '--yes');
    c.chat(ai, 'chat-loose', path.join(...folder)); c.chat(ai, 'chat-garden', 'garden');
    const o = c.see(), loose = o.sessions.find((s) => !s.project);
    assert.deepEqual([o.sessions.length, loose.name, loose.look.kind], [2, `${{ claude: 'Claude', codex: 'ChatGPT', antigravity: 'Antigravity' }[ai]} chat`, 'base'], ai);
    assert.ok(!/No project|scratch|brain|id[123]|2026-01/.test(JSON.stringify(o)), ai);
    const list = c.panel('design').out;
    assert.ok(list.includes('garden') && !list.includes(folder.at(-2)), 'it is not offered for a design');
  }
  const { projectOf } = require('../src/projects.js');
  assert.equal(projectOf(path.join(os.tmpdir(), 'scratch-workspaces')).name, 'scratch-workspaces');
  assert.equal(projectOf(path.join(os.tmpdir(), 'scratch-pad')).name, 'scratch-pad');
  const { movedTo } = require('../src/projects.js'), to = path.join(path.parse(ROOT).root, 'invented-work', 'Library', 'garden');
  assert.equal(movedTo(os.homedir(), [to]), to, 'an ordinary folder with that name counts');
});

// These folders do not exist and are not inside the temporary one, which never counts as a place of work.
const WORK = path.join(path.parse(ROOT).root, 'invented-work'), work = (name) => path.join(WORK, name);
const LOOSE = {
  claude: ['Claude-Data', 'x1', 'scratch-workspaces', 'x2', 'x3', 'scratch-2026-01-31-abc123'],
  codex: ['Documents', 'Codex', '2026-01-31', 'some-words'], antigravity: ['.gemini', 'antigravity', 'brain', 'x1', 'scratch'],
};
for (const [ai, a] of Object.entries(AIS)) test(`a loose ${a.product} chat takes the project it goes to work in, and keeps it`, (t) => {
  const c = computer(t, ai); c.panel('install', '--yes');
  const data = path.join(c.d, 'data'), loose = path.join(c.d, ...LOOSE[ai]), one = () => { const s = c.see().sessions; assert.equal(s.length, 1); return s[0]; };
  const say = (folder, more, extra) => { const r = send(data, ai, { ...a.turn('chat-moves', folder), ...more }, extra); assert.deepEqual([r.code, r.err], [0, '']); };
  const origin = () => JSON.parse(fs.readFileSync(path.join(data, 'sessions', ai, 'chat-moves', 'origin.json'), 'utf8'));
  say(loose); const before = origin();
  assert.deepEqual([one().project, one().look.kind], ['', 'base']);
  say(path.join(os.tmpdir(), 'some-output')); say(path.join(os.homedir(), `.${a.folder.split('/')[0]}`, 'things')); say(path.dirname(os.homedir()));
  assert.equal(one().project, '', 'internal and temporary folders are not a project');
  say(work('garden'));
  assert.deepEqual([one().project, one().look.kind, one().look.character], ['garden', 'project', a.character]);
  assert.deepEqual(origin(), { ...before, folder: work('garden') });
  assert.match(c.panel('design').out, /no design {2}garden/);
  const look = one().look;
  say(work('recipes')); say(loose); c.stop(ai, 'chat-moves', '', 'Done.');
  assert.deepEqual([one().project, one().look], ['garden', look], 'neither to another project nor back');
  if (ai !== 'antigravity') { send(data, ai, { session_id: 'chat-moves', cwd: loose, hook_event_name: 'SessionEnd' }); assert.equal(one().project, 'garden', 'closed'); }
});
test('a chat that began in a project does not move, in any of the three', (t) => {
  for (const [ai, a] of Object.entries(AIS)) {
    const c = computer(t, ai), data = path.join(c.d, 'data');
    for (const f of [work('garden'), work('recipes'), path.join(c.d, ...LOOSE[ai])]) send(data, ai, a.turn('chat-stays', f));
    assert.equal(c.see().sessions[0].project, 'garden', ai);
  }
});
test('a loose chat called by another AI takes the project but keeps the base character and its caller', (t) => {
  for (const [from, to] of [['claude', 'codex'], ['codex', 'antigravity'], ['antigravity', 'claude']]) {
    const c = computer(t, to), data = path.join(c.d, 'data'), env = { [AIS[from].env]: 'chat-caller' }; c.panel('install', '--yes');
    send(data, to, AIS[to].turn('chat-helper', path.join(c.d, ...LOOSE[to])), env); send(data, to, AIS[to].turn('chat-helper', work('garden')), env);
    const s = c.see().sessions[0];
    assert.deepEqual([s.project, s.look.kind, s.look.character, !!s.caller], ['garden', 'base', AIS[to].character, true], to);
    assert.doesNotMatch(c.panel('design').out, /garden/);
  }
});
test('Antigravity: the open workspace counts even if cwd is internal, and a helper does not move the chat', (t) => {
  const c = computer(t, 'antigravity'), data = path.join(c.d, 'data'), a = AIS.antigravity, loose = path.join(c.d, ...LOOSE.antigravity);
  send(data, 'antigravity', { ...a.turn('chat-space', loose), workspacePaths: [loose] });
  send(data, 'antigravity', { ...a.turn('chat-child', work('recipes')), rootConversationId: 'chat-space' });
  assert.equal(c.see().sessions[0].project, '');
  send(data, 'antigravity', { ...a.turn('chat-space', loose), workspacePaths: [loose, work('garden')] });
  assert.equal(c.see().sessions[0].project, 'garden');
});
test("Claude: its record moves a loose chat that was already saved, and it stays after closing", (t) => {
  const c = computer(t, 'claude'); c.panel('install', '--yes');
  const loose = path.join(c.d, ...LOOSE.claude), file = path.join(c.d, 'claude', 'sessions', '1.json'), now = Date.now();
  send(path.join(c.d, 'data'), 'claude', AIS.claude.turn('chat-moves', loose));
  const record = (cwd) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify({ pid: process.pid, sessionId: 'chat-moves', cwd, status: 'busy', startedAt: now - 9e4, promptedAt: now, statusUpdatedAt: now })); };
  record(loose); assert.equal(c.see().sessions[0].project, '');
  record(work('garden')); assert.deepEqual([c.see().sessions[0].project, c.see().sessions[0].look.kind], ['garden', 'project']);
  record(work('recipes')); assert.equal(c.see().sessions[0].project, 'garden');
  fs.rmSync(file); assert.equal(c.see().sessions[0].project, 'garden');
});
test('the BOSS has the name of its chat, and it is just the BOSS while that chat has none', (t) => {
  const c = computer(t, 'claude', 'codex'), data = path.join(c.d, 'data'), write = (title) => send(data, 'claude', { ...AIS.claude.turn('chat-boss', path.join(c.d, 'office')), ...(title ? { session_title: title } : {}) });
  write(); assert.equal(c.node([PANEL, 'boss', 'claim'], { [AIS.claude.env]: 'chat-boss' }).code, 0);
  c.chat('codex', 'chat-helper', 'garden', { [AIS.claude.env]: 'chat-boss' });
  const names = () => { const o = c.see(); return [o.boss.name, o.sessions.find((s) => s.boss).name, o.sessions.find((s) => !s.boss).caller.name]; };
  assert.deepEqual(names(), ['', 'office', 'BOSS'], 'the name of the folder is not the one of the chat');
  write('Studio desk'); assert.deepEqual(names(), ['Studio desk', 'Studio desk', 'Studio desk']);
  write('Everything about the workshops'); assert.equal(names()[0], 'Everything about the workshops', 'a new name shows too');
});
for (const [ai, a] of Object.entries(AIS)) test(`the ${a.product} BOSS is told once, in its own chat, that a new project has no design`, (t) => {
  const c = computer(t, ai); c.panel('install', '--yes');
  c.chat(ai, 'chat-boss', 'office'); c.chat(ai, 'chat-one', 'garden');
  assert.match(c.node([PANEL, 'boss', 'claim'], { [a.env]: 'chat-boss' }).out, /no design yet/);
  const quiet = ai === 'antigravity' ? '{}' : '', write = (id = 'chat-boss') => c.chat(ai, id, 'office');
  c.see(); assert.equal(write().out, quiet, 'claiming already said it');
  c.chat(ai, 'chat-two', 'recipes'); c.see();
  assert.equal(write('chat-one').out, quiet, 'only the BOSS');
  const r = write(), o = JSON.parse(r.out);
  const text = ai === 'antigravity' ? o.injectSteps[0].systemMessage.systemMessage : o.hookSpecificOutput.additionalContext;
  assert.equal(r.code, 0); assert.match(text, /a new project has no character design[\s\S]*panel\.js" design$/);
  if (ai !== 'antigravity') assert.equal(o.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  c.see(); assert.equal(write().out, quiet, 'only once');
});
test('called from a temporary folder, a chat is named after its AI and never after the folder', (t) => {
  for (const [from, to, name] of [['claude', 'antigravity', 'Antigravity chat'], ['claude', 'codex', 'ChatGPT chat'], ['codex', 'claude', 'Claude chat']]) {
    const c = computer(t, to), env = { [AIS[from].env]: 'chat-caller' };
    c.chat(to, 'chat-helper', 'agy', env);
    const s = c.see().sessions[0];
    assert.deepEqual([s.name, s.project, s.look.kind, !!s.caller], [name, '', 'base', true]);
  }
});
test('a free helper leaves the panel after 30 minutes; an ordinary chat and a working helper stay', (t) => {
  for (const [from, to] of [['claude', 'codex'], ['codex', 'antigravity'], ['antigravity', 'claude']]) {
    const c = computer(t, to), env = { [AIS[from].env]: 'chat-caller' }, dir = path.join(c.d, 'data', 'sessions', to);
    c.chat(to, 'chat-helper', 'garden', env); c.stop(to, 'chat-helper', 'garden', 'Done.', env);
    c.chat(to, 'chat-normal', 'garden'); c.stop(to, 'chat-normal', 'garden', 'Done.');
    c.chat(to, 'chat-busy', 'garden', env);
    const earlier = (min) => { for (const id of ['chat-helper', 'chat-normal']) for (const f of fs.readdirSync(path.join(dir, id))) { const p = path.join(dir, id, f), o = JSON.parse(fs.readFileSync(p, 'utf8')); fs.writeFileSync(p, JSON.stringify({ ...o, ts: o.ts - min * 60e3 })); } };
    earlier(28); assert.equal(c.see().sessions.length, 3, to);
    earlier(3);
    const left = c.see().sessions;
    assert.deepEqual([left.length, left.filter((s) => s.caller).map((s) => s.state)], [2, ['working']], to);
    c.chat(to, 'chat-helper', 'garden', env); assert.equal(c.see().sessions.length, 3, 'it comes back if it works again');
  }
});
test('on Windows it finds a program that was installed from inside the Claude app', { skip: process.platform !== 'win32' }, (t) => {
  const { find } = require('../src/programs.js'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const env = { APPDATA: path.join(d, 'Roaming'), LOCALAPPDATA: path.join(d, 'Local'), PATH: path.join(d, 'Roaming', 'npm'), PANEL_ONLY_PATH: '1' };
  const put = (npm) => { const f = path.join(npm, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); fs.writeFileSync(path.join(npm, 'claude.cmd'), ''); return f; };
  assert.equal(find('claude', env), null);
  const inside = put(path.join(d, 'Local', 'Packages', 'Claude_abc123', 'LocalCache', 'Roaming', 'npm'));
  put(path.join(d, 'Local', 'Packages', 'Somebody.Else_abc123', 'LocalCache', 'Roaming', 'npm'));
  assert.deepEqual(find('claude', env), { file: inside, args: [] });
  const usual = put(path.join(d, 'Roaming', 'npm'));
  assert.equal(find('claude', env).file, usual, 'the usual place goes first');
});
test('Claude: a chat known only by its record stays 7 days after closing, counted from its last activity', (t) => {
  const c = computer(t, 'claude'); c.panel('install', '--yes');
  const now = Date.now(), H = 3600e3, dir = path.join(c.d, 'claude', 'sessions'), saved = (id) => path.join(c.d, 'data', 'sessions', 'claude', id);
  const file = (id) => path.join(c.d, 'claude', 'projects', 'p', `${id}.jsonl`), names = () => c.see().sessions.map((s) => s.name).sort();
  fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.dirname(file('x')), { recursive: true });
  const open = (n, id, name, ago, more = {}) => { fs.writeFileSync(file(id), ''); fs.writeFileSync(path.join(dir, `${n}.json`), JSON.stringify({ pid: process.pid, sessionId: id, name, cwd: path.join(c.d, 'garden'), status: 'idle', startedAt: now - 200 * H, promptedAt: now - ago, statusUpdatedAt: now - ago, ...more })); };
  open(1, 'chat-recent', 'Recent', 30 * H); open(2, 'chat-old', 'Old', 169 * H); open(3, 'chat-cut', 'Cut', H, { status: 'busy' });
  open(4, 'chat-unused', 'Unused', H, { promptedAt: undefined, startedAt: now - H }); open(5, 'chat-loose', 'Loose', 2 * H, { cwd: path.join(c.d, ...LOOSE.claude) });
  fs.mkdirSync(saved('chat-loose'), { recursive: true }); fs.writeFileSync(path.join(saved('chat-loose'), 'origin.json'), JSON.stringify({ ts: now - 9 * H, folder: path.join(c.d, ...LOOSE.claude) }));
  assert.equal(c.see().sessions.length, 5);
  const kept = JSON.parse(fs.readFileSync(path.join(saved('chat-recent'), 'record.json'), 'utf8'));
  assert.deepEqual([kept.ts, Object.keys(kept).sort()], [now - 30 * H, ['folder', 'name', 'state', 'ts']]);
  c.see(); assert.equal(JSON.parse(fs.readFileSync(path.join(saved('chat-recent'), 'record.json'), 'utf8')).ts, kept.ts, 'looking does not make it newer');
  fs.writeFileSync(path.join(saved('chat-loose'), 'exit.json'), JSON.stringify({ ts: now }));
  for (let n = 1; n < 6; n++) fs.rmSync(path.join(dir, `${n}.json`));
  assert.deepEqual(names(), ['Cut', 'Loose', 'Recent']);
  const of = (name) => c.see().sessions.find((s) => s.name === name), r = of('Recent');
  assert.deepEqual([r.project, r.state, r.step, r.ts, r.look.kind], ['garden', 'idle', 'Resting', now - 30 * H, 'project']);
  assert.deepEqual([of('Cut').state, of('Cut').step], ['idle', 'Session closed']);
  open(9, 'chat-other', 'Other', H); assert.deepEqual(names(), ['Cut', 'Loose', 'Other', 'Recent'], 'also with another one open');
  fs.rmSync(file('chat-recent')); assert.ok(!names().includes('Recent'), 'deleting the chat takes it away at once');
  open(3, 'chat-cut', 'Cut', 0, { status: 'busy' }); c.chat('claude', 'chat-cut', 'garden'); assert.equal(of('Cut').state, 'working', 'its events win when they arrive');
});
