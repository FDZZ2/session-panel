'use strict';
// Sends simulated events through the real hook and looks at what it leaves on disk.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { send, SECRET } = require('../src/demo.js');

const temp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-test-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const files = (d) => fs.readdirSync(d, { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath || f.path, f.name));
const saved = (d, ai, id, type) => JSON.parse(fs.readFileSync(path.join(d, 'sessions', ai, id, `${type}.json`), 'utf8'));
const cwd = path.join(os.tmpdir(), 'some-project');

const CASES = {
  claude: {
    base: { session_id: 'session-1', cwd, transcript_path: SECRET, model: 'claude-opus-5-6', effort: { level: 'high' } },
    events: [
      [{ hook_event_name: 'SessionStart', source: 'startup' }, 'start', {}],
      [{ hook_event_name: 'UserPromptSubmit', prompt: SECRET }, 'turn', {}],
      [{ hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: SECRET, new_string: SECRET } }, 'step', { step: 'Editing files' }],
      [{ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: SECRET } }, 'step', { step: 'Running a command' }],
      [{ hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', tool_input: { questions: [SECRET] } }, 'step', { waits: true }],
      [{ hook_event_name: 'PreToolUse', tool_name: 'TodoWrite', tool_input: { todos: [{ content: 'Write to someone@example.com', status: 'pending' }] } }, 'plan', { steps: [{ t: 'Write to …', s: 'pending' }] }],
      [{ hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: SECRET } }, 'permission', { step: 'Needs your permission to go on' }],
      [{ hook_event_name: 'Notification', notification_type: 'permission_prompt', message: SECRET }, 'notice', {}],
      [{ hook_event_name: 'Stop', last_assistant_message: `${SECRET}. Shall I go on?` }, 'end', { question: true, helpers: 0 }],
      [{ hook_event_name: 'Stop', last_assistant_message: SECRET, background_tasks: [{ type: 'subagent' }] }, 'end', { question: false, helpers: 1 }],
      [{ hook_event_name: 'StopFailure', error: 'rate_limit' }, 'error', { limit: true }],
      [{ hook_event_name: 'Interrupt' }, 'interrupted', {}],
      [{ hook_event_name: 'SessionEnd', reason: 'clear' }, 'exit', { cleared: true }],
    ],
  },
  codex: {
    base: { session_id: 'thread-1', cwd, transcript_path: SECRET, model: 'gpt-5-codex', turn_id: 't' },
    events: [
      [{ hook_event_name: 'UserPromptSubmit', prompt: SECRET }, 'turn', {}],
      [{ hook_event_name: 'PreToolUse', tool_name: 'apply_patch', tool_input: { command: SECRET } }, 'step', { step: 'Editing files' }],
      [{ hook_event_name: 'PreToolUse', tool_name: 'update_plan', tool_input: { explanation: SECRET, plan: [{ step: 'Read', status: 'completed' }, { step: 'Write', status: 'in_progress' }] } }, 'plan', { steps: [{ t: 'Read', s: 'completed' }, { t: 'Write', s: 'in_progress' }] }],
      [{ hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: SECRET } }, 'permission', {}],
      [{ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_response: SECRET }, 'batch', {}],
      [{ hook_event_name: 'Stop', last_assistant_message: `${SECRET}?` }, 'end', { question: true }, '{}'],
      [{ hook_event_name: 'PostModelRequest', kind: 'sampling', status: 'failed', error: SECRET }, 'error', { limit: false, retries: true }],
      [{ hook_event_name: 'PostModelRequest', kind: 'sampling', status: 'failed', error: `You’ve hit your usage limit. ${SECRET} try again at 2:27 AM.` }, 'error', { limit: true }],
      [{ hook_event_name: 'PostModelRequest', kind: 'sampling', status: 'failed', error: 'Your workspace is out of credits. Add credits to continue.' }, 'error', { limit: true }],
      [{ hook_event_name: 'PostModelRequest', kind: 'sampling', status: 'failed', error: 'Selected model is at capacity. Please try a different model.' }, 'error', { limit: false }],
      [{ hook_event_name: 'PostModelRequest', kind: 'sampling', status: 'completed', error: null }, 'recovered', {}],
      [{ hook_event_name: 'SessionEnd' }, 'exit', {}],
    ],
  },
  antigravity: {
    base: { conversationId: 'talk-0001', rootConversationId: 'talk-0001', cwd, workspacePaths: [cwd], modelName: 'gemini-4-neon-high', lastUserInput: SECRET },
    reply: '{}',
    events: [
      [{ hookEventName: 'PreInvocation', invocationNum: 0 }, 'turn', {}],
      [{ hookEventName: 'PreInvocation', invocationNum: 2 }, 'batch', {}],
      [{ hookEventName: 'PreToolUse', toolCall: { name: 'run_command', args: { CommandLine: SECRET } } }, 'step', { step: 'Running a command' }],
      [{ hookEventName: 'PreToolUse', toolCall: { name: 'ask_question', args: { q: SECRET } } }, 'step', { waits: true }],
      [{ hookEventName: 'Stop', terminationReason: 'DONE', fullyIdle: true }, 'end', { question: false, helpers: 0 }],
      [{ hookEventName: 'Stop', terminationReason: 'ERROR', error: SECRET }, 'error', { limit: false }],
      [{ hookEventName: 'Stop', terminationReason: 'ERROR', error: `Third-party quota reached. Please switch to Gemini models. ${SECRET}` }, 'error', { limit: true }],
      [{ hookEventName: 'Stop', terminationReason: 'ERROR', error: 'Individual quota reached. Resets in 1h2m4s.' }, 'error', { limit: true }],
      [{ hookEventName: 'Stop', terminationReason: 'ERROR', error: 'You have exhausted your quota on this model.' }, 'error', { limit: true }],
      [{ hookEventName: 'Stop', terminationReason: 'ERROR', error: 'UNAVAILABLE (code 503): No capacity available for model' }, 'error', { limit: false }],
      [{ hookEventName: 'Stop', terminationReason: 'USER_CANCELED' }, 'interrupted', {}],
    ],
  },
  gemini: {
    base: { session_id: 'gemini-01', cwd, transcript_path: SECRET },
    reply: '{}',
    events: [
      [{ hook_event_name: 'BeforeAgent', prompt: SECRET }, 'turn', {}],
      [{ hook_event_name: 'BeforeTool', tool_name: 'replace', tool_input: { new_string: SECRET } }, 'step', { step: 'Editing files' }],
      [{ hook_event_name: 'Notification', notification_type: 'ToolPermission', details: SECRET }, 'permission', {}],
      [{ hook_event_name: 'AfterAgent', prompt: SECRET, prompt_response: `${SECRET}?` }, 'end', { question: true }],
      [{ hook_event_name: 'SessionEnd', reason: 'exit' }, 'exit', {}],
    ],
  },
  other: {
    base: { session_id: 'other-001', cwd },
    events: [
      [{ event: 'turn', prompt: SECRET }, 'turn', {}],
      [{ event: 'step', tool: 'shell', command: SECRET }, 'step', { step: 'Running a command' }],
      [{ event: 'end', message: `${SECRET}?` }, 'end', { question: true }],
    ],
  },
};

