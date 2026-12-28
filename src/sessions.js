'use strict';
// Reads what the hooks saved and builds the list of cards.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { SESSIONS } = require('./paths.js');
const { readJson, writeJson, list } = require('./files.js');
const { sanitize } = require('./sanitize.js');
const { compute, leaves } = require('./state.js');
const { modelOf } = require('./models.js');
const { projectOf, internal, movedTo } = require('./projects.js');
const { ADAPTERS, get } = require('./adapters/index.js');
const { load } = require('./config.js');
const looks = require('./looks.js');
const boss = require('./boss.js');
const bossDeleted = require('./boss-chat.js').create();
const reminder = require('./reminder.js');
const { keyOf } = require('./designs.js');
const { FOLDER } = require('./usage.js');
const { titles } = require('./titles.js');

const SID = /^[\w-]{6,64}$/;
const cardId = (source, id) => crypto.createHash('sha256').update(`${source}:${id}`).digest('hex').slice(0, 16);

// A loose chat that went to work in a project, seen in the AI's own record. It is saved, to keep it when the chat closes.
function moved(source, id, ev, folder) {
  const to = ev.origin && folder && movedTo(ev.origin.folder, [folder]);
  if (!to) return;
  ev.origin = { ...ev.origin, folder: to };
  try { writeJson(path.join(SESSIONS, source, id, 'origin.json'), ev.origin); } catch { /* the next time */ }
}
// A chat that was already open when the panel was connected may have no events: only the AI's own record names it, and that
// goes away when the chat closes. The least is saved, with the time of its last activity, to keep it like the others.
function keep(source, id, ev, record) {
  if (ev.turn || ev.end || !record.used || !record.ts) return;
  const old = ev.record, folder = String(record.folder || '');
  const next = { ts: record.ts, folder: old ? movedTo(old.folder, [folder]) || old.folder : folder, name: record.name || '', state: String(record.state || '') };
  if (old && Object.keys(next).every((k) => next[k] === old[k])) return;
  ev.record = next;
  try { writeJson(path.join(SESSIONS, source, id, 'record.json'), next); } catch { /* the next time */ }
}
function eventsOf(source, id) {
  const ev = {}, dir = path.join(SESSIONS, source, id);
  for (const f of list(dir)) {
    if (!f.endsWith('.json')) continue;
    const o = readJson(path.join(dir, f));
    if (o && o.ts) ev[f.slice(0, -5)] = o;
  }
  return ev;
}
const connected = () => ADAPTERS.filter((a) => list(path.join(SESSIONS, a.id)).length > 0);

// The main AI is the BOSS's. Without a BOSS, the only one the person connected (the installer notes it).
function mainCharacter() {
  const b = boss.current(), a = get(b ? b.source : load().mainAi);
  return a ? a.character : null;
}

