'use strict';
// Installer and uninstaller. They show every change first, make a backup and need a clear yes.
const fs = require('fs');
const path = require('path');
const { CHANGES } = require('./hooks.js');
const Desktop = require('./desktop.js');
const { get } = require('../adapters/index.js');
const { ROOT } = require('../paths.js');
const { find, hidden } = require('../programs.js');
const config = require('../config.js');

const FILES = {
  claude: () => path.join(get('claude').home(), 'settings.json'),
  codex: () => path.join(get('codex').home(), 'hooks.json'),
  antigravity: () => path.join(get('antigravity').home(), 'config', 'hooks.json'),
  gemini: () => path.join(get('gemini').home(), 'settings.json'),
};
const PROGRAM = { claude: 'claude', codex: 'codex', antigravity: 'agy', gemini: 'gemini' };
const IDS = Object.keys(FILES);
const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };

// Is this AI on this computer? Its program, or the folder it leaves in the home folder.
function detected(id) {
  if (find(PROGRAM[id])) return true;
  if (id === 'antigravity') return ['antigravity', 'antigravity-cli'].some((d) => exists(path.join(get(id).home(), d)));
  if (id === 'gemini') return false; // ~/.gemini is shared with Antigravity, so the folder proves nothing
  return exists(get(id).home());
}

// Works out one change without writing: { id, file, before, after, same }
function plan(id, remove = false) {
  let file = FILES[id]();
  try { file = fs.realpathSync(file); } catch { /* it does not exist yet */ }
  const before = exists(file) ? fs.readFileSync(file, 'utf8') : null;
  let settings = {};
  if (before !== null && before.trim()) {
    try { settings = JSON.parse(before.replace(/^\uFEFF/, '')); } catch { throw new Error(`${file} is not plain JSON (it may have comments), so it was left alone`); }
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error(`${file} does not hold a settings object, so it was left alone`);
  }
  const next = remove ? CHANGES[id].remove(settings) : CHANGES[id].add(settings);
  const same = JSON.stringify(next) === JSON.stringify(settings);
  const indent = (/^([ \t]+)"/m.exec(before || '') || [0, '  '])[1];
  return { id, name: get(id).product, file, before, after: same ? before : JSON.stringify(next, null, indent) + '\n', same };
}

// Lines that change, with + and -. Enough for a person to see exactly what is added or removed.
function diff(before, after) {
  const a = (before || '').split(/\r?\n/), b = (after || '').split(/\r?\n/);
  let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const out = a.slice(Math.max(0, s - 2), s).map((l) => `    ${l}`);
  out.push(...a.slice(s, a.length - e).filter((l) => l || before).map((l) => `  - ${l}`), ...b.slice(s, b.length - e).map((l) => `  + ${l}`));
  // The preview may be read by an AI: a key that is saved in the same file is not printed.
  return out.concat(b.slice(b.length - e, b.length - e + 2).map((l) => `    ${l}`)).join('\n')
    .replace(/("[^"\n]*(?:token|key|secret|password|auth|credential)[^"\n]*"\s*:\s*)"(?:[^"\\\n]|\\.)*"/gi, '$1"(hidden)"');
}

function apply(change) {
  const now = exists(change.file) ? fs.readFileSync(change.file, 'utf8') : null;
  if (now !== change.before) throw new Error(`${change.file} changed in the meantime. Run the command again`);
  let backup = null;
  fs.mkdirSync(path.dirname(change.file), { recursive: true });
  if (now !== null) {
    backup = `${change.file.replace(/\.json$/, '')}.backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    fs.copyFileSync(change.file, backup, fs.constants.COPYFILE_EXCL);
  }
  const mode = now !== null ? fs.statSync(change.file).mode & 0o777 : 0o600, tmp = `${change.file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, change.after, { mode });
    JSON.parse(fs.readFileSync(tmp, 'utf8'));
    fs.renameSync(tmp, change.file);
  } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return backup;
}

function remember(added, removed) {
  const c = config.load(), set = new Set(c.connected || []);
  added.forEach((x) => set.add(x)); removed.forEach((x) => set.delete(x));
  const connected = IDS.filter((x) => set.has(x));
  config.save({ connected, mainAi: connected.length === 1 ? connected[0] : connected.includes(c.mainAi) ? c.mainAi : undefined });
}

