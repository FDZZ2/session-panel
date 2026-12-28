'use strict';
// Mailbox between the page and the BOSS. There is one BOSS: the chat that last ran `panel boss claim`.
// The page cannot choose a destination: there is only this mailbox, and only that chat may read it.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { BOSS, ROOT, DATA } = require('./paths.js');
const { readJson, writeJson, list, alive } = require('./files.js');

const MESSAGES = path.join(BOSS, 'messages'), FILES = path.join(BOSS, 'files');
const LISTENING = path.join(BOSS, 'listening.json'), SESSION = path.join(BOSS, 'session.json'), CALLER = path.join(BOSS, 'caller.json');
const DAYS = 7, MAX_TEXT = 4000, MAX_REPLY = 20000, MAX_FILE = 25e6;
const ID = /^\d{13}-[a-f0-9]{8}$/;
const newId = () => `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

const current = () => { const s = readJson(SESSION); return s && typeof s.id === 'string' && typeof s.source === 'string' ? s : null; };
function messages() {
  return list(MESSAGES).filter((f) => f.endsWith('.json') && ID.test(f.slice(0, -5))).sort()
    .map((f) => { const m = readJson(path.join(MESSAGES, f)); return m && { ...m, id: f.slice(0, -5) }; }).filter(Boolean);
}
function add(m) {
  const id = newId();
  writeJson(path.join(MESSAGES, `${id}.json`), { ...m, ts: Number(id.slice(0, 13)) });
  return id;
}
function received({ id, ...m }) { writeJson(path.join(MESSAGES, `${id}.json`), { ...m, received: Date.now() }); }
function deleteOld(now = Date.now()) {
  for (const [dir, re] of [[MESSAGES, /^(\d{13})-[a-f0-9]{8}\.json$/], [FILES, /^(\d{13})-[a-f0-9]{8}$/]])
    for (const f of list(dir)) { const m = re.exec(f); if (m && now - Number(m[1]) > DAYS * 864e5) fs.rmSync(path.join(dir, f), { force: true }); }
}
// more: where its AI keeps that chat, to know later if it was deleted (boss-chat.js).
function claim(source, id, more = {}) {
  const before = current();
  writeJson(SESSION, { ...more, source, id, ts: Date.now() });
  fs.rmSync(LISTENING, { force: true });
  return before && (before.id !== id || before.source !== source) ? before : null;
}
function release() { fs.rmSync(SESSION, { force: true }); fs.rmSync(LISTENING, { force: true }); }
function listening(now = Date.now()) { const a = readJson(LISTENING); return !!a && now - a.ts < 15e3 && alive(a.pid); }

// What may be shown inside the page; anything else can only be downloaded.
const SHOW = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/plain; charset=utf-8',
};
const typeOf = (name) => SHOW[path.extname(name).toLowerCase()] || null;
const kindOf = (name) => { const t = typeOf(name) || ''; return t.startsWith('image/') ? 'image' : t === 'application/pdf' ? 'pdf' : t ? 'text' : 'other'; };
// These never leave, even if the BOSS makes a mistake.
const FORBIDDEN = [
  /(^|[\\/])\.(env|npmrc|netrc|pgpass|git-credentials)/i, /\.(pem|key|pfx|p12|cer|crt|kdbx|ppk|jks|keystore|sql|sqlite3?|db|bak|tfstate)(\.|$)/i,
  /credential|password|passwd|secret|token|id_rsa|id_ed25519|id_ecdsa|(^|[\\/])(settings|auth|hooks)\.json$/i,
  /[\\/](\.ssh|\.aws|\.azure|\.gnupg|\.kube|\.docker|\.git|\.claude|\.codex|\.gemini|\.config|AppData|Keychains)([\\/]|$)/i,
];
// AIs leave their results in the temporary folder, which on Windows is inside AppData. That part of the path is fine.
const TEMP = [os.tmpdir(), (() => { try { return fs.realpathSync.native(os.tmpdir()); } catch { return os.tmpdir(); } })()];
const withoutTemp = (p) => { const t = TEMP.find((x) => p.toLowerCase().startsWith(x.toLowerCase() + path.sep)); return t ? p.slice(t.length) : p; };
function isInside(dir, file) {
  if (!fs.existsSync(dir)) return false;
  const r = path.relative(fs.realpathSync.native(dir), file);
  return !r.startsWith('..') && !path.isAbsolute(r);
}
function keepFile(file) {
  const real = fs.realpathSync.native(path.resolve(file)), st = fs.statSync(real);
  if (!st.isFile()) throw new Error('It is not a file');
  if ([ROOT, DATA].some((d) => isInside(d, real)) || [path.resolve(file), real].some((r) => FORBIDDEN.some((re) => re.test(withoutTemp(r))))) throw new Error('That file cannot be sent to the panel: it may hold private data');
  if (st.size > MAX_FILE) throw new Error('It is larger than 25 MB');
  const id = newId(), name = path.basename(real).slice(0, 120);
  fs.mkdirSync(FILES, { recursive: true, mode: 0o700 });
  fs.copyFileSync(real, path.join(FILES, id));
  return { id, name, size: st.size, kind: kindOf(name) };
}
function findFile(id) {
  if (!ID.test(id)) return null;
  for (const m of messages()) { const f = (m.files || []).find((x) => x.id === id); if (f) return { ...f, path: path.join(FILES, id), type: typeOf(f.name) }; }
  return null;
}

const recent = [];
// Returns the HTTP status. At most 10 per minute: a slip must not burn the usage limit.
function fromPage(text, now = Date.now()) {
  if (typeof text !== 'string') return 400;
  const t = text.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  if (!t) return 400;
  if (t.length > MAX_TEXT) return 413;
  if (!current()) return 409;
  while (recent.length && now - recent[0] > 60e3) recent.shift();
  if (recent.length >= 10) return 429;
  recent.push(now);
  add({ from: 'you', text: t });
  return 200;
}

// What the page sees: no paths of the computer.
function conversation() {
  deleteOld();
  return messages().slice(-200).map(({ id, from, text, ts, received: r, files }) => ({
    id, from, text, ts, ...(r ? { received: r } : {}), ...(files && files.length ? { files: files.map(({ id: i, name, size, kind }) => ({ id: i, name, size, kind })) } : {}),
  }));
}
const lastReply = () => { const m = messages().filter((x) => x.from === 'boss').pop(); return m ? m.ts : 0; };

module.exports = { LISTENING, CALLER, MAX_TEXT, MAX_REPLY, current, claim, release, messages, add, received, deleteOld, listening, keepFile, findFile, fromPage, conversation, lastReply };