for (const [ai, { base, events, reply = '' }] of Object.entries(CASES)) {
  test(`${ai}: keeps the state and never what was written`, (t) => {
    const d = temp(t), id = base.session_id || base.conversationId;
    for (const [event, type, expected, out = reply] of events) {
      const r = send(d, ai, { ...base, ...event }), label = JSON.stringify(event).slice(0, 90);
      assert.equal(r.code, 0, label);
      assert.equal(r.out, out, `answer of ${label}`);
      assert.equal(r.err, '');
      assert.partialDeepStrictEqual ? assert.partialDeepStrictEqual(saved(d, ai, id, type), expected) : Object.entries(expected).forEach(([k, v]) => assert.deepEqual(saved(d, ai, id, type)[k], v));
    }
    for (const f of files(d)) assert.ok(!fs.readFileSync(f, 'utf8').includes(SECRET), `${f} holds private text`);
  });
}

test('nothing makes the hook fail or save outside its folder', (t) => {
  const d = temp(t);
  for (const bad of ['', 'not json', '[]', 'null', '{}', '{"session_id":"../../x","hook_event_name":"Stop"}', '{"session_id":"session-2","hook_event_name":"Unknown"}']) {
    const r = send(d, 'claude', bad);
    assert.equal(r.code, 0); assert.equal(r.out, ''); assert.equal(r.err, '');
  }
  assert.equal(send(d, 'nobody', '{}').code, 0);
  assert.deepEqual(files(d), []);
  assert.equal(send(d, 'antigravity', 'not json').out, '{}');
  // A folder that cannot be created.
  fs.writeFileSync(path.join(d, 'file'), '');
  assert.equal(send(path.join(d, 'file'), 'claude', { session_id: 'session-1', hook_event_name: 'Stop' }).code, 0);
});

test('a helper does not change the state or the model of its chat', (t) => {
  const d = temp(t), base = { session_id: 'session-1', cwd, model: 'claude-opus-5-6' };
  send(d, 'claude', { ...base, hook_event_name: 'UserPromptSubmit' });
  send(d, 'claude', { ...base, model: 'claude-haiku-5-5', agent_id: 'a1', hook_event_name: 'PreToolUse', tool_name: 'Read' });
  assert.deepEqual(fs.readdirSync(path.join(d, 'sessions', 'claude', 'session-1')).sort(), ['agent.json', 'origin.json', 'turn.json']);
  assert.equal(saved(d, 'claude', 'session-1', 'agent').model, undefined);
});

test('the task list of the desktop app moves forward', (t) => {
  const d = temp(t), go = (tool_input) => send(d, 'claude', { session_id: 'session-1', cwd, hook_event_name: 'PreToolUse', tool_name: 'mcp__x__update_plan', tool_input });
  const states = () => saved(d, 'claude', 'session-1', 'plan').steps.map((s) => s.s);
  go({ items: [{ content: 'One', status: 'in_progress' }, { content: 'Two', status: 'pending' }, { content: 'Three', status: 'pending' }] });
  go({ advance: true });
  assert.deepEqual(states(), ['completed', 'in_progress', 'pending']);
  go({ done: [2], start: 3 });
  assert.deepEqual(states(), ['completed', 'completed', 'in_progress']);
});
