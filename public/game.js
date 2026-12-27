'use strict';
// The hidden game: five taps on the BOSS in its chat. With chats at work, you hand out what they ask for; with nobody
// working, you find the BOSS. The best score stays in this browser.
const Game = (() => {
  const ERRANDS_KEY = 'game-errands', HIDING_KEY = 'game-spot';
  const SPRITE = 40, MAX_LIVES = 3, MAX_QUEUE = 2, MAX_WALK_MS = 450, SHAKE_MS = 560;
  const ITEMS = [
    { id: 'coffee', name: 'Coffee', hotkey: '1' },
    { id: 'plan', name: 'Plan', hotkey: '2' },
    { id: 'idea', name: 'Idea', hotkey: '3' },
  ];
  const SPOTS = [
    { id: 'plant', label: 'Spot 1, plant', up: 9 }, { id: 'cabinet', label: 'Spot 2, cabinet', up: 8 },
    { id: 'box', label: 'Spot 3, box' }, { id: 'curtain', label: 'Spot 4, curtain' },
    { id: 'desk', label: 'Spot 5, desk', shift: 6 }, { id: 'coffeemaker', label: 'Spot 6, coffee machine', shift: 7 },
  ];
  const ERRANDS_LINES = [
    'Good shift. Nobody ran out of coffee.',
    'Good pace. You earned a break.',
    'Everybody got what they needed. Back to work whenever you like.',
  ];
  const HIDING_LINES = [
    'You caught me several times. Good eye.',
    'I will have to find better hiding places.',
    'Thanks for letting the others sleep.',
  ];

  const PAL = {
    light: {
      wall: '#dde3df', stripe: '#d4dcd7', panel: '#ced6d1', skirting: '#8f9995', floorLine: '#7d8783', floorColor: '#c6b69f',
      plank: '#b8a68e', shade: '#a89780', edge: '#384448', wood: '#9a846e', woodL: '#b09a84', woodS: '#6e533b',
      monitor: '#4c585e', screen: '#2b3438', glare: '#374247', pot: '#ad6c52', potS: '#945840', leaf: '#6a9972',
      leafS: '#537d5b', metal: '#7b8b91', metalL: '#9aa8ad', metalS: '#566469', box: '#c49a6c', boxS: '#a87f52',
      boxL: '#d9b88f', curtain: '#6e8e94', curtainS: '#57747a', curtainL: '#81a1a7', sky: '#b7d4e6', frame: '#eef2f0',
      machine: '#606d73', machineL: '#a8b4b8', machineS: '#3c464a', brew: '#593d2b', cup: '#e8e4dc', steam: '#eef3f5',
      bubble: '#ffffff', bubbleEdge: '#384448', barBack: '#d4dcd7', barOk: '#5a9c67', barMid: '#d99a26',
      barLow: '#c9493e', heart: '#d94b43', heartL: '#ff9b95', heartEmpty: '#b8c0bd', good: '#5a9c67', bad: '#c9493e', paper: '#f7f5ee',
    },
    dark: {
      wall: '#2c3236', stripe: '#272d30', panel: '#262c2f', skirting: '#1f2528', floorLine: '#1a2022', floorColor: '#38322c',
      plank: '#2f2a25', shade: '#28231e', edge: '#151b1e', wood: '#4d433a', woodL: '#5c5045', woodS: '#3b2d23',
      monitor: '#30383c', screen: '#181e21', glare: '#20272b', pot: '#664234', potS: '#523428', leaf: '#3c5c43',
      leafS: '#2e4a34', metal: '#455054', metalL: '#5b686e', metalS: '#2c3438', box: '#6e553b', boxS: '#54402c',
      boxL: '#876a4a', curtain: '#3c5258', curtainS: '#2e4045', curtainL: '#4a646b', sky: '#24304a', frame: '#4c443c',
      machine: '#3d474c', machineL: '#687378', machineS: '#232a2e', brew: '#382519', cup: '#b8b4ac', steam: '#8f999e',
      bubble: '#23282b', bubbleEdge: '#8b969c', barBack: '#3a4246', barOk: '#65ad72', barMid: '#d99a26',
      barLow: '#e0665b', heart: '#f1897b', heartL: '#ffc2ba', heartEmpty: '#485054', good: '#65ad72', bad: '#e0665b', paper: '#c9c4b8',
    },
  };

  // The same places with the colors of the paper style. What was only texture has the color of its wall or its floor.
  const SHEET = { wall: '#ffffff', stripe: '#ffffff', panel: '#ffffff', skirting: '#ffffff', floorLine: '#2b2a28', floorColor: '#ffffff', plank: '#ffffff', shade: '#e6e3dd', edge: '#2b2a28', wood: '#ecd3b4', woodL: '#f4e3cc', woodS: '#ecd3b4',
    monitor: '#dbe7f6', screen: '#ffffff', glare: '#2b5fa6', pot: '#f8c99a', potS: '#f8c99a', leaf: '#b9dcb4', leafS: '#9fcd9a', metal: '#dbe7f6', metalL: '#eef5fd', metalS: '#8b8780', box: '#ecd3b4', boxS: '#dcbd97', boxL: '#f4e3cc',
    curtain: '#a9c8f5', curtainS: '#8fb4ea', curtainL: '#c3d9f8', sky: '#dbe7f6', frame: '#ffffff', machine: '#f2a196', machineL: '#f7bdb5', machineS: '#ffffff', brew: '#8a5a3c', cup: '#ffffff', steam: '#f7f6f4', bubble: '#ffffff', bubbleEdge: '#2b2a28',
    barBack: '#e6e3dd', barOk: '#58b877', barMid: '#f2c14e', barLow: '#d9604c', heart: '#e0705c', heartL: '#f7bdb5', heartEmpty: '#ffffff', good: '#58b877', bad: '#d9604c', paper: '#ffffff' };
  const SHEET_DARK = { ...SHEET, wall: '#1f1e1d', stripe: '#1f1e1d', panel: '#1f1e1d', skirting: '#1f1e1d', floorLine: '#d9d6cf', floorColor: '#1f1e1d', plank: '#1f1e1d', shade: '#161514', edge: '#d9d6cf', wood: '#4d3d2b', woodL: '#5e4b36', woodS: '#4d3d2b', monitor: '#2b3a4f', screen: '#1f1e1d', glare: '#93b8ec',
    pot: '#6b4a2b', potS: '#6b4a2b', leaf: '#38553a', leafS: '#2c452e', metal: '#2b3a4f', metalL: '#3a4d68', box: '#4d3d2b', boxS: '#3d3022', boxL: '#5e4b36', curtain: '#31496d', curtainS: '#28405f', curtainL: '#3d5a86', sky: '#2b3a4f', frame: '#1f1e1d', machine: '#6e3d36', machineL: '#85504a',
    bubble: '#292826', bubbleEdge: '#d9d6cf', barBack: '#45423e', heartEmpty: '#1f1e1d', steam: '#33312f' };

  const mqDark = window.matchMedia('(prefers-color-scheme: dark)');
  const mqStill = window.matchMedia('(prefers-reduced-motion: reduce)');

  let active = false, mode = 'errands', phase = 'start';
  let bossLook = null, crew = [], onExit = null;
  let score = 0, lives = MAX_LIVES, best = 0;
  let rafId = null, lastTs = 0, clockMs = 0, animFrame = 0, sizeObserver = null;

  let root = null, scoreEl = null, livesCanvas = null, soundBtn = null, soundCanvas = null, stageEl = null;
  let canvasEl = null, canvasCtx = null, namesEl = null, boardEl = null;
  let gridEl = null, layerEl = null, liveEl = null;
  let musicTimer = null, musicPending = false;

  const sceneCanvas = document.createElement('canvas');
  const sceneCtx = sceneCanvas.getContext('2d');
  sceneCtx.imageSmoothingEnabled = false;
  const spCanvas = document.createElement('canvas');
  spCanvas.width = SPRITE;
  spCanvas.height = SPRITE;
  const spCtx = spCanvas.getContext('2d', { willReadFrequently: true });
  spCtx.imageSmoothingEnabled = false;

  let wLog = 160, hLog = 120, physScale = 2;
  let colsB = 2, rowsB = 3, cellW = 72, cellH = 54;

  let orders = [], orderSeq = 0, queue = [], nextOrderMs = 450, streak = 0;
  let happyUntil = [], failUntil = [], floats = [], boss = null, shakeMs = 0;
  let pardon = { item: null, until: 0 };

  let peeks = [], marks = [], nextPeekMs = 350, lastSpot = -1, decoysInRow = 0, decoys = [];

  const saveBest = (v) => { try { window.localStorage.setItem(bestKey(), String(v)); } catch {} };
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const paper = () => Skin.paper(), fine = () => (paper() ? physScale : 1); // the pen needs all the pixels of the screen
  const drawLook = (look, state, frame, gesture) => { spCtx.clearRect(0, 0, SPRITE, SPRITE); Characters.paint(spCtx, look, state, frame, gesture); };
  const stamp = (ctx, x, y, h = SPRITE) => ctx.drawImage(spCanvas, 0, 0, SPRITE * fine(), h * fine(), x, y, SPRITE, h);
  const palette = () => (paper() ? (mqDark.matches ? SHEET_DARK : SHEET) : mqDark.matches ? PAL.dark : PAL.light);
  const outlines = new Map(); // the lines of each size of box
  function penBox(ctx, b, fill, x, y, w, h) {
    const key = `${w}x${h}`;
    if (!outlines.has(key)) outlines.set(key, new Path2D(Ink.hand(Ink.rect(0, 0, w - 1, h - 1), w * 31 + h, 0.6)));
    ctx.save(); ctx.translate(Math.round(x) + 0.5, Math.round(y) + 0.5);
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, w - 1, h - 1); }
    ctx.strokeStyle = b; ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.stroke(outlines.get(key));
    ctx.restore();
  }
  // Small signs drawn with the pen, in the box of their pixel version
  const SIGNS = {
    coffee: [['paper', 'M12 26L62 26L58 78L18 78Z'], ['beak', 'M14 34L60 34L58 46L16 46Z'], ['ln', 'M12 26L62 26L58 78L18 78ZM62 36C80 34 80 60 60 60'], ['thin', 'M28 16C24 10 32 8 28 2M44 16C40 10 48 8 44 2']],
    plan: [['wash', 'M8 24L74 24L74 68L8 68Z'], ['ln', 'M8 24L74 24L74 68L8 68Z'], ['pencil', 'M20 56L20 40L34 32L48 40L48 56M58 36L66 36M58 48L66 48']],
    idea: [['butter', 'M40 12C16 12 14 40 30 52L30 62L52 62L52 52C68 40 64 12 40 12Z'], ['ln', 'M40 12C16 12 14 40 30 52L30 62L52 62L52 52C68 40 64 12 40 12ZM32 72L50 72'], ['pencil', 'M34 34L41 42L48 34']],
  };
  const signs = new Map();
  function penSign(ctx, kind, x, y, size) {
    if (!signs.has(kind)) signs.set(kind, Ink.make([{ p: SIGNS[kind] }], 9));
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 82, size / 82);
    Ink.paint(ctx, signs.get(kind), { colors: Ink.colors(mqDark.matches), still: true });
    ctx.restore();
  }
  const px = (ctx, c, x, y, w = 1, h = 1) => { if (w > 0 && h > 0) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); } };
  const box = (ctx, b, r, x, y, w, h) => { if (paper()) { penBox(ctx, b, r, x, y, w, h); return; } px(ctx, b, x, y, w, h); if (w > 2 && h > 2 && r) px(ctx, r, x + 1, y + 1, w - 2, h - 2); };
  const bestKey = () => (mode === 'errands' ? ERRANDS_KEY : HIDING_KEY);
  const sound = () => (typeof Sound !== 'undefined' ? Sound : null);
  const clearMusicTimer = () => { if (musicTimer !== null) { clearTimeout(musicTimer); musicTimer = null; } };
  const updateTempo = () => { const s = sound(); if (s) s.tempo(Math.min(1.25, 1 + score * 0.01)); };

  function readBest() { try { const v = Number(window.localStorage.getItem(bestKey())); return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0; } catch { return 0; } }

  function bindFast(btn, fn) {
    let counted = false;
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      counted = true;
      fn();
    });
    btn.addEventListener('click', (e) => {
      const repeated = counted && e.detail !== 0;
      counted = false;
      if (!repeated) fn();
    });
  }

  const ICON_EDGE = '#1c282c';
  function paintIcon(ctx, kind, x, y) {
    if (paper()) { penSign(ctx, kind, x, y, 12); return; }
    const r = (c, ox, oy, w = 1, h = 1) => px(ctx, c, x + ox, y + oy, w, h);
    if (kind === 'coffee') {
      r('#7f969c', 3, 0, 1, 2); r('#7f969c', 6, 0); r('#7f969c', 7, 1);
      r(ICON_EDGE, 1, 3, 8, 8); r(ICON_EDGE, 9, 5, 2, 4); r('#f2ede4', 2, 4, 6, 6); r('#f2ede4', 9, 6, 1, 2);
      r('#5c3a24', 2, 4, 6, 2); r('#b88b5a', 3, 7, 4, 1);
    } else if (kind === 'plan') {
      r(ICON_EDGE, 1, 3, 10, 6); r(ICON_EDGE, 2, 2, 8, 8); r('#3b73b5', 2, 4, 8, 4); r('#6ea3de', 2, 4, 8, 1);
      r('#dbeafd', 8, 4, 2, 4); r('#3b73b5', 9, 5, 1, 2); r('#e2574c', 5, 3, 2, 6); r('#ffd23e', 5, 5, 2, 2);
    } else {
      r('#ffd23e', 5, 0, 2, 1); r('#ffd23e', 1, 4, 1, 2); r('#ffd23e', 10, 4, 1, 2);
      r(ICON_EDGE, 3, 2, 6, 1); r(ICON_EDGE, 2, 3, 8, 4); r(ICON_EDGE, 3, 7, 6, 2); r(ICON_EDGE, 4, 9, 4, 3);
      r('#ffd23e', 4, 3, 4, 4); r('#ffd23e', 3, 4, 6, 2); r('#ffd23e', 4, 7, 4, 1);
      r('#fff7cf', 4, 4, 2, 2); r('#7f8b90', 5, 9, 2, 2);
    }
  }

  function iconCanvas(kind) {
    const c = document.createElement('canvas');
    c.width = 12; c.height = 12;
    c.setAttribute('aria-hidden', 'true');
    const ctx = c.getContext('2d');
    if (paper()) Ink.fit(ctx, 28, 28, 12);
    ctx.imageSmoothingEnabled = false;
    paintIcon(ctx, kind, 0, 0);
    return c;
  }

  function paintHeart(ctx, x, y, full, p) {
    if (paper()) {
      const d = new Path2D('M5 8.4C1 5.6 .4 3.6 .8 2.2C1.5 .2 4.2 .4 5 2.4C5.9 .3 8.7 .3 9.2 2.3C9.6 3.9 8.6 5.8 5 8.4Z');
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = full ? p.heart : p.heartEmpty; ctx.fill(d); ctx.strokeStyle = p.edge; ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke(d); ctx.restore();
      return;
    }
    const B = p.edge, R = full ? p.heart : p.heartEmpty;
    px(ctx, B, x + 1, y, 3, 1); px(ctx, B, x + 6, y, 3, 1); px(ctx, B, x, y + 1, 10, 3);
    px(ctx, B, x + 1, y + 4, 8, 2); px(ctx, B, x + 2, y + 6, 6, 1); px(ctx, B, x + 3, y + 7, 4, 1); px(ctx, B, x + 4, y + 8, 2, 1);
    px(ctx, R, x + 1, y + 1, 3, 3); px(ctx, R, x + 6, y + 1, 3, 3); px(ctx, R, x + 4, y + 2, 2, 3);
    px(ctx, R, x + 2, y + 4, 6, 2); px(ctx, R, x + 3, y + 6, 4, 1); px(ctx, R, x + 4, y + 7, 2, 1);
    if (full) px(ctx, p.heartL, x + 2, y + 2, 2, 1);
  }
  function paintLives() {
    if (!livesCanvas) return;
    const p = palette(), dpr = Math.min(3, window.devicePixelRatio || 1), scaleK = Math.max(2, Math.round(2 * dpr));
    livesCanvas.width = 34 * scaleK; livesCanvas.height = 9 * scaleK;
    livesCanvas.style.width = '68px'; livesCanvas.style.height = '18px';
    const ctx = livesCanvas.getContext('2d');
    ctx.clearRect(0, 0, livesCanvas.width, livesCanvas.height); ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.scale(scaleK, scaleK);
    for (let i = 0; i < MAX_LIVES; i++) paintHeart(ctx, i * 12, 0, i < lives, p);
    ctx.restore();
    livesCanvas.setAttribute('aria-label', `${lives} of ${MAX_LIVES} lives`);
  }
  const updateHud = () => { if (scoreEl) scoreEl.textContent = `Score: ${score}`; paintLives(); };
  function paintSoundIcon() {
    if (!soundCanvas || !soundBtn) return;
    const s = sound(), soundOn = !(s && s.muted());
    const ink = getComputedStyle(soundBtn).color || palette().edge;
    const dpr = Math.min(3, window.devicePixelRatio || 1), scaleK = Math.max(2, Math.round(2 * dpr));
    soundCanvas.width = 13 * scaleK; soundCanvas.height = 11 * scaleK;
    const ctx = soundCanvas.getContext('2d');
    ctx.clearRect(0, 0, soundCanvas.width, soundCanvas.height); ctx.imageSmoothingEnabled = false;
    ctx.save(); ctx.scale(scaleK, scaleK);
    if (paper()) {
      ctx.strokeStyle = ink; ctx.lineWidth = 0.9; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.stroke(new Path2D(`M1 3.8L3 3.7L5.8 1L6 10L3 7.4L1 7.3Z${soundOn ? 'M8 3.8C9 4.8 9 6.2 8 7.2M9.8 2C12 4 12 7 9.8 9' : 'M8.2 3.8L11.6 7.4M11.6 3.7L8.2 7.4'}`));
      ctx.restore();
      return;
    }
    px(ctx, ink, 1, 3, 2, 5); px(ctx, ink, 3, 2, 1, 7); px(ctx, ink, 4, 1, 1, 9); px(ctx, ink, 5, 0, 1, 11);
    if (soundOn) {
      px(ctx, ink, 7, 3); px(ctx, ink, 8, 4, 1, 3); px(ctx, ink, 7, 7);
      px(ctx, ink, 9, 1); px(ctx, ink, 10, 2); px(ctx, ink, 11, 3, 1, 5); px(ctx, ink, 10, 8); px(ctx, ink, 9, 9);
    } else {
      for (let k = 0; k < 5; k++) { px(ctx, ink, 7 + k, 3 + k); px(ctx, ink, 11 - k, 3 + k); }
    }
    ctx.restore();
  }
  function updateSoundBtn() {
    if (!soundBtn) return;
    const s = sound(), soundOn = !(s && s.muted());
    soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundBtn.title = soundOn ? 'Mute sound' : 'Turn sound on';
    paintSoundIcon();
  }
  function toggleSound() {
    const s = sound(); if (!s) return;
    const setMuted = !s.muted();
    if (!setMuted) s.wake();
    s.setMuted(setMuted);
    updateSoundBtn();
  }
  function loseLife() {
    lives -= 1; updateHud();
    livesCanvas.classList.remove('game-hit');
    void livesCanvas.offsetWidth;
    livesCanvas.classList.add('game-hit');
  }
  const copyScene = () => {
    if (!canvasCtx || !canvasEl) return;
    canvasCtx.imageSmoothingEnabled = false;
    canvasCtx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    canvasCtx.drawImage(sceneCanvas, 0, 0, canvasEl.width, canvasEl.height);
  };

  function drawRoom(ctx, x, y, w, h, floorY, p, withPanel, withPlanks) {
    px(ctx, p.wall, x, y, w, floorY - y);
    for (let rx = x + 8; rx < x + w; rx += 16) px(ctx, p.stripe, rx, y, 2, floorY - y);
    if (withPanel) px(ctx, p.panel, x, floorY - 9, w, 6);
    px(ctx, p.skirting, x, floorY - (withPanel ? 3 : 2), w, withPanel ? 3 : 2);
    px(ctx, p.floorLine, x, floorY, w, 1);
    px(ctx, p.floorColor, x, floorY + 1, w, y + h - floorY - 1);
    if (withPlanks) {
      for (let ty = floorY + 8, f = 0; ty < y + h; ty += 8, f++) {
        px(ctx, p.plank, x, ty, w, 1);
        for (let tx = x + (f % 2 ? 12 : 24); tx < x + w; tx += 24) px(ctx, p.plank, tx, ty - 7, 1, 7);
      }
    }
  }

  const deskX = (i) => Math.round(((i + 0.5) * wLog) / crew.length);
  const deskY = () => Math.round(hLog * 0.48);

  function startErrands() {
    const n = crew.length, hx = Math.round(wLog / 2), hy = hLog - 4;
    orders = []; orderSeq = 0; queue = []; nextOrderMs = 450; streak = 0;
    happyUntil = new Array(n).fill(0); failUntil = new Array(n).fill(0);
    floats = []; shakeMs = 0; pardon = { item: null, until: 0 };
    boss = { x: hx, y: hy, fromX: hx, fromY: hy, toX: hx, toY: hy, t: 0, dur: 0, state: 'still', orderId: null, item: null, dir: 1 };
  }

  function askItem(item) {
    if (!boss) return;
    const s = sound();
    const wanted = orders.filter((p) => p.item === item && !p.onWay).length;
    if (wanted > queue.filter((c) => c === item).length) {
      pardon = { item, until: clockMs + 300 };
      if (s) s.effect('choose');
      sendItem(item);
      return;
    }
    if (pardon.item === item && clockMs < pardon.until) return;
    streak = 0; shakeMs = SHAKE_MS; loseLife();
    if (lives <= 0) finish();
    else if (s) s.effect('error');
  }

  function sendItem(item) {
    if (boss.state === 'going' || boss.state === 'giving') { if (queue.length < MAX_QUEUE) queue.push(item); return; }
    let target = null;
    for (const p of orders) if (p.item === item && !p.onWay && (!target || p.created < target.created)) target = p;
    if (!target) return;
    target.onWay = true;
    const dx = deskX(target.who), dy = Math.min(hLog - 3, deskY() + 54);
    Object.assign(boss, { fromX: boss.x, fromY: boss.y, toX: dx, toY: dy, dir: dx < boss.x ? -1 : 1, item, orderId: target.id, t: 0 });
    if (mqStill.matches) {
      boss.x = dx; boss.y = dy; deliver(target.id); boss.state = 'giving'; boss.dur = 160;
    } else {
      boss.dur = Math.min(MAX_WALK_MS, Math.max(190, Math.round(Math.hypot(dx - boss.x, dy - boss.y) * 3.1)));
      boss.state = 'going';
    }
  }
  function deliver(id) {
    const idx = orders.findIndex((p) => p.id === id);
    if (idx === -1) return;
    const order = orders.splice(idx, 1)[0];
    score += 1; streak += 1; happyUntil[order.who] = clockMs + 900;
    updateTempo();
    const s = sound(); if (s) s.effect(streak >= 5 ? 'streak' : 'hit');
    if (!mqStill.matches) floats.push({ x: deskX(order.who), y: deskY() - 26, t: 0, dur: 650, hot: streak >= 5 });
    if (!orders.length) nextOrderMs = Math.min(nextOrderMs, 400);
    updateHud();
  }
  function goHome() {
    const hx = Math.round(wLog / 2), hy = hLog - 4;
    if (mqStill.matches) { Object.assign(boss, { x: hx, y: hy, state: 'still', item: null }); return; }
    Object.assign(boss, { fromX: boss.x, fromY: boss.y, toX: hx, toY: hy, dir: hx < boss.x ? -1 : 1, t: 0, item: null, state: 'back',
      dur: Math.min(320, Math.max(160, Math.round(Math.hypot(hx - boss.x, hy - boss.y) * 2.6))) });
  }

  function newOrder() {
    const n = crew.length, alone = n === 1;
    const maxActive = alone ? 2 : Math.min(n, 2 + Math.floor(score / 10));
    if (orders.length >= maxActive) return;
    let who = -1, slot = 0;
    if (alone) {
      who = 0;
      const o0 = orders.some((p) => p.slot === 0), o1 = orders.some((p) => p.slot === 1);
      if (o0 && o1) return;
      slot = !o0 ? 0 : 1;
    } else {
      const free = [];
      for (let i = 0; i < n; i++) if (!orders.some((p) => p.who === i)) free.push(i);
      if (!free.length) return;
      who = free[Math.floor(Math.random() * free.length)];
    }
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)].id;
    const maxPat = alone ? Math.max(3000, 6200 - score * 95) : Math.max(3800, 7500 - score * 105);
    orders.push({ id: ++orderSeq, who, slot, item, patience: maxPat, maxPatience: maxPat, created: clockMs, onWay: false });
  }

  function stepErrands(dt) {
    const alone = crew.length === 1;
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dt);
    for (let i = orders.length - 1; i >= 0; i--) {
      const p = orders[i];
      if (p.onWay) continue;
      p.patience -= dt;
      if (p.patience <= 0) {
        orders.splice(i, 1); streak = 0; loseLife();
        failUntil[p.who] = clockMs + 420;
        pardon = { item: p.item, until: clockMs + 500 };
        if (lives <= 0) { finish(); return; }
        const s = sound(); if (s) s.effect('expired');
      }
    }
    nextOrderMs -= dt;
    const limit = alone ? 2 : Math.min(crew.length, 2 + Math.floor(score / 10));
    if (nextOrderMs <= 0) {
      if (orders.length < limit) {
        newOrder();
        nextOrderMs = alone ? Math.max(850, 1700 - score * 35) : Math.max(1050, 2300 - score * 45);
      } else nextOrderMs = 280;
    }
    if (boss && boss.state !== 'still') {
      boss.t += dt;
      const u = boss.dur > 0 ? Math.min(1, boss.t / boss.dur) : 1;
      if (boss.state === 'going') {
        boss.x = boss.fromX + (boss.toX - boss.fromX) * u;
        boss.y = boss.fromY + (boss.toY - boss.fromY) * u;
        if (u >= 1) {
          deliver(boss.orderId);
          boss.orderId = null; boss.state = 'giving'; boss.t = 0; boss.dur = 130;
        }
      } else if (boss.state === 'giving') {
        if (u >= 1) {
          boss.state = 'still'; boss.item = null;
          if (queue.length > 0) sendItem(queue.shift());
          if (boss.state === 'still') goHome();
        }
      } else if (boss.state === 'back') {
        boss.x = boss.fromX + (boss.toX - boss.fromX) * u;
        boss.y = boss.fromY + (boss.toY - boss.fromY) * u;
        if (u >= 1) boss.state = 'still';
      }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].t += dt;
      if (floats[i].t >= floats[i].dur) floats.splice(i, 1);
    }
  }

  function paintBubble(ctx, x, y, order, p) {
    const bw = 18, bh = 20;
    const bx = Math.max(1, Math.min(wLog - bw - 1, Math.round(x)));
    const by = Math.max(1, Math.round(y));
    box(ctx, p.bubbleEdge, p.bubble, bx, by, bw, bh);
    px(ctx, p.bubbleEdge, bx + 8, by + bh, 3, 2);
    px(ctx, p.bubble, bx + 9, by + bh - 1, 1, 2);
    paintIcon(ctx, order.item, bx + 3, by + 2);
    const pct = Math.max(0, Math.min(1, order.patience / order.maxPatience)), iw = bw - 4;
    px(ctx, p.barBack, bx + 2, by + bh - 4, iw, 2);
    const col = pct > 0.5 ? p.barOk : pct > 0.25 ? p.barMid : p.barLow;
    px(ctx, col, bx + 2, by + bh - 4, Math.max(1, Math.round(iw * pct)), 2);
  }

  function paintErrands() {
    const ctx = sceneCtx, p = palette();
    drawRoom(ctx, 0, 0, wLog, hLog, Math.round(hLog * 0.52), p, true, true);
    const vx = Math.round(wLog * 0.5) - 18;
    box(ctx, p.edge, p.frame, vx, 5, 36, 18);
    px(ctx, p.sky, vx + 2, 7, 32, 14);
    px(ctx, p.frame, vx + 17, 7, 2, 14); px(ctx, p.frame, vx + 2, 13, 32, 2);

    const n = crew.length, deskW = Math.min(34, Math.max(26, Math.floor(wLog / n - 6))), dY = deskY();
    for (let i = 0; i < n; i++) {
      const cx = deskX(i), happy = clockMs < happyUntil[i], failed = clockMs < failUntil[i];
      drawLook(crew[i].look, happy ? 'done' : 'working', animFrame + i * 2, happy);
      stamp(ctx, cx - 20, dY - 26, 30);
      const dx = cx - Math.floor(deskW / 2);
      px(ctx, p.shade, dx + 1, dY + 12, deskW - 2, 2);
      px(ctx, p.edge, dx + 2, dY + 4, 2, 9); px(ctx, p.edge, dx + deskW - 4, dY + 4, 2, 9);
      box(ctx, p.edge, failed ? p.bad : p.wood, dx, dY, deskW, 5);
      px(ctx, failed ? p.bad : p.woodL, dx + 1, dY + 1, deskW - 2, 1);
      px(ctx, p.woodS, dx + 3, dY + 5, deskW - 6, 4);
      px(ctx, p.paper, dx + 3, dY - 2, 5, 2);
      px(ctx, p.edge, dx + deskW - 7, dY - 3, 4, 3); px(ctx, p.cup, dx + deskW - 6, dY - 2, 2, 2);
    }

    for (const order of orders) {
      const cx = deskX(order.who);
      const gx = n === 1 ? (order.slot === 0 ? cx - 24 : cx + 6) : cx - 9;
      paintBubble(ctx, gx, Math.max(2, dY - 46), order, p);
    }

    if (boss) {
      const shakeX = shakeMs > 0 && !mqStill.matches ? (Math.floor(shakeMs / 60) % 2 === 0 ? -2 : 2) : 0;
      const walks = boss.state === 'going' || boss.state === 'back';
      const bob = walks && !mqStill.matches ? (animFrame % 2) : 0;
      const jx = Math.round(boss.x) + shakeX, jy = Math.round(boss.y);
      px(ctx, p.shade, jx - 7, jy - 1, 14, 2);
      drawLook(bossLook, 'done', animFrame, true);
      ctx.save();
      if (boss.dir === -1) { ctx.translate(jx + 20, jy - 34 - bob); ctx.scale(-1, 1); stamp(ctx, 0, 0); }
      else stamp(ctx, jx - 20, jy - 34 - bob);
      ctx.restore();
      if (boss.item) paintIcon(ctx, boss.item, boss.dir === -1 ? jx - 22 : jx + 10, jy - 25 - bob);
      if (shakeMs > 0) {
        for (let k = 0; k < 7; k++) { px(ctx, p.bad, jx - 5 + k, jy - 43 + k, 3, 2); px(ctx, p.bad, jx + 1 - k, jy - 43 + k, 3, 2); }
        px(ctx, p.bad, 0, 0, wLog, 3); px(ctx, p.bad, 0, hLog - 3, wLog, 3); px(ctx, p.bad, 0, 0, 3, hLog); px(ctx, p.bad, wLog - 3, 0, 3, hLog);
      }
    }

    for (const fl of floats) {
      const fy = Math.round(fl.y - (fl.t / fl.dur) * 10);
      px(ctx, p.good, fl.x - 1, fy, 1, 5); px(ctx, p.good, fl.x - 3, fy + 2, 5, 1); px(ctx, p.good, fl.x + 3, fy, 1, 5);
      if (fl.hot) px(ctx, p.barMid, fl.x + 6, fy, 2, 2);
    }
    copyScene();
  }

  function startHiding() {
    decoys = Object.keys(Gear.COLORS).map((color, i) => ({ character: bossLook.character, kind: 'project', color, hat: Gear.HATS[i % Gear.HATS.length], tool: Gear.TOOLS[i % Gear.TOOLS.length], room: 'plain' }));
    peeks = new Array(6).fill(null); marks = new Array(6).fill(null);
    nextPeekMs = 380; lastSpot = -1; decoysInRow = 0;
  }

  function freeSpot(avoid) {
    const free = [];
    for (let i = 0; i < 6; i++) if (!peeks[i] && i !== avoid) free.push(i);
    if (!free.length) for (let i = 0; i < 6; i++) if (!peeks[i]) free.push(i);
    return free.length ? free[Math.floor(Math.random() * free.length)] : -1;
  }

  function newPeek() {
    const count = peeks.filter(Boolean).length;
    if (count >= 2) return;
    const bossOut = peeks.some((a) => a && a.isBoss);
    const dur = Math.max(650, 1500 - score * 30);
    const two = count === 0 && !bossOut && score >= 3 && Math.random() < Math.min(0.45, 0.22 + score * 0.015);
    if (two) {
      const h1 = freeSpot(lastSpot);
      if (h1 === -1) return;
      peeks[h1] = { isBoss: true, look: bossLook, t: 0, dur };
      lastSpot = h1; decoysInRow = 0;
      const h2 = freeSpot(h1);
      if (h2 !== -1) peeks[h2] = { isBoss: false, look: decoys[Math.floor(Math.random() * decoys.length)], t: 0, dur: Math.min(1800, dur + 220) };
      const s = sound(); if (s) s.effect('peek');
      return;
    }
    const h = freeSpot(lastSpot);
    if (h === -1) return;
    const decoyTurn = !bossOut && decoysInRow < 2 && Math.random() < 0.28;
    if (decoyTurn || bossOut) {
      peeks[h] = { isBoss: false, look: decoys[Math.floor(Math.random() * decoys.length)], t: 0, dur: Math.min(1800, dur + 180) };
      decoysInRow += 1;
    } else {
      peeks[h] = { isBoss: true, look: bossLook, t: 0, dur };
      decoysInRow = 0;
    }
    lastSpot = h;
    const s = sound(); if (s) s.effect('peek');
  }

  function tapSpot(idx) {
    if (phase !== 'playing' || mode !== 'hiding' || !peeks[idx]) return;
    const a = peeks[idx], s = sound();
    peeks[idx] = null;
    if (a.isBoss) { score += 1; marks[idx] = { kind: 'good', t: 360 }; updateTempo(); if (s) s.effect('hit'); }
    else { loseLife(); marks[idx] = { kind: 'bad', t: 420 }; if (lives > 0 && s) s.effect('error'); }
    updateHud();
    if (lives <= 0) finish();
  }

  function stepHiding(dt) {
    for (let i = 0; i < 6; i++) {
      if (marks[i] && (marks[i].t -= dt) <= 0) marks[i] = null;
      const a = peeks[i];
      if (!a) continue;
      if ((a.t += dt) >= a.dur) {
        peeks[i] = null;
        if (a.isBoss) {
          loseLife(); marks[i] = { kind: 'bad', t: 420 };
          if (lives <= 0) { finish(); return; }
          const s = sound(); if (s) s.effect('expired');
        }
      }
    }
    nextPeekMs -= dt;
    if (nextPeekMs <= 0 && !peeks.some(Boolean)) {
      newPeek();
      nextPeekMs = Math.max(260, 520 - score * 8);
    }
  }

  const sillY = (y, h) => y + h - 17;
  function paintWindow(ctx, x, y, w, h, p) {
    const cx = x + Math.floor(w / 2), tall = sillY(y, h) - y - 5;
    box(ctx, p.edge, p.frame, cx - 17, y + 5, 34, tall + 3); px(ctx, p.sky, cx - 15, y + 7, 30, tall - 2);
  }

  function paintFurniture(ctx, id, x, y, w, h, p) {
    const cx = x + Math.floor(w / 2), b = y + h - 4;
    const r = (c, rx, ry, rw, rh) => px(ctx, c, rx, ry, rw, rh);
    if (id === 'plant') {
      r(p.shade, cx - 10, b - 1, 20, 2); box(ctx, p.edge, p.pot, cx - 9, b - 12, 18, 12); box(ctx, p.edge, p.potS, cx - 11, b - 14, 22, 4);
      r(p.edge, cx - 1, b - 24, 2, 10); r(p.leafS, cx - 14, b - 22, 12, 7); r(p.leaf, cx + 2, b - 23, 12, 7); r(p.leaf, cx - 10, b - 27, 20, 6);
    } else if (id === 'cabinet') {
      r(p.shade, cx - 13, b - 1, 26, 2); box(ctx, p.edge, p.metal, cx - 13, b - 26, 26, 26); r(p.metalL, cx - 12, b - 25, 24, 2);
      for (let k = 0; k < 2; k++) { r(p.metalS, cx - 11, b - 21 + k * 11, 22, 1); r(p.metalL, cx - 4, b - 17 + k * 11, 8, 2); }
    } else if (id === 'box') {
      r(p.shade, cx - 14, b - 1, 28, 2); box(ctx, p.edge, p.box, cx - 14, b - 19, 28, 19);
      r(p.boxL, cx - 13, b - 18, 26, 3); r(p.boxS, cx - 2, b - 18, 4, 17); r(p.paper, cx + 4, b - 11, 7, 5);
    } else if (id === 'curtain') {
      for (const s of [-23, 13]) {
        r(p.curtain, cx + s, y + 4, 10, b - y - 7); r(p.curtainS, cx + s + 2, y + 5, 2, b - y - 9); r(p.curtainL, cx + s + 7, y + 5, 2, b - y - 9);
      }
      r(p.edge, cx - 25, y + 3, 50, 2);
    } else if (id === 'desk') {
      const ty = b - 15;
      box(ctx, p.edge, p.monitor, cx - 17, ty - 11, 16, 10); r(p.screen, cx - 15, ty - 9, 12, 6); r(p.glare, cx - 14, ty - 8, 3, 1);
      r(p.edge, cx - 10, ty - 1, 2, 2); r(p.paper, cx + 5, ty - 2, 7, 2); r(p.shade, cx - 19, b - 1, 38, 2);
      r(p.edge, cx - 18, ty + 4, 2, 11); r(p.edge, cx + 16, ty + 4, 2, 11);
      box(ctx, p.edge, p.wood, cx - 19, ty, 38, 5); r(p.woodL, cx - 18, ty + 1, 36, 1);
    } else {
      r(p.shade, cx - 15, b - 1, 30, 2); box(ctx, p.edge, p.wood, cx - 15, b - 14, 30, 14);
      r(p.woodL, cx - 14, b - 13, 28, 2); r(p.woodS, cx, b - 10, 1, 8);
      box(ctx, p.edge, p.machine, cx - 11, b - 25, 11, 11); r(p.machineL, cx - 10, b - 24, 9, 2);
      r(p.machineS, cx - 9, b - 21, 7, 5); r(p.steam, cx - 8, b - 20, 5, 4); r(p.brew, cx - 8, b - 18, 5, 2);
      box(ctx, p.edge, p.cup, cx + 4, b - 18, 5, 4);
    }
  }

  function paintHiding() {
    const ctx = sceneCtx, p = palette();
    px(ctx, p.wall, 0, 0, wLog, hLog);
    for (let i = 0; i < 6; i++) {
      const col = i % colsB, row = Math.floor(i / colsB);
      const x = col * cellW, y = row * cellH, floorY = y + cellH - 12;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, cellW, cellH); ctx.clip();
      drawRoom(ctx, x, y, cellW, cellH, floorY, p, false, false);

      const a = peeks[i], atWindow = SPOTS[i].id === 'curtain';
      if (atWindow) paintWindow(ctx, x, y, cellW, cellH, p);
      if (a) {
        let rise = 1;
        if (!mqStill.matches) {
          const u = Math.max(0, Math.min(1, a.t / a.dur));
          if (u < 0.18) rise = u / 0.18;
          else if (u > 0.82) rise = (1 - u) / 0.18;
        }
        const offsetY = Math.round((1 - rise) * (atWindow ? 26 : 14)) - (SPOTS[i].up || 0) - (a.isBoss ? 0 : 4);
        const cx = x + Math.floor(cellW / 2) + (SPOTS[i].shift || 0);
        drawLook(a.look, a.isBoss ? 'done' : 'idle', animFrame + i, a.isBoss);
        ctx.save();
        if (atWindow) { ctx.beginPath(); ctx.rect(x, y, cellW, sillY(y, cellH) - y); ctx.clip(); }
        stamp(ctx, cx - 20, Math.max(y - 6, y + cellH - 48 + offsetY));
        ctx.restore();
      }
      paintFurniture(ctx, SPOTS[i].id, x, y, cellW, cellH, p);
      if (marks[i]) {
        const c = marks[i].kind === 'good' ? p.good : p.bad;
        px(ctx, c, x + 1, y + 1, cellW - 2, 2); px(ctx, c, x + 1, y + cellH - 3, cellW - 2, 2);
        px(ctx, c, x + 1, y + 1, 2, cellH - 2); px(ctx, c, x + cellW - 3, y + 1, 2, cellH - 2);
      }
      ctx.restore();
      if (col > 0) px(ctx, p.floorLine, x, y, 1, cellH);
      if (row > 0) px(ctx, p.floorLine, x, y, cellW, 1);
    }
    copyScene();
  }

  function resize() {
    if (!active || !stageEl || !canvasEl) return;
    const rect = stageEl.getBoundingClientRect();
    const wCss = Math.max(200, Math.floor(rect.width - 16));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const physW = Math.floor(wCss * dpr);

    if (mode === 'errands') {
      const hCss = Math.max(96, Math.floor(rect.height - 12));
      const physH = Math.floor(hCss * dpr);
      const maxScale = Math.max(1, Math.min(Math.floor(physW / 148), Math.floor(physH / 96)));
      physScale = Math.max(1, Math.min(maxScale, Math.round(2.5 * dpr)));
      wLog = Math.max(148, Math.min(196, Math.floor(physW / physScale)));
      hLog = Math.max(96, Math.min(156, Math.floor(physH / physScale)));
      if (boss && boss.state === 'still') { boss.x = Math.round(wLog / 2); boss.y = hLog - 4; }
    } else {
      const hCss = Math.max(176, Math.floor(rect.height - 12));
      const physH = Math.floor(hCss * dpr);
      colsB = hCss < 300 && wCss >= 340 ? 3 : 2;
      rowsB = colsB === 3 ? 2 : 3;
      const maxScale = Math.max(1, Math.min(Math.floor(physW / (colsB * 64)), Math.floor(physH / (rowsB * 44))));
      physScale = Math.max(1, Math.min(maxScale, Math.round(2.5 * dpr)));
      cellW = Math.max(64, Math.min(90, Math.floor(physW / physScale / colsB)));
      cellH = Math.max(44, Math.min(66, Math.floor(physH / physScale / rowsB)));
      wLog = colsB * cellW; hLog = rowsB * cellH;
    }

    const k = fine();
    sceneCanvas.width = wLog * k; sceneCanvas.height = hLog * k; sceneCtx.setTransform(k, 0, 0, k, 0, 0);
    spCanvas.width = spCanvas.height = SPRITE * k; spCtx.setTransform(k, 0, 0, k, 0, 0);
    sceneCtx.imageSmoothingEnabled = spCtx.imageSmoothingEnabled = k > 1;
    canvasEl.width = wLog * physScale; canvasEl.height = hLog * physScale;
    const cssW = `${canvasEl.width / dpr}px`, cssH = `${canvasEl.height / dpr}px`;
    canvasEl.style.width = cssW; canvasEl.style.height = cssH;
    if (mode === 'errands' && namesEl) {
      namesEl.style.width = cssW;
      namesEl.style.top = `${((deskY() + 15) * physScale) / dpr}px`;
      namesEl.style.gridTemplateColumns = `repeat(${crew.length}, minmax(0, 1fr))`;
    } else if (boardEl && gridEl) {
      boardEl.style.width = cssW; boardEl.style.height = cssH;
      gridEl.className = colsB === 3 ? 'game-grid game-grid-3x2' : 'game-grid game-grid-2x3';
    }
    paintScene();
    paintLives();
    paintSoundIcon();
  }

  const paintScene = () => (mode === 'errands' ? paintErrands() : paintHiding());

  function stopLoop() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    lastTs = 0;
  }

  function step(ts) {
    if (!active || phase !== 'playing') { stopLoop(); return; }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(50, Math.max(0, ts - lastTs));
    lastTs = ts; clockMs += dt; animFrame = Math.floor(clockMs / 160);
    if (mode === 'errands') stepErrands(dt);
    else stepHiding(dt);
    if (phase === 'playing') { paintScene(); rafId = requestAnimationFrame(step); }
  }

  function startLoop() {
    stopLoop();
    if (active && phase === 'playing') rafId = requestAnimationFrame(step);
  }

  const wrap = (cls, ...children) => { const d = el('div', cls); d.append(...children); return d; };
  function makeButton(cls, text, fn, label) {
    const b = el('button', cls, text); b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    if (fn) b.addEventListener('click', fn);
    return b;
  }

  function showCard(title, lines, mainText, onMain) {
    const since = performance.now();
    const calmly = (fn) => () => { if (performance.now() - since > 450) fn(); };
    const b1 = makeButton('game-btn game-btn-main', mainText, calmly(onMain));
    const t = wrap('game-card', el('h3', 'game-card-title', title),
      ...lines.map(([c, txt]) => el('p', c, txt)),
      wrap('game-card-buttons', b1, makeButton('game-btn', 'Exit', calmly(close))));
    layerEl.textContent = ''; layerEl.appendChild(t); layerEl.hidden = false;
    b1.focus();
  }

  function play() {
    clearMusicTimer(); musicPending = false;
    score = 0; lives = MAX_LIVES; clockMs = 0; animFrame = 0; phase = 'playing';
    if (liveEl) liveEl.textContent = '';
    if (mode === 'errands') startErrands();
    else startHiding();
    updateHud();
    layerEl.hidden = true; layerEl.textContent = '';
    paintScene();
    startLoop();
    const s = sound();
    if (s) {
      s.wake(); s.tempo(1); s.silence(); s.effect('start');
      musicPending = true;
      const startMode = mode;
      musicTimer = setTimeout(() => {
        musicTimer = null;
        if (active && phase === 'playing' && mode === startMode) { musicPending = false; s.music(startMode); }
      }, 350);
    }
  }

  function resumeGame() {
    if (!active || phase !== 'pause') return;
    phase = 'playing'; layerEl.hidden = true; layerEl.textContent = '';
    const s = sound();
    if (s) {
      s.wake();
      if (musicPending) { musicPending = false; s.music(mode); }
      else s.resume();
    }
    startLoop();
  }

  function finish() {
    clearMusicTimer(); musicPending = false;
    stopLoop(); phase = 'over';
    const isBest = score > best;
    if (isBest) { best = score; saveBest(best); }
    const s = sound(); if (s) { s.silence(); s.effect(isBest ? 'record' : 'over'); }
    paintScene();
    const phrases = mode === 'errands' ? ERRANDS_LINES : HIDING_LINES;
    showCard('Game over', [
      ['game-card-fact', `Score: ${score}`],
      ['game-card-fact', isBest ? `New best: ${best}` : `Best: ${best}`],
      ['game-card-line', score < 5 ? 'That was only the warm-up. Try again.' : phrases[score % phrases.length]],
    ], 'Play again', play);
    if (liveEl) liveEl.textContent = `Game over. Score ${score}. Best ${best}.`;
  }
  const onVisibility = () => {
    if (!active || !document.hidden) return;
    clearMusicTimer();
    const s = sound(); if (s) s.pause();
    if (phase !== 'playing') return;
    stopLoop(); phase = 'pause';
    showCard('Paused', [['game-card-text', 'The game waited while you were away.']], 'Resume', resumeGame);
  };
  const onKey = (e) => {
    if (active && e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (!active || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'm' || e.key === 'M') { e.preventDefault(); toggleSound(); return; }
    if (phase !== 'playing') return;
    if (mode === 'errands') { const it = ITEMS.find((x) => x.hotkey === e.key); if (it) { e.preventDefault(); askItem(it.id); } }
    else if (e.key >= '1' && e.key <= '6') { e.preventDefault(); tapSpot(Number(e.key) - 1); }
  };
  const onTheme = () => { if (active) { paintLives(); paintSoundIcon(); paintScene(); } };

  function buildDOM(container) {
    root = el('section', 'game');
    root.setAttribute('aria-label', mode === 'errands' ? 'Game: Hand out the errands' : 'Game: Find the BOSS');
    scoreEl = el('p', 'game-score', 'Score: 0');
    livesCanvas = document.createElement('canvas'); livesCanvas.setAttribute('role', 'img');
    const barItems = [scoreEl, wrap('game-lives', livesCanvas)];
    if (sound()) {
      soundBtn = makeButton('game-sound', null, toggleSound, 'Sound');
      soundCanvas = document.createElement('canvas'); soundCanvas.setAttribute('aria-hidden', 'true');
      soundBtn.appendChild(soundCanvas);
      barItems.push(soundBtn);
    } else {
      soundBtn = null; soundCanvas = null;
    }
    barItems.push(makeButton('game-exit', 'Exit', close));
    const bar = wrap('game-bar', ...barItems);
    stageEl = el('div', 'game-stage');
    canvasEl = document.createElement('canvas'); canvasEl.setAttribute('aria-hidden', 'true');
    canvasCtx = canvasEl.getContext('2d');
    layerEl = el('div', 'game-layer');
    liveEl = el('p', 'game-sr'); liveEl.setAttribute('aria-live', 'polite');

    if (mode === 'errands') {
      canvasEl.className = 'game-board-canvas';
      namesEl = el('div', 'game-names');
      for (const m of crew) {
        const tag = el('span', 'game-name', m.name); tag.title = m.name;
        namesEl.appendChild(tag);
      }
      stageEl.append(wrap('game-board', canvasEl, namesEl), layerEl);
      const actions = el('div', 'game-actions');
      for (const it of ITEMS) {
        const b = makeButton('game-item', null, null, it.name);
        b.append(iconCanvas(it.id), document.createTextNode(it.name));
        bindFast(b, () => { if (phase === 'playing') askItem(it.id); });
        actions.appendChild(b);
      }
      root.append(bar, stageEl, actions, liveEl);
    } else {
      canvasEl.className = 'game-board-canvas';
      gridEl = el('div', 'game-grid game-grid-2x3');
      SPOTS.forEach((h, i) => {
        const b = makeButton('game-spot', null, null, h.label);
        bindFast(b, () => tapSpot(i));
        gridEl.appendChild(b);
      });
      boardEl = wrap('game-board', canvasEl, gridEl);
      stageEl.append(boardEl, layerEl);
      root.append(bar, stageEl, liveEl);
    }
    container.appendChild(root);
    updateSoundBtn();
  }

  function open(options) {
    if (active) close();
    const opts = options || {};
    if (!opts.container) return;
    const list = Array.isArray(opts.team) ? opts.team.filter((x) => x && x.look) : [];
    crew = list.slice(0, 4).map((x) => ({
      name: typeof x.name === 'string' && x.name ? x.name : 'Chat',
      look: x.look,
    }));
    mode = crew.length > 0 ? 'errands' : 'hiding';
    onExit = typeof opts.onClose === 'function' ? opts.onClose : null;
    bossLook = opts.boss;
    active = true; phase = 'start'; score = 0; lives = MAX_LIVES; best = readBest();
    if (mode === 'errands') startErrands();
    else startHiding();
    buildDOM(opts.container);
    resize(); updateHud();
    const isErrands = mode === 'errands';
    const lines = [['game-card-text', isErrands
      ? 'Tap Coffee, Plan or Idea to bring what each one asks for before their bar runs out. A mistake costs a heart.'
      : 'Tap the BOSS when it peeks out. Do not wake the ones who sleep.']];
    if (best > 0) lines.push(['game-card-fact', `Best: ${best}`]);
    showCard(isErrands ? 'Hand out the errands' : 'Find the BOSS', lines, 'Play', play);
    if (typeof ResizeObserver === 'function') { sizeObserver = new ResizeObserver(resize); sizeObserver.observe(stageEl); }
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('keydown', onKey);
    if (typeof mqDark.addEventListener === 'function') mqDark.addEventListener('change', onTheme);
  }

  function close() {
    if (!active) return;
    active = false; clearMusicTimer(); musicPending = false;
    const s = sound(); if (s) s.off();
    stopLoop();
    if (sizeObserver) { sizeObserver.disconnect(); sizeObserver = null; }
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('keydown', onKey);
    if (typeof mqDark.removeEventListener === 'function') mqDark.removeEventListener('change', onTheme);
    if (root) { root.remove(); root = null; }
    scoreEl = livesCanvas = soundBtn = soundCanvas = stageEl = canvasEl = canvasCtx = null;
    namesEl = boardEl = gridEl = layerEl = liveEl = null;
    orders = []; queue = []; floats = []; peeks = []; marks = []; boss = null;
    const cb = onExit; onExit = null;
    if (cb) cb();
  }

  return { open, close, isOpen: () => active };
})();
