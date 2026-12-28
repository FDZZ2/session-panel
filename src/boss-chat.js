'use strict';
// Was the chat of the BOSS deleted? Each adapter looks for the file of the chat in the folder of its AI (`deleted`).
// A mistake would take the BOSS from the person, so three things have to be true:
//   1. The panel looks in the folder where that chat lives. `boss claim` notes it from inside the chat.
//   2. Its file was there before: `boss claim` or this server saw it. If nobody did (a BOSS chosen with an older version),
//      the chat has to be quiet for 2 minutes, and another chat of the same AI has to have its file in that folder.
//   3. It is still missing 10 seconds later: an AI may be moving it.
// Nothing is erased. If the file comes back, for example from a backup, the BOSS is back too.
const path = require('path');

const SURE = 10e3, QUIET = 2 * 60e3;
const same = (a, b) => { const [x, y] = [a, b].map((p) => path.resolve(p)); return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y; };

// What `boss claim` notes, with the variables of the chat itself.
function born(a, id) {
  if (!a || !a.deleted) return {};
  return { home: a.home(), file: a.deleted(id) === false };
}

function create() {
  let seen = '', missing = '', since = 0;
  // chief: the BOSS. open: its AI has it open now. last: its last activity. others: ids of the other known chats of its AI.
  return function deleted(a, chief, { open, last, others }, now = Date.now()) {
    const key = `${chief.source}:${chief.id}:${chief.ts}`, no = () => { missing = ''; return false; };
    if (!a || !a.deleted || open || (chief.home && !same(chief.home, a.home()))) return no();
    const witness = chief.file === true || seen === key, sure = missing === key && now - since >= SURE;
    const is = a.deleted(chief.id, !sure, now, witness);
    if (is === false) seen = key;
    if (is !== true) return no();
    if (!witness && (now - Math.max(last, chief.ts || 0) < QUIET || !others().some((id) => a.deleted(id) === false))) return no();
    if (missing !== key) { missing = key; since = now; }
    return now - since >= SURE;
  };
}
module.exports = { create, born };
