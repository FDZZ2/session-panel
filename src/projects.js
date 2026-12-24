'use strict';
// From a folder to its project: the Git repository that contains it, or the folder itself.
const fs = require('fs');
const os = require('os');
const path = require('path');

const cache = new Map();
const HOME = path.resolve(os.homedir());
const LOOSE = new Set([HOME, path.resolve(os.tmpdir()), ...['Desktop', 'Documents', 'Downloads'].map((d) => path.join(HOME, d))].map(norm));
// The Codex app gives each chat without a project its own folder: Documents/Codex/2026-01-31/some-words
const CODEX_CHAT = /[\\/]Codex[\\/]\d{4}-\d\d-\d\d[\\/]([^\\/]+)/i;
// The same for Antigravity: ~/.gemini/antigravity/brain/<id>/scratch (antigravity-cli for the CLI)
const ANTIGRAVITY_CHAT = /[\\/]\.gemini[\\/]antigravity(-cli)?[\\/]brain[\\/][^\\/]+/i;
// And for the Claude app: .../scratch-workspaces/<id>/<id>/scratch-2026-01-31-abc123
const CLAUDE_CHAT = /[\\/]scratch-workspaces[\\/](?:[^\\/]+[\\/])*scratch-[^\\/]+/i;
function norm(p) { return process.platform === 'linux' ? p : p.toLowerCase(); }

// .git is a folder in a repository and a small text file in a worktree, which points to the main one.
function gitRoot(folder) {
  for (let d = folder, i = 0; i < 40; i++) {
    if (LOOSE.has(norm(d))) return null; // a repository in the home folder does not turn everything into one project
    const g = path.join(d, '.git');
    try {
      const st = fs.statSync(g);
      if (st.isDirectory()) return d;
      const m = st.size < 4096 && /^gitdir:\s*(.+?)[\\/]\.git[\\/]worktrees[\\/][^\\/]+\s*$/m.exec(fs.readFileSync(g, 'utf8'));
      return m ? path.resolve(d, m[1]) : d;
    } catch { /* keep going up */ }
    const up = path.dirname(d);
    if (up === d) return null;
    d = up;
  }
  return null;
}

// Returns { root, name, title? }; root is null and the name empty for a loose chat (home, desktop, downloads,
// a whole drive, or the internal folder that an AI gives to a chat without a project).
function projectOf(folder) {
  const raw = String(folder || '');
  if (!raw || !path.isAbsolute(raw)) return { root: null, name: '' };
  if (cache.has(raw)) return cache.get(raw);
  if (ANTIGRAVITY_CHAT.test(raw) || CLAUDE_CHAT.test(raw)) return { root: null, name: '' };
  const full = path.resolve(raw.replace(/[\\/]\.claude[\\/]worktrees[\\/].*$/, ''));
  const repo = gitRoot(full), own = repo ? null : CODEX_CHAT.exec(full);
  if (own) { // a chat without a project: its folder is a short version of the first message
    const words = own[1].replace(/[-_]+/g, ' ').trim();
    const title = /^new chat( \d+)?$/i.test(words) || [...words].length < 4 ? null : words[0].toUpperCase() + words.slice(1);
    const r = { root: null, name: '', title };
    cache.set(raw, r);
    return r;
  }
  const root = repo || full;
  const loose = LOOSE.has(norm(root)) || path.dirname(root) === root;
  const r = loose ? { root: null, name: '' } : { root: norm(root), name: path.basename(root) };
  if (cache.size > 500) cache.clear();
  cache.set(raw, r);
  return r;
}

// A chat stays in the project where it began. Only a loose chat can move, once: to the first project it works in.
// Folders of the system or of the AIs (temporary files, settings) are not a project somebody went to work in.
const INTERNAL = /[\\/](\.(claude|codex|gemini)|AppData|Library[\\/](Application Support|Caches)|node_modules)([\\/]|$)/i;
const TEMP = [os.tmpdir(), (() => { try { return fs.realpathSync.native(os.tmpdir()); } catch { return os.tmpdir(); } })()].map((d) => norm(path.resolve(d)));
const inside = (p, dir) => p === dir || p.startsWith(dir + path.sep);
const internal = (root) => INTERNAL.test(root) || TEMP.some((d) => inside(root, d));
function workplace(folder) {
  const { root } = projectOf(folder);
  return !!root && !internal(root) && !inside(norm(HOME), root);
}
// Which of the folders of an event is the chat's: the first one that is a project, or else the first one.
const firstFolder = (folders) => folders.find((f) => projectOf(f).root) || folders[0] || '';
// The project that a loose chat has just moved to, or null if it stays where it is.
function movedTo(from, folders) {
  if (folders.every((f) => f === from) || projectOf(from).root) return null;
  return folders.find(workplace) || null;
}
module.exports = { projectOf, internal, firstFolder, movedTo };
