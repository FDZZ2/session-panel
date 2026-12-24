'use strict';

(() => {
  const NBSP = '\u00A0';
  const POLL_MS = 2500;
  const STALE_MIN = 60;
  const GESTURE_MS = 1200;
  const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const FRAME_FACTOR = { waiting: 1, working: 2, done: 3, idle: 4 };
  const OPEN_URL_RE = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/;
  const ROBOT_LOOK = Object.freeze({ character: 'robot', kind: 'base', room: 'plain' });
  const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const EASE_IN = 'cubic-bezier(0.7, 0, 0.84, 0)';

  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqHover = window.matchMedia('(hover: hover)');
  const mqDark = window.matchMedia('(prefers-color-scheme: dark)');

  const appEl = document.getElementById('app');
  const contentEl = document.getElementById('content');
  const usageEl = document.getElementById('usage');
  const srSummaryEl = document.getElementById('sr-summary');
  const noticeEl = document.getElementById('notice');
  const noticeTextEl = document.getElementById('notice-text');
  const retryBtn = document.getElementById('retry');
  const bossBtn = document.getElementById('open-boss');

  const records = new Map();
  const animated = new Set();
  const scenes = new Set();
  const canvasMap = new WeakMap();
  const sceneBoxMap = new WeakMap();
  const observedFlows = new Set();

  let activeId = null;
  let tick = 0;
  let animTimer = null;
  let timeTimer = null;
  let pollTimer = null;
  let requestSeq = 0;
  let intersectionObserver = null;
  let resizeObserver = null;

  let clockOffset = 0;
  let lastOk = 0;
  let offline = false;
  let loaded = false;
  let hooksEnabled = true;
  let currentSessions = [];
  let currentUsage = [];
  let currentOfficeLooks = [];
  let lastSessionsSig = null;
  let lastUsageSig = null;
  let lastOfficeKey = null;
  let usageRefs = [];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function nbsp(text) {
    return text ? String(text).replace(/ /g, NBSP) : '';
  }

  function numberWord(n) {
    return n >= 1 && n <= 10 ? NUMBER_WORDS[n] : String(n);
  }

  function capitalize(text) {
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
  }

  function realNow() {
    return Date.now() + clockOffset;
  }

  function normalizeLook(look) {
    if (look && typeof look === 'object' && typeof look.character === 'string') {
      return {
        ...look,
        room: typeof look.room === 'string' && look.room ? look.room : 'plain',
      };
    }
    return ROBOT_LOOK;
  }

  function lookKeyOf(look) {
    return Characters.key(look);
  }

  function formatTime(ts, now) {
    const diffMin = Math.max(0, Math.round((now - ts) / 60000));
    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}${NBSP}min${NBSP}ago`;
    const h = Math.round(diffMin / 60);
    if (h < 24) return `${h}${NBSP}h${NBSP}ago`;
    const d = Math.round(h / 24);
    return d === 1 ? `1${NBSP}day${NBSP}ago` : `${d}${NBSP}days${NBSP}ago`;
  }

  function formatCardTime(s, now) {
    const t = formatTime(s.ts, now);
    if (s.basic) {
      return t === 'now' ? 'working now' : `started ${t}`;
    }
    return t;
  }

  function outageAge(ms) {
    const m = Math.floor(Math.max(0, ms) / 60000);
    if (m < 1) return 'less than 1 min';
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return h < 6 && m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? '1 day' : `${d} days`;
  }

  function resetText(resetTs, now) {
    const d = new Date(resetTs);
    const today = new Date(now);
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const sameDay =
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate();
    return sameDay
      ? `resets at ${nbsp(time)}`
      : `resets ${DAYS[d.getDay()]} at ${nbsp(time)}`;
  }

  function hasPlan(plan) {
    return Boolean(plan && plan.total > 0);
  }

  function stepProgressText(plan) {
    if (!hasPlan(plan)) return null;
    const current = Math.min(plan.done + 1, plan.total);
    return `Step${NBSP}${current}${NBSP}of${NBSP}${plan.total}`;
  }

  function extraText(s, type) {
    if (s.next) return `Next: ${s.next}`;
    if (type !== 'resting' && hasPlan(s.plan)) return stepProgressText(s.plan);
    return null;
  }

  function projectAiLabel(s) {
    const by = s.caller ? ` · called by ${s.caller.name || s.caller.ai}` : '';
    if (s.ai && s.name === s.project) return s.ai + by; // without a title, the project is already the name
    return (s.ai ? `${s.project} · ${s.ai}` : s.project) + by;
  }

  function leadMetaText(s, now) {
    const parts = [projectAiLabel(s)];
    parts.push(formatCardTime(s, now));
    const step = stepProgressText(s.plan);
    if (step) parts.push(step);
    if (s.model !== null && s.model !== undefined) parts.push(nbsp(s.model));
    return parts.join(' · ');
  }

  function restingMetaText(s, now) {
    const parts = [projectAiLabel(s)];
    const prefix = s.state === 'done' ? 'finished ' : 'idle ';
    if (s.ts) parts.push(`${prefix}${formatTime(s.ts, now)}`);
    if (s.model !== null && s.model !== undefined) parts.push(...s.model.split(' · ').map(nbsp));
    return parts.join(' · ');
  }

  function groupByProject(list) {
    const map = new Map();
    const result = [];
    for (const s of list) {
      let group = map.get(s.project);
      if (!group) {
        group = { project: s.project, sessions: [] };
        map.set(s.project, group);
        result.push(group);
      }
      group.sessions.push(s);
    }
    return result;
  }

  function normalizeSessions(list) {
    if (!Array.isArray(list)) return [];
    return list.map((s) => {
      const look = normalizeLook(s.look);
      return {
        ...s,
        look,
        lookKey: lookKeyOf(look),
        plan: hasPlan(s.plan) ? { done: s.plan.done, total: s.plan.total } : null,
        model: s.model === undefined ? null : s.model,
        ai: typeof s.ai === 'string' ? s.ai : '',
      };
    });
  }

  function chooseLead(waiting) {
    // A demoted question stays marked, but yields the main spotlight.
    const fresh = waiting.filter((s) => !s.demoted);
    return fresh.length ? fresh.reduce((a, b) => (b.ts < a.ts ? b : a)) : null;
  }

  function sessionsSignature(sessions, hooks) {
    const waiting = sessions.filter((s) => s.state === 'waiting');
    const lead = chooseLead(waiting);
    const leadId = lead ? lead.id : null;
    return JSON.stringify({
      hooks: Boolean(hooks),
      leadId,
      sessions: sessions.map((s) => [
        s.id,
        s.name,
        s.project,
        s.ai,
        s.lookKey,
        s.model,
        s.state,
        s.step,
        s.plan ? [s.plan.done, s.plan.total] : null,
        s.next || null,
        Boolean(s.basic),
        Boolean(s.question),
        Boolean(s.limit),
        s.open || null,
        s.caller || null,
      ]),
    });
  }

  function usageSignature(usage) {
    return JSON.stringify(
      usage.map((p) => [
        p.provider,
        p.state,
        p.reason || null,
        p.state === 'ok' && Array.isArray(p.windows)
          ? p.windows.map((w) => [
              w.name,
              w.used === null ? null : Math.round(w.used),
              w.resetsAt ?? null,
              Boolean(w.renewed),
            ])
          : null,
      ])
    );
  }

  function srSummaryText(sessions) {
    const waiting = sessions.filter((s) => s.state === 'waiting');
    const working = sessions.filter((s) => s.state === 'working');
    if (waiting.length === 1) return `${waiting[0].name} is waiting for you`;
    if (waiting.length > 1) return `${waiting.length} chats are waiting for you`;
    if (sessions.length === 0) return 'No chats yet';
    if (working.length === 1) return 'All quiet. One is working';
    if (working.length > 1) return `All quiet. ${capitalize(numberWord(working.length))} are working`;
    return 'All quiet';
  }

  /* =========================================================
     Reusable empty state and compact high-usage alert
     ========================================================= */
  const usageAlertEl = el('p', 'usage-alert-compact');
  usageAlertEl.hidden = true;

  const emptyEl = el('div', 'empty');
  const emptyCanvas = document.createElement('canvas');
  emptyCanvas.width = Characters.N;
  emptyCanvas.height = Characters.N;
  emptyCanvas.setAttribute('aria-hidden', 'true');
  const emptyTitle = el('h2', null, 'No chats yet');
  const emptyText = el('p', null, '');
  const checkAgainBtn = el('button', 'button', 'Check again');
  checkAgainBtn.type = 'button';
  checkAgainBtn.addEventListener('click', poll);
  emptyEl.append(emptyCanvas, emptyTitle, emptyText, checkAgainBtn);
  emptyEl.hidden = true;

  const emptyCharacter = {
    isScene: false,
    canvas: emptyCanvas,
    ctx: emptyCanvas.getContext('2d'),
    look: ROBOT_LOOK,
    lookKey: lookKeyOf(ROBOT_LOOK),
    state: 'idle',
    k: 4,
    gesture: false,
    visible: true,
    lastFrame: -1,
    lastGesture: null,
    lastState: null,
    lastLookKey: null,
  };
  canvasMap.set(emptyCanvas, emptyCharacter);

  /* =========================================================
     Shared observers (IntersectionObserver and ResizeObserver)
     ========================================================= */
  function ensureObservers() {
    if (!intersectionObserver && typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const item = canvasMap.get(entry.target);
            if (!item) continue;
            const wasVisible = item.visible;
            item.visible = entry.isIntersecting;
            if (item.visible && !wasVisible) {
              if (item === office) {
                paintOffice();
              } else if (item.isScene) {
                paintScene(item, mqReduced.matches ? 0 : null);
              } else {
                paintCharacter(item, mqReduced.matches ? 2 : null);
              }
            }
          }
        },
        { rootMargin: '60px' }
      );
    }

    if (!resizeObserver && typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const target = entry.target;
          const scene = sceneBoxMap.get(target);
          if (office && target === office.frame) {
            measureOffice();
          } else if (scene) {
            sizeScene(scene, target.getBoundingClientRect());
          } else if (observedFlows.has(target)) {
            layoutFlow(target);
          }
        }
      });
    }
  }

  function sizeScene(scene, rect) {
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const isStrip = rect.width >= 200;
    const mode = isStrip ? 'strip' : 'panel';
    const scale = isStrip ? 3 : rect.width <= 96 ? 2 : 3;
    const width = Math.max(1, Math.round(rect.width / scale));
    const height = isStrip ? Rooms.H : Math.max(1, Math.round(rect.height / scale));

    if (width === scene.width && height === scene.height && mode === scene.mode) {
      return;
    }
    scene.width = width;
    scene.height = height;
    scene.mode = mode;
    scene.canvas.width = width;
    scene.canvas.height = height;
    scene.lastPhase = null;
    // Paint once even when offscreen so it is ready when scrolled into view.
    paintScene(scene, mqReduced.matches || !scene.visible ? 0 : null);
  }

  function layoutFlow(flow) {
    if (!flow.isConnected) return;
    const cs = getComputedStyle(flow);
    if (cs.display !== 'grid') return;
    const tracks = cs.gridTemplateColumns.trim();
    if (!tracks || tracks === 'none') return;
    const cols = Math.max(1, tracks.split(/\s+/).length);
    for (const block of flow.children) {
      const count = Number(block.dataset.count) || 1;
      const span = String(Math.min(count, cols));
      if (block.style.getPropertyValue('--span') !== span) {
        block.style.setProperty('--span', span);
      }
    }
  }

  function cleanupDetachedFlows() {
    for (const flow of observedFlows) {
      if (!flow.isConnected) {
        if (resizeObserver) resizeObserver.unobserve(flow);
        observedFlows.delete(flow);
      }
    }
  }

  /* =========================================================
     Characters and rooms driven by a single 110ms timer
     ========================================================= */
  function createAnimItem(look, lookKey, state) {
    const canvas = document.createElement('canvas');
    canvas.width = Characters.N;
    canvas.height = Characters.N;
    canvas.setAttribute('aria-hidden', 'true');
    const item = {
      isScene: false,
      canvas,
      ctx: canvas.getContext('2d'),
      look,
      lookKey,
      state,
      k: FRAME_FACTOR[state] || 2,
      gesture: false,
      visible: true,
      lastFrame: -1,
      lastGesture: null,
      lastState: null,
      lastLookKey: null,
    };
    animated.add(item);
    canvasMap.set(canvas, item);
    return item;
  }

  function createSceneItem(box, room, state) {
    const canvas = document.createElement('canvas');
    canvas.className = 'scene-bg';
    canvas.setAttribute('aria-hidden', 'true');
    box.appendChild(canvas);
    const scene = {
      isScene: true,
      box,
      canvas,
      ctx: canvas.getContext('2d'),
      room,
      waiting: state === 'waiting',
      width: 0,
      height: 0,
      mode: 'panel',
      phaseOffset: Math.floor(Math.random() * 24),
      visible: true,
      lastPhase: null,
      lastRoom: null,
      lastDark: null,
      lastMode: null,
      lastWidth: 0,
      lastHeight: 0,
    };
    scenes.add(scene);
    canvasMap.set(canvas, scene);
    sceneBoxMap.set(box, scene);
    ensureObservers();
    if (resizeObserver) resizeObserver.observe(box);
    if (intersectionObserver) intersectionObserver.observe(canvas);
    return scene;
  }

  function removeScene(rec) {
    if (!rec.scene) return;
    const scene = rec.scene;
    if (resizeObserver) resizeObserver.unobserve(scene.box);
    if (intersectionObserver) intersectionObserver.unobserve(scene.canvas);
    scenes.delete(scene);
    rec.scene = null;
  }

  function paintCharacter(item, fixedFrame) {
    if (!item.ctx) return;
    if (!item.visible && fixedFrame === null) return;
    const reduced = mqReduced.matches;
    const frame = fixedFrame !== null ? fixedFrame : reduced ? 2 : Math.floor(tick / item.k);
    const effectiveGesture = reduced ? false : item.gesture;
    if (
      frame === item.lastFrame &&
      effectiveGesture === item.lastGesture &&
      item.state === item.lastState &&
      item.lookKey === item.lastLookKey
    ) {
      return;
    }
    Characters.paint(item.ctx, item.look, item.state, frame, effectiveGesture);
    item.lastFrame = frame;
    item.lastGesture = effectiveGesture;
    item.lastState = item.state;
    item.lastLookKey = item.lookKey;
  }

  function paintScene(scene, fixedFrame) {
    if (!scene.ctx || !scene.width || !scene.height) return;
    if (!scene.visible && fixedFrame === null) return;
    const dark = mqDark.matches;
    const reduced = mqReduced.matches;
    const frame =
      fixedFrame !== null
        ? fixedFrame
        : reduced
          ? 0
          : scene.waiting
            ? Math.floor((tick + scene.phaseOffset) / 2)
            : tick + scene.phaseOffset;
    const phase = Rooms.phase(scene.room, frame);
    if (
      phase === scene.lastPhase &&
      scene.room === scene.lastRoom &&
      dark === scene.lastDark &&
      scene.mode === scene.lastMode &&
      scene.width === scene.lastWidth &&
      scene.height === scene.lastHeight
    ) {
      return;
    }
    Rooms.paint(scene.ctx, scene.room, frame, {
      width: scene.width,
      height: scene.height,
      mode: scene.mode,
      dark,
    });
    scene.lastPhase = phase;
    scene.lastRoom = scene.room;
    scene.lastDark = dark;
    scene.lastMode = scene.mode;
    scene.lastWidth = scene.width;
    scene.lastHeight = scene.height;
  }

  /* Office scene shown in place of the lead card when nobody works or waits. */
  let office = null;

  function officeNode() {
    if (!office) {
      const node = el('div', 'office');
      const frame = el('div', 'office-frame');
      const canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute(
        'aria-label',
        'Break room with all characters: some sleeping, some walking around, and some drinking coffee or watering plants'
      );
      frame.appendChild(canvas);
      const footer = el('div', 'office-footer');
      footer.append(
        el('p', 'office-text', 'Nobody is working or waiting for you'),
        el('p', 'office-note', 'It goes away when something starts')
      );
      node.append(frame, footer);
      office = {
        node,
        frame,
        canvas,
        ctx: canvas.getContext('2d'),
        looks: currentOfficeLooks,
        visible: true,
        n: 0,
        width: 0,
        height: 0,
        scale: 0,
      };
      ensureObservers();
      canvasMap.set(canvas, office);
      if (intersectionObserver) intersectionObserver.observe(canvas);
      if (resizeObserver) resizeObserver.observe(frame);
    }
    office.looks = currentOfficeLooks;
    return office.node;
  }

  function measureOffice() {
    if (!office || !office.frame.clientWidth) return;
    const m = Office.measure(office.frame.clientWidth, office.looks.length);
    if (!m || !m.width || !m.height) return;
    if (m.width === office.width && m.height === office.height && m.scale === office.scale) return;
    Object.assign(office, m);
    office.canvas.width = m.width;
    office.canvas.height = m.height;
    office.canvas.style.width = `${m.width * m.scale}px`;
    office.canvas.style.height = `${m.height * m.scale}px`;
    paintOffice();
  }

  function paintOffice() {
    if (!office || !office.width || !office.visible || !office.canvas.isConnected) return;
    const now = new Date();
    Office.paint(office.ctx, {
      width: office.width,
      height: office.height,
      looks: office.looks,
      n: mqReduced.matches ? 0 : office.n,
      hour: now.getHours(),
      minute: now.getMinutes(),
      dark: mqDark.matches,
    });
  }

  function paintAll(charFrame, sceneFrame) {
    paintOffice();
    for (const item of animated) {
      if (item.canvas.isConnected) paintCharacter(item, charFrame);
    }
    for (const scene of scenes) {
      if (scene.canvas.isConnected) paintScene(scene, sceneFrame);
    }
    if (!emptyEl.hidden && emptyCanvas.isConnected) {
      paintCharacter(emptyCharacter, charFrame);
    }
  }

  function syncAnimation() {
    if (animTimer !== null) {
      clearInterval(animTimer);
      animTimer = null;
    }
    if (mqReduced.matches) {
      paintAll(2, 0);
      return;
    }
    if (document.hidden || offline) return;
    paintAll(null, null);
    animTimer = setInterval(() => {
      tick += 1;
      if (office && office.visible) office.n += 1;
      paintAll(null, null);
    }, 110);
  }

  function clearRecordTimers(rec) {
    if (rec.delayTimer !== null) {
      clearTimeout(rec.delayTimer);
      rec.delayTimer = null;
    }
    if (rec.gestureTimer !== null) {
      clearTimeout(rec.gestureTimer);
      rec.gestureTimer = null;
    }
    if (rec.doneTimer !== null) {
      clearTimeout(rec.doneTimer);
      rec.doneTimer = null;
    }
  }

  function clearGestureTimers(rec) {
    if (rec.delayTimer !== null) {
      clearTimeout(rec.delayTimer);
      rec.delayTimer = null;
    }
    if (rec.gestureTimer !== null) {
      clearTimeout(rec.gestureTimer);
      rec.gestureTimer = null;
    }
  }

  function startGestureNow(id, durationMs) {
    const rec = records.get(id);
    if (!rec || mqReduced.matches || offline) return;
    clearGestureTimers(rec);
    rec.animItem.gesture = true;
    paintCharacter(rec.animItem, null);
    rec.gestureTimer = setTimeout(() => {
      rec.gestureTimer = null;
      rec.animItem.gesture = false;
      paintCharacter(rec.animItem, null);
    }, durationMs);
  }

  function startGestureDelayed(id) {
    const rec = records.get(id);
    if (!rec || mqReduced.matches || offline) return;
    clearGestureTimers(rec);
    rec.delayTimer = setTimeout(() => {
      rec.delayTimer = null;
      startGestureNow(id, GESTURE_MS);
    }, 40);
  }

  function stopGesture(id) {
    const rec = records.get(id);
    if (!rec) return;
    clearGestureTimers(rec);
    if (rec.animItem.gesture) {
      rec.animItem.gesture = false;
      paintCharacter(rec.animItem, mqReduced.matches ? 2 : null);
    }
  }

  /* =========================================================
     Progress bar (done, current, remaining)
     ========================================================= */
  function createProgressBar(plan, state) {
    const bar = el('div', plan.total > 12 ? 'card-progress many' : 'card-progress');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', `${plan.done} of ${plan.total} steps done`);
    for (let i = 0; i < plan.total; i++) {
      const seg = el('span', 'progress-seg');
      if (i < plan.done) {
        seg.appendChild(el('span', 'progress-fill'));
      } else if (i === plan.done && plan.done < plan.total && state !== 'done') {
        seg.appendChild(el('span', 'progress-current'));
      }
      bar.appendChild(seg);
    }
    return bar;
  }

  function animateSegments(node, baseDelayMs) {
    if (mqReduced.matches) return;
    const fills = node.querySelectorAll('.card-progress .progress-fill');
    fills.forEach((fill, i) => {
      if (typeof fill.animate !== 'function') return;
      fill.animate(
        [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
        { duration: 200, delay: baseDelayMs + i * 30, easing: EASE_OUT, fill: 'backwards' }
      );
    });
  }

  function animateNewSegment(node, before, after) {
    if (mqReduced.matches) return;
    const segs = node.querySelectorAll('.card-progress .progress-seg');
    for (let i = before; i < after; i++) {
      const fill = segs[i] && segs[i].querySelector('.progress-fill');
      if (fill && typeof fill.animate === 'function') {
        fill.animate(
          [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
          { duration: 200, easing: EASE_OUT, fill: 'backwards' }
        );
      }
    }
  }

  /* =========================================================
     Unified reaction: hover, focus, tap, Enter/Space
     ========================================================= */
  function clearActive() {
    if (!activeId) return;
    const prev = records.get(activeId);
    activeId = null;
    if (prev) {
      prev.node.classList.remove('active');
      if (!prev.node.matches(':focus-visible')) stopGesture(prev.id);
    }
  }

  function toggleActive(id) {
    const rec = records.get(id);
    if (!rec) return;
    if (activeId === id) {
      activeId = null;
      rec.node.classList.remove('active');
      if (!rec.node.matches(':focus-visible')) stopGesture(id);
      return;
    }
    if (activeId && activeId !== id) clearActive();
    activeId = id;
    rec.node.classList.add('active');
    startGestureDelayed(id);
    animateSegments(rec.node, 120);
  }

  function bindEvents(rec) {
    const { node, id } = rec;
    node.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !mqHover.matches) return;
      startGestureDelayed(id);
      animateSegments(node, 120);
    });
    node.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (activeId !== id && !node.matches(':focus-visible')) stopGesture(id);
    });
    node.addEventListener('focus', () => {
      if (!node.matches(':focus-visible')) return;
      startGestureDelayed(id);
      animateSegments(node, 120);
    });
    node.addEventListener('blur', () => {
      if (activeId !== id) stopGesture(id);
    });
    node.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleActive(id);
    });
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleActive(id);
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (!activeId) return;
    if (e.target.closest('.card, .lead')) return;
    clearActive();
  });

  /* =========================================================
     "Got it" button and "Open in Claude" link
     ========================================================= */
  function createSeenButton(rec) {
    const button = el('button', 'button button-seen', 'Got it');
    button.type = 'button';
    button.addEventListener('keydown', (e) => e.stopPropagation());
    button.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (button.getAttribute('aria-disabled') === 'true') return;
      button.setAttribute('aria-disabled', 'true');
      let ok = false;
      try {
        const r = await fetch('api/seen', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: rec.id, ts: rec.data.ts }),
          signal: AbortSignal.timeout(8000),
        });
        ok = r.ok || r.status === 409;
      } catch {
        // Offline.
      }
      button.removeAttribute('aria-disabled');
      setText(button, ok ? 'Got it' : 'Could not save, retry');
      poll();
    });
    return button;
  }

  function createOpenLink() {
    const a = el('a', 'button button-seen', 'Open in Claude');
    a.target = '_blank';
    a.rel = 'noopener';
    a.hidden = true;
    a.addEventListener('click', (e) => e.stopPropagation());
    a.addEventListener('keydown', (e) => e.stopPropagation());
    return a;
  }

  function updateCardButtons(rec, s) {
    const { seen, open } = rec.refs;
    if (open) {
      const url = OPEN_URL_RE.test(s.open || '') ? s.open : null;
      open.hidden = !url;
      if (url) open.href = url;
      else open.removeAttribute('href');
      open.setAttribute('aria-label', `Open in Claude: ${s.name}`);
    }
    if (!seen) return;
    const show = Boolean(s.question || s.limit);
    const label = `Got it: ${s.name}`;
    if (seen.hidden === show || seen.getAttribute('aria-label') !== label) {
      setText(seen, 'Got it');
    }
    seen.hidden = !show;
    seen.setAttribute('aria-label', label);
  }

  /* =========================================================
     Reusable session nodes and cleanup
     ========================================================= */
  function getOrCreateRecord(s) {
    let rec = records.get(s.id);
    if (!rec) {
      const node = document.createElement('article');
      node.setAttribute('tabindex', '0');
      node.dataset.id = s.id;
      const animItem = createAnimItem(s.look, s.lookKey, s.state);
      rec = {
        id: s.id,
        node,
        animItem,
        scene: null,
        data: s,
        type: null,
        state: s.state,
        step: s.step,
        done: s.plan ? s.plan.done : 0,
        total: s.plan ? s.plan.total : 0,
        planKey: '',
        gestureTimer: null,
        delayTimer: null,
        doneTimer: null,
        refs: {},
      };
      records.set(s.id, rec);
      bindEvents(rec);
    }
    return rec;
  }

  function removeSession(id) {
    const rec = records.get(id);
    if (!rec) return;
    clearRecordTimers(rec);
    removeScene(rec);
    if (intersectionObserver) intersectionObserver.unobserve(rec.animItem.canvas);
    animated.delete(rec.animItem);
    if (activeId === id) activeId = null;
    rec.node.remove();
    records.delete(id);
  }

  function buildStructure(rec, type, s) {
    removeScene(rec);
    const { node, animItem } = rec;
    node.textContent = '';
    const refs = {};
    rec.planKey = '';

    if (type === 'lead') {
      const bg = el('div', 'lead-bg');
      bg.setAttribute('aria-hidden', 'true');
      node.appendChild(bg);
      refs.bg = bg;

      refs.title = el('h1', 'lead-title');
      node.appendChild(refs.title);

      const footer = el('div', 'lead-footer');
      const stepBox = el('div', 'step-box');
      refs.step = el('p', 'lead-step');
      stepBox.appendChild(refs.step);
      refs.stepBox = stepBox;

      refs.extra = el('p', 'lead-extra');
      refs.meta = el('p', 'lead-meta');
      refs.seen = createSeenButton(rec);
      refs.open = createOpenLink();
      const buttons = el('div', 'card-buttons');
      buttons.append(refs.open, refs.seen);
      footer.append(stepBox, refs.extra, refs.meta, buttons);
      node.appendChild(footer);

      animItem.canvas.className = 'lead-character';
      node.appendChild(animItem.canvas);
    } else if (type === 'resting') {
      animItem.canvas.className = 'card-character';
      node.appendChild(animItem.canvas);

      const text = el('div', 'resting-text');
      const body = el('div', 'card-body');
      refs.name = el('h4', 'card-name');
      const stepBox = el('div', 'step-box');
      refs.step = el('p', 'card-step');
      stepBox.appendChild(refs.step);
      refs.stepBox = stepBox;
      refs.extra = el('p', 'card-extra');
      body.append(refs.name, stepBox, refs.extra);

      const footer = el('div', 'card-footer');
      refs.meta = el('p', 'card-meta-line');
      footer.appendChild(refs.meta);
      text.append(body, footer);
      node.appendChild(text);
    } else {
      const text = el('div', 'card-text');
      const body = el('div', 'card-body');
      refs.name = el('h4', 'card-name');
      refs.project = el('p', 'card-project');
      const stepBox = el('div', 'step-box');
      refs.step = el('p', 'card-step');
      stepBox.appendChild(refs.step);
      refs.stepBox = stepBox;
      refs.extra = el('p', 'card-extra');
      body.append(refs.name, refs.project, stepBox, refs.extra);

      const footer = el('div', 'card-footer');
      refs.progressSlot = el('div', 'progress-slot');
      const meta = el('div', 'card-meta-line');
      refs.time = el('span', 'card-time');
      refs.model = el('span', 'card-model');
      meta.append(refs.time, refs.model);
      footer.append(refs.progressSlot, meta);
      if (type === 'waiting') {
        refs.seen = createSeenButton(rec);
        refs.open = createOpenLink();
        const buttons = el('div', 'card-buttons');
        buttons.append(refs.open, refs.seen);
        footer.appendChild(buttons);
      }
      text.append(body, footer);

      const sceneBox = el('div', 'card-scene');
      sceneBox.setAttribute('aria-hidden', 'true');
      refs.scene = sceneBox;
      rec.scene = createSceneItem(sceneBox, s.look.room, s.state);
      animItem.canvas.className = 'card-character';
      sceneBox.appendChild(animItem.canvas);

      node.append(text, sceneBox);
    }

    ensureObservers();
    if (intersectionObserver) intersectionObserver.observe(animItem.canvas);
    rec.type = type;
    rec.refs = refs;
  }

  function updateSessionNode(rec, s, type, waitingTotal, now) {
    rec.data = s;
    if (rec.type !== type) {
      buildStructure(rec, type, s);
    }

    const classes = [];
    if (type === 'lead') {
      classes.push('lead');
    } else {
      classes.push('card', `card-${type}`);
      if (s.state === 'idle') classes.push('is-idle');
    }
    if (activeId === s.id) classes.push('active');
    rec.node.className = classes.join(' ');

    rec.animItem.look = s.look;
    rec.animItem.lookKey = s.lookKey;
    rec.animItem.state = s.state;
    rec.animItem.k = FRAME_FACTOR[s.state] || 2;
    rec.node.dataset.character = s.look.character;
    rec.node.dataset.look = JSON.stringify(s.look);
    if (rec.scene) {
      rec.scene.room = s.look.room;
      rec.scene.waiting = s.state === 'waiting';
    }

    const { refs } = rec;
    const extra = extraText(s, type);

    if (type === 'lead') {
      setText(
        refs.title,
        waitingTotal === 1
          ? `${s.name} is waiting for you`
          : `${s.name} and ${numberWord(waitingTotal - 1)} more are waiting for you`
      );
      setText(refs.step, s.step);
      setText(refs.extra, extra || '');
      refs.extra.hidden = !extra;
      setText(refs.meta, leadMetaText(s, now));
    } else if (type === 'resting') {
      setText(refs.name, s.name);
      setText(refs.step, s.step);
      setText(refs.extra, extra || '');
      refs.extra.hidden = !extra;
      setText(refs.meta, restingMetaText(s, now));
    } else {
      setText(refs.name, s.name);
      setText(refs.project, projectAiLabel(s));
      setText(refs.step, s.step);
      setText(refs.extra, extra || '');
      refs.extra.hidden = !extra;

      if (s.plan) {
        const planKey = `${s.plan.done}/${s.plan.total}/${s.state}`;
        refs.progressSlot.hidden = false;
        if (rec.planKey !== planKey) {
          rec.planKey = planKey;
          refs.progressSlot.replaceChildren(createProgressBar(s.plan, s.state));
        }
      } else {
        refs.progressSlot.hidden = true;
        if (rec.planKey !== '') {
          rec.planKey = '';
          refs.progressSlot.textContent = '';
        }
      }

      setText(refs.time, formatCardTime(s, now));
      if (s.model !== null && s.model !== undefined) {
        refs.model.hidden = false;
        setText(refs.model, nbsp(s.model));
      } else {
        refs.model.hidden = true;
        setText(refs.model, '');
      }
    }

    updateCardButtons(rec, s);
    rec.state = s.state;
    rec.step = s.step;
    rec.done = s.plan ? s.plan.done : 0;
    rec.total = s.plan ? s.plan.total : 0;
  }

  /* =========================================================
     Balance 2 columns on 600-899px
     ========================================================= */
  function computeFullRows(groups) {
    const fullRow = new Array(groups.length).fill(false);
    let col = 0;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].sessions.length >= 2) {
        if (col === 1) {
          fullRow[i - 1] = true;
          col = 0;
        }
        fullRow[i] = true;
      } else {
        col = (col + 1) % 2;
      }
    }
    if (col === 1) fullRow[groups.length - 1] = true;
    return fullRow;
  }

  function buildProjects(sessions, type, waitingTotal, now) {
    const flow = el('div', 'projects-flow');
    const twoCols = type !== 'resting' && sessions.length >= 2;
    if (twoCols) flow.classList.add('two-columns');

    const groups = groupByProject(sessions);
    const fullRow = twoCols ? computeFullRows(groups) : null;

    groups.forEach((g, idx) => {
      const block = el('div', 'project-block');
      block.dataset.count = String(g.sessions.length);
      block.style.setProperty('--span', String(g.sessions.length));
      if (fullRow && fullRow[idx]) block.classList.add('full-row');
      block.appendChild(el('h3', 'project-title', g.project));

      const list = el('ul', 'session-list');
      if (twoCols && g.sessions.length >= 2) {
        list.classList.add('two-cards');
      }

      for (const s of g.sessions) {
        const rec = getOrCreateRecord(s);
        updateSessionNode(rec, s, type, waitingTotal, now);
        const li = document.createElement('li');
        li.appendChild(rec.node);
        list.appendChild(li);
      }

      block.appendChild(list);
      flow.appendChild(block);
    });

    ensureObservers();
    observedFlows.add(flow);
    if (resizeObserver) resizeObserver.observe(flow);
    return flow;
  }

  /* =========================================================
     Usage limits (0 to 3+ providers, any number of windows)
     ========================================================= */
  function updateUsageAlert(usage, now) {
    let text = '';
    for (const prov of usage) {
      if (prov.state !== 'ok' || !prov.ts) continue;
      if ((now - prov.ts) / 60000 > STALE_MIN) continue;
      const windows = Array.isArray(prov.windows) ? prov.windows : [];
      const high = windows.find((w) => w.used !== null && w.used >= 80);
      if (high) {
        const nameLower = String(high.name || '').toLowerCase();
        text = `${prov.provider}: ${Math.round(high.used)}${NBSP}% of ${nbsp(nameLower)} used`;
        if (high.resetsAt) {
          text += `; ${resetText(high.resetsAt, now)}`;
        }
        break;
      }
    }
    usageAlertEl.hidden = !text;
    setText(usageAlertEl, text);
  }

  function renderUsage(usage, now) {
    usageEl.textContent = '';
    usageEl.classList.remove('is-stale');
    usageRefs = [];

    if (!usage.length) {
      usageEl.hidden = true;
      usageAlertEl.hidden = true;
      return;
    }

    usageEl.hidden = false;
    for (const prov of usage) {
      const block = el('div', 'usage-provider');
      const header = el('div', 'usage-header');
      header.appendChild(el('h2', 'usage-title', `${prov.provider} usage`));
      const ageEl = el('span', 'usage-age');
      header.appendChild(ageEl);
      block.appendChild(header);

      const provRef = { prov, block, ageEl, windows: [] };

      if (prov.state === 'login') {
        block.appendChild(el('p', 'usage-empty', 'Sign in again to see your limits'));
      } else if (prov.state !== 'ok') {
        const REASONS = {
          slow: `${prov.provider} took too long to reply. Trying again in a few minutes.`,
          cost: 'Stopped checking because it used your limit.',
          answer: `${prov.provider} did not return data this time. Trying again in a few minutes.`,
        };
        block.appendChild(
          el(
            'p',
            'usage-empty',
            REASONS[prov.reason] || `${prov.provider} did not return data this time. Trying again in a few minutes.`
          )
        );
      } else {
        const grid = el('div', 'usage-windows');
        const windows = Array.isArray(prov.windows) ? prov.windows : [];
        for (const w of windows) {
          const win = el('div', 'usage-window');
          if (w.used === null || w.used === undefined) {
            const row = el('div', 'usage-row');
            row.appendChild(el('span', 'usage-name', nbsp(w.name)));
            row.appendChild(el('span', 'usage-percent', w.renewed ? 'renewed' : 'no data'));
            win.append(row, el('div', 'usage-bar'), el('p', 'usage-reset', 'new data arrives in a few minutes'));
            grid.appendChild(win);
            continue;
          }
          const pct = Math.round(w.used);

          const row = el('div', 'usage-row');
          row.appendChild(el('span', 'usage-name', nbsp(w.name)));
          row.appendChild(el('span', 'usage-percent', `${pct}${NBSP}% used`));
          win.appendChild(row);

          const bar = el('div', 'usage-bar');
          bar.setAttribute('role', 'progressbar');
          bar.setAttribute('aria-label', `${w.name}: ${pct}% used`);
          bar.setAttribute('aria-valuemin', '0');
          bar.setAttribute('aria-valuemax', '100');
          bar.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, pct))));
          const fill = el('div', 'usage-fill');
          fill.style.width = `${Math.max(0, Math.min(100, w.used))}%`;
          bar.appendChild(fill);
          win.appendChild(bar);

          let resetEl = null;
          if (w.resetsAt) {
            resetEl = el('p', 'usage-reset');
            win.appendChild(resetEl);
          }

          grid.appendChild(win);
          provRef.windows.push({ w, win, resetEl });
        }
        block.appendChild(grid);
      }

      usageEl.appendChild(block);
      usageRefs.push(provRef);
    }

    updateUsageTimes(now);
  }

  function updateUsageTimes(now) {
    for (const ref of usageRefs) {
      const { prov, block, ageEl, windows } = ref;
      if (prov.state !== 'ok' || !prov.ts) {
        block.classList.remove('is-stale');
        setText(ageEl, '');
        continue;
      }
      const stale = (now - prov.ts) / 60000 > STALE_MIN;
      block.classList.toggle('is-stale', stale);
      const t = formatTime(prov.ts, now);
      setText(ageEl, stale ? `stale, ${t}` : `updated ${t}`);

      for (const item of windows) {
        item.win.classList.toggle('is-high', !stale && item.w.used >= 80);
        if (item.resetEl && item.w.resetsAt) {
          setText(item.resetEl, resetText(item.w.resetsAt, now));
        }
      }
    }
    updateUsageAlert(currentUsage, now);
  }

  function updateOutageNotice() {
    if (!offline) return;
    setText(
      noticeTextEl,
      'Cannot reach the panel. Check that it is running on your computer.' +
        (lastOk ? ` Last data: ${outageAge(Date.now() - lastOk)} ago.` : '')
    );
  }

  function updateTimes() {
    const now = realNow();
    for (const rec of records.values()) {
      const s = rec.data;
      if (!s || !rec.node.isConnected) continue;
      if (rec.type === 'lead') {
        setText(rec.refs.meta, leadMetaText(s, now));
      } else if (rec.type === 'resting') {
        setText(rec.refs.meta, restingMetaText(s, now));
      } else if (rec.refs.time) {
        setText(rec.refs.time, formatCardTime(s, now));
      }
    }
    updateUsageTimes(now);
    updateOutageNotice();
  }

  /* =========================================================
     Main render with FLIP and transitions
     ========================================================= */
  function animateStepChange(rec, oldStep) {
    if (mqReduced.matches || !rec.refs.stepBox || !rec.refs.step) return;
    if (typeof rec.refs.step.animate !== 'function') return;

    const outgoing = el('p', `${rec.refs.step.className} step-outgoing`, oldStep);
    outgoing.setAttribute('aria-hidden', 'true');
    rec.refs.stepBox.appendChild(outgoing);

    const animOut = outgoing.animate(
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-6px)' },
      ],
      { duration: 100, easing: EASE_IN, fill: 'forwards' }
    );
    const cleanupOut = () => outgoing.remove();
    animOut.addEventListener('finish', cleanupOut);
    animOut.addEventListener('cancel', cleanupOut);

    rec.refs.step.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 100, delay: 100, easing: EASE_OUT, fill: 'backwards' }
    );
  }

  function render(sessions, hooks, options = {}) {
    const animate = options.animate !== false;
    const now = realNow();

    const activeEl = document.activeElement;
    const focusedCard = activeEl && typeof activeEl.closest === 'function' ? activeEl.closest('[data-id]') : null;
    const focusedId = focusedCard ? focusedCard.dataset.id : null;

    const before = new Map();
    if (animate) {
      for (const [id, rec] of records.entries()) {
        if (rec.node.isConnected) {
          before.set(id, {
            rect: rec.node.getBoundingClientRect(),
            type: rec.type,
            state: rec.state,
            step: rec.step,
            done: rec.done,
          });
        }
      }
    }

    const nextIds = new Set(sessions.map((s) => s.id));
    for (const id of [...records.keys()]) {
      if (!nextIds.has(id)) removeSession(id);
    }

    const waiting = sessions.filter((s) => s.state === 'waiting');
    const working = sessions.filter((s) => s.state === 'working');
    const resting = sessions.filter((s) => s.state === 'done' || s.state === 'idle');

    appEl.classList.toggle('is-calm', waiting.length === 0);

    const fragment = document.createDocumentFragment();
    const hasWaiting = waiting.length > 0;
    const showOffice = hooks && !hasWaiting && working.length === 0;
    const leadSection = el('section', hasWaiting ? 'group group-waiting' : 'group group-calm');
    leadSection.setAttribute('aria-label', hasWaiting ? 'Waiting for you' : 'Summary');

    if (hasWaiting) {
      const lead = chooseLead(waiting);
      const otherWaiting = lead ? waiting.filter((s) => s.id !== lead.id) : waiting;

      if (lead) {
        const leadRec = getOrCreateRecord(lead);
        updateSessionNode(leadRec, lead, 'lead', waiting.length, now);
        leadSection.appendChild(leadRec.node);
      } else {
        const calm = el('div', 'lead-calm');
        calm.appendChild(
          el(
            'h1',
            'lead-title',
            waiting.length === 1
              ? 'One pending question'
              : `${capitalize(numberWord(waiting.length))} pending questions`
          )
        );
        leadSection.appendChild(calm);
      }
      leadSection.appendChild(usageAlertEl);

      if (otherWaiting.length > 0) {
        const others = el('div', 'other-waiting');
        others.appendChild(el('h2', 'sr-only', 'Also waiting for you'));
        others.appendChild(buildProjects(otherWaiting, 'waiting', waiting.length, now));
        leadSection.appendChild(others);
      }
    } else {
      if (showOffice || sessions.length === 0) {
        const calm = el('div', 'lead-calm');
        calm.appendChild(el('h1', 'lead-title', 'All quiet'));
        leadSection.appendChild(calm);
      } else {
        leadSection.classList.add('no-title');
        leadSection.appendChild(el('h1', 'sr-only', 'All quiet'));
      }
      if (showOffice) leadSection.appendChild(officeNode());
      leadSection.appendChild(usageAlertEl);
    }

    fragment.appendChild(leadSection);

    if (sessions.length === 0 && !showOffice) {
      emptyEl.hidden = false;
      fragment.appendChild(emptyEl);
      ensureObservers();
      if (intersectionObserver) intersectionObserver.observe(emptyCanvas);
    } else {
      emptyEl.hidden = true;
      if (intersectionObserver) intersectionObserver.unobserve(emptyCanvas);
    }

    if (working.length > 0) {
      const workSection = el('section', 'group group-working');
      workSection.setAttribute('aria-label', 'Working');
      const workTitle =
        working.length === 1
          ? 'One is working'
          : `${capitalize(numberWord(working.length))} are working`;
      workSection.appendChild(el('h2', null, workTitle));
      workSection.appendChild(buildProjects(working, 'working', waiting.length, now));
      fragment.appendChild(workSection);
    }

    if (resting.length > 0) {
      const restSection = el('section', 'group group-resting');
      restSection.setAttribute('aria-label', 'Finished or resting');
      const restTitle =
        resting.length === 1
          ? 'One finished or resting'
          : `${capitalize(numberWord(resting.length))} finished or resting`;
      restSection.appendChild(el('h2', null, restTitle));
      restSection.appendChild(buildProjects(resting, 'resting', waiting.length, now));
      fragment.appendChild(restSection);
    }

    contentEl.replaceChildren(fragment);
    if (showOffice) {
      measureOffice();
      paintOffice();
    }
    cleanupDetachedFlows();
    for (const flow of observedFlows) layoutFlow(flow);

    if (focusedId && records.has(focusedId)) {
      const focusRec = records.get(focusedId);
      const target = focusRec.node.contains(activeEl) && !activeEl.hidden ? activeEl : focusRec.node;
      if (focusRec.node.isConnected && document.activeElement !== target) {
        target.focus({ preventScroll: true });
      }
    }

    for (const scene of scenes) {
      if (scene.box.isConnected) sizeScene(scene, scene.box.getBoundingClientRect());
    }
    paintAll(mqReduced.matches ? 2 : null, mqReduced.matches ? 0 : null);

    if (animate && before.size > 0) {
      for (const s of sessions) {
        const prev = before.get(s.id);
        const rec = records.get(s.id);
        if (!prev || !rec || !rec.node.isConnected) continue;

        const startedWaiting = prev.state !== 'waiting' && s.state === 'waiting';
        const justFinished = prev.state !== 'done' && s.state === 'done';
        const changedType = prev.type !== rec.type;
        const changedState = prev.state !== s.state;
        const changedStep = !changedType && prev.step !== s.step;
        const planAdvanced = rec.type !== 'resting' && s.plan && prev.done < s.plan.done;

        if ((changedType || changedState) && rec.refs.scene && typeof rec.refs.scene.animate === 'function') {
          rec.refs.scene.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: mqReduced.matches ? 150 : 200,
            easing: EASE_OUT,
          });
        }

        if (mqReduced.matches) {
          if (startedWaiting && rec.type === 'lead' && rec.refs.bg && typeof rec.refs.bg.animate === 'function') {
            rec.refs.bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
          }
          continue;
        }

        const after = rec.node.getBoundingClientRect();
        const dx = prev.rect.left - after.left;
        const dy = prev.rect.top - after.top;
        const moved = Math.abs(dx) > 1 || Math.abs(dy) > 1;

        if (moved && typeof rec.node.animate === 'function') {
          rec.node.classList.add('in-flight');
          const keyframes = changedType
            ? [
                { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
                { transform: 'translate(0, 0)', opacity: 1 },
              ]
            : [
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: 'translate(0, 0)' },
              ];
          const flight = rec.node.animate(keyframes, { duration: 300, easing: EASE_OUT });
          const cleanupFlight = () => rec.node.classList.remove('in-flight');
          flight.addEventListener('finish', cleanupFlight);
          flight.addEventListener('cancel', cleanupFlight);
        }

        if (startedWaiting && rec.type === 'lead' && rec.refs.bg && typeof rec.refs.bg.animate === 'function') {
          rec.refs.bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE_OUT });
        }

        if (justFinished) {
          if (rec.doneTimer !== null) clearTimeout(rec.doneTimer);
          rec.doneTimer = setTimeout(() => {
            rec.doneTimer = null;
            startGestureNow(s.id, GESTURE_MS);
          }, 300);
        }

        if (changedStep) animateStepChange(rec, prev.step);
        if (planAdvanced) animateNewSegment(rec.node, prev.done, s.plan.done);
      }
    }
  }

  /* =========================================================
     Live polling
     ========================================================= */
  async function poll() {
    clearTimeout(pollTimer);
    pollTimer = null;
    const seq = ++requestSeq;

    try {
      const r = await fetch('api/sessions', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const d = await r.json();
      if (seq !== requestSeq) return;

      clockOffset = d.now - Date.now();
      lastOk = Date.now();
      const wasOffline = offline;
      offline = false;
      document.body.classList.remove('offline');

      hooksEnabled = Boolean(d.hooks);
      noticeEl.className = 'notice note';
      retryBtn.hidden = true;
      if (!hooksEnabled) {
        setText(
          noticeTextEl,
          'Basic mode: the panel cannot tell when a chat waits for you. Finish the installation to connect your AIs.'
        );
      }
      const noChats = !Array.isArray(d.sessions) || d.sessions.length === 0;
      noticeEl.hidden = hooksEnabled || noChats; // without chats, the start screen says what to do
      const tools = Array.isArray(d.tools) ? d.tools : [];
      setText(emptyTitle, hooksEnabled ? 'No chats yet' : 'Connect your first AI');
      setText(
        emptyText,
        hooksEnabled
          ? `Start a chat in ${tools.join(' or ') || 'your AI'} and its character shows up here.`
          : 'One is enough: Claude Code, Codex or Antigravity. In the folder of the panel, run: node bin/panel.js install'
      );

      Boss.update(d.boss || null);

      const officeLooks = Array.isArray(d.office) ? d.office.map(normalizeLook) : [];
      const officeKey = officeLooks.map(lookKeyOf).join('|');
      if (officeKey !== lastOfficeKey) {
        lastOfficeKey = officeKey;
        currentOfficeLooks = officeLooks;
        if (office) {
          office.looks = currentOfficeLooks;
          if (office.canvas.isConnected) {
            measureOffice();
            paintOffice();
          }
        }
      }

      currentSessions = normalizeSessions(d.sessions);
      currentUsage = Array.isArray(d.usage) ? d.usage.filter(Boolean) : [];

      const usageSig = usageSignature(currentUsage);
      if (usageSig !== lastUsageSig) {
        lastUsageSig = usageSig;
        renderUsage(currentUsage, realNow());
      } else {
        usageRefs.forEach((ref, i) => {
          const prov = currentUsage[i];
          ref.prov = prov;
          if (prov && Array.isArray(prov.windows)) {
            ref.windows.forEach((item, j) => {
              if (prov.windows[j]) item.w = prov.windows[j];
            });
          }
        });
        updateUsageTimes(realNow());
      }

      const sessionsSig = sessionsSignature(currentSessions, hooksEnabled);
      if (sessionsSig !== lastSessionsSig) {
        lastSessionsSig = sessionsSig;
        render(currentSessions, hooksEnabled, { animate: loaded });
      } else {
        for (const s of currentSessions) {
          const rec = records.get(s.id);
          if (rec) rec.data = s;
        }
        updateTimes();
      }

      const waitingCount = currentSessions.filter((s) => s.state === 'waiting').length;
      document.title = (waitingCount ? `(${waitingCount}) ` : '') + 'Session Panel';
      setText(srSummaryEl, srSummaryText(currentSessions));

      loaded = true;
      if (wasOffline) syncAnimation();
    } catch {
      if (seq !== requestSeq) return;
      offline = true;
      document.body.classList.add('offline');
      noticeEl.className = 'notice outage';
      updateOutageNotice();
      retryBtn.hidden = false;
      noticeEl.hidden = false;
      if (!lastOk) {
        const h1 = contentEl.querySelector('h1');
        if (h1) setText(h1, 'Panel offline');
        setText(srSummaryEl, 'Panel offline');
      }
      syncAnimation();
    }

    if (!document.hidden) {
      pollTimer = setTimeout(poll, POLL_MS);
    }
  }

  function subscribeMedia(mq, fn) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', fn);
    else if (typeof mq.addListener === 'function') mq.addListener(fn);
  }

  function init() {
    Boss.init({
      button: bossBtn,
      onSeen: poll,
    });
    retryBtn.addEventListener('click', poll);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearTimeout(pollTimer);
        pollTimer = null;
        syncAnimation();
      } else {
        syncAnimation();
        poll();
      }
    });

    subscribeMedia(mqReduced, syncAnimation);
    subscribeMedia(mqDark, () => {
      paintOffice();
      for (const scene of scenes) {
        if (scene.canvas.isConnected) paintScene(scene, mqReduced.matches ? 0 : null);
      }
    });

    syncAnimation();
    timeTimer = setInterval(updateTimes, 1000);
    poll();
  }

  init();
})();
