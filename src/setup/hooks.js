'use strict';
// What each AI needs in its settings, and how to add and remove it without touching anything else.
// Pure functions: they receive the person's settings and return a new object.
const { HOOK } = require('../paths.js');

const SCRIPT = HOOK.replace(/\\/g, '/'), NODE = process.execPath.replace(/\\/g, '/');
const NAME = 'session-panel';

// Codex, Antigravity and Gemini CLI run the command through a shell (sh, cmd.exe or PowerShell, depending on the case).
// This form means the same in all of them, so paths with characters special to a shell are refused.
function shellCommand(source, { node = NODE, script = SCRIPT, win = process.platform === 'win32' } = {}) {
  if (/["'`$%!^&|<>;\r\n\\]/.test(script)) throw new Error('This folder has a character that a shell could misread (such as $ % & \' or "). Move the panel to a plain path, for example ~/projects/panel');
  const quote = (p) => (/^[\w./:~-]+$/.test(p) ? p : `"${p}"`);
  // On Windows a quoted program at the start does not work in PowerShell: "node" from the PATH does.
  const program = win ? (/^[\w./:~-]+$/.test(node) ? node : 'node') : /["'`$\\]/.test(node) ? 'node' : quote(node);
  return `${program} ${quote(script)} ${source}`;
}
const isOurs = (h) => {
  const args = Array.isArray(h && h.args) ? h.args.map(String) : [];
  const text = args.length ? args.join(' ') : String((h && h.command) || '');
  return /\/hooks\/event\.js"?\s+(claude|codex|antigravity|gemini)\s*$/.test(text);
};

// Claude Code, Codex and Gemini CLI share the same shape: { hooks: { Event: [{ matcher?, hooks: [handler] }] } }
function without(settings) {
  const hooks = {};
  for (const [event, groups] of Object.entries(settings.hooks || {})) {
    if (!Array.isArray(groups)) { hooks[event] = groups; continue; }
    const kept = groups.map((g) => (g && Array.isArray(g.hooks) && g.hooks.some(isOurs) ? { ...g, hooks: g.hooks.filter((h) => !isOurs(h)) } : g))
      .filter((g) => !(g && Array.isArray(g.hooks) && !g.hooks.length));
    if (kept.length) hooks[event] = kept;
  }
  const next = { ...settings, hooks };
  if (!Object.keys(hooks).length) delete next.hooks;
  return next;
}
function withHooks(settings, ours) {
  const clean = without(settings), hooks = { ...(clean.hooks || {}) };
  for (const [event, groups] of Object.entries(ours)) {
    if (hooks[event] !== undefined && !Array.isArray(hooks[event])) throw new Error(`The "${event}" hooks in this file have an unexpected shape`);
    hooks[event] = [...(hooks[event] || []), ...groups];
  }
  return { ...clean, hooks };
}
const events = (names, handler) => Object.fromEntries(names.map((n) => [n, [{ hooks: [handler] }]]));

function claudeHooks() {
  // With `args` there is no shell at all, so spaces are safe.
  const handler = (extra) => ({ type: 'command', command: NODE, args: [SCRIPT, 'claude'], ...extra });
  const background = handler({ async: true, timeout: 10 }), closing = handler({ timeout: 3 });
  return {
    ...events(['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolBatch', 'PermissionRequest', 'Stop', 'StopFailure'], background),
    Notification: [{ matcher: 'permission_prompt|elicitation_dialog|elicitation_url_dialog|agent_needs_input', hooks: [background] }],
    // These two cannot run in the background: the chat is being closed or cut.
    ...events(['Interrupt', 'SessionEnd'], closing),
  };
}
function codexHooks() {
  const handler = (extra) => ({ type: 'command', command: shellCommand('codex'), ...extra });
  return {
    ...events(['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PermissionRequest', 'SubagentStart', 'SubagentStop', 'Stop'], handler({ async: true, timeout: 10 })),
    // Not in the background: `codex exec` closes right after a request that failed, and that notice would be lost.
    ...events(['PostModelRequest', 'Interrupt', 'SessionEnd'], handler({ timeout: 3 })),
  };
}
function geminiHooks() { // timeout in milliseconds
  return events(['SessionStart', 'BeforeAgent', 'BeforeTool', 'AfterTool', 'Notification', 'AfterAgent', 'SessionEnd'], { name: NAME, type: 'command', command: shellCommand('gemini'), timeout: 5000 });
}
function antigravityHooks() { // timeout in seconds
  const handler = { type: 'command', command: shellCommand('antigravity'), timeout: 5 };
  const tool = [{ matcher: '*', hooks: [handler] }];
  return { SessionStart: [handler], PreInvocation: [handler], PreToolUse: tool, PostToolUse: tool, Stop: [handler] };
}

const shared = (build) => ({ add: (s) => withHooks(s, build()), remove: without });
const CHANGES = {
  claude: shared(claudeHooks),
  codex: shared(codexHooks),
  gemini: shared(geminiHooks),
  antigravity: {
    add: (s) => ({ ...s, [NAME]: antigravityHooks() }),
    remove: (s) => { const n = { ...s }; delete n[NAME]; return n; },
  },
};

// The events that this version needs and these settings lack, or have in an older form. Where Node.js and the panel are does
// not count: only what is asked to each AI.
const plain = (o) => (Array.isArray(o) ? o.map(plain) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).filter((k) => k !== 'command' && k !== 'args').sort().map((k) => [k, plain(o[k])])) : o);
function lacks(id, settings) {
  const need = CHANGES[id].add({}), key = id === 'antigravity' ? NAME : 'hooks', have = (settings && settings[key]) || {};
  const ours = (event) => (Array.isArray(have[event]) ? have[event] : []).map((g) => (g && Array.isArray(g.hooks) ? { ...g, hooks: g.hooks.filter(isOurs) } : g)).map((g) => JSON.stringify(plain(g)));
  return Object.keys(need[key]).filter((event) => { const there = ours(event); return !need[key][event].every((g) => there.includes(JSON.stringify(plain(g)))); });
}
module.exports = { CHANGES, shellCommand, isOurs, lacks, NAME };
