'use strict';
// Claude Code. Hooks: https://code.claude.com/docs/en/hooks
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readJson, list, alive } = require('../files.js');
const { sanitize } = require('../sanitize.js');
const { ASK, PERMISSION, REVIEW, stepName, endsWithQuestion, planFrom, noteFor } = require('./common.js');

const home = () => process.env.PANEL_CLAUDE_HOME || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

const TOOLS = [
  [/^(Edit|Write|MultiEdit|NotebookEdit)$/, 'edit'], [/^Read$/, 'read'], [/^(Grep|Glob|ToolSearch)$/, 'search'],
  [/^(Bash|PowerShell|Monitor)$|^mcp__terminal__/, 'shell'], [/^Web(Fetch|Search)$/, 'web'],
  [/^(Agent|Task|Workflow)$/, 'delegate'], [/^Skill$/, 'guide'], [/browser|chrome/i, 'browser'], [/computer-use/, 'computer'],
];

// The desktop app sends its task list as a whole, or as "advance / done / start" changes.
function nextPlan(input, previous) {
  const items = input.items || input.todos;
  if (Array.isArray(items)) return planFrom(items, 'content', 'status');
  const steps = ((previous && previous.steps) || []).map((s) => ({ ...s }));
  if (input.advance) {
    const now = steps.find((p) => p.s === 'in_progress'), next = steps.find((p) => p.s === 'pending');
    if (now) now.s = 'completed';
    if (next) next.s = 'in_progress';
  } else {
    for (const n of Array.isArray(input.done) ? input.done : []) if (steps[n - 1]) steps[n - 1].s = 'completed';
    if (steps[input.start - 1]) steps[input.start - 1].s = 'in_progress';
  }
  return { steps };
}

function event(e, previousPlan) {
  const tool = String(e.tool_name || ''), input = e.tool_input || {};
  switch (e.hook_event_name) {
    case 'SessionStart': return e.source === 'compact' ? null : ['start', {}];
    case 'UserPromptSubmit': return ['turn', {}];
    case 'PreToolUse':
      if (e.agent_id) return ['agent', { agent: e.agent_id }];
      if (/__update_plan$/.test(tool) || tool === 'TodoWrite') return ['plan', nextPlan(input, previousPlan())];
      if (/__wrap_up$/.test(tool)) return ['wrapup', { question: !!input.ask }];
      if (tool === 'AskUserQuestion') return ['step', { step: ASK, waits: true }];
      if (tool === 'ExitPlanMode') return ['step', { step: REVIEW, waits: true }];
      return ['step', { step: stepName(TOOLS, tool) }];
    case 'PostToolBatch': return e.agent_id ? ['agent', { agent: e.agent_id }] : ['batch', {}];
    case 'PermissionRequest':
      return ['permission', { agent: e.agent_id, step: tool === 'AskUserQuestion' ? ASK : tool === 'ExitPlanMode' ? REVIEW : PERMISSION }];
    case 'Notification':
      if (e.notification_type === 'permission_prompt') return ['notice', { step: PERMISSION }];
      return /^elicitation_(url_)?dialog$|^agent_needs_input$/.test(e.notification_type) ? ['notice', { step: 'Needs a detail from you' }] : null;
    case 'Stop':
      return ['end', {
        question: endsWithQuestion(e.last_assistant_message),
        helpers: (Array.isArray(e.background_tasks) ? e.background_tasks : []).filter((t) => /agent|workflow|teammate/i.test(t && t.type)).length,
      }];
    case 'StopFailure': return ['error', { limit: e.error === 'rate_limit' }];
    case 'Interrupt': return ['interrupted', {}];
    case 'SessionEnd': return ['exit', { cleared: e.reason === 'clear' }];
    default: return null;
  }
}

function read(e, previousPlan) {
  const r = event(e, previousPlan);
  return r && {
    id: e.session_id, folder: e.cwd, type: r[0], data: r[1], agent: e.agent_id, model: e.model, effort: e.effort && e.effort.level, title: e.session_title,
    command: e.hook_event_name === 'PreToolUse' && /^(Bash|PowerShell)$/.test(e.tool_name) ? (e.tool_input || {}).command : undefined,
  };
}

// Page of the chat on claude.ai; it only exists when Remote Control is on.
const link = (id) => (/^session_[A-Za-z0-9]{8,64}$/.test(id) ? `https://claude.ai/code/${id}` : null);

// Internal format of Claude Code, only a support: visible name and whether the chat is still open.
// If it changes or disappears, the panel goes on with the hooks. The .key files there are never opened.
function records() {
  const map = new Map(), dir = path.join(home(), 'sessions');
  for (const f of list(dir)) {
    if (!/^\d+\.json$/.test(f)) continue;
    const o = readJson(path.join(dir, f));
    if (!o || typeof o.sessionId !== 'string' || !alive(o.pid)) continue;
    map.set(o.sessionId, {
      pid: o.pid, name: o.nameSource === 'derived' ? '' : sanitize(o.name, 60), folder: o.cwd, state: o.status, open: link(o.bridgeSessionId),
      ts: o.statusUpdatedAt || o.updatedAt || o.startedAt || 0,
      used: !!o.promptedAt || o.statusUpdatedAt - o.startedAt > 60e3,
    });
  }
  return map;
}

// Deleting a chat removes its conversation file. The panel only checks that it exists; it never opens it.
// If the folder cannot be read, nothing is considered deleted.
function deleted(id) {
  const chats = path.join(home(), 'projects'), dirs = list(chats);
  return dirs.length > 0 && !dirs.some((d) => fs.existsSync(path.join(chats, d, `${id}.jsonl`)));
}

module.exports = { id: 'claude', name: 'Claude', product: 'Claude Code', character: 'quill', sessionEnv: 'CLAUDE_CODE_SESSION_ID', wakes: true, home, read, records, deleted, note: noteFor('UserPromptSubmit') };
