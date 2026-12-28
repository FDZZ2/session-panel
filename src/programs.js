'use strict';
// Finds a command on the PATH and says how to run it without a shell: { file, args } or null.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { list } = require('./files.js');

const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
// npm leaves a .cmd on Windows, which needs a shell. These are the real programs behind it.
const NPM = {
  claude: ['@anthropic-ai/claude-code/bin/claude.exe', '@anthropic-ai/claude-code/cli.js'],
  codex: ['@openai/codex/bin/codex.js'],
  gemini: ['@google/gemini-cli/bundle/gemini.js', '@google/gemini-cli/dist/index.js'],
};
// The Codex app brings the command inside, outside the PATH. On Windows only the system knows the folder of a Store app,
// and it changes with every update. Asking takes about half a second, so the answer is kept.
let app = null, asked = 0;
function codexApp() {
  if (app && isFile(app)) return app;
  if (process.platform === 'darwin') return (app = ['/Applications', path.join(os.homedir(), 'Applications')].map((d) => path.join(d, 'Codex.app', 'Contents', 'Resources', 'codex')).find(isFile) || null);
  if (process.platform !== 'win32' || Date.now() - asked < 10 * 60e3) return null;
  asked = Date.now();
  const shell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const r = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', '(Get-AppxPackage OpenAI.Codex).InstallLocation'], { encoding: 'utf8', windowsHide: true, timeout: 8000 });
  const file = path.join(String(r.stdout || '').trim().split(/\r?\n/).pop(), 'app', 'resources', 'codex.exe');
  return (app = path.isAbsolute(file) && isFile(file) ? file : null);
}
// On Windows, what somebody installs from inside the Claude app stays in a private copy of AppData that only that app
// sees. A panel started from the desktop or at sign-in has to look there too. Returns the same folder in those copies.
function privateCopies(dir, env, app = /^Claude_\w+$/) {
  if (!env.LOCALAPPDATA) return [];
  const packages = path.join(env.LOCALAPPDATA, 'Packages');
  for (const [base, name] of [[env.APPDATA, 'Roaming'], [env.LOCALAPPDATA, 'Local']]) {
    const rest = base ? path.relative(base, dir) : '..';
    if (rest.startsWith('..') || path.isAbsolute(rest)) continue;
    return list(packages).filter((p) => app.test(p)).map((p) => path.join(packages, p, 'LocalCache', name, rest));
  }
  return [];
}
// The panel itself can end up in one of those copies, of any app, if that app downloaded it. The icon and the other AIs would not find it.
const hidden = (root, env = process.env) => privateCopies(root, env, /./).find((d) => isFile(path.join(d, 'bin', 'panel.js'))) || null;
function find(name, env = process.env) {
  const dirs = (env.PATH || env.Path || '').split(path.delimiter).filter((d) => path.isAbsolute(d));
  if (!env.PANEL_ONLY_PATH) dirs.push(path.join(os.homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin');
  if (process.platform === 'win32') {
    if (env.APPDATA && !env.PANEL_ONLY_PATH) dirs.push(path.join(env.APPDATA, 'npm'));
    dirs.push(...dirs.flatMap((d) => privateCopies(d, env)));
  }
  for (const d of dirs) {
    if (process.platform !== 'win32') {
      const f = path.join(d, name);
      try { fs.accessSync(f, fs.constants.X_OK); if (isFile(f)) return { file: f, args: [] }; } catch { /* next */ }
      continue;
    }
    if (isFile(path.join(d, `${name}.exe`))) return { file: path.join(d, `${name}.exe`), args: [] };
    if (!isFile(path.join(d, `${name}.cmd`))) continue;
    for (const p of NPM[name] || []) {
      const f = path.join(d, 'node_modules', ...p.split('/'));
      if (isFile(f)) return f.endsWith('.js') ? { file: process.execPath, args: [f] } : { file: f, args: [] };
    }
  }
  const inApp = name === 'codex' && !env.PANEL_ONLY_PATH ? codexApp() : null;
  return inApp ? { file: inApp, args: [] } : null;
}
module.exports = { find, hidden };
