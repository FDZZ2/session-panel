'use strict';
// Finds a command on the PATH and says how to run it without a shell: { file, args } or null.
const fs = require('fs');
const os = require('os');
const path = require('path');

const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
// npm leaves a .cmd on Windows, which needs a shell. These are the real programs behind it.
const NPM = {
  claude: ['@anthropic-ai/claude-code/bin/claude.exe', '@anthropic-ai/claude-code/cli.js'],
  codex: ['@openai/codex/bin/codex.js'],
  gemini: ['@google/gemini-cli/bundle/gemini.js', '@google/gemini-cli/dist/index.js'],
};
function find(name, env = process.env) {
  const dirs = (env.PATH || env.Path || '').split(path.delimiter).filter((d) => path.isAbsolute(d));
  if (!env.PANEL_ONLY_PATH) dirs.push(path.join(os.homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin');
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
  return null;
}
module.exports = { find };
