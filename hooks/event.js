'use strict';
// Hook: node event.js <claude|codex|antigravity|gemini|other>
// Reads one event from stdin, keeps the minimum and saves it in data/sessions/<ai>/<session>/<type>.json.
// It uses no network and does not need the server. Whatever happens it exits with 0, so it never stops a chat,
// and it never answers a permission request: the most it prints is an empty JSON object.
const TS = Math.round(performance.timeOrigin);
const quit = () => process.exit(0);
process.on('uncaughtException', quit);
process.on('unhandledRejection', quit);
setTimeout(quit, 4000).unref();

const path = require('path');
const { SESSIONS, BOSS } = require('../src/paths.js');
const { readJson, writeJson } = require('../src/files.js');
const { sanitize } = require('../src/sanitize.js');
const { get, callerOf } = require('../src/adapters/index.js');

const adapter = get(process.argv[2]);
if (!adapter) quit();

const BOSS_COMMAND = /\bpanel(?:\.js)?["']?\s+boss\s+(?:claim|wait|check|reply|release)\b/;

function save(payload) {
  const folderOf = (id) => (/^[\w-]{6,64}$/.test(String(id)) ? path.join(SESSIONS, adapter.id, String(id)) : null);
  const r = adapter.read(payload, () => { const d = folderOf(payload.session_id); return d && readJson(path.join(d, 'plan.json')); });
  const dir = r && folderOf(r.id);
  if (!dir) return;

  // The chat is running the panel's `boss` command: note which chat it is. The command itself is not saved.
  if (!r.agent && typeof r.command === 'string' && BOSS_COMMAND.test(r.command)) {
    try { writeJson(path.join(BOSS, 'caller.json'), { source: adapter.id, id: r.id, ts: Date.now() }, 3, 15); } catch { /* the command says so */ }
  }

  const folder = typeof r.folder === 'string' ? r.folder : '';
  // The project is the folder where the chat began, even if it later moves around.
  const origin = path.join(dir, 'origin.json');
  if (folder && !readJson(origin)) {
    const caller = callerOf(adapter.id); // another AI handed it this task
    writeJson(origin, { ts: TS, folder, ...(caller ? { caller } : {}) }, 3, 15);
  }

  const target = path.join(dir, `${r.type}.json`), previous = readJson(target);
  if (previous && previous.ts > TS) return; // it arrived late
  const body = { ts: TS, ...r.data };
  if (!r.agent) { // a helper's model is not the chat's
    if (/^[\w .()[\]:/-]{2,60}$/.test(String(r.model || ''))) body.model = r.model;
    if (/^[a-z]{2,10}$/.test(String(r.effort || ''))) body.effort = r.effort;
  }
  if (r.title) body.name = sanitize(r.title, 60);
  // One file per type of event: two hooks at once do not overwrite each other.
  writeJson(target, body, 5, 15);
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('error', quit);
process.stdin.on('end', () => {
  try { save(JSON.parse(raw)); } catch { /* never bother the chat */ }
  // Codex wants JSON when a turn ends; Antigravity and Gemini CLI want it always. `{}` decides nothing.
  const answer = adapter.reply || (adapter.id === 'codex' && /"hook_event_name"\s*:\s*"Stop"/.test(raw) ? '{}' : '');
  if (answer) process.stdout.write(answer, quit); else quit();
});
