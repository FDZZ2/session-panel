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
  const env = { ...cleanEnv(), PANEL_DATA: data, PANEL_HOME: d, PANEL_CLAUDE_HOME: path.join(d, 'claude'), PANEL_CODEX_HOME: path.join(d, 'codex'), PANEL_GEMINI_HOME: path.join(d, 'gemini'), PANEL_ONLY_PATH: '1', PANEL_USAGE: '0', PATH: '', Path: '' };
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
  assert.deepEqual(at('h'), { root: null, name: 'No project', title: null });
  assert.equal(at('new-chat-2').title, null);
  assert.equal(at('plan-my-garden', 'work').title, 'Plan my garden');
  assert.equal(projectOf(path.join(os.tmpdir(), 'Codex', 'garden')).name, 'garden');
});
