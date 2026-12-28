'use strict';
// The page: asks the server for the chats every few seconds and shows them in the office and in the list.
(() => {
  const POLL_MS = 2500, FRAME_MS = 120, STALE_MS = 60 * 60e3, HIGH = 80, NBSP = '\u00A0';
  const OPEN_URL = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/;
  const ROBOT = Object.freeze({ character: 'robot', kind: 'base', room: 'plain' });
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const resting = (c) => c.state === 'done' || c.state === 'idle';
  // A chat that a spent limit stopped asks for the person first. After that it waits in a list of its own.
  const GROUPS = [['Needs you', (c) => c.state === 'waiting'], ['Working', (c) => c.state === 'working'], ['Left half done', (c) => resting(c) && c.half], ['Free', (c) => resting(c) && !c.half]];
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');
  const stage = $('stage'), officeCanvas = $('office'), lists = $('lists'), notice = $('notice'), retry = $('retry');

  let chats = [], usage = [], data = null, picked = null, offline = false, lastOk = 0, offset = 0;
  let place = null, S = 2, W = 0, H = 0, frame = 2, pollTimer = null, frameTimer = null, seq = 0;
  let usageKey = '', peopleKey = '', boot = 0, updating = 0, later = '', pendingSeen = '';
  const cards = new Map(); // chat id -> { node, key, chat, canvas, room, meta }

  function el(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  const setText = (n, text) => { if (n.textContent !== text) n.textContent = text; };
  const now = () => Date.now() + offset;
  const word = (n) => WORDS[n] || String(n);
  const nameOf = (c) => (c.boss ? (data.boss && data.boss.name) || 'BOSS' : c.name); // the BOSS has the title of its chat, if it has one
  const inState = (...states) => chats.filter((c) => states.includes(c.state));
  const seedOf = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 997; return h; };

  /* ---------- Words ---------- */
  function ago(ts) {
    const min = Math.max(0, Math.round((now() - ts) / 60e3));
    if (min < 1) return 'now';
    if (min < 60) return `${min}${NBSP}min${NBSP}ago`;
    const h = Math.round(min / 60), d = Math.round(h / 24);
    return h < 24 ? `${h}${NBSP}h${NBSP}ago` : `${d}${NBSP}day${d === 1 ? '' : 's'}${NBSP}ago`;
  }
  const clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, NBSP);
  const sameDay = (ts) => new Date(ts).toDateString() === new Date(now()).toDateString();
  function dayText(ts) { // "3:00 PM", "Thu 3:00 PM" or "in 9 days"
    const days = Math.ceil((ts - now()) / 864e5);
    return sameDay(ts) ? clock(ts) : days <= 7 ? `${DAYS[new Date(ts).getDay()].slice(0, 3)} ${clock(ts)}` : `in ${days} days`;
  }
  const resetText = (ts) => `Resets ${dayText(ts)}`;
  // Whether a limit lasts at the pace of now. It is an estimate: the farther away, the less exact it is said.
  function paceText(p) {
    if (p.soon) return 'Too soon to tell the pace';
    if (p.lasts) return 'Lasts until it resets';
    const left = p.out - now(), step = left < 2 * 3600e3 ? 10 : 60, d = new Date(p.out);
    if (left < 10 * 60e3) return 'About to run out';
    if (left > 12 * 3600e3 && !sameDay(p.out)) return `Runs out around ${DAYS[d.getDay()]}`;
    return `Runs out around ${clock(d.setMinutes(Math.floor(d.getMinutes() / step) * step, 0, 0))}`;
  }
  const halfText = (h) => (h.back ? 'The limit is back: you can go on with it' : h.until ? `Its limit returns ${dayText(h.until)}` : '');
  function whoText(c) {
    return c.name === c.project ? c.ai : [c.project, c.ai].filter(Boolean).join(' · '); // without a title, the project is already the name
  }
  function metaText(c) {
    const t = c.ts ? ago(c.ts) : '', time = c.basic && t ? (t === 'now' ? 'working now' : `started ${t}`) : t;
    return [time, c.model && c.model.replace(/ /g, NBSP)].filter(Boolean).join(' · ');
  }
  function headline() {
    const w = inState('waiting'), k = inState('working').length;
    if (!chats.length) {
      if (!data.hooks) return ['The office is ready', '', 'Connect an AI and its chats move in'];
      return ['Nobody is here yet', '', 'Start a chat and its character comes in'];
    }
    if (w.length) {
      const others = k ? `${word(k)} more ${k === 1 ? 'is' : 'are'} working on their own` : 'Nobody else is working';
      return w.length === 1 ? [nameOf(w[0]) === 'BOSS' ? 'The BOSS' : nameOf(w[0]), 'needs you', others] : [`${word(w.length)} chats need you`, '', others];
    }
    if (k) return [`${word(k)} ${k === 1 ? 'chat is' : 'chats are'} on it`, '', data.hooks ? 'Nothing needs you right now' : ''];
    const half = chats.filter((c) => c.half).length;
    return ['Everybody is free', '', half ? `${word(half)} ${half === 1 ? 'chat was' : 'chats were'} left half done by a limit` : 'Start something in any chat and its office lights up'];
  }
  function spoken() {
    const w = inState('waiting');
    if (w.length === 1) return `${w[0].name} needs you`;
    if (w.length) return `${w.length} chats need you`;
    return chats.length ? 'Nothing needs you right now' : 'No chats yet';
  }

  /* ---------- Limits, always in sight ---------- */
  const REASONS = { slow: 'Took too long to answer. Trying again soon', cost: 'Stopped checking: it was using your limit' };
  function drawUsage() {
    const stale = (p) => !p.ts || now() - p.ts > STALE_MS;
    const key = JSON.stringify([usage.map((p) => [p.provider, p.group, p.state, p.reason, p.state === 'ok' && stale(p), p.windows, (p.windows || []).map((w) => w.pace && paceText(w.pace))]), new Date(now()).toDateString()]);
    if (key === usageKey) return;
    usageKey = key;
    $('usage').hidden = !usage.length;
    $('usage').replaceChildren(...usage.map((p) => {
      const box = el('div', 'limits'), title = el('h2', '', p.provider);
      if (p.group) title.append(el('span', 'limits-group', p.group)); // the same plan has another limit for these models
      box.append(title);
      if (p.state !== 'ok') {
        box.append(el('p', 'limits-note', p.state === 'login' ? 'Sign in again to see your limits' : REASONS[p.reason] || 'No data this time. Trying again soon'));
        return box;
      }
      box.classList.toggle('is-stale', stale(p));
      for (const w of p.windows || []) {
        const known = typeof w.used === 'number', pct = known ? Math.max(0, Math.min(100, Math.round(w.used))) : 0;
        const m = el('div', `meter${known && pct >= HIGH && !stale(p) ? ' is-high' : ''}`), row = el('div', 'meter-row'), cells = el('div', 'cells');
        row.append(el('span', '', w.name), el('span', 'meter-reset', stale(p) ? 'Old data' : w.resetsAt ? resetText(w.resetsAt) : ''), el('span', 'meter-value', known ? `${pct}%` : w.renewed ? 'renewed' : 'no data'));
        if (known) {
          for (const [k, v] of [['role', 'progressbar'], ['aria-label', `${[p.provider, p.group, w.name].filter(Boolean).join(', ')}, used`], ['aria-valuemin', 0], ['aria-valuemax', 100], ['aria-valuenow', pct]]) cells.setAttribute(k, v);
        }
        const on = pct ? Math.max(1, Math.round(pct / 10)) : 0;
        for (let i = 0; i < 10; i++) cells.append(el('i', i < on ? 'on' : ''));
        m.append(row, cells);
        if (known && w.pace && !stale(p)) m.append(el('p', `meter-pace${w.pace.out ? ' runs-out' : ''}`, paceText(w.pace)));
        box.append(m);
      }
      return box;
    }));
  }

  /* ---------- A new version of the panel ---------- */
  function drawUpdate() {
    const u = data.update, running = !!u && !!u.running;
    if (!running && Date.now() - updating > 5000) updating = 0;
    $('update').hidden = !u || (!running && later === `${u.to}${u.failed ? ' failed' : ''}`);
    if (!u) return;
    setText($('update-text'), running || updating ? 'Updating the panel. It comes back by itself in a moment.'
      : u.restart ? 'The new version is installed. Stop and start the panel to use it.'
      : u.failed ? 'The new version did not work, so the panel stays on the one it had.'
        : u.blocked ? 'There is a new version of the panel, but the files of this copy were changed, so it cannot update by itself.'
          : `There is a new version of the panel (${u.changes} ${u.changes === 1 ? 'change' : 'changes'}).`);
    $('update-now').hidden = running || !!updating || !!u.failed || !!u.blocked || !!u.restart;
    $('update-later').hidden = running || !!updating;
  }
  async function updateNow() {
    updating = Date.now();
    drawUpdate();
    try {
      const r = await fetch('api/update', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: data.update.to }) });
      if (!r.ok) updating = 0;
    } catch { updating = 0; }
    poll();
  }

  /* ---------- Something to do in an AI, after an update ---------- */
  function drawPending() {
    const p = data.pending;
    $('pending').hidden = !p || pendingSeen === p.key;
    if (!p) return;
    const names = p.names.length > 1 ? `${p.names.slice(0, -1).join(', ')} and ${p.names.at(-1)}` : p.names[0];
    setText($('pending-text'), p.command ? `This version of the panel needs one more step for ${names}. Run this in a terminal, read what it adds and accept it:`
      : 'Codex has something new of the panel waiting for you. Open Codex, write /hooks, and review and trust what is from the panel. Until then the panel misses part of those chats.');
    setText($('pending-command'), p.command || '');
    setText($('pending-after'), p.command && p.trust ? 'Then open Codex, write /hooks, and review and trust the new ones.' : '');
    $('pending-command').hidden = $('pending-copy').hidden = !p.command;
  }
  // The panel keeps it, so it does not come back in another window or after a restart.
  async function closePending() {
    const key = pendingSeen = data.pending.key;
    drawPending();
    try { await fetch('api/pending', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) }); } catch { /* it stays closed in this window */ }
  }
  async function copyPending() {
    let ok = true;
    try { await navigator.clipboard.writeText(data.pending.command); } catch { ok = false; }
    setText($('pending-copy'), ok ? 'Copied' : 'Select it and copy it');
    setTimeout(() => setText($('pending-copy'), 'Copy command'), 3000);
  }

  /* ---------- Cards ---------- */
  function character(look, state, seed) {
    const v = el('canvas', 'character inked');
    v.width = v.height = 40;
    v.setAttribute('aria-hidden', 'true');
    return { v, look, state, seed, ctx: v.getContext('2d') };
  }
  function seenButton(c, label = 'Got it') {
    const b = el('button', 'button', label);
    b.type = 'button';
    b.dataset.act = 'seen';
    b.setAttribute('aria-label', `${label}: ${c.name}`);
    b.addEventListener('click', async () => {
      if (b.getAttribute('aria-disabled') === 'true') return;
      b.setAttribute('aria-disabled', 'true');
      let ok = false;
      try {
        const r = await fetch('api/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, ts: c.ts }), signal: AbortSignal.timeout(8000) });
        ok = r.ok || r.status === 409;
      } catch { /* offline */ }
      b.removeAttribute('aria-disabled');
      setText(b, ok ? label : 'Could not save, retry');
      if (ok) poll();
    });
    return b;
  }
  // Which chat called this one: a line of its own, with the name standing out from the words.
  function callerLine(c) {
    if (!c.caller) return [];
    const p = el('p', 'card-caller', 'Called by ');
    p.append(el('b', '', c.caller.name || c.caller.ai));
    return [p];
  }
  // The way into a chat, when the AI gives one.
  function openButton(c) {
    const a = el('a', 'button button-main', 'Open in Claude');
    a.href = c.open; a.target = '_blank'; a.rel = 'noopener'; a.dataset.act = 'open';
    a.setAttribute('aria-label', `Open in Claude: ${c.name}`);
    return a;
  }
  function buildCard(rec) {
    const c = rec.chat, node = rec.node, rests = resting(c), half = c.half && halfText(c.half);
    rec.canvas = character(c.look, c.state, c.seed);
    rec.meta = el('p', 'card-meta');
    const text = el('div', rests ? '' : 'card-text'), name = el('h3', '', c.name);
    const buttons = el('div', 'card-buttons'), halfLine = half ? [el('p', `card-half${c.half.back ? ' is-back' : ''}`, half)] : [];
    if (OPEN_URL.test(c.open || '') && (c.state === 'waiting' || (rests && c.half))) buttons.append(openButton(c));
    if (rests) {
      text.append(name, el('p', '', whoText(c)), ...callerLine(c), ...halfLine, rec.meta);
      if (c.half) { buttons.append(seenButton(c, 'Not needed')); text.append(buttons); }
      rec.room = null;
      node.className = 'rest';
      node.replaceChildren(rec.canvas.v, text);
      return;
    }
    text.append(name, el('p', 'card-project', whoText(c)), ...callerLine(c), el('p', 'card-step', c.step), ...halfLine);
    if (c.next) text.append(el('p', 'card-next', `Next: ${c.next}`));
    if (c.plan && c.plan.total > 0) {
      const bar = el('div', `card-plan${c.plan.total > 12 ? ' many' : ''}`);
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', `${c.plan.done} of ${c.plan.total} steps done`);
      for (let i = 0; i < c.plan.total; i++) bar.append(el('i', i < c.plan.done ? 'done' : i === c.plan.done ? 'current' : ''));
      text.append(bar);
    }
    text.append(rec.meta);
    if (c.question || c.limit || c.error) buttons.append(seenButton(c));
    if (buttons.childNodes.length) text.append(buttons);
    const room = el('div', 'card-room'), wall = el('canvas');
    wall.setAttribute('aria-hidden', 'true');
    room.append(wall, rec.canvas.v);
    rec.room = { box: room, v: wall, ctx: wall.getContext('2d'), type: c.look.room };
    node.className = `card is-${c.state}`;
    node.replaceChildren(text, room);
  }
  function cardOf(c) {
    let rec = cards.get(c.id);
    if (!rec) {
      rec = { node: el('article'), key: '' };
      rec.node.tabIndex = 0;
      rec.node.dataset.id = c.id;
      rec.node.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(c.id); });
      rec.node.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pick(null); });
      rec.node.addEventListener('focusin', () => pick(c.id));
      rec.node.addEventListener('focusout', () => pick(null));
      cards.set(c.id, rec);
    }
    rec.chat = c;
    const { model, ts, seed, ...rest } = c, key = JSON.stringify([rest, c.question || c.limit || c.error || c.half ? ts : 0, c.half ? halfText(c.half) : '']);
    if (key !== rec.key) { rec.key = key; buildCard(rec); }
    rec.node.classList.toggle('picked', picked === c.id);
    setText(rec.meta, metaText(c));
    return rec;
  }
  function startCard() {
    const box = el('div', 'empty'), who = character(ROBOT, 'idle', 0);
    box.append(who.v);
    Characters.paint(who.ctx, ROBOT, 'idle', 2, false);
    if (data.hooks) {
      box.append(el('h2', '', 'No chats yet'), el('p', '', `Start a chat in ${(data.tools || []).join(' or ') || 'your AI'} and its character shows up here.`));
    } else {
      box.append(el('h2', '', 'Connect your first AI'), el('p', '', `One is enough: Claude Code, Codex or Antigravity. ${data.connect ? 'Paste this in a terminal:' : 'Open the panel on your computer to see how.'}`));
      if (data.connect) box.append(el('code', '', data.connect));
    }
    return box;
  }
  let listKey = '';
  function drawLists() {
    const active = document.activeElement, holder = active && active.closest && lists.contains(active) ? active.closest('[data-id]') : null;
    const focus = holder && { id: holder.dataset.id, act: active.dataset.act };
    for (const [id, rec] of cards) if (!chats.some((c) => c.id === id)) { rec.node.remove(); cards.delete(id); }
    for (const c of chats) cardOf(c);
    const key = JSON.stringify([GROUPS.map(([, is]) => chats.filter(is).map((c) => c.id)), chats.length ? 0 : [data.hooks, data.tools, data.connect]]);
    if (key !== listKey) {
      listKey = key;
      const parts = GROUPS.map(([title, is]) => {
        const list = chats.filter(is);
        if (!list.length) return null;
        const box = el('section', 'list'), h = el('h2', '', title), ul = el('ul');
        h.append(el('span', '', list.length));
        ul.append(...list.map((c) => { const li = el('li'); li.append(cards.get(c.id).node); return li; }));
        box.append(h, ul);
        return box;
      }).filter(Boolean);
      lists.replaceChildren(...(parts.length ? parts : [startCard()]));
    }
    if (focus && cards.has(focus.id) && !lists.contains(document.activeElement)) {
      const node = cards.get(focus.id).node;
      ((focus.act && node.querySelector(`[data-act="${focus.act}"]`)) || node).focus({ preventScroll: true });
    }
  }

  /* ---------- The office ---------- */
  function pick(id, scroll) {
    if (picked !== id) {
      picked = id;
      for (const n of document.querySelectorAll('[data-id]')) n.classList.toggle('picked', n.dataset.id === id);
      if (still.matches) paint();
    }
    if (scroll && cards.has(id)) cards.get(id).node.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
  }
  function layout() {
    if (!data) return;
    const narrow = stage.clientWidth < 520;
    stage.classList.toggle('is-tall', narrow && inState('waiting').length > 0 && inState('working').length > 1);
    const r = stage.getBoundingClientRect(), talk = $('talk');
    if (!r.width || !r.height) return;
    // Pixels need whole numbers; the pen does not.
    S = Skin.paper() && !narrow ? Math.max(1.8, Math.min(3, r.width / 487, r.height / 340)) : r.width >= 1250 && r.height > 800 ? 3 : 2;
    W = Math.ceil(r.width / S);
    H = Math.ceil(r.height / S);
    const foot = talk.hidden ? 20 : Math.round((r.bottom - talk.getBoundingClientRect().top) / S) + 12;
    const people = chats.map(({ id, seed, name, look, state, step, boss, ts }) => ({ id, seed, name: nameOf({ name, boss }), look, state, step, boss: Boolean(boss), ...(state === 'done' || state === 'idle' ? { ts } : {}) }));
    const key = JSON.stringify([W, H, S, foot, people]);
    if (key === peopleKey) return;
    peopleKey = key;
    officeCanvas.style.width = `${W * S}px`;
    officeCanvas.style.height = `${H * S}px`;
    for (const c of people) Gear.learn(c.look.color);
    place = Office.plan(people, W, H, foot);
    // The same chats are in the list, with keyboard and screen reader: here they are only for the eye and the pointer.
    $('people').setAttribute('aria-hidden', 'true');
    $('people').replaceChildren(...place.out.flatMap((s) => {
      const c = s.c, k = s.z, asks = c.state === 'waiting', hit = el('div', 'person'), label = el('div', asks ? 'bubble' : `tag${s.room || s.desk || s.chief ? ' in-room' : ''}`);
      if (asks) {
        label.append(el('span', 'bubble-name', c.name), el('span', '', c.step));
        label.style.maxWidth = `${Math.min(232, place.span * S) - 8}px`;
      } else {
        label.textContent = c.name;
        if (s.room) label.style.maxWidth = `${s.room.w * S - 4}px`; else if (s.desk) label.style.maxWidth = `${38 * S}px`;
        else if (s.chief) label.style.maxWidth = `${Math.min(160, 62 * S)}px`; // the name stays on its desk
      }
      label.style.left = `${(s.tag ? s.tag.x : s.x + 20 * k) * S}px`;
      label.style.top = `${(s.tag ? s.tag.y : asks ? s.y - 1 : s.y + 40) * S}px`;
      Object.assign(hit.style, { left: `${(s.x + 6 * k) * S}px`, top: `${(s.y + 8 * k) * S}px`, width: `${28 * k * S}px`, height: `${32 * k * S}px` });
      hit.dataset.id = c.id;
      hit.classList.toggle('picked', picked === c.id);
      hit.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(c.id); });
      hit.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pick(null); });
      hit.addEventListener('click', () => pick(c.id, true));
      return [hit, label];
    }));
    paint();
  }
  function paint() {
    const paper = Skin.paper();
    if (place && paper) PaperOffice.paint(officeCanvas, W, H, S, place, frame, dark.matches, picked);
    else if (place) {
      if (officeCanvas.width !== W || officeCanvas.height !== H) { officeCanvas.width = W; officeCanvas.height = H; }
      Office.paint(officeCanvas.getContext('2d'), W, H, place, frame, dark.matches, picked);
    }
    const view = lists.parentNode.getBoundingClientRect();
    const top = Math.max(0, view.top), bottom = Math.min(innerHeight, view.bottom);
    for (const rec of cards.values()) {
      const box = rec.node.getBoundingClientRect();
      if (box.bottom < top || box.top > bottom) continue; // out of sight
      const { ctx, look, state, seed } = rec.canvas;
      if (!paper) ctx.clearRect(0, 0, 40, 40);
      Characters.paint(ctx, look, state, frame + seed, picked === rec.chat.id && (paper || frame % 32 < 16));
      if (!rec.room) continue;
      if (paper) { PaperOffice.room(rec.room.v, rec.room.type, frame, dark.matches); continue; }
      const w = Math.round(rec.room.box.clientWidth / 3), h = Math.round(rec.room.box.clientHeight / 3), v = rec.room.v;
      if (!w || !h) continue;
      if (v.width !== w || v.height !== h) { v.width = w; v.height = h; }
      Rooms.paint(rec.room.ctx, rec.room.type, frame, { width: w, height: h, mode: 'panel', dark: dark.matches });
    }
  }
  function animate() {
    clearInterval(frameTimer);
    frameTimer = null;
    if (document.hidden) return;
    paint();
    if (!still.matches && !offline) frameTimer = setInterval(() => { frame++; paint(); }, FRAME_MS);
  }

  /* ---------- Everything together ---------- */
  function render() {
    const [title, end, sub] = headline();
    setText($('title'), title);
    setText($('title-end'), end);
    $('title').parentNode.classList.toggle('is-long', title.length + end.length > 20);
    setText($('subtitle'), sub);
    setText($('sr-summary'), spoken());
    const w = inState('waiting').length, k = inState('working').length, half = chats.filter((c) => resting(c) && c.half).length, f = inState('done', 'idle').length - half;
    $('counts').replaceChildren(...[[w, w === 1 ? 'needs you' : 'need you', 'hot'], [k, 'working'], [half, 'half done'], [f, 'free']].filter(([n]) => n).map(([n, t, cls]) => {
      const s = el('span', cls);
      s.append(el('b', '', n), ` ${t}`);
      return s;
    }));
    document.title = `${w ? `(${w}) ` : ''}Session Panel`;
    drawLists();
    layout();
  }
  function outage() {
    const m = Math.floor((Date.now() - lastOk) / 60e3), last = !lastOk ? '' : ` Last data: ${m < 1 ? 'less than 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h`} ago.`;
    setText($('notice-text'), `Cannot reach the panel. Check that it is running on your computer.${last}`);
  }
  async function poll() {
    clearTimeout(pollTimer);
    const mine = ++seq;
    let fresh = false, woke = false;
    try {
      const r = await fetch('api/sessions', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      if (mine !== seq) return;
      // The panel restarted, maybe with new files. A message half written is not lost.
      if (boot && d.boot !== boot && (updating || ![...document.querySelectorAll('input, textarea')].some((x) => x.value))) { location.reload(); return; }
      boot = boot || d.boot;
      const back = offline || !lastOk;
      data = d;
      offline = false;
      offset = d.now - Date.now();
      lastOk = Date.now();
      document.body.classList.remove('offline');
      notice.className = 'notice';
      retry.hidden = true;
      chats = (Array.isArray(d.sessions) ? d.sessions : []).map((c) => ({ ...c, seed: seedOf(c.id), look: c.look && typeof c.look.character === 'string' ? { room: 'plain', ...c.look } : ROBOT }));
      usage = Array.isArray(d.usage) ? d.usage.filter(Boolean) : [];
      notice.hidden = Boolean(d.hooks) || !chats.length;
      if (!d.hooks) setText($('notice-text'), 'Basic mode: the panel cannot tell when a chat needs you. Finish the installation to connect your AIs.');
      fresh = true;
      woke = back;
    } catch {
      if (mine !== seq) return;
      if (updating && Date.now() - updating < 90e3) { pollTimer = setTimeout(poll, 1000); return; } // it is restarting
      offline = true;
      document.body.classList.add('offline');
      notice.className = 'notice outage';
      notice.hidden = false;
      retry.hidden = false;
      outage();
      if (!lastOk) { setText($('title'), 'The office is closed'); setText($('subtitle'), 'The panel is not answering'); }
      animate();
    }
    if (!document.hidden) pollTimer = setTimeout(poll, POLL_MS);
    if (!fresh) return;
    Boss.update((data.hooks && data.boss) || null); // without an AI connected there is nobody to choose
    drawUsage();
    drawUpdate();
    drawPending();
    render();
    if (woke) animate();
  }

  Boss.init({ button: $('open-boss'), onSeen: poll, onResize: layout, team: () => inState('working').filter((c) => !c.boss) });
  retry.addEventListener('click', poll);
  $('update-now').addEventListener('click', updateNow);
  $('update-later').addEventListener('click', () => { later = `${data.update.to}${data.update.failed ? ' failed' : ''}`; drawUpdate(); });
  $('pending-copy').addEventListener('click', copyPending);
  $('pending-seen').addEventListener('click', closePending);
  document.addEventListener('visibilitychange', () => {
    clearTimeout(pollTimer);
    animate();
    if (!document.hidden) poll();
  });
  Skin.onChange(() => { // everything is drawn again in the other style
    peopleKey = usageKey = listKey = '';
    for (const rec of cards.values()) rec.key = '';
    Boss.restyle();
    if (data) { drawUsage(); render(); }
    paint();
  });
  still.addEventListener('change', animate);
  dark.addEventListener('change', paint);
  for (const box of [window, $('desk')]) box.addEventListener('scroll', () => { if (!frameTimer) paint(); }, { passive: true });
  new ResizeObserver(layout).observe(stage);
  new ResizeObserver(layout).observe($('talk'));
  poll();
})();
