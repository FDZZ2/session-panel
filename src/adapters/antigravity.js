'use strict';
// Google Antigravity (CLI and app). Hooks: https://antigravity.google/docs/hooks
// It has no event for permission prompts, for a new message or for closing the chat, and it does not send
// the last answer. ANTIGRAVITY_ROOT_CONVERSATION_ID is set in the commands it runs, but its docs do not list it.
// The panel therefore cannot know if a chat waits for a permission or ended with a question.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ASK, stepName } = require('./common.js');

// A spent limit ends the chat with ERROR, like any other failure; only the message tells them apart, and it is not saved.
// Its docs do not list the messages. These are the known ones: "Individual quota reached", "Third-party quota reached",
// "You have exhausted your quota on this model".
const LIMIT = /\bquota reached\b|\bexhausted your (?:\w+ )?quota\b/i;
const home = () => process.env.PANEL_GEMINI_HOME || path.join(os.homedir(), '.gemini');
const TOOLS = [
  [/^(write_file|edit_file)$/, 'edit'], [/^(read_file|read_resource|list_resources)$/, 'read'], [/^search_web$/, 'web'],
  [/^(run_command|manage_task)$/, 'shell'], [/subagent|^send_message$/, 'delegate'], [/^generate_image$/, 'image'], [/^browser_/, 'browser'],
];

function read(e) {
  const root = e.rootConversationId || e.conversationId, agent = root !== e.conversationId ? e.conversationId : undefined;
  const call = e.toolCall || {}, tool = String(call.name || '');
  let r = null;
  switch (e.hookEventName) {
    case 'SessionStart': r = ['start', {}]; break;
    case 'PreInvocation': r = [e.invocationNum === 0 ? 'turn' : 'batch', {}]; break;
    case 'PreToolUse': r = ['step', tool === 'ask_question' ? { step: ASK, waits: true } : { step: stepName(TOOLS, tool) }]; break;
    case 'PostToolUse': r = ['batch', {}]; break;
    case 'Stop':
      r = e.terminationReason === 'USER_CANCELED' ? ['interrupted', {}]
        : e.terminationReason === 'ERROR' ? ['error', { limit: LIMIT.test(String(e.error || '')) }]
        : ['end', { question: false, helpers: e.fullyIdle === false ? 1 : 0 }];
      break;
    default: return null;
  }
  if (agent) r = ['agent', { agent }];
  return {
    // cwd is empty, or an internal folder, in a chat without a workspace; workspacePaths are the open ones.
    id: root, folders: [e.cwd, ...(Array.isArray(e.workspacePaths) ? e.workspacePaths : [])], type: r[0], data: r[1], agent, model: e.modelName,
    command: e.hookEventName === 'PreToolUse' && tool === 'run_command' ? (call.args || {}).CommandLine : undefined,
  };
}
// Each chat has a file, conversations/<id>.db, in the folder of the app or of the CLI. The panel only checks that it
// exists; it never opens it. If a folder cannot be read, nothing is considered deleted.
// true or false; null if it cannot know. `seen`: its file was there before, so it may have been the last chat.
function deleted(id, _recent, _now, seen = false) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  let any = false;
  for (const d of ['antigravity', 'antigravity-cli']) {
    const dir = path.join(home(), d, 'conversations');
    if (fs.existsSync(path.join(dir, `${id}.db`))) return false;
    try { any = fs.readdirSync(dir).length > 0 || seen || any; } catch (e) { if (e.code !== 'ENOENT') return null; }
  }
  return any ? true : null;
}
// Read before the model is called. It stays in the conversation, so it is sent only once.
const note = (text) => JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: text } }] });
module.exports = { id: 'antigravity', name: 'Antigravity', product: 'Antigravity', character: 'dew', sessionEnv: 'ANTIGRAVITY_ROOT_CONVERSATION_ID', wakes: false, home, read, deleted, reply: '{}', note };
