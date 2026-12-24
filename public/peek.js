'use strict';

// Character that occasionally peeks from the bottom-right corner of a working card.
(() => {
  const TURN_MS = 15000;
  const WAVE_MS = 3600;
  const FRAME_MS = 180;
  const DROP_MS = 350;
  const WIDTH = 56;
  const HEIGHT = 44;
  const MARGIN = 4;
  const FALLBACK_LOOK = Object.freeze({ character: 'robot', kind: 'base', room: 'plain' });

  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const peekEl = document.createElement('div');
  peekEl.className = 'card-peek';
  peekEl.setAttribute('aria-hidden', 'true');
  peekEl.hidden = true;

  const canvasEl = document.createElement('canvas');
  canvasEl.width = 40;
  canvasEl.height = 40;
  peekEl.appendChild(canvasEl);

  const ctx = canvasEl.getContext('2d');

  let turnTimer = null;
  let frameTimer = null;
  let dropTimer = null;
  let frame = 0;
  let skipsLeft = Math.floor(Math.random() * 3);
  let currentCard = null;
  let currentBox = null;
  let lastCard = null;
  let cachedLookJson = '';
  let cachedLook = FALLBACK_LOOK;

  function readCardLook(card) {
    const raw = card ? card.dataset.look || '' : '';
    if (raw === cachedLookJson) return cachedLook;
    cachedLookJson = raw;
    if (!raw) {
      cachedLook = FALLBACK_LOOK;
      return cachedLook;
    }
    try {
      const parsed = JSON.parse(raw);
      cachedLook = parsed && typeof parsed === 'object' && parsed.character ? parsed : FALLBACK_LOOK;
    } catch {
      cachedLook = FALLBACK_LOOK;
    }
    return cachedLook;
  }

  function paint() {
    if (!ctx || !currentCard) return;
    if (typeof Characters === 'undefined' || !Characters || typeof Characters.paint !== 'function') {
      return;
    }
    Characters.paint(ctx, readCardLook(currentCard), 'done', frame, true);
  }

  function isHidden(el) {
    if (!el || el.hidden) return true;
    const cs = getComputedStyle(el);
    return cs.display === 'none' || cs.visibility === 'hidden';
  }

  function cornerFree(box) {
    if (!box || !box.isConnected) return false;
    const boxRect = box.getBoundingClientRect();
    if (boxRect.width < WIDTH + MARGIN || boxRect.height < HEIGHT + MARGIN) return false;

    const x2 = boxRect.right;
    const x1 = x2 - WIDTH - MARGIN;
    const y2 = boxRect.bottom;
    const y1 = y2 - HEIGHT - MARGIN;
    const overlaps = (r) =>
      r.width > 0 && r.height > 0 && r.right > x1 && r.left < x2 && r.bottom > y1 && r.top < y2;

    const controls = box.querySelectorAll('.progress-seg, button, a');
    for (const el of controls) {
      if (el === peekEl || peekEl.contains(el) || isHidden(el)) continue;
      if (overlaps(el.getBoundingClientRect())) return false;
    }

    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      if (peekEl.contains(node)) continue;
      const parent = node.parentElement;
      if (parent && (parent.closest('[hidden]') || isHidden(parent))) continue;
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      for (const rect of rects) {
        if (overlaps(rect)) return false;
      }
    }
    return true;
  }

  function isOffline() {
    return document.body.classList.contains('offline');
  }

  function inViewport(box) {
    const r = box.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const vw = window.innerWidth || document.documentElement.clientWidth;
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.bottom <= vh && r.right > 0 && r.left < vw;
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function candidates() {
    const cards = document.querySelectorAll('article.card-working');
    const list = [];
    for (const card of cards) {
      const box = card.querySelector('.card-text');
      if (box && inViewport(box)) list.push({ card, box });
    }
    shuffle(list);
    if (lastCard && list.length > 1) {
      const idx = list.findIndex((item) => item.card === lastCard);
      if (idx !== -1) list.push(list.splice(idx, 1)[0]);
    }
    return list;
  }

  function hide() {
    clearTimeout(dropTimer);
    clearInterval(frameTimer);
    dropTimer = null;
    frameTimer = null;
    peekEl.classList.remove('card-peek-up');
    peekEl.hidden = true;
    if (peekEl.parentNode) peekEl.remove();
    currentCard = null;
    currentBox = null;
  }

  function step() {
    if (
      isOffline() ||
      !currentCard ||
      !currentBox ||
      !currentCard.isConnected ||
      !currentCard.classList.contains('card-working') ||
      !cornerFree(currentBox)
    ) {
      hide();
      return;
    }
    frame += 1;
    paint();
  }

  function peek() {
    const chosen = candidates().find((item) => cornerFree(item.box));
    if (!chosen) return false;

    currentCard = chosen.card;
    currentBox = chosen.box;
    lastCard = chosen.card;
    frame = 0;
    paint();

    currentBox.appendChild(peekEl);
    peekEl.hidden = false;
    void peekEl.offsetWidth;
    peekEl.classList.add('card-peek-up');

    frameTimer = setInterval(step, FRAME_MS);
    dropTimer = setTimeout(() => {
      peekEl.classList.remove('card-peek-up');
      dropTimer = setTimeout(hide, DROP_MS);
    }, WAVE_MS);
    return true;
  }

  function turn() {
    if (document.hidden || mqReduced.matches) return;
    if (document.querySelector('dialog[open]') || isOffline()) return;
    if (currentCard) return;
    if (skipsLeft > 0) {
      skipsLeft -= 1;
      return;
    }
    if (peek()) skipsLeft = Math.floor(Math.random() * 3);
  }

  function sync() {
    clearInterval(turnTimer);
    turnTimer = null;
    hide();
    if (document.hidden || mqReduced.matches) return;
    skipsLeft = Math.floor(Math.random() * 3);
    turnTimer = setInterval(turn, TURN_MS);
  }

  document.addEventListener('visibilitychange', sync);
  mqReduced.addEventListener('change', sync);
  sync();
})();
