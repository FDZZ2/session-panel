'use strict';
// Invented chats, sent through the real hook into a temporary folder. Used by `panel demo` and by the tests.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, spawn } = require('child_process');

const { ADAPTERS } = require('./adapters/index.js');

const ROOT = path.join(__dirname, '..'), HOOK = path.join(ROOT, 'hooks', 'event.js');
function send(data, source, payload, env = {}) {
  const input = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const r = spawnSync(process.execPath, [HOOK, source], { input, encoding: 'utf8', env: { ...cleanEnv(), PANEL_DATA: data, ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const SECRET = 'SECRET-TEXT';
const claude = (id, cwd, title) => ({ session_id: `demo-${id}`, cwd, session_title: title, model: 'claude-opus-5-6', effort: { level: 'medium' } });
const say = (hook_event_name, extra = {}) => ({ hook_event_name, ...extra });
const turn = say('UserPromptSubmit', { prompt: `${SECRET} of the person` });
const use = (tool_name, tool_input = {}) => say('PreToolUse', { tool_name, tool_input });
const plan = (...steps) => use('TodoWrite', { todos: steps.map((content, i) => ({ content, status: i === 0 ? 'completed' : i === 1 ? 'in_progress' : 'pending' })) });
const stop = (last_assistant_message) => say('Stop', { last_assistant_message, background_tasks: [] });
const secret = { command: SECRET };

// folder: where the invented projects would be. They do not need to exist.
function scene(data, folder) {
  const agy = {}, p = (n) => path.join(folder, n), go = (source, base, ...events) => events.forEach((e) => send(data, source, { ...base, ...e }, base === agy ? { CLAUDE_CODE_SESSION_ID: 'demo-atlas' } : {}));
  go('claude', claude('boss', p('front-desk'), 'Front desk'), turn, use('Agent'), stop('Everything is moving.'));
  go('claude', claude('recipes', p('recipe-site'), 'Recipe search'), turn, plan('Read the current search', 'Add filters by ingredient', 'Test on small screens', 'Write the notes'), use('Edit', { file_path: SECRET }));
  go('claude', claude('garden', p('garden-planner'), 'Watering calendar'), turn, plan('Read the plant list', 'Calculate the dates'), use('Bash', secret), say('PermissionRequest', { tool_name: 'Bash', tool_input: secret }));
  go('claude', claude('atlas', p('bird-atlas'), 'Map of sightings'), turn, use('Read'), stop('The map is ready. Shall I add the photos?'));
  go('claude', claude('novel', p('novel-notes'), 'Timeline of chapter 3'), turn, use('Grep'));
  go('claude', claude('music', p('synth-lab'), 'New drum sounds'), turn, use('Write'), stop('All done.'));
  go('claude', claude('loose', os.homedir(), 'Quick question'), turn, use('WebSearch'), stop('Done.'));
  const codex = { session_id: 'demo-codex-1', cwd: p('recipe-site'), model: 'gpt-5-codex', turn_id: 't1' };
  go('codex', codex, turn, use('apply_patch', secret));
  // The atlas chat handed this one to Antigravity.
  Object.assign(agy, { conversationId: 'demo-antigravity-1', rootConversationId: 'demo-antigravity-1', cwd: p('bird-atlas'), workspacePaths: [p('bird-atlas')], modelName: 'gemini-4-neon-high', lastUserInput: SECRET });
  go('antigravity', agy, { hookEventName: 'PreInvocation', invocationNum: 0 }, { hookEventName: 'PreToolUse', toolCall: { id: '1', name: 'generate_image', args: { Prompt: SECRET } } });
}
function choose(data, source, id) { // the demo's BOSS, chosen the same way as a real one, without looking at the real chats
  return spawnSync(process.execPath, [path.join(ROOT, 'bin', 'panel.js'), 'boss', 'claim'], { encoding: 'utf8', env: { ...cleanEnv(), PANEL_DATA: data, PANEL_CLAUDE_HOME: path.join(data, 'claude'), ...(source === 'claude' ? { CLAUDE_CODE_SESSION_ID: id } : { CODEX_THREAD_ID: id }) } });
}
function cleanEnv() { const e = { ...process.env }; for (const a of ADAPTERS) if (a.sessionEnv) delete e[a.sessionEnv]; return e; }

// Two chats that a spent limit stopped: one can go on already, and the person already saw the other one.
function halfDone(data, folder) {
  const p = (n) => path.join(folder, n), base = (n, name, model) => ({ conversationId: `demo-antigravity-${n}`, rootConversationId: `demo-antigravity-${n}`, cwd: p(name), workspacePaths: [p(name)], modelName: model });
  for (const b of [base(2, 'seed-library', 'gemini-4-neon-high'), base(3, 'tide-tables', 'claude-sonnet-5-6')]) {
    for (const e of [{ hookEventName: 'PreInvocation', invocationNum: 0 }, { hookEventName: 'Stop', terminationReason: 'ERROR', error: 'Individual quota reached' }]) send(data, 'antigravity', { ...b, ...e });
  }
  const dir = path.join(data, 'sessions', 'antigravity', 'demo-antigravity-3'), { ts } = JSON.parse(fs.readFileSync(path.join(dir, 'error.json'), 'utf8'));
  fs.writeFileSync(path.join(dir, 'seen.json'), JSON.stringify({ ts }));
}

// The local record that Claude Code keeps of each open chat, and a short talk with the BOSS.
function extras(data) {
  const now = Date.now(), put = (file, o) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(o)); };
  const states = { boss: 'idle', recipes: 'busy', garden: 'waiting', atlas: 'idle', novel: 'busy', music: 'idle', loose: 'idle' };
  Object.entries(states).forEach(([id, status], i) => put(path.join(data, 'claude', 'sessions', `${1000 + i}.json`),
    { pid: process.pid, sessionId: `demo-${id}`, status, nameSource: 'derived', startedAt: now - 36e5, promptedAt: now - 3e5, statusUpdatedAt: now - 1000 }));
  [['you', 'How is the recipe search going?', 6], ['boss', 'Two of its four steps are done. The garden planner is waiting for a permission from you.', 5]].forEach(([from, text, min], i) => {
    const ts = now - min * 60e3;
    put(path.join(data, 'boss', 'messages', `${ts}-0000000${i}.json`), { from, text, ts, ...(from === 'you' ? { received: ts + 4000 } : {}) });
  });
}

function run() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'session-panel-demo-')), port = process.env.PANEL_PORT || '4748';
  console.log('Preparing invented chats...');
  scene(data, path.join(path.parse(ROOT).root, 'demo-projects'));
  halfDone(data, path.join(path.parse(ROOT).root, 'demo-projects'));
  choose(data, 'claude', 'demo-boss');
  extras(data);
  const child = spawn(process.execPath, [path.join(ROOT, 'bin', 'panel.js'), 'serve'], { stdio: 'inherit', env: { ...cleanEnv(), PANEL_DATA: data, PANEL_PORT: port, PANEL_USAGE: 'demo', PANEL_UPDATES: '0', PANEL_CLAUDE_HOME: path.join(data, 'claude') } });
  // Every 20 seconds the BOSS starts or finishes something, to see both of its movements.
  const base = claude('boss', path.join(path.parse(ROOT).root, 'demo-projects', 'front-desk'), 'Front desk'), record = path.join(data, 'claude', 'sessions', '1000.json');
  let busy = false;
  const turns = setInterval(() => {
    busy = !busy;
    try { fs.writeFileSync(record, JSON.stringify({ ...JSON.parse(fs.readFileSync(record, 'utf8')), status: busy ? 'busy' : 'idle', statusUpdatedAt: Date.now() })); } catch { return; }
    for (const e of busy ? [turn, use('Agent')] : [stop('Everything is moving.')]) send(data, 'claude', { ...base, ...e });
  }, 20e3);
  console.log('Ctrl+C stops the demo and deletes its data.');
  process.on('SIGINT', () => child.kill());
  process.on('SIGTERM', () => child.kill());
  child.on('exit', () => { clearInterval(turns); fs.rmSync(data, { recursive: true, force: true }); process.exit(0); });
}
module.exports = { run, send, scene, halfDone, choose, extras, cleanEnv, SECRET };
