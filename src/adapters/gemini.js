'use strict';
// Gemini CLI. Hooks: https://geminicli.com/docs/hooks/reference/
// Its hooks run one after another with the chat, so event.js has to be quick.
const { ASK, PERMISSION, stepName, endsWithQuestion, noteFor } = require('./common.js');
const { home } = require('./antigravity.js');

const TOOLS = [
  [/^(write_file|replace)$/, 'edit'], [/^(read_file|read_many_files|list_directory)$/, 'read'], [/^(glob|grep_search|search_file_content)$/, 'search'],
  [/^run_shell_command$/, 'shell'], [/^(google_web_search|web_fetch)$/, 'web'], [/^activate_skill$/, 'guide'], [/browser/i, 'browser'],
];

function event(e) {
  const tool = String(e.tool_name || '');
  switch (e.hook_event_name) {
    case 'SessionStart': return ['start', {}];
    case 'BeforeAgent': return ['turn', {}];
    case 'BeforeTool': return ['step', tool === 'ask_user' ? { step: ASK, waits: true } : { step: stepName(TOOLS, tool) }];
    case 'AfterTool': return ['batch', {}];
    case 'Notification': return e.notification_type === 'ToolPermission' ? ['permission', { step: PERMISSION }] : null;
    case 'AfterAgent': return ['end', { question: endsWithQuestion(e.prompt_response), helpers: 0 }];
    case 'SessionEnd': return ['exit', { cleared: e.reason === 'clear' }];
    default: return null;
  }
}
function read(e) {
  const r = event(e);
  return r && {
    id: e.session_id, folder: e.cwd, type: r[0], data: r[1],
    command: e.hook_event_name === 'BeforeTool' && e.tool_name === 'run_shell_command' ? (e.tool_input || {}).command : undefined,
  };
}
module.exports = { id: 'gemini', name: 'Gemini', product: 'Gemini CLI', character: 'dew', sessionEnv: 'GEMINI_SESSION_ID', wakes: false, home, read, reply: '{}', note: noteFor('BeforeAgent') };
