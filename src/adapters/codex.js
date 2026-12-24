'use strict';
// ChatGPT through Codex. Hooks: https://learn.chatgpt.com/docs/hooks
// CODEX_THREAD_ID is set by Codex in the commands it runs, but its docs do not list it. If it is missing,
// the `boss` command identifies the chat through the hook instead (see hooks/event.js).
const os = require('os');
const path = require('path');
const { ASK, PERMISSION, stepName, endsWithQuestion, planFrom } = require('./common.js');

const home = () => process.env.PANEL_CODEX_HOME || process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const SHELL = /^(Bash|exec_command)$/;
const TOOLS = [[SHELL, 'shell'], [/^apply_patch$/, 'edit'], [/^spawn_agent$/, 'delegate'], [/^view_image$/, 'read'], [/browser|chrome/i, 'browser']];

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
module.exports = { id: 'codex', name: 'ChatGPT', product: 'Codex', character: 'echo', sessionEnv: 'CODEX_THREAD_ID', wakes: false, home, read };
