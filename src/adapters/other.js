'use strict';
// Any other AI that can run a command when something happens. It sends a simple JSON object:
//   { "session_id": "...", "cwd": "...", "event": "start|turn|step|batch|permission|end|error|interrupted|exit", "tool": "...", "message": "..." }
// Its chats use the neutral robot. See docs/how-it-works.md.
const { PERMISSION, STEPS, endsWithQuestion } = require('./common.js');

const EVENTS = {
  start: () => ({}), turn: () => ({}), batch: () => ({}), interrupted: () => ({}), exit: () => ({}), error: (e) => ({ limit: e.limit === true }),
  step: (e) => ({ step: Object.hasOwn(STEPS, e.tool) ? STEPS[e.tool] : STEPS.tool }),
  permission: () => ({ step: PERMISSION }), end: (e) => ({ question: endsWithQuestion(e.message), helpers: 0 }),
};
function read(e) {
  if (typeof e.event !== 'string' || !Object.hasOwn(EVENTS, e.event)) return null;
  return { id: e.session_id, folder: e.cwd, type: e.event, data: EVENTS[e.event](e), model: e.model, title: e.title, command: e.event === 'step' ? e.command : undefined };
}
module.exports = { id: 'other', name: 'Other AI', product: 'Other AI', character: 'robot', sessionEnv: null, wakes: false, home: null, read };