// wanted: ids to change (empty = the ones found). ask: async (question) => boolean. Returns true if all went well.
async function run({ remove = false, wanted = [], dryRun = false, desktop = true, ask, print = console.log }) {
  const copy = !remove && hidden(ROOT);
  if (copy) { print(`Windows keeps a copy of the panel that only one app sees, so nothing was changed. The copy is here:\n${copy}\nDelete it, and download the panel again from PowerShell or into the folder session-panel of your home folder.`); return false; }
  const ids = wanted.length ? wanted : IDS.filter((id) => (remove ? exists(FILES[id]()) : detected(id)));
  if (!ids.length) { print(remove ? 'There is nothing to remove.' : 'No AI was found on this computer. One is enough: install Claude Code, Codex or Antigravity and run this again. If yours is already there, name it: install codex'); return remove; }
  const changes = [];
  let ok = true;
  for (const id of ids) {
    try {
      const c = plan(id, remove);
      if (c.same) print(`${c.name}: ${remove ? 'not connected' : 'already connected'}, nothing to change.`); else changes.push(c);
      if (c.same && !remove && !dryRun) remember([id], []);
      if (c.same && remove && !dryRun) remember([], [id]);
    } catch (e) { ok = false; print(`${get(id).product}: ${e.message}`); }
  }
  // The icon on the desktop goes with the installation, and leaves when everything is disconnected.
  let icon = null;
  if (ids.length && (remove ? !wanted.length : desktop)) try {
    const l = Desktop.look();
    if (remove ? l.state === 'same' || l.state === 'old' : l.state === 'missing' || l.state === 'old') icon = l.file;
    if (!remove && l.state === 'other') print(`On the desktop there is already something else called Session Panel. It is left as it is: ${l.file}`);
  } catch { /* the panel works the same without it */ }
  if (!changes.length && !icon) return ok;
  for (const c of changes) print(`\n${c.name}\n${c.file}${c.before === null ? '  (new file)' : ''}\n${diff(c.before, c.after)}`);
  if (changes.length) print(remove ? '\nThis removes only the lines of the panel.' : '\nThese lines tell each AI to run hooks/event.js when something happens in a chat. It saves the state on this computer and sends nothing out.');
  if (changes.length) print('A backup of each existing file is made first.');
  if (icon) print(remove ? `\nThe icon on the desktop would be deleted:\n${icon}` : `\nAnd an icon on the desktop, which starts the panel and opens it in its own window:\n${icon}`);
  if (dryRun) { print('\nThis was only a preview. Nothing was changed.'); return ok; }
  const what = [changes.length && `change ${changes.length === 1 ? 'this file' : `these ${changes.length} files`}`, icon && `${remove ? 'delete' : 'create'} the icon`].filter(Boolean).join(' and ');
  if (!(await ask(`\n${what[0].toUpperCase()}${what.slice(1)}?`))) { print('Nothing was changed.'); return false; }
  const changed = [];
  for (const c of changes) {
    try {
      const backup = apply(c);
      changed.push(c.id);
      print(`${c.name}: ${remove ? 'disconnected' : 'connected'}.${backup ? ` Backup: ${backup}` : ''}`);
      if (!remove && c.id === 'codex') print('  One more step: open Codex, write /hooks, and review and trust the hooks of the panel. Codex skips them until you do.');
    } catch (e) { ok = false; print(`${c.name}: it was not changed. ${e.message}`); }
  }
  if (changed.length) remember(remove ? [] : changed, remove ? changed : []);
  if (icon) try {
    if (remove) Desktop.remove(icon); else Desktop.create(icon);
    print(remove ? 'The icon was deleted.' : 'Session Panel is on the desktop: open it from there.');
  } catch (e) { print(`The icon was not ${remove ? 'deleted' : 'created'}, but the rest is done. ${e.message}`); }
  if (!remove && changed.length) print('\nStart a new chat (or restart the open ones) to see it in the panel.');
  return ok;
}
module.exports = { run, plan, apply, diff, detected, IDS, FILES };
