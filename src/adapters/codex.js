'use strict';
// ChatGPT through Codex. Hooks: https://learn.chatgpt.com/docs/hooks
// CODEX_THREAD_ID is set by Codex in the commands it runs, but its docs do not list it. If it is missing,
// the `boss` command identifies the chat through the hook instead (see hooks/event.js).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ASK, PERMISSION, stepName, endsWithQuestion, planFrom, noteFor } = require('./common.js');

const home = () => process.env.PANEL_CODEX_HOME || process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const SHELL = /^(Bash|exec_command)$/;
const TOOLS = [[SHELL, 'shell'], [/^apply_patch$/, 'edit'], [/^spawn_agent$/, 'delegate'], [/^view_image$/, 'read'], [/browser|chrome/i, 'browser']];

// When a turn ends by an error there is no Stop: only the last request to the model that failed. Codex tries again by itself
// after most errors, so one of those is believed only when nothing better follows (state.js). A spent limit is not tried
// again. Only the message tells it apart ("You’ve hit your usage limit"), and it is not saved.
const LIMIT = /\bhit your (?:usage limit|spend cap)\b|\bworkspace is out of credits\b/i;
function request(e) {
  if (e.agent_id) return ['agent', { agent: e.agent_id }];
  if (e.status === 'failed' && LIMIT.test(String(e.error || ''))) return ['error', { limit: true }];
  if (e.kind && e.kind !== 'sampling') return null; // not the answer of the chat
  return e.status === 'failed' ? ['error', { limit: false, retries: true }] : e.status === 'completed' ? ['recovered', {}] : null;
}

function event(e) {
  const tool = String(e.tool_name || ''), input = e.tool_input || {};
  switch (e.hook_event_name) {
    case 'SessionStart': return e.source === 'compact' ? null : ['start', {}];
    case 'UserPromptSubmit': return ['turn', {}];
    case 'PreToolUse':
      if (e.agent_id) return ['agent', { agent: e.agent_id }];
      if (tool === 'update_plan') return Array.isArray(input.plan) ? ['plan', planFrom(input.plan, 'step', 'status')] : null;
      if (tool === 'request_user_input') return ['step', { step: ASK, waits: true }];
      return ['step', { step: stepName(TOOLS, tool) }];
    case 'PostToolUse': return e.agent_id ? ['agent', { agent: e.agent_id }] : ['batch', {}];
    case 'PermissionRequest': return ['permission', { agent: e.agent_id, step: PERMISSION }];
    case 'SubagentStart': case 'SubagentStop': return ['agent', { agent: e.agent_id }];
    case 'Stop': return ['end', { question: endsWithQuestion(e.last_assistant_message), helpers: 0 }];
    case 'PostModelRequest': return request(e);
    case 'Interrupt': return ['interrupted', {}];
    case 'SessionEnd': return ['exit', {}];
    default: return null;
  }
}

function read(e) {
  const r = event(e);
  return r && {
    id: e.session_id, folder: e.cwd, type: r[0], data: r[1], agent: e.agent_id, model: e.model,
    command: e.hook_event_name === 'PreToolUse' && SHELL.test(e.tool_name) ? (e.tool_input || {}).command || (e.tool_input || {}).cmd : undefined,
  };
}
// Deleting a chat removes its file, sessions/2026/01/31/rollout-<time>-<id>.jsonl; archiving moves it to
// archived_sessions. The panel only reads the names, never the files. If a folder cannot be read, nothing is considered deleted.
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, FILE = /^rollout-.*-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.jsonl/i;
const EVERY = 30e3, SOON = 5e3;
let index = null, indexed = 0, indexedHome = '';
function chatFiles() {
  const found = new Map();
  const walk = (dir, depth) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const m = !d.isDirectory() && FILE.exec(d.name);
      if (m) found.set(m[1].toLowerCase(), path.join(dir, d.name)); else if (d.isDirectory() && depth < 3) walk(path.join(dir, d.name), depth + 1);
    }
  };
  try { walk(path.join(home(), 'sessions'), 0); } catch { return null; }
  try { walk(path.join(home(), 'archived_sessions'), 0); } catch (e) { if (e.code !== 'ENOENT') return null; }
  return found;
}
// true or false; null if it cannot know. `recent`: the chat has just done something, so its file may be about to appear.
// `seen`: its file was there before, so a folder without any chat says that it was the last one.
function deleted(id, recent = false, now = Date.now(), seen = false) {
  if (!UUID.test(id)) return null;
  const key = id.toLowerCase(), known = index && indexedHome === home() && index.get(key);
  if (known && fs.existsSync(known)) return false;
  // Look again if its file has just moved or gone; otherwise, only from time to time.
  if (known || indexedHome !== home() || now - indexed > (recent ? SOON : EVERY)) { index = chatFiles(); indexed = now; indexedHome = home(); }
  return index && (index.size || seen) ? !index.has(key) : null;
}
module.exports = { id: 'codex', name: 'ChatGPT', product: 'Codex', character: 'echo', sessionEnv: 'CODEX_THREAD_ID', wakes: false, home, read, deleted, note: noteFor('UserPromptSubmit') };