// Returns { cards, bossCard, bossRecord, bossGone }, the last one when the chat of the BOSS was deleted. Each card also carries _key (source and id), which the server removes.
// quiet: without asking for titles, for when nobody is looking.
function sessions(now = Date.now(), quiet = false) {
  const cards = [], main = mainCharacter(), chief = boss.current(), records = new Map(), order = new Map();
  let bossGone = false;
  for (const a of ADAPTERS) {
    const rec = a.records ? a.records() : new Map();
    records.set(a.id, rec);
    const ids = new Set([...list(path.join(SESSIONS, a.id)).filter((d) => SID.test(d)), ...[...rec.keys()].filter((d) => SID.test(d))]);
    if (chief && chief.source === a.id) {
      bossGone = bossDeleted(a, chief, { open: rec.has(chief.id), last: Math.max(0, ...Object.values(eventsOf(a.id, chief.id)).map((e) => e.ts)), others: () => [...ids].filter((d) => d !== chief.id) }, now);
    }
    const asked = [];
    for (const id of ids) {
      const record = rec.get(id) || null, ev = eventsOf(a.id, id);
      if (record) moved(a.id, id, ev, record.folder);
      const folder = String((ev.origin && ev.origin.folder) || (ev.record && ev.record.folder) || (record && record.folder) || '');
      if (path.basename(folder) === path.basename(FOLDER)) continue; // the usage check is not a chat
      if (record) keep(a.id, id, ev, record);
      const isBoss = !!chief && chief.source === a.id && chief.id === id;
      const open = record ? true : a.records && rec.size ? false : closed(ev) ? false : null;
      const s = compute(ev, record, open, now);
      if (!s || (isBoss && bossGone) || (!record && a.deleted && gone(a, id, ev, now))) continue;
            const title = (record && record.name) || (Object.values(ev).sort((x, y) => y.ts - x.ts).find((e) => e.name) || {}).name;
      const caller = (!isBoss && ev.origin && ev.origin.caller) || null;
      if (caller) { handed(s); if (s.dismissed || leaves(s, now)) continue; }
      delete s.dismissed;
      // An AI often calls another one from a temporary folder, whose name says nothing to the person.
      const found = projectOf(folder), project = caller && found.root && internal(found.root) ? { root: null, name: '' } : found, name = sanitize(project.name, 40);
      const look = isBoss ? looks.boss(a.character) : a.character === main && project.root && !caller ? looks.project(a.character, project.root) : looks.base(a.character);
      cards.push({
        id: cardId(a.id, id), name: title || '', project: name, ai: a.name, look, model: modelOf(ev), ...s,
        ...(isBoss ? { boss: true } : {}), ...(record && record.open ? { open: record.open } : {}), _key: { source: a.id, id, caller, titled: !!title, ...(look.kind === 'project' || (isBoss && project.root) ? { root: project.root, project: name } : {}) },
      });
      if (!title) asked.push({ card: cards[cards.length - 1], id, ts: Math.max(...Object.values(ev).map((e) => e.ts)), other: project.root ? name : project.title ? sanitize(project.title, 60) : `${a.name} chat` });
      if (!order.has(name)) order.set(name, isBoss ? 0 : 1);
      if (isBoss) order.set(name, 0);
    }
    const titleOf = quiet ? () => '' : titles(a.id, asked, now);
    for (const x of asked) { const t = titleOf(x.id); x.card.name = t || x.other; x.card._key.titled = !!t; }
  }
  // Who handed over each task. If that chat is no longer shown, at least its AI.
  for (const c of cards) {
    const k = c._key.caller, by = k && get(k.source);
    if (!by) continue;
    const from = cards.find((x) => x._key.source === k.source && x._key.id === k.id);
    c.caller = { ai: by.name, ...(from ? { id: from.id, name: from.boss ? bossName(from) || 'BOSS' : from.name } : {}) };
  }
  // A fixed place, never by activity: the BOSS's project first, then by project name and by chat; loose chats go last.
  cards.sort((a, b) => order.get(a.project) - order.get(b.project) || !a.project - !b.project || a.project.localeCompare(b.project) || (a.id < b.id ? -1 : 1));
  const bossCard = cards.find((c) => c.boss) || null;
  return { cards, bossCard, bossRecord: chief ? (records.get(chief.source) || new Map()).get(chief.id) || null : null, bossGone };
}
// A chat that another AI started has nobody in front of it: it cannot wait for the person, only finish.
function handed(s) {
  if (s.question) { s.state = 'done'; delete s.question; delete s.demoted; }
  if (s.state === 'done') s.step = 'Finished its task';
}
// A chat whose file was seen and is not there any more goes away at once. If its file was never seen, it may have just
// begun: it stays for 2 minutes after its last activity.
const withFile = new Set();
function gone(a, id, ev, now) {
  const recent = !a.records && Object.values(ev).some((e) => now - e.ts < 2 * 60e3), key = `${a.id}:${id}`, is = a.deleted(id, recent);
  if (is === false) withFile.add(key);
  return !!is && (!recent || withFile.has(key));
}
// Leaves the list of projects without a design for the BOSS's hook (reminder.js).
function noteDesigns({ cards } = sessions(Date.now(), true)) {
  const chief = boss.current();
  if (!chief) return;
  try { reminder.note(chief.source, cards.filter((c) => c._key.root).map((c) => keyOf(c._key.root))); } catch { /* the next time */ }
}
// For the command that designs the characters.
function projects() { const character = mainCharacter(); return sessions().cards.filter((c) => c._key.root).map((c) => ({ root: c._key.root, name: c._key.project, character })); }
function closed(ev) { return !!ev.exit && Object.entries(ev).every(([k, e]) => k === 'exit' || k === 'seen' || k === 'record' || e.ts <= ev.exit.ts); }

// The title of the chat of the BOSS, which the page writes under its character. Without one it is just the BOSS.
const bossName = (card) => (card && card._key.titled ? card.name : '');

// What the BOSS is waiting for. It is answered in its own chat, never from the panel. null: nobody is the BOSS, or its chat was deleted.
function bossInfo({ bossCard, bossRecord, bossGone }) {
  const chief = boss.current();
  if (!chief || bossGone || !get(chief.source)) return null;
  const a = get(chief.source), w = bossCard && bossCard.state === 'waiting' ? bossCard : null;
  return {
    name: bossName(bossCard), look: looks.boss(a.character), ai: a.name, wakes: a.wakes, waits: w ? w.step : null,
    ...(w && (w.question || w.limit || w.error) ? { seen: { id: w.id, ts: w.ts, limit: !!w.limit } } : {}),
    open: (bossRecord && bossRecord.open) || null,
    live: a.records ? !!bossRecord : !!bossCard && bossCard.step !== 'Session closed',
  };
}

// "Got it": stores the time of what was dismissed. Only for a chat that is still waiting on exactly that question, usage
// limit or error; a permission cannot be dismissed. A chat that another AI called leaves the panel then.
// A chat that a limit left half done stays in its own list; pressed there ("Not needed"), it goes to the free ones.
function markSeen(id, ts) {
  if (typeof id !== 'string' || !/^[a-f0-9]{16}$/.test(id) || !Number.isSafeInteger(ts)) return 400;
  const s = sessions().cards.find((x) => x.id === id);
  if (!s) return 404;
  const waits = s.question || s.limit || s.error;
  if (!(waits || s.half) || s.ts !== ts) return 409;
  writeJson(path.join(SESSIONS, s._key.source, s._key.id, 'seen.json'), { ts, ...(waits ? {} : { dropped: true }) });
  return 200;
}

function deleteOld(now = Date.now()) {
  const chief = boss.current();
  for (const a of ADAPTERS) for (const d of list(path.join(SESSIONS, a.id))) {
    if (!SID.test(d) || (chief && chief.source === a.id && chief.id === d)) continue;
    const dir = path.join(SESSIONS, a.id, d);
    try { if (now - fs.statSync(dir).mtimeMs > 7 * 864e5) fs.rmSync(dir, { recursive: true, force: true }); } catch { /* in use */ }
  }
}
module.exports = { sessions, noteDesigns, projects, bossInfo, markSeen, connected, deleteOld, cardId };
