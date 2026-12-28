'use strict';
// Who may use the panel: whoever is at this computer, or the owner's own account if they chose to follow docs/phone.md.
// `tailscale serve` adds Tailscale-User-Login and removes any that a visitor sends. The server only listens on
// 127.0.0.1, so nobody outside can fake it. Only a fingerprint of the account is stored.
const crypto = require('crypto');
const { load } = require('./config.js');

const fingerprint = (s) => crypto.createHash('sha256').update(String(s).trim().toLowerCase()).digest('hex');
const LOCAL = /^(127\.0\.0\.1|localhost)(:\d{1,5})?$/i;
const PRIVATE = /^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net(:\d{1,5})?$/i;

function allowed(req) {
  const h = req.headers, host = h.host || '', account = h['tailscale-user-login'];
  if (h['tailscale-funnel-request']) return false; // never from the public internet
  if (LOCAL.test(host)) return account === undefined && !h['x-forwarded-for'] && !h['x-forwarded-host'];
  const { owner } = load();
  return PRIVATE.test(host) && !!owner && account !== undefined && fingerprint(account) === owner;
}

// Is this visit from the computer itself, not from the phone? Only there it makes sense to say where the panel is.
const here = (req) => LOCAL.test(req.headers.host || '');

// Only the panel's own page may send something: same origin as the Host, which was already checked.
function fromPanel(req) {
  const origin = /^https?:\/\/([^/]+)$/i.exec(req.headers.origin || ''), site = req.headers['sec-fetch-site'];
  return !!origin && origin[1].toLowerCase() === String(req.headers.host).toLowerCase() && (!site || site === 'same-origin')
    && /^application\/json\b/i.test(req.headers['content-type'] || '');
}
module.exports = { allowed, here, fromPanel, fingerprint };
