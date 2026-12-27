'use strict';
// New versions of the panel. The server looks in the official repository, and nowhere else, and only says that there is
// one. Installing runs new code on the computer, so it happens only when the person presses the button or runs
// `panel update`: the copy moves forward to that exact version and the panel restarts. If the new one does not start,
// the copy goes back. Nothing is touched in a fork, in another branch, or in a copy with changes or commits of its own.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { ROOT, DATA } = require('./paths.js');
const { readJson, writeJson } = require('./files.js');
const { find } = require('./programs.js');
const { load } = require('./config.js');

const HOME = 'https://github.com/FDZZ2/session-panel';
const OFFICIAL = /^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)FDZZ2\/session-panel(\.git)?\/?$/i;
const LATEST = 'refs/session-panel/latest'; // where the newest version waits; the files of the panel do not change
const EVERY = 30 * 60e3, SHA = /^[0-9a-f]{40}$/, NOTE = path.join(DATA, 'update.json');

// No questions, no saved credentials (the repository is public) and none of the person's Git hooks.
const QUIET = ['-c', 'credential.helper=', '-c', `core.hooksPath=${os.devNull}`, '-c', 'gc.auto=0', '-c', 'maintenance.auto=false'];
function git(root, ...args) {
  const cmd = find('git'), env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[k];
  return new Promise((done) => {
    if (!cmd) return done({ ok: false, out: '' });
    execFile(cmd.file, [...cmd.args, ...QUIET, ...args], { cwd: root, env, windowsHide: true, timeout: 60e3, encoding: 'utf8' }, (e, out) => done({ ok: !e, out: String(out || '').trim() }));
  });
}
const older = async (root, a, b) => (await git(root, 'merge-base', '--is-ancestor', a, b)).ok;
const changed = async (root) => { const r = await git(root, 'status', '--porcelain', '--untracked-files=no'); return !r.ok || r.out !== ''; };

// { state: 'none' | 'offline' | 'current' | 'new', ... }. 'none': this copy does not update itself.
async function look(root = ROOT, home = HOME) {
  const [prefix, branch, origin] = [await git(root, 'rev-parse', '--show-prefix'), await git(root, 'symbolic-ref', '--short', 'HEAD'), await git(root, 'config', '--get', 'remote.origin.url')];
  if (!prefix.ok || prefix.out !== '' || branch.out !== 'main' || !(origin.out === home || OFFICIAL.test(origin.out))) return { state: 'none' };
  if (!(await git(root, 'fetch', '--quiet', '--no-tags', home, `+refs/heads/main:${LATEST}`)).ok) return { state: 'offline' };
  const from = (await git(root, 'rev-parse', 'HEAD')).out, to = (await git(root, 'rev-parse', LATEST)).out;
  if (from === to) return { state: 'current' };
  if (!SHA.test(to) || !(await older(root, from, to))) return { state: 'none' }; // it has commits of its own
  return { state: 'new', to, changes: Number((await git(root, 'rev-list', '--count', `${from}..${to}`)).out) || 1, blocked: await changed(root) };
}
// Moves the copy forward to a version that look() found. Returns the one it had, or null if nothing changed.
async function apply(to, root = ROOT) {
  const from = (await git(root, 'rev-parse', 'HEAD')).out;
  if (!SHA.test(String(to)) || !SHA.test(from) || (await git(root, 'symbolic-ref', '--short', 'HEAD')).out !== 'main') return null;
  if (!(await older(root, to, LATEST)) || !(await older(root, from, to)) || (await changed(root))) return null;
  return (await git(root, 'merge', '--ff-only', '--quiet', to)).ok ? from : null;
}
const back = async (from, root = ROOT) => (await git(root, 'reset', '--keep', '--quiet', from)).ok; // keeps changes, or refuses

const failed = (to) => { try { if (to) writeJson(NOTE, { failed: to }); else fs.rmSync(NOTE, { force: true }); } catch { /* only a notice */ } };

// For the server: what the page shows, and the button.
function install(to) {
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  const log = fs.openSync(path.join(DATA, 'panel.log'), 'a', 0o600);
  try { return spawn(process.execPath, [path.join(ROOT, 'bin', 'panel.js'), 'update', '--to', to, '--panel', String(process.pid)], { cwd: ROOT, detached: true, windowsHide: true, stdio: ['ignore', log, log] }); } finally { fs.closeSync(log); }
}
function create(check = look, start = install) {
  let found = null, tried = 0, checking = false, running = false, broken = '', waiting = '';
  return {
    // Called on each visit: it looks only while someone looks at the panel, and at most every 30 minutes.
    news(now = Date.now()) {
      if (process.env.PANEL_UPDATES === '0' || load().updates === false) return null;
      if (!checking && !running && now - tried > EVERY) {
        checking = true; tried = now;
        check().then((r) => { if (r.state !== 'offline') found = r.state === 'new' ? r : null; }, () => {}).finally(() => { checking = false; });
      }
      if (waiting) return { to: waiting, restart: true }; // installed, but this is still the old one
      if (!found) return null;
      const { to, changes, blocked } = found;
      if (running) return { to, running: true };
      return broken === to || (readJson(NOTE) || {}).failed === to ? { to, failed: true } : { to, changes, ...(blocked ? { blocked: true } : {}) };
    },
    // The page can only say yes to the version that the panel itself found.
    press(to) {
      const n = this.news();
      if (!n || n.to !== to || n.running || n.failed || n.blocked || n.restart) return 409;
      running = true;
      const over = (code) => { if (!running) return; running = false; if (code === 0) waiting = to; else broken = to; }; // still here: the panel was not restarted
      try { start(to).on('error', over).on('exit', over).unref(); } catch { over(); }
      return 200;
    },
  };
}
module.exports = { look, apply, back, failed, create, HOME };
