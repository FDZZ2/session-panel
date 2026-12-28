'use strict';

// BOSS chat drawer and setup dialog for the local session panel.
const Boss = (() => {
  const READ_KEY = 'boss-read';
  const POLL_MS = 2500;
  const TIMEOUT_MS = 8000;
  const MAX_LENGTH = 4000;
  const BOTTOM_THRESHOLD = 48;
  const ROBOT_LOOK = Object.freeze({ character: 'robot', kind: 'base', room: 'plain' });
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const URL_RE = /https:\/\/[^\s<>"]+/g;
  const OPEN_URL_RE = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/;

  const mqTouch = window.matchMedia('(pointer: coarse)');
  const mqDesktop = window.matchMedia('(min-width: 700px)');
  const SETUP_TEXT = 'The BOSS is the chat you want to write to from here. Its AI also gives each of your projects its own character. Paste this in the chat you choose:';
  const DELETED_TEXT = 'The chat of your BOSS was deleted. Paste this in the chat of the new one:';
  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let initialized = false;
  let buttonRef = null;
  let buttonCanvas = null;
  let buttonLabelEl = null;
  let dotEl = null;
  let onSeen = null;
  let onResize = null;
  let lastSaid = null; // the reply shown in the office
  let sentText = '';
  let sentTs = 0;
  let replyTs = null;
  const clock = () => Date.now();
  let isLive = false; // its AI has it open

  let dialog = null;
  let titleEl = null;
  let statusEl = null;
  let openLinkWrap = null;
  let openLinkEl = null;
  let closeBtn = null;
  let noticeEl = null;
  let wakeNoteEl = null;
  let waitingEl = null;
  let waitingTextEl = null;
  let waitingLinkEl = null;
  let waitingSeenBtn = null;
  let setupEl = null;
  let inviteEl = null;
  let setupTextEl = null;
  let copyBtn = null;
  const copyTimers = new Map();
  let bodyEl = null;
  let listEl = null;
  let emptyEl = null;
  let forbiddenEl = null;
  let newBtn = null;
  let liveBossEl = null;
  let footerEl = null;
  let sendErrorEl = null;
  let formEl = null;
  let inputEl = null;
  let sendBtn = null;
  let charCanvas = null;
  let charBtn = null;
  let team = null; // the chats at work, for the hidden game
  let greets = 0;
  let lastGreet = 0;
  let peekEl = null;
  let peekCanvas = null;

  let mode = 'none'; // 'none' | 'setup' | 'chat'
  let currentLook = ROBOT_LOOK;
  let currentLookKey = '';
  let chatName = 'BOSS'; // the title of its chat, if it has one
  let buttonLookKey = '';
  let dialogLookKey = '';
  let currentInvite = '';
  let deleted = false; // there was a BOSS, and its chat was deleted
  let openUrl = null;
  let wakes = true;
  let seenData = null; // { id, ts, limit }
  let waits = null;

  let draft = '';
  let sending = false;
  let composing = false;
  let forbidden = false;
  let loaded = false;
  let scrollToBottom = false;
  let pinned = true;
  let pollTimer = null;
  let requestSeq = 0;
  let readMem = 0;
  let lastNoticeTs = 0;
  let hasHistoryState = false;
  let closingFromPop = false;
  let lastAnnouncement = '';
  let hasUnread = false;

  let frameTimer = null;
  let turnTimer = null;
  let dropTimer = null;
  let frame = 0;
  let skipsLeft = 0;

  const messageNodes = new Map();
  const sepNodes = new Map();
  let seenIds = new Set();

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function normalizeLook(look) {
    if (look && typeof look === 'object' && typeof look.character === 'string') {
      return look;
    }
    return ROBOT_LOOK;
  }

  function lookKeyOf(look) {
    if (typeof Characters !== 'undefined' && Characters && typeof Characters.key === 'function') {
      return Characters.key(look);
    }
    return JSON.stringify(look);
  }

  function paintCharacter(canvas, look, state = 'done', frameIndex = 2, gesture = true) {
    if (!canvas || typeof Characters === 'undefined' || !Characters || typeof Characters.paint !== 'function') {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      Characters.paint(ctx, look, state, frameIndex, gesture);
    }
  }

  function readStoredTs() {
    let saved = 0;
    try {
      saved = Number(window.localStorage.getItem(READ_KEY)) || 0;
    } catch {
      saved = 0;
    }
    return Math.max(saved, readMem);
  }

  function saveReadTs(ts) {
    const value = Math.max(readStoredTs(), Number(ts) || 0);
    readMem = value;
    try {
      window.localStorage.setItem(READ_KEY, String(value));
    } catch {
      // Storage unavailable; keep value in memory.
    }
  }

  function updateButtonAria() {
    if (!buttonRef) return;
    if (mode === 'setup') {
      buttonRef.setAttribute('aria-label', 'Choose your BOSS');
      return;
    }
    let label = chatName === 'BOSS' ? 'BOSS' : `${chatName}, your BOSS`;
    if (waits) label += ', waiting for you';
    if (hasUnread) label += ', new messages';
    buttonRef.setAttribute('aria-label', label);
  }

  function updateDot(show) {
    hasUnread = Boolean(show) && mode === 'chat';
    if (dotEl) dotEl.hidden = !hasUnread;
    updateButtonAria();
  }

  function markRead(ts) {
    if (Number.isFinite(ts) && ts > 0) saveReadTs(ts);
    updateDot(false);
  }

  function isOpen() {
    return Boolean(dialog && dialog.open);
  }

  function allowedOpenUrl(raw) {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return OPEN_URL_RE.test(trimmed) ? trimmed : null;
  }

  function updateOpenLinks() {
    if (!openLinkWrap || !openLinkEl || !waitingLinkEl) return;
    const dest = mode === 'chat' ? allowedOpenUrl(openUrl) : null;
    if (dest) {
      openLinkEl.href = dest;
      waitingLinkEl.href = dest;
      openLinkWrap.hidden = Boolean(waits);
      waitingLinkEl.hidden = false;
    } else {
      openLinkEl.removeAttribute('href');
      waitingLinkEl.removeAttribute('href');
      openLinkWrap.hidden = true;
      waitingLinkEl.hidden = true;
    }
  }

  function updateWakeNote() {
    if (!wakeNoteEl) return;
    wakeNoteEl.hidden = mode !== 'chat' || forbidden || wakes !== false;
  }

  async function markSeen() {
    if (!seenData || waitingSeenBtn.getAttribute('aria-disabled') === 'true') return;
    waitingSeenBtn.setAttribute('aria-disabled', 'true');
    let ok = false;
    try {
      const { id, ts } = seenData;
      const res = await fetch('api/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ts }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      ok = res.ok || res.status === 409;
    } catch {
      // Offline.
    }
    waitingSeenBtn.removeAttribute('aria-disabled');
    waitingSeenBtn.textContent = ok ? 'Got it' : 'Could not save, retry';
    if (!ok) return;
    if (closeBtn) closeBtn.focus();
    poll();
    if (onSeen) onSeen();
  }

  function waitingMessage() {
    if (!waits) return '';
    if (!seenData) return `${waits}. Answer it in its own chat; it does not read this one in the meantime.`;
    return seenData.limit ? `${waits}. It cannot reply until the limit resets.` : `${waits}. Answer it in its own chat.`;
  }

  function updateWaiting(value, seen) {
    const prevTs = seenData ? seenData.ts : null;
    seenData = mode === 'chat' && seen && seen.id ? seen : null;
    waits = mode === 'chat' && typeof value === 'string' && value ? value : null;
    if (buttonRef) {
      buttonRef.classList.toggle('is-waiting', Boolean(waits));
      updateButtonAria();
    }
    if (!waitingEl) return;
    if ((seenData ? seenData.ts : null) !== prevTs) waitingSeenBtn.textContent = 'Got it';
    waitingSeenBtn.hidden = !seenData;
    const text = waitingMessage();
    if (waitingTextEl.textContent !== text) waitingTextEl.textContent = text;
    waitingEl.hidden = !waits;
    updateOpenLinks();
  }

  function syncButtonVisual() {
    if (!buttonRef) return;
    const label = mode === 'setup' ? 'Choose your BOSS' : chatName;
    buttonRef.title = mode === 'setup' ? '' : chatName; // whole, if it does not fit
    if (buttonLabelEl && buttonLabelEl.textContent !== label) {
      buttonLabelEl.textContent = label;
    }
    const look = mode === 'setup' ? ROBOT_LOOK : currentLook;
    const key = lookKeyOf(look);
    if (buttonCanvas && key !== buttonLookKey) {
      buttonLookKey = key;
      paintCharacter(buttonCanvas, look, 'done', 2, true);
    }
    updateButtonAria();
  }

  function syncDialogCharacter() {
    const look = mode === 'setup' ? ROBOT_LOOK : currentLook;
    const key = lookKeyOf(look);
    if (charCanvas && key !== dialogLookKey) {
      dialogLookKey = key;
      paintCharacter(charCanvas, look, 'done', 2, true);
    }
    if (peekEl && !peekEl.hidden && peekCanvas) {
      paintCharacter(peekCanvas, look, 'done', frame, true);
    }
  }

  // The style of the page changed: its two portraits are painted again.
  function restyle() {
    buttonLookKey = dialogLookKey = '';
    syncButtonVisual();
    syncDialogCharacter();
  }

  function applyModeView() {
    if (!dialog) return;
    const isSetup = mode === 'setup';
    if (titleEl) titleEl.textContent = isSetup ? (deleted ? 'Choose a new BOSS' : 'Choose your BOSS') : chatName;
    if (setupTextEl) setupTextEl.textContent = deleted ? DELETED_TEXT : SETUP_TEXT;
    if (statusEl) statusEl.hidden = isSetup;
    if (setupEl) setupEl.hidden = !isSetup;
    if (bodyEl) bodyEl.hidden = isSetup;
    if (isSetup) Game.close();
    if (footerEl) footerEl.hidden = isSetup || forbidden || Game.isOpen();
    if (isSetup) {
      if (noticeEl) noticeEl.hidden = true;
      if (waitingEl) waitingEl.hidden = true;
      if (wakeNoteEl) wakeNoteEl.hidden = true;
      if (openLinkWrap) openLinkWrap.hidden = true;
      if (inviteEl && inviteEl.value !== currentInvite) {
        inviteEl.value = currentInvite;
      }
    } else {
      updateWakeNote();
      updateOpenLinks();
    }
    syncDialogCharacter();
  }

  function cornerFree(side) {
    if (!listEl || !peekEl || !newBtn) return false;
    const c = listEl.getBoundingClientRect();
    const w = peekEl.offsetWidth + 4;
    const h = peekEl.offsetHeight + 4;
    const right = c.left + listEl.clientWidth;
    const x1 = side === 'left' ? c.left : right - w;
    const x2 = x1 + w;
    const y1 = c.bottom - h;
    if (c.height < h * 2) return false;
    return ![...listEl.children, newBtn].some((node) => {
      if (node.hidden) return false;
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.right > x1 && r.left < x2 && r.bottom > y1 && r.top < c.bottom;
    });
  }

  function hidePeek() {
    clearTimeout(dropTimer);
    dropTimer = null;
    if (!peekEl) return;
    peekEl.hidden = true;
    peekEl.classList.remove('boss-peek-up');
  }

  function checkPeek() {
    if (peekEl && !peekEl.hidden && !cornerFree(peekEl.dataset.side)) hidePeek();
  }

  function showPeek() {
    if (mode !== 'chat' || forbidden || Game.isOpen() || !peekEl || !listEl) return false;
    peekEl.hidden = false;
    const side = (Math.random() < 0.5 ? ['left', 'right'] : ['right', 'left']).find(cornerFree);
    if (!side) {
      hidePeek();
      return false;
    }
    peekEl.dataset.side = side;
    peekEl.style.right = side === 'right' ? `${listEl.offsetWidth - listEl.clientWidth}px` : '';
    paintCharacter(peekCanvas, currentLook, 'done', frame, true);
    void peekEl.offsetWidth;
    peekEl.classList.add('boss-peek-up');
    dropTimer = setTimeout(() => {
      peekEl.classList.remove('boss-peek-up');
      dropTimer = setTimeout(hidePeek, 350);
    }, 3600);
    return true;
  }

  function stepCharacter() {
    frame += 1;
    if (waits) paintCharacter(charCanvas, currentLook, 'waiting', frame, false);
    else if (frame % 48 < 32) paintCharacter(charCanvas, currentLook, 'working', frame, false);
    else paintCharacter(charCanvas, currentLook, 'done', frame, true);
    checkPeek();
    if (peekEl && !peekEl.hidden) paintCharacter(peekCanvas, currentLook, 'done', frame, true);
  }

  function peekTurn() {
    if (skipsLeft > 0) {
      skipsLeft -= 1;
      return;
    }
    if (showPeek()) skipsLeft = Math.floor(Math.random() * 3);
  }

  function syncAnimation() {
    clearInterval(frameTimer);
    clearInterval(turnTimer);
    frameTimer = null;
    turnTimer = null;
    hidePeek();
    if (!charCanvas) return;
    if (!isOpen() || document.hidden || mode !== 'chat' || forbidden) {
      dialogLookKey = '';
      syncDialogCharacter();
      return;
    }
    if (mqReduced.matches) {
      paintCharacter(charCanvas, currentLook, 'done', 2, true);
      return;
    }
    skipsLeft = Math.floor(Math.random() * 3);
    frameTimer = setInterval(stepCharacter, 180);
    turnTimer = setInterval(peekTurn, 15000);
  }

  function dayKey(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function dayLabel(ts, now) {
    const d = new Date(ts);
    const ref = new Date(now);
    const startOfDay = (dt) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    const diff = Math.round((startOfDay(ref) - startOfDay(d)) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    const base = `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
    return d.getFullYear() === ref.getFullYear() ? base : `${base}, ${d.getFullYear()}`;
  }

  function formatClock(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  function formatSize(size) {
    if (typeof size === 'string') return size;
    const n = Number(size);
    if (!Number.isFinite(n) || n < 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function trimUrl(raw) {
    let url = raw;
    let tail = '';
    while (url.length > 8) {
      const last = url.charAt(url.length - 1);
      if ('.,;:!?'.includes(last)) {
        tail = last + tail;
        url = url.slice(0, -1);
        continue;
      }
      if (last === ')') {
        const opened = (url.match(/\(/g) || []).length;
        const closed = (url.match(/\)/g) || []).length;
        if (closed > opened) {
          tail = last + tail;
          url = url.slice(0, -1);
          continue;
        }
      }
      break;
    }
    return { url, tail };
  }

  function fillTextWithLinks(container, text) {
    while (container.firstChild) container.removeChild(container.firstChild);
    const source = typeof text === 'string' ? text : '';
    let lastIdx = 0;
    URL_RE.lastIndex = 0;
    let match;
    while ((match = URL_RE.exec(source)) !== null) {
      const start = match.index;
      if (start > lastIdx) {
        container.appendChild(document.createTextNode(source.slice(lastIdx, start)));
      }
      const { url, tail } = trimUrl(match[0]);
      const a = el('a', 'boss-link', url);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      container.appendChild(a);
      if (tail) container.appendChild(document.createTextNode(tail));
      lastIdx = start + match[0].length;
    }
    if (lastIdx < source.length) {
      container.appendChild(document.createTextNode(source.slice(lastIdx)));
    }
  }

  function fileUrl(file, download) {
    const base = `api/boss/file/${encodeURIComponent(String(file.id))}`;
    return download ? `${base}?download` : base;
  }

  function createFileButton(label, href, downloadName) {
    const a = el('a', 'boss-file-btn', label);
    a.href = href;
    if (downloadName !== null) {
      a.setAttribute('download', downloadName);
    } else {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    return a;
  }

  function fillFiles(container, files) {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (!Array.isArray(files) || files.length === 0) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    for (const file of files) {
      const name = file && file.name ? String(file.name) : 'File';
      const size = formatSize(file && file.size);
      const kind = file && file.kind ? String(file.kind) : 'other';
      const viewHref = fileUrl(file, false);
      const downloadHref = fileUrl(file, true);

      const box = el('div', 'boss-file');
      if (kind === 'image') {
        const imgLink = el('a', 'boss-img-link');
        imgLink.href = viewHref;
        imgLink.target = '_blank';
        imgLink.rel = 'noopener';
        imgLink.setAttribute('aria-label', `View image: ${name}`);
        const img = document.createElement('img');
        img.className = 'boss-img';
        img.loading = 'lazy';
        img.alt = name;
        img.addEventListener('load', () => {
          if (pinned) listEl.scrollTop = listEl.scrollHeight;
        });
        img.src = viewHref;
        imgLink.appendChild(img);
        box.appendChild(imgLink);
      }

      const info = el('div', 'boss-file-info');
      info.appendChild(el('span', 'boss-file-name', name));
      if (size) info.appendChild(el('span', 'boss-file-size', size));
      box.appendChild(info);

      const actions = el('div', 'boss-file-actions');
      if (kind === 'pdf' || kind === 'text') {
        actions.appendChild(createFileButton('View', viewHref, null));
      }
      actions.appendChild(createFileButton('Download', downloadHref, name));
      box.appendChild(actions);

      container.appendChild(box);
    }
  }

  function metaText(m) {
    const time = formatClock(m.ts);
    if (m.from === 'you') {
      return `${time} · ${m.received ? 'Received' : 'Sent'}`;
    }
    return time;
  }

  function bodySignature(m) {
    return JSON.stringify([m.from, m.text || '', m.files || null]);
  }

  function messageSignature(m) {
    return JSON.stringify([m.from, m.text || '', m.ts, Boolean(m.received), m.files || null]);
  }

  function createMessageNode(m) {
    const isYou = m.from === 'you';
    const art = el('article', `boss-msg ${isYou ? 'boss-msg-you' : 'boss-msg-boss'}`);
    art.dataset.id = String(m.id);

    const bubble = el('div', 'boss-bubble');
    const textEl = el('p', 'boss-text');
    const filesEl = el('div', 'boss-files');
    bubble.append(textEl, filesEl);

    const metaEl = el('p', 'boss-meta');
    art.append(bubble, metaEl);

    const rec = {
      id: m.id,
      node: art,
      textEl,
      filesEl,
      metaEl,
      sig: '',
      bodySig: '',
    };
    updateMessageNode(rec, m);
    return rec;
  }

  function updateMessageNode(rec, m) {
    const sig = messageSignature(m);
    if (sig === rec.sig) return;

    const isYou = m.from === 'you';
    rec.node.className = `boss-msg ${isYou ? 'boss-msg-you' : 'boss-msg-boss'}`;

    const bSig = bodySignature(m);
    if (bSig !== rec.bodySig) {
      const text = typeof m.text === 'string' ? m.text : '';
      if (text) {
        rec.textEl.hidden = false;
        fillTextWithLinks(rec.textEl, text);
      } else {
        rec.textEl.hidden = true;
        while (rec.textEl.firstChild) rec.textEl.removeChild(rec.textEl.firstChild);
      }
      if (!isYou && Array.isArray(m.files) && m.files.length > 0) {
        fillFiles(rec.filesEl, m.files);
      } else {
        rec.filesEl.hidden = true;
        while (rec.filesEl.firstChild) rec.filesEl.removeChild(rec.filesEl.firstChild);
      }
      rec.bodySig = bSig;
    }

    const meta = metaText(m);
    if (rec.metaEl.textContent !== meta) rec.metaEl.textContent = meta;
    rec.sig = sig;
  }

  function clearMessageNodes() {
    for (const rec of messageNodes.values()) rec.node.remove();
    for (const sep of sepNodes.values()) sep.remove();
    messageNodes.clear();
    sepNodes.clear();
    seenIds = new Set();
  }

  function announceReplies(fresh) {
    if (!liveBossEl || fresh.length === 0) return;
    const latest = fresh[fresh.length - 1];
    const summary = latest.text
      ? `BOSS: ${latest.text.slice(0, 240)}`
      : 'BOSS sent a file.';
    const message = fresh.length > 1
      ? `${fresh.length} new messages from BOSS. ${summary}`
      : summary;
    if (message === lastAnnouncement) {
      liveBossEl.textContent = '';
      requestAnimationFrame(() => {
        if (liveBossEl) liveBossEl.textContent = message;
      });
    } else {
      lastAnnouncement = message;
      liveBossEl.textContent = message;
    }
  }

  function isNearBottom() {
    return listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight <= BOTTOM_THRESHOLD;
  }

  function goToBottom() {
    pinned = true;
    listEl.scrollTop = listEl.scrollHeight;
    newBtn.hidden = true;
  }

  function renderMessages(messages, now) {
    const wasBottom = !loaded || scrollToBottom || isNearBottom();
    const list = Array.isArray(messages) ? messages : [];

    if (list.length === 0) {
      clearMessageNodes();
      emptyEl.hidden = false;
      newBtn.hidden = true;
      loaded = true;
      scrollToBottom = false;
      return;
    }

    emptyEl.hidden = true;
    const expected = [];
    const currentIds = new Set();
    const currentDays = new Set();
    const newReplies = [];
    let hasNew = false;
    let lastDay = null;

    for (const m of list) {
      const id = String(m.id);
      currentIds.add(id);
      if (!seenIds.has(id)) {
        hasNew = true;
        if (loaded && m.from === 'boss') newReplies.push(m);
      }

      const day = dayKey(m.ts);
      if (day !== lastDay) {
        lastDay = day;
        currentDays.add(day);
        let sep = sepNodes.get(day);
        const label = dayLabel(m.ts, now);
        if (!sep) {
          sep = el('div', 'boss-sep', label);
          sep.dataset.day = day;
          sepNodes.set(day, sep);
        } else if (sep.textContent !== label) {
          sep.textContent = label;
        }
        expected.push(sep);
      }

      let rec = messageNodes.get(id);
      if (!rec) {
        rec = createMessageNode(m);
        messageNodes.set(id, rec);
      } else {
        updateMessageNode(rec, m);
      }
      expected.push(rec.node);
    }

    for (const [id, rec] of messageNodes) {
      if (!currentIds.has(id)) {
        rec.node.remove();
        messageNodes.delete(id);
      }
    }
    for (const [day, sep] of sepNodes) {
      if (!currentDays.has(day)) {
        sep.remove();
        sepNodes.delete(day);
      }
    }

    let cursor = forbiddenEl.nextSibling;
    for (const node of expected) {
      if (node === cursor) {
        cursor = cursor.nextSibling;
      } else {
        listEl.insertBefore(node, cursor);
      }
    }

    seenIds = currentIds;

    if (wasBottom) {
      goToBottom();
    } else if (hasNew) {
      newBtn.hidden = false;
    }

    if (newReplies.length > 0) announceReplies(newReplies);
    loaded = true;
    scrollToBottom = false;
    checkPeek();
  }

  function updateStatus(data) {
    if (!statusEl) return;
    if (data && data.waits) {
      statusEl.textContent = data.seen && data.seen.limit ? 'Limit reached' : 'Waiting for you';
    } else if (data && data.listening) {
      statusEl.textContent = 'Listening';
    } else if (data && data.live) {
      statusEl.textContent = 'Open, not listening right now';
    } else {
      statusEl.textContent = 'Closed. Your message will wait.';
    }
  }

  function stopPolling() {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    requestSeq += 1;
  }

  function showForbidden() {
    forbidden = true;
    Game.close();
    stopPolling();
    syncAnimation();
    noticeEl.hidden = true;
    wakeNoteEl.hidden = true;
    emptyEl.hidden = true;
    newBtn.hidden = true;
    footerEl.hidden = true;
    waitingEl.hidden = true;
    forbiddenEl.hidden = false;
    statusEl.textContent = 'Restricted';
    clearMessageNodes();
  }

  async function poll() {
    if (!isOpen() || document.hidden || mode !== 'chat' || forbidden) return;
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    const seq = ++requestSeq;
    try {
      const res = await fetch('api/boss', {
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (seq !== requestSeq || !isOpen() || mode !== 'chat') return;
      if (res.status === 403) {
        showForbidden();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (seq !== requestSeq || !isOpen() || mode !== 'chat') return;

      forbidden = false;
      forbiddenEl.hidden = true;
      footerEl.hidden = Game.isOpen();
      noticeEl.hidden = true;
      if (typeof data.wakes === 'boolean') wakes = data.wakes;
      if ('open' in data) openUrl = data.open || null;
      updateWakeNote();
      updateStatus(data);
      updateWaiting(data.waits, data.seen);

      const messages = Array.isArray(data.messages) ? data.messages : [];
      const now = Number(data.now) || Date.now();
      renderMessages(messages, now);

      if (!document.hidden) {
        let maxBossTs = lastNoticeTs;
        for (const m of messages) {
          if (m.from === 'boss' && Number(m.ts) > maxBossTs) maxBossTs = Number(m.ts);
        }
        if (maxBossTs > 0) markRead(maxBossTs);
      }
    } catch {
      if (seq === requestSeq && isOpen() && mode === 'chat') {
        noticeEl.textContent = 'Cannot reach the panel.';
        noticeEl.hidden = false;
      }
    } finally {
      if (seq === requestSeq && isOpen() && mode === 'chat' && !document.hidden && !forbidden) {
        pollTimer = setTimeout(poll, POLL_MS);
      }
    }
  }

  function adjustInputHeight() {
    if (!inputEl) return;
    inputEl.style.height = 'auto';
    const cs = getComputedStyle(inputEl);
    const lineHeight = parseFloat(cs.lineHeight) || 22.4;
    const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const border = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const maxHeight = Math.ceil(lineHeight * 6 + pad + border);
    const desired = inputEl.scrollHeight + border;
    if (desired > maxHeight) {
      inputEl.style.height = `${maxHeight}px`;
      inputEl.style.overflowY = 'auto';
    } else {
      inputEl.style.height = `${Math.max(44, desired)}px`;
      inputEl.style.overflowY = 'hidden';
    }
  }

  function adjustViewport() {
    if (!isOpen()) return;
    if (mqDesktop.matches || !window.visualViewport) {
      dialog.style.height = '';
      dialog.style.top = '';
      return;
    }
    const vv = window.visualViewport;
    dialog.style.height = `${Math.round(vv.height)}px`;
    dialog.style.top = `${Math.round(vv.offsetTop)}px`;
    if (mode === 'chat' && isNearBottom()) {
      listEl.scrollTop = listEl.scrollHeight;
    }
  }

  function showSendError(text) {
    sendErrorEl.textContent = text;
    sendErrorEl.hidden = false;
  }

  async function send() {
    if (sending || forbidden || !isOpen() || mode !== 'chat') return;
    const text = inputEl.value.trim();
    if (!text) {
      inputEl.focus();
      return;
    }
    sending = true;
    sendBtn.disabled = true;
    sendBtn.setAttribute('aria-busy', 'true');
    inputEl.readOnly = true;
    sendErrorEl.hidden = true;

    try {
      const problem = await post(text);
      if (problem) {
        showSendError(problem);
        return;
      }
      inputEl.value = '';
      draft = '';
      sentText = text;
      sentTs = clock();
      showTalk();
      adjustInputHeight();
      scrollToBottom = true;
      poll();
    } finally {
      sending = false;
      sendBtn.disabled = false;
      sendBtn.removeAttribute('aria-busy');
      inputEl.readOnly = false;
      if (isOpen() && mode === 'chat' && !forbidden && !mqTouch.matches) {
        inputEl.focus();
      }
    }
  }

  // select: what to do where the browser does not let a page copy.
  async function copyInvite(button, select) {
    const text = currentInvite, label = button.dataset.label || (button.dataset.label = button.textContent);
    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (copied) {
      button.textContent = 'Copied';
      clearTimeout(copyTimers.get(button));
      copyTimers.set(button, setTimeout(() => { button.textContent = label; }, 2000));
    } else select();
  }

  /* Five quick taps on the character open the hidden game, on top of the messages. */
  function greet() {
    if (forbidden || mode !== 'chat' || Game.isOpen()) return;
    if (!mqReduced.matches) charCanvas.animate([{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    const t = performance.now();
    greets = t - lastGreet < 1200 ? greets + 1 : 1;
    lastGreet = t;
    if (greets < 5) return;
    greets = 0;
    hidePeek();
    footerEl.hidden = true;
    listEl.inert = true;
    newBtn.inert = true;
    Game.open({
      container: bodyEl,
      boss: currentLook,
      team: team ? team() : [],
      onClose() {
        listEl.inert = false;
        newBtn.inert = false;
        footerEl.hidden = forbidden || mode !== 'chat';
        if (isOpen()) {
          adjustInputHeight();
          charBtn.focus();
        }
      },
    });
  }

  function open() {
    if (!dialog || dialog.open || mode === 'none') return;
    forbidden = false;
    forbiddenEl.hidden = true;
    noticeEl.hidden = true;
    sendErrorEl.hidden = true;
    applyModeView();

    dialog.showModal();
    try {
      window.history.pushState({ bossChat: true }, '');
      hasHistoryState = true;
    } catch {
      hasHistoryState = false;
    }

    if (mode === 'chat') {
      if (!document.hidden && lastNoticeTs > 0) markRead(lastNoticeTs);
      inputEl.value = draft;
      inputEl.enterKeyHint = mqTouch.matches ? 'enter' : 'send';
      adjustInputHeight();
      adjustViewport();
      if (!mqTouch.matches && !footerEl.hidden) {
        inputEl.focus();
      } else if (closeBtn) {
        closeBtn.focus();
      }
      scrollToBottom = true;
      poll();
    } else {
      adjustViewport();
      if (copyBtn) copyBtn.focus();
      else if (closeBtn) closeBtn.focus();
    }
    syncAnimation();
  }

  function close() {
    if (dialog && dialog.open) dialog.close();
  }

  function handleClose() {
    Game.close();
    stopPolling();
    syncAnimation();
    dialog.style.height = '';
    dialog.style.top = '';
    if (hasHistoryState && !closingFromPop) {
      hasHistoryState = false;
      try {
        window.history.back();
      } catch {
        // History unavailable.
      }
    }
    closingFromPop = false;
    if (buttonRef && !buttonRef.hidden) buttonRef.focus();
  }

  function handlePopstate() {
    if (dialog && dialog.open) {
      hasHistoryState = false;
      closingFromPop = true;
      dialog.close();
    }
  }

  function handleVisibility() {
    syncAnimation();
    if (document.hidden) {
      stopPolling();
      return;
    }
    if (isOpen() && mode === 'chat') {
      if (lastNoticeTs > 0) markRead(lastNoticeTs);
      poll();
    }
  }

  function buildDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'boss-dialog';
    dialog.setAttribute('aria-labelledby', 'boss-title');

    const box = el('div', 'boss-box');

    // Header (character canvas is plain and decorative)
    const header = el('header', 'boss-header');
    const row = el('div', 'boss-header-row');

    charCanvas = document.createElement('canvas');
    charCanvas.className = 'boss-character inked';
    charCanvas.width = 40;
    charCanvas.height = 40;
    charCanvas.setAttribute('aria-hidden', 'true');
    paintCharacter(charCanvas, ROBOT_LOOK, 'done', 2, true);
    charBtn = el('button', 'boss-character-btn');
    charBtn.type = 'button';
    charBtn.setAttribute('aria-label', 'Say hello to the BOSS');
    charBtn.addEventListener('click', greet);
    charBtn.appendChild(charCanvas);

    const info = el('div', 'boss-header-info');
    titleEl = el('h2', 'boss-title', 'BOSS');
    titleEl.id = 'boss-title';
    statusEl = el('p', 'boss-status', 'Loading…');
    info.append(titleEl, statusEl);

    closeBtn = el('button', 'boss-close', 'Close');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', close);

    openLinkWrap = el('div', 'boss-header-extra');
    openLinkWrap.hidden = true;
    openLinkEl = el('a', 'boss-link-btn', 'Open in Claude');
    openLinkEl.target = '_blank';
    openLinkEl.rel = 'noopener';
    openLinkWrap.appendChild(openLinkEl);

    row.append(charBtn, info, openLinkWrap, closeBtn);
    header.appendChild(row);

    // Setup view (when no BOSS is set yet)
    setupEl = el('div', 'boss-setup');
    setupEl.hidden = true;
    setupTextEl = el('p', 'boss-setup-text', SETUP_TEXT);
    inviteEl = document.createElement('textarea');
    inviteEl.className = 'boss-invite';
    inviteEl.readOnly = true;
    inviteEl.rows = 4;
    inviteEl.setAttribute('aria-label', 'BOSS setup message');
    copyBtn = el('button', 'button boss-copy-btn', 'Copy');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => copyInvite(copyBtn, () => { inviteEl.focus(); inviteEl.select(); }));
    setupEl.append(setupTextEl, inviteEl, copyBtn);

    // Connection notice, wake note, and waiting banner
    noticeEl = el('div', 'boss-notice', 'Cannot reach the panel.');
    noticeEl.setAttribute('role', 'status');
    noticeEl.hidden = true;

    wakeNoteEl = el('p', 'boss-wake-note', 'This chat reads your messages the next time you talk to it.');
    wakeNoteEl.hidden = true;

    waitingEl = el('div', 'boss-waiting');
    waitingEl.hidden = true;
    waitingTextEl = el('p');
    waitingTextEl.setAttribute('role', 'status');
    waitingLinkEl = el('a', 'boss-link-btn', 'Open in Claude');
    waitingLinkEl.target = '_blank';
    waitingLinkEl.rel = 'noopener';
    waitingSeenBtn = el('button', 'boss-link-btn', 'Got it');
    waitingSeenBtn.type = 'button';
    waitingSeenBtn.hidden = true;
    waitingSeenBtn.addEventListener('click', markSeen);
    const waitingButtons = el('div', 'boss-waiting-buttons');
    waitingButtons.append(waitingLinkEl, waitingSeenBtn);
    waitingEl.append(waitingTextEl, waitingButtons);

    // Body and message list
    bodyEl = el('div', 'boss-body');
    listEl = el('div', 'boss-list');
    listEl.setAttribute('role', 'log');
    listEl.setAttribute('aria-live', 'off');
    listEl.setAttribute('aria-label', 'Messages with BOSS');

    emptyEl = el('div', 'boss-empty');
    emptyEl.hidden = true;
    emptyEl.append(
      el('p', 'boss-empty-title', 'Write something to the BOSS'),
      el('p', 'boss-empty-text', 'Replies show up here and are deleted after 7 days.')
    );

    forbiddenEl = el('div', 'boss-forbidden');
    forbiddenEl.hidden = true;
    forbiddenEl.appendChild(
      el('p', 'boss-forbidden-title', 'Only the owner of this panel can use this chat')
    );

    listEl.append(emptyEl, forbiddenEl);
    listEl.addEventListener('scroll', () => {
      pinned = isNearBottom();
      if (pinned) newBtn.hidden = true;
      checkPeek();
    }, { passive: true });

    newBtn = el('button', 'boss-new-btn', 'New messages');
    newBtn.type = 'button';
    newBtn.hidden = true;
    newBtn.addEventListener('click', goToBottom);

    liveBossEl = el('p', 'boss-sr');
    liveBossEl.setAttribute('aria-live', 'polite');
    liveBossEl.setAttribute('aria-atomic', 'true');

    peekEl = el('div', 'boss-peek');
    peekEl.hidden = true;
    peekEl.setAttribute('aria-hidden', 'true');
    peekCanvas = document.createElement('canvas');
    peekCanvas.className = 'inked';
    peekCanvas.width = 40;
    peekCanvas.height = 40;
    peekEl.appendChild(peekCanvas);
    mqReduced.addEventListener('change', syncAnimation);
    window.addEventListener('resize', checkPeek);

    bodyEl.append(listEl, peekEl, newBtn, liveBossEl);

    // Footer and composer
    footerEl = el('footer', 'boss-footer');
    sendErrorEl = el('p', 'boss-send-error');
    sendErrorEl.setAttribute('role', 'alert');
    sendErrorEl.hidden = true;

    formEl = el('form', 'boss-form');
    const label = el('label', 'boss-sr', 'Message for BOSS');
    label.setAttribute('for', 'boss-input');

    inputEl = document.createElement('textarea');
    inputEl.id = 'boss-input';
    inputEl.className = 'boss-input';
    inputEl.rows = 1;
    inputEl.maxLength = MAX_LENGTH;
    inputEl.placeholder = 'Write a message…';

    sendBtn = el('button', 'boss-send', 'Send');
    sendBtn.type = 'submit';

    formEl.append(label, inputEl, sendBtn);

    const note = el('p', 'boss-note', 'Permissions are given in the chat itself, never from here.');
    footerEl.append(sendErrorEl, formEl, note);

    inputEl.addEventListener('input', () => {
      draft = inputEl.value;
      if (!sendErrorEl.hidden) sendErrorEl.hidden = true;
      adjustInputHeight();
    });
    inputEl.addEventListener('compositionstart', () => {
      composing = true;
    });
    inputEl.addEventListener('compositionend', () => {
      composing = false;
    });
    inputEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      if (composing || e.isComposing || e.keyCode === 229) return;
      if (mqTouch.matches) return;
      e.preventDefault();
      send();
    });
    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      send();
    });

    box.append(header, setupEl, noticeEl, wakeNoteEl, waitingEl, bodyEl, footerEl);
    dialog.appendChild(box);

    dialog.addEventListener('cancel', (e) => {
      if (!Game.isOpen()) return;
      e.preventDefault(); // Escape leaves the game, not the chat
      Game.close();
    });
    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) close();
    });

    document.body.appendChild(dialog);
  }

  /* The short talk in the office: the last reply and a box to write. The whole chat opens from the portrait. */
  const talk = (id) => document.getElementById(id);
  function say(text) {
    if (talk('talk-text').textContent !== text) talk('talk-text').textContent = text;
  }
  function showTalk() {
    const box = talk('talk'), was = box.hidden;
    box.hidden = mode === 'none';
    talk('talk-form').hidden = mode !== 'chat';
    const offer = mode === 'setup' && deleted;
    talk('talk-invite').hidden = !offer;
    talk('talk-text').classList.toggle('is-whole', offer);
    if (offer && talk('talk-code').textContent !== currentInvite) talk('talk-code').textContent = currentInvite;
    if (offer) say(DELETED_TEXT);
    else if (mode === 'setup') say('Choose the chat you want to write to from here');
    else if (mode === 'chat') {
      if (waits) say(waitingMessage());
      else if (sentText) say(`You: ${sentText}`);
      else say(lastSaid || (isLive ? 'Ready when you are' : 'The BOSS is not in. Your message will wait'));
    }
    if (was !== box.hidden && onResize) onResize();
  }
  async function loadReply(ts) {
    if (ts === replyTs) return;
    replyTs = ts;
    try {
      const res = await fetch('api/boss', { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(String(res.status));
      const last = ((await res.json()).messages || []).filter((m) => m.from === 'boss' && m.text).pop();
      lastSaid = last ? last.text : null;
      if (last && sentText && last.ts > sentTs) sentText = '';
      showTalk();
    } catch {
      replyTs = null; // again on the next round
    }
  }
  function initTalk() {
    const input = talk('talk-input'), button = talk('talk-send'), copy = talk('talk-copy');
    copy.addEventListener('click', () => copyInvite(copy, () => window.getSelection().selectAllChildren(talk('talk-code'))));
    talk('talk-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || button.disabled) { input.focus(); return; }
      button.disabled = true;
      const problem = await post(text);
      button.disabled = false;
      if (problem) { say(problem); return; }
      input.value = '';
      sentText = text;
      sentTs = clock();
      showTalk();
      if (onSeen) onSeen();
    });
  }
  // Sends a message. Returns what went wrong, or an empty text.
  async function post(text) {
    try {
      const res = await fetch('api/boss', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok) return '';
      return { 400: 'Write a message before sending.', 403: 'Only the owner of this panel can use this chat.', 413: 'The message is too long.', 429: 'Too many messages in a row. Wait a minute.' }[res.status] || 'Could not send. Try again.';
    } catch {
      return 'Cannot reach the panel.';
    }
  }

  function init(options) {
    if (initialized) return;
    initialized = true;

    const opts = options || {};
    buttonRef = opts.button || null;
    onSeen = typeof opts.onSeen === 'function' ? opts.onSeen : null;
    team = typeof opts.team === 'function' ? opts.team : null;
    onResize = typeof opts.onResize === 'function' ? opts.onResize : null;
    initTalk();

    if (buttonRef) {
      buttonCanvas = buttonRef.querySelector('canvas');
      buttonLabelEl = buttonRef.querySelector('span:not(.boss-dot)');
      dotEl = buttonRef.querySelector('.boss-dot');
      if (!dotEl) {
        dotEl = el('span', 'boss-dot');
        dotEl.setAttribute('aria-hidden', 'true');
        dotEl.hidden = true;
        buttonRef.appendChild(dotEl);
      }
      buttonRef.addEventListener('click', open);
    }

    buildDialog();
    syncButtonVisual();

    window.addEventListener('popstate', handlePopstate);
    document.addEventListener('visibilitychange', handleVisibility);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', adjustViewport);
      window.visualViewport.addEventListener('scroll', adjustViewport);
    }
    if (typeof mqDesktop.addEventListener === 'function') {
      mqDesktop.addEventListener('change', adjustViewport);
    }
  }

  function update(bossData) {
    if (!bossData) {
      mode = 'none';
      currentLook = ROBOT_LOOK;
      currentLookKey = lookKeyOf(ROBOT_LOOK);
      currentInvite = '';
      openUrl = null;
      wakes = true;
      updateWaiting(null, null);
      updateDot(false);
      if (buttonRef) buttonRef.hidden = true;
      showTalk();
      if (isOpen()) close();
      return;
    }

    const prevMode = mode;
    if (buttonRef) buttonRef.hidden = false;

    if (bossData.set === false) {
      mode = 'setup';
      currentLook = ROBOT_LOOK;
      currentLookKey = lookKeyOf(ROBOT_LOOK);
      currentInvite = typeof bossData.invite === 'string' ? bossData.invite : '';
      deleted = bossData.deleted === true;
      openUrl = null;
      wakes = true;
      forbidden = false;
      updateWaiting(null, null);
      updateDot(false);
      syncButtonVisual();
      if (prevMode !== mode) {
        stopPolling();
        if (forbiddenEl) forbiddenEl.hidden = true;
        applyModeView();
        syncAnimation();
        if (isOpen()) copyBtn.focus(); // what was being written to stays in the draft, for the next BOSS
      } else {
        applyModeView();
      }
      showTalk();
      return;
    }

    // bossData.set === true
    mode = 'chat';
    const nextLook = normalizeLook(bossData.look);
    const nextKey = lookKeyOf(nextLook);
    const lookChanged = nextKey !== currentLookKey;
    currentLook = nextLook;
    currentLookKey = nextKey;
    currentInvite = '';
    chatName = bossData.name || 'BOSS';
    if (titleEl.textContent !== chatName) titleEl.textContent = chatName;
    if ('open' in bossData) openUrl = bossData.open || null;
    if (typeof bossData.wakes === 'boolean') wakes = bossData.wakes;

    updateWaiting(bossData.waits, bossData.seen);
    updateWakeNote();
    syncButtonVisual();

    if (prevMode !== mode) {
      forbidden = false;
      if (forbiddenEl) forbiddenEl.hidden = true;
      if (statusEl) statusEl.textContent = 'Loading…';
      applyModeView();
      if (isOpen()) {
        const focusWasInSetup = setupEl && setupEl.contains(document.activeElement);
        inputEl.value = draft;
        inputEl.enterKeyHint = mqTouch.matches ? 'enter' : 'send';
        adjustInputHeight();
        if (focusWasInSetup) {
          if (!mqTouch.matches && !footerEl.hidden) inputEl.focus();
          else if (closeBtn) closeBtn.focus();
        }
        scrollToBottom = true;
        poll();
        syncAnimation();
      }
    } else if (lookChanged) {
      syncDialogCharacter();
    }

    isLive = Boolean(bossData.live);
    showTalk();
    loadReply(Number(bossData.lastReply) || 0);

    const ts = Number(bossData.lastReply);
    if (!Number.isFinite(ts) || ts <= 0) {
      updateDot(false);
      return;
    }
    if (ts > lastNoticeTs) lastNoticeTs = ts;
    if (isOpen() && !document.hidden) {
      markRead(ts);
    } else if (ts > readStoredTs()) {
      updateDot(true);
    } else {
      updateDot(false);
    }
  }

  return { init, update, restyle };
})();
