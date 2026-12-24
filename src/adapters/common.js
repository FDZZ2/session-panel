'use strict';
// Shared by all adapters. An adapter turns one hook payload into the least the panel needs:
//   { id, folder (or folders, if it names several), type, data, model?, effort?, title?, agent?, command? }
// `command` is only used in memory to notice the panel's own `boss` command. It is never saved.
const { sanitize } = require('../sanitize.js');

const STEPS = {
  edit: 'Editing files', read: 'Reading files', search: 'Searching', shell: 'Running a command', web: 'Searching the web',
  delegate: 'Handing work to helpers', guide: 'Reading a guide', browser: 'Using the browser', computer: 'Using the computer',
  image: 'Making an image', tool: 'Using a tool',
};
const ASK = 'Asked you a question', PERMISSION = 'Needs your permission to go on', REVIEW = 'Wants you to review its plan';

// table: [[regular expression, key of STEPS], ...]
const stepName = (table, tool) => STEPS[(table.find(([re]) => re.test(tool)) || [0, 'tool'])[1]];
const endsWithQuestion = (text) => /[?？][\s*_)"'”’»`]*$/.test(String(text || ''));

const STATUS = { completed: 'completed', in_progress: 'in_progress', pending: 'pending' };
const planFrom = (items, text, status) => ({ steps: items.slice(0, 30).map((i) => ({ t: sanitize(i && i[text]), s: STATUS[i && i[status]] || 'pending' })) });

// What a hook prints so that the AI reads a note next to the person's message. Claude Code, Codex and Gemini CLI share it.
const noteFor = (hookEventName) => (text) => JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext: text } });

module.exports = { noteFor, STEPS, ASK, PERMISSION, REVIEW, stepName, endsWithQuestion, planFrom };
