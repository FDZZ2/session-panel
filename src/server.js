'use strict';
// The panel's web server. No dependencies; it listens on 127.0.0.1 only.
// Four things can be written from the page: /api/seen (a question was seen), /api/boss (a message for the BOSS, and
// nobody else), /api/update (yes to the new version that the panel itself found) and /api/pending (a notice was read). The server never runs anything it
// receives and can never approve a permission.
const http = require('http');
const fs = require('fs');
const { createHash } = require('crypto');
const path = require('path');
const { PUBLIC, ROOT } = require('./paths.js');
const { allowed, here, fromPanel } = require('./access.js');
const { usage } = require('./usage.js');
const halfdone = require('./halfdone.js');
const { sessions, noteDesigns, bossInfo, markSeen, connected, deleteOld } = require('./sessions.js');
const boss = require('./boss.js');
const { load } = require('./config.js');
const { get } = require('./adapters/index.js');
const update = require('./update.js').create();

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const BINARY = new Set(['image/png', 'font/woff', 'font/woff2']);
const pending = require('./setup/pending.js').create();
const BOOT = Date.now(); // it changes when the panel restarts, so an open page loads its new files
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-store',
};
// With the whole path, so that it works in any terminal and from any folder. It means the same in CMD, PowerShell and sh.
const command = (what) => `node "${path.join(ROOT, 'bin', 'panel.js')}" ${what}`;
const COMMAND = command('boss claim');
const INVITE = `You are the BOSS of my Session Panel. Run this command and follow what it prints: ${COMMAND}`;

// The page that the browser keeps for when the panel is off. A visit from the phone does not get the folder.
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function offPage(local) {
  const [how, what] = local ? ['Open Session Panel from your desktop, or paste this in a terminal:', command('start')] : ['Start it on your computer, in the folder of the panel:', 'node bin/panel.js start'];
  return fs.readFileSync(path.join(PUBLIC, 'offline.html'), 'utf8').replace('{{how}}', () => how).replace('{{command}}', () => html(what));
}
// The browser keeps that page until this file changes, so its name follows what the page says: after moving the panel, it is kept again.
const worker = (local) => fs.readFileSync(path.join(PUBLIC, 'sw.js'), 'utf8').replace('{{version}}', createHash('sha256').update(offPage(local)).digest('hex').slice(0, 8));

function overview(local = false) {
  const s = sessions(), info = bossInfo(s), ids = new Set([...(load().connected || []), ...connected().map((a) => a.id)]);
  const limits = usage();
  noteDesigns(s);
  halfdone.mark(s.cards, limits, Date.now());
  return {
    app: 'session-panel', now: Date.now(), boot: BOOT, update: update.news(), pending: pending(), hooks: ids.size > 0, ...(local && !ids.size ? { connect: command('install') } : {}), tools: [...ids].map(get).filter((a) => a && a.home).map((a) => a.product), usage: limits,
    sessions: s.cards.map(({ _key, ...c }) => c),
    boss: info ? { set: true, ...info, lastReply: boss.lastReply() } : { set: false, invite: INVITE, ...(s.bossGone ? { deleted: true } : {}) },
  };
}
function bossChat() {
  const info = bossInfo(sessions());
  if (!info) return { now: Date.now(), live: false, listening: false, wakes: false, messages: [], waits: null, open: null };
  const { look, ai, ...rest } = info;
  return { now: Date.now(), listening: boss.listening(), messages: boss.conversation(), ...rest };
}

function readBody(req, max, done) {
  let body = '';
  req.setEncoding('utf8');
  req.on('error', () => {});
  req.on('data', (c) => {
    if (body === null) return;
    body += c;
    if (body.length > max) { body = null; done(null); }
  });
  req.on('end', () => { if (body !== null) done(body); });
}

const server = http.createServer((req, res) => {
  const reply = (code, type, body) => {
    res.writeHead(code, { ...HEADERS, 'Content-Type': BINARY.has(type) ? type : `${type}; charset=utf-8`, ...(type.startsWith('font/') ? { 'Cache-Control': 'max-age=604800' } : {}) });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  const json = (code, o) => reply(code, 'application/json', JSON.stringify(o));
  try {
    // Refusing unknown Host names stops another web page from reading the panel (DNS rebinding).
    if (!allowed(req)) return reply(403, 'text/plain', 'Not allowed');
    const route = req.url.split('?')[0];

    if (req.method === 'POST' && ['/api/seen', '/api/boss', '/api/update', '/api/pending'].includes(req.url)) {
      if (!fromPanel(req)) return reply(403, 'text/plain', 'Not allowed');
      const toBoss = req.url === '/api/boss';
      return readBody(req, toBoss ? 30000 : 200, (body) => {
        if (body === null) { reply(413, 'text/plain', 'Too large'); return req.destroy(); }
        let code = 400;
        try { const d = JSON.parse(body) || {}; code = toBoss ? (sessions(Date.now(), true).bossGone ? 409 : boss.fromPage(d.text)) : req.url === '/api/update' ? update.press(d.to) : req.url === '/api/pending' ? pending.close(d.key) : markSeen(d.id, d.ts); } catch (e) { if (!(e instanceof SyntaxError)) code = 500; }
        json(code, { ok: code === 200 });
      });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'text/plain', 'Read only');
    if (route === '/api/sessions') return json(200, overview(here(req)));
    if (route === '/api/boss') return json(200, bossChat());
    if (route === '/api/ping') return json(200, { app: 'session-panel', pid: process.pid });
    if (route.startsWith('/api/boss/file/')) {
      const f = boss.findFile(route.slice(15));
      if (!f) return reply(404, 'text/plain', 'Not found');
      const data = fs.readFileSync(f.path), download = !f.type || req.url.endsWith('?download');
      const name = encodeURIComponent(f.name).replace(/['()*]/g, (x) => '%' + x.charCodeAt(0).toString(16));
      res.writeHead(200, { ...HEADERS, 'Content-Type': f.type || 'application/octet-stream', 'Content-Length': data.length, 'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${name}` });
      return res.end(req.method === 'HEAD' ? undefined : data);
    }
    const file = route === '/' ? 'index.html' : route.slice(1);
    if (!/^[a-z][a-z0-9-]*\.[a-z0-9]+$/.test(file)) return reply(404, 'text/plain', 'Not found');
    if (file === 'offline.html') return reply(200, 'text/html', offPage(here(req)));
    if (file === 'sw.js') return reply(200, 'text/javascript', worker(here(req)));
    return reply(200, TYPES[path.extname(file)] || 'application/octet-stream', fs.readFileSync(path.join(PUBLIC, file)));
  } catch (e) {
    return reply(e.code === 'ENOENT' ? 404 : 500, 'text/plain', 'It did not work');
  }
});

function listen(port, ready) {
  // The log gets the kind of error and the place, not the message: it could quote data.
  process.on('uncaughtException', (e) => {
    const where = String(e && e.stack).split('\n').filter((l) => /^\s+at /.test(l)).slice(0, 6).join('\n');
    console.error(`${(e && e.name) || 'Error'} ${(e && e.code) || ''}\n${where}`);
    process.exit(1);
  });
  deleteOld(); boss.deleteOld();
  setInterval(() => { deleteOld(); boss.deleteOld(); }, 864e5).unref();
  setInterval(() => { try { noteDesigns(); } catch { /* the next time */ } }, 60e3).unref(); // also with the page closed
  server.listen(port, '127.0.0.1', ready);
}
module.exports = { server, listen, overview, INVITE };
