'use strict';

// ============================================================================
// Characters: unified 40x40 character dispatcher and fallback robot
// (no DOM access)
// Contract: Characters.paint(ctx, look, state, frame, gesture = false)
//           Characters.N = 40
//           Characters.key(look)
// ============================================================================
const Characters = (() => {
  const N = 40;
  const DARK = '#1c282c';
  const CREAM = '#f7f3e8';
  const CREAM_S = '#dad2be';
  const AMBER = '#f2b838';
  const AMBER_L = '#ffe285';
  const BLUSH = '#f08c84';
  const CORAL = '#e86854';
  const WHITE = '#ffffff';

  const SUIT = '#26324d';
  const LAPEL = '#3a4a6e';
  const SUIT_S = '#182036';
  const SHIRT = '#f8fbff';
  const TIE = '#c8372d';
  const TIE_S = '#9e251e';
  const PIN = '#e0a91f';
  const LENS = '#dff0fa';

  const BOARD = '#8d5a34';
  const BOARD_L = '#b87d4b';
  const BOARD_S = '#5e391e';
  const CLIP = '#9aa8b4';
  const CLIP_L = '#dce5ec';
  const GREEN = '#2ea853';
  const LINE = '#98a6b0';

  const BASE_PALETTE = {
    MAIN: '#93a0ad',
    LIGHT: '#cbd5df',
    SHADE: '#5f6c7a',
    Z1: '#b5c2cf',
    Z2: '#d5dfe8',
  };

  function norm16(frame) {
    return ((Math.floor(Number(frame) || 0) % 16) + 16) % 16;
  }

  const isPiece = (p) => Boolean(p && typeof p === 'object' && p.palette && (Array.isArray(p.rows) || Array.isArray(p.frames)));
  const nameOf = (p) => (typeof p === 'object' && p ? JSON.stringify(p) : p || 'none');

  function normalizeLook(look) {
    const src = look && typeof look === 'object' ? look : {};
    const charId =
      src.character === 'echo' || src.character === 'quill' || src.character === 'dew'
        ? src.character
        : 'robot';
    const kind =
      src.kind === 'boss' || src.kind === 'project'
        ? src.kind
        : 'base';
    const room = typeof src.room === 'string' && src.room ? src.room : 'plain';
    const hasGear = typeof Gear !== 'undefined';

    if (kind === 'project') {
      if (hasGear) Gear.learn(src.color);
      const color =
        hasGear && typeof src.color === 'string' && Object.prototype.hasOwnProperty.call(Gear.COLORS, src.color)
          ? src.color
          : null;
      const hat =
        hasGear && (Gear.HATS.indexOf(src.hat) !== -1 || isPiece(src.hat))
          ? src.hat
          : null;
      const tool =
        hasGear && (Gear.TOOLS.indexOf(src.tool) !== -1 || isPiece(src.tool))
          ? src.tool
          : null;
      return { character: charId, kind, color, hat, tool, room };
    }

    return { character: charId, kind, room };
  }

  function normalizeState(state) {
    if (state === 'idle' || state === 'waiting' || state === 'done' || state === 'working') {
      return state;
    }
    return 'working';
  }

  function key(look) {
    const n = normalizeLook(look);
    if (n.kind === 'project') {
      return `${n.character}:project:${n.color || 'base'}:${nameOf(n.hat)}:${nameOf(n.tool)}`;
    }
    return `${n.character}:${n.kind}`;
  }

  // --------------------------------------------------------------------------
  // Pixel layer helpers for the neutral grey fallback robot
  // --------------------------------------------------------------------------
  function createLayer() {
    const buf = new Array(N * N).fill(null);

    const put = (c, x, y) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix >= 1 && ix <= N - 2 && iy >= 1 && iy <= N - 2) {
        buf[iy * N + ix] = c;
      }
    };

    const rect = (c, x, y, w = 1, h = 1) => {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const iw = Math.round(w);
      const ih = Math.round(h);
      for (let dy = 0; dy < ih; dy++) {
        for (let dx = 0; dx < iw; dx++) {
          put(c, x0 + dx, y0 + dy);
        }
      }
    };

    const row = (c, y, x0, x1) => {
      const iy = Math.round(y);
      const a = Math.round(Math.min(x0, x1));
      const b = Math.round(Math.max(x0, x1));
      for (let x = a; x <= b; x++) {
        put(c, x, iy);
      }
    };

    return { buf, put, rect, row };
  }

  function stampOutlined(target, layer, respectExisting) {
    const d = target.buf;
    const s = layer.buf;
    const border = [];

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (s[i] !== null) continue;
        if (!respectExisting && d[i] !== null) continue;
        const touches =
          (x > 0 && s[i - 1] !== null) ||
          (x < N - 1 && s[i + 1] !== null) ||
          (y > 0 && s[i - N] !== null) ||
          (y < N - 1 && s[i + N] !== null);
        if (touches) border.push(i);
      }
    }

    for (let i = 0; i < border.length; i++) {
      d[border[i]] = DARK;
    }
    for (let i = 0; i < N * N; i++) {
      if (s[i] !== null) d[i] = s[i];
    }
  }

  function flush(ctx, buffer) {
    const buf = buffer.buf;
    ctx.clearRect(0, 0, N, N);
    for (let y = 0; y < N; y++) {
      let x = 0;
      while (x < N) {
        const c = buf[y * N + x];
        if (c === null) {
          x++;
          continue;
        }
        let end = x + 1;
        while (end < N && buf[y * N + end] === c) end++;
        ctx.fillStyle = c;
        ctx.fillRect(x, y, end - x, 1);
        x = end;
      }
    }
  }

  function drawZ(target, c, x, y) {
    target.row(c, y, x, x + 2);
    target.put(c, x + 1, y + 1);
    target.row(c, y + 2, x, x + 2);
  }

  function drawSparkle(target, c, x, y) {
    target.put(WHITE, x, y);
    target.put(c, x - 1, y);
    target.put(c, x + 1, y);
    target.put(c, x, y - 1);
    target.put(c, x, y + 1);
  }

  function robotPalette(kind, look) {
    if (
      kind === 'project' &&
      typeof Gear !== 'undefined' &&
      look &&
      look.color &&
      Gear.COLORS[look.color]
    ) {
      const col = Gear.COLORS[look.color];
      return {
        MAIN: col.main,
        LIGHT: col.light,
        SHADE: col.shade,
        Z1: col.soft,
        Z2: col.pale,
      };
    }
    return BASE_PALETTE;
  }

  function drawHead(L, y0, pal) {
    // Two short antennas with amber tips
    L.put(pal.SHADE, 13, y0 - 1);
    L.rect(AMBER, 12, y0 - 3, 2, 2);
    L.put(AMBER_L, 12, y0 - 3);

    L.put(pal.SHADE, 26, y0 - 1);
    L.rect(AMBER, 26, y0 - 3, 2, 2);
    L.put(AMBER_L, 26, y0 - 3);

    // Rounded head shell
    L.row(pal.LIGHT, y0, 12, 27);
    for (let y = y0 + 1; y <= y0 + 10; y++) {
      L.row(pal.MAIN, y, 11, 28);
    }
    L.row(pal.SHADE, y0 + 11, 12, 27);

    // Top-left highlight and right shade
    L.row(pal.LIGHT, y0 + 1, 11, 16);
    L.put(pal.LIGHT, 11, y0 + 2);
    L.put(pal.LIGHT, 11, y0 + 3);
    for (let y = y0 + 2; y <= y0 + 10; y++) {
      L.put(pal.SHADE, 28, y);
    }

    // Small side ear bolts
    L.rect(pal.SHADE, 10, y0 + 5, 1, 3);
    L.rect(pal.SHADE, 29, y0 + 5, 1, 3);

    // Cream face plate
    L.rect(CREAM, 13, y0 + 3, 14, 7);
    L.row(CREAM_S, y0 + 9, 13, 26);
    for (let y = y0 + 4; y <= y0 + 9; y++) {
      L.put(CREAM_S, 26, y);
    }
  }

  function drawFace(L, y0, mode, ex) {
    if (mode === 'idle') {
      L.put(DARK, 14, y0 + 5);
      L.row(DARK, y0 + 6, 15, 16);
      L.put(DARK, 17, y0 + 5);
      L.put(DARK, 22, y0 + 5);
      L.row(DARK, y0 + 6, 23, 24);
      L.put(DARK, 25, y0 + 5);
      L.rect(BLUSH, 13, y0 + 7, 2, 1);
      L.rect(BLUSH, 25, y0 + 7, 2, 1);
      L.row(DARK, y0 + 8, 19, 20);
      return;
    }

    if (mode === 'happy') {
      L.put(DARK, 14, y0 + 6);
      L.row(DARK, y0 + 5, 15, 16);
      L.put(DARK, 17, y0 + 6);
      L.put(DARK, 22, y0 + 6);
      L.row(DARK, y0 + 5, 23, 24);
      L.put(DARK, 25, y0 + 6);
      L.rect(BLUSH, 13, y0 + 7, 2, 1);
      L.rect(BLUSH, 25, y0 + 7, 2, 1);
      L.row(DARK, y0 + 8, 18, 21);
      L.row(CORAL, y0 + 8, 19, 20);
      return;
    }

    if (mode === 'blink') {
      L.row(DARK, y0 + 5, 15, 16);
      L.row(DARK, y0 + 5, 23, 24);
    } else {
      L.rect(DARK, 15 + ex, y0 + 4, 2, 3);
      L.put(WHITE, 15 + ex, y0 + 4);
      L.rect(DARK, 23 + ex, y0 + 4, 2, 3);
      L.put(WHITE, 23 + ex, y0 + 4);
    }
    L.rect(BLUSH, 13, y0 + 7, 2, 1);
    L.rect(BLUSH, 25, y0 + 7, 2, 1);
    L.row(DARK, y0 + 8, 18, 21);
    if (mode === 'waiting') {
      L.row(CORAL, y0 + 8, 19, 20);
    }
  }

  function drawBossGlasses(L, y0, mode, ex) {
    // Clear lenses inside the cream face plate
    L.rect(LENS, 14, y0 + 4, 4, 3);
    L.rect(LENS, 22, y0 + 4, 4, 3);

    if (mode === 'idle') {
      L.row(DARK, y0 + 5, 15, 16);
      L.row(DARK, y0 + 5, 23, 24);
    } else if (mode === 'happy') {
      L.put(DARK, 14, y0 + 6);
      L.row(DARK, y0 + 5, 15, 16);
      L.put(DARK, 17, y0 + 6);
      L.put(DARK, 22, y0 + 6);
      L.row(DARK, y0 + 5, 23, 24);
      L.put(DARK, 25, y0 + 6);
    } else if (mode === 'blink') {
      L.row(DARK, y0 + 5, 15, 16);
      L.row(DARK, y0 + 5, 23, 24);
    } else {
      L.rect(DARK, 15 + ex, y0 + 4, 2, 2);
      L.put(WHITE, 15 + ex, y0 + 4);
      L.rect(DARK, 23 + ex, y0 + 4, 2, 2);
      L.put(WHITE, 23 + ex, y0 + 4);
    }

    // Crisp 1 px frame and bridge
    L.row(DARK, y0 + 3, 13, 18);
    L.row(DARK, y0 + 3, 21, 26);
    L.row(DARK, y0 + 7, 13, 18);
    L.row(DARK, y0 + 7, 21, 26);
    for (let y = y0 + 4; y <= y0 + 6; y++) {
      L.put(DARK, 13, y);
      L.put(DARK, 18, y);
      L.put(DARK, 21, y);
      L.put(DARK, 26, y);
    }
    L.row(DARK, y0 + 4, 19, 20);
  }

  function drawTorso(L, y0, pal, isBoss) {
    if (isBoss) {
      L.rect(SUIT, 13, y0 + 12, 14, 6);
      L.row(SUIT_S, y0 + 17, 13, 26);
      for (let y = y0 + 12; y <= y0 + 17; y++) L.put(SUIT_S, 26, y);

      // Lapels, white shirt, and red tie
      L.row(LAPEL, y0 + 12, 15, 16);
      L.row(LAPEL, y0 + 12, 23, 24);
      L.row(SHIRT, y0 + 12, 17, 22);
      L.row(TIE, y0 + 12, 19, 20);

      L.put(LAPEL, 16, y0 + 13);
      L.put(LAPEL, 23, y0 + 13);
      L.row(SHIRT, y0 + 13, 17, 22);
      L.row(TIE_S, y0 + 13, 19, 20);

      L.row(SHIRT, y0 + 14, 18, 21);
      L.row(TIE, y0 + 14, 19, 20);
      L.row(TIE, y0 + 15, 19, 20);
      L.row(TIE, y0 + 16, 19, 20);

      // Gold pocket pin
      L.rect(PIN, 24, y0 + 14, 1, 2);
      return;
    }

    L.rect(pal.MAIN, 13, y0 + 12, 14, 6);
    L.row(pal.LIGHT, y0 + 12, 13, 16);
    L.row(pal.SHADE, y0 + 17, 13, 26);
    for (let y = y0 + 12; y <= y0 + 17; y++) {
      L.put(pal.SHADE, 26, y);
    }

    // Small chest indicator plate
    L.rect(pal.SHADE, 16, y0 + 14, 8, 2);
    L.put(AMBER, 17, y0 + 14);
    L.put(pal.LIGHT, 20, y0 + 14);
    L.put(pal.LIGHT, 22, y0 + 14);
  }

  function drawLegs(L, y0, pal) {
    L.rect(pal.MAIN, 14, y0 + 18, 4, 2);
    L.row(pal.SHADE, y0 + 20, 14, 17);
    L.rect(pal.MAIN, 22, y0 + 18, 4, 2);
    L.row(pal.SHADE, y0 + 20, 22, 25);
  }

  function drawClipboard(L, cx, cy, checks) {
    L.rect(BOARD, cx, cy + 1, 8, 9);
    L.row(BOARD_L, cy + 1, cx, cx + 7);
    L.row(BOARD_S, cy + 9, cx, cx + 7);

    L.rect(CLIP, cx + 2, cy, 4, 2);
    L.row(CLIP_L, cy, cx + 2, cx + 4);

    L.rect(SHIRT, cx + 1, cy + 2, 6, 7);
    for (let r = 0; r < 3; r++) {
      const ry = cy + 3 + r * 2;
      if (r < checks) {
        L.put(GREEN, cx + 1, ry);
        L.put(GREEN, cx + 2, ry + 1);
        L.put(GREEN, cx + 3, ry);
        L.row(LINE, ry, cx + 4, cx + 6);
      } else {
        L.row(LINE, ry, cx + 2, cx + 6);
      }
    }
  }

  function drawWaveArm(extras, y0, k, pal, isBoss) {
    const wave = k % 4 < 2 ? 0 : 1;
    const armC = isBoss ? SUIT : pal.MAIN;
    const armS = isBoss ? SUIT_S : pal.SHADE;

    extras.rect(armC, 27, y0 + 12, 3, 2);
    extras.rect(armC, 29, y0 + 8, 2, 5);
    extras.put(armS, 30, y0 + 12);
    if (isBoss) extras.row(SHIRT, y0 + 7, 29, 30);
    extras.rect(CREAM, 29 + wave, y0 + 5, 3, 2);
    extras.put(CREAM_S, 31 + wave, y0 + 6);
  }

  function drawKeyboard(L, k) {
    const CHASSIS = '#3e4a56';
    const TOP = '#5f6e7d';
    const KEY = '#d9e1e8';
    const KEY_S = '#9aa8b4';
    const LIT = '#ffe082';

    L.rect(CHASSIS, 9, 26, 22, 9);
    L.row(TOP, 26, 9, 30);
    L.rect(DARK, 11, 28, 18, 5);

    const active = k % 6;
    for (let c = 0; c < 6; c++) {
      const kx = 12 + c * 3;
      L.row(c === active ? LIT : KEY, 29, kx, kx + 1);
      L.row(c === (active + 3) % 6 ? LIT : KEY_S, 31, kx, kx + 1);
    }
    L.row(KEY, 33, 15, 24);
  }

  function paintRobot(ctx, state, frame, gesture, kind, look) {
    const k = norm16(frame);
    const isBoss = kind === 'boss';
    const isProject = kind === 'project';
    const pal = robotPalette(kind, look);
    const doGesture = Boolean(gesture) && state !== 'waiting';
    const hasGear = typeof Gear !== 'undefined';
    const hatId = isProject && look ? look.hat : null;
    const toolId = isProject && look ? look.tool : null;

    const target = createLayer();
    const body = createLayer();
    const extras = createLayer();
    const hatLayer = createLayer();
    const toolLayer = createLayer();
    const hands = createLayer();

    if (state === 'idle') {
      const breath = k % 8 >= 4 ? 1 : 0;
      const y0 = 17 + breath;

      drawHead(body, y0, pal);
      drawTorso(body, y0, pal, isBoss);

      // Compact seated feet staying inside y <= 36
      body.rect(pal.MAIN, 14, 35, 4, 1);
      body.row(pal.SHADE, 36, 14, 17);
      body.rect(pal.MAIN, 22, 35, 4, 1);
      body.row(pal.SHADE, 36, 22, 25);

      if (isBoss) {
        drawBossGlasses(body, y0, doGesture ? 'happy' : 'idle', 0);
        body.row(DARK, y0 + 8, 19, 20);
      } else {
        drawFace(body, y0, doGesture ? 'happy' : 'idle', 0);
      }

      // Tucked left arm
      extras.rect(isBoss ? SUIT : pal.MAIN, 10, 30, 3, 2);
      if (isBoss) extras.put(SHIRT, 10, 32);
      extras.rect(CREAM, 10, 32, 2, 2);

      if (doGesture) {
        drawWaveArm(extras, y0, k, pal, isBoss);
      } else {
        extras.rect(isBoss ? SUIT : pal.MAIN, 27, 30, 3, 2);
        if (isBoss) extras.put(SHIRT, 29, 32);
        extras.rect(CREAM, 28, 32, 2, 2);
      }

      if (isProject && hasGear) Gear.hat(hatLayer, hatId, 19.5, y0, k);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);

      if (!doGesture) {
        const zk = Math.floor(k / 4) % 4;
        if (zk > 0) drawZ(target, pal.Z1, 30, 14 - zk * 2);
        if (zk > 1) drawZ(target, pal.Z2, 34, 9 - zk);
      }
      flush(ctx, target);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][k % 8];
      const y0 = 12 + dy;

      drawHead(body, y0, pal);
      drawTorso(body, y0, pal, isBoss);
      drawLegs(body, y0, pal);

      if (isBoss) {
        drawBossGlasses(body, y0, 'open', 0);
        body.row(DARK, y0 + 8, 18, 21);
        body.row(CORAL, y0 + 8, 19, 20);
        drawClipboard(toolLayer, 3, y0 + 11, 1);
        hands.rect(SUIT, 10, y0 + 14, 3, 2);
        hands.put(SHIRT, 9, y0 + 15);
        hands.rect(CREAM, 7, y0 + 15, 2, 2);
      } else {
        drawFace(body, y0, 'waiting', 0);
        extras.rect(pal.MAIN, 10, y0 + 13, 3, 2);
        extras.rect(CREAM, 9, y0 + 15, 2, 2);
      }

      drawWaveArm(extras, y0, k, pal, isBoss);

      // Attention badge at the top left
      const yb = k % 8 < 4 ? 2 : 3;
      extras.rect(CREAM, 3, yb, 5, 8);
      extras.rect(CREAM_S, 3, yb + 7, 5, 1);
      extras.rect(CORAL, 5, yb + 1, 1, 4);
      extras.put(CORAL, 5, yb + 6);

      if (isProject && hasGear) Gear.hat(hatLayer, hatId, 19.5, y0, k);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);
      stampOutlined(target, toolLayer, true);
      stampOutlined(target, hands, true);
      flush(ctx, target);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][k % 8];
      const y0 = 13 + dy;
      const flap = k % 4 < 2 ? 0 : 1;

      drawHead(body, y0, pal);
      drawTorso(body, y0, pal, isBoss);
      drawLegs(body, y0, pal);

      if (isBoss) {
        drawBossGlasses(body, y0, 'happy', 0);
        body.row(DARK, y0 + 8, 18, 21);
        body.row(CORAL, y0 + 8, 19, 20);
      } else {
        drawFace(body, y0, 'happy', 0);
      }

      if (doGesture) {
        extras.rect(isBoss ? SUIT : pal.MAIN, 10, y0 + 13, 3, 2);
        extras.rect(CREAM, 9, y0 + 15, 2, 2);
        drawWaveArm(extras, y0, k, pal, isBoss);
      } else if (isBoss) {
        // Clipboard held up with 3 green checkmarks and thumbs up on right
        drawClipboard(toolLayer, 2, y0 + 4 - flap, 3);
        hands.rect(SUIT, 9, y0 + 13, 4, 2);
        hands.row(SHIRT, y0 + 12, 9, 10);
        hands.rect(CREAM, 8, y0 + 10, 2, 2);

        extras.rect(SUIT, 27, y0 + 12, 3, 2);
        extras.rect(SUIT, 29, y0 + 8 - flap, 2, 5);
        extras.row(SHIRT, y0 + 7 - flap, 29, 30);
        extras.rect(CREAM, 29, y0 + 5 - flap, 3, 2);
        extras.put(CREAM, 29, y0 + 4 - flap);
      } else {
        // Both arms raised cheering
        extras.rect(pal.MAIN, 10, y0 + 12, 3, 2);
        extras.rect(pal.MAIN, 9, y0 + 8 - flap, 2, 5);
        extras.rect(CREAM, 8, y0 + 5 - flap, 3, 2);
        extras.put(CREAM_S, 8, y0 + 6 - flap);

        extras.rect(pal.MAIN, 27, y0 + 12, 3, 2);
        extras.rect(pal.MAIN, 29, y0 + 8 - flap, 2, 5);
        extras.rect(CREAM, 29, y0 + 5 - flap, 3, 2);
        extras.put(CREAM_S, 31, y0 + 6 - flap);
      }

      if (isProject && hasGear) Gear.hat(hatLayer, hatId, 19.5, y0, k);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);
      stampOutlined(target, toolLayer, true);
      stampOutlined(target, hands, true);

      const alt = k % 4 < 2 ? 0 : 1;
      drawSparkle(target, AMBER, 19, 2 + alt);
      drawSparkle(target, CORAL, 10, 6 + (1 - alt));
      drawSparkle(target, isBoss ? GREEN : pal.LIGHT, 29, 6 + (1 - alt));
      flush(ctx, target);
      return;
    }

    // Working state
    if (isProject) {
      const dy = k % 8 >= 4 ? -1 : 0;
      const y0 = 10 + dy;
      const hL = k % 4 < 2 ? 0 : 1;
      const hR = 1 - hL;

      drawHead(body, y0, pal);
      drawTorso(body, y0, pal, false);
      body.rect(pal.MAIN, 14, 36, 4, 1);
      body.row(pal.SHADE, 37, 14, 17);
      body.rect(pal.MAIN, 22, 36, 4, 1);
      body.row(pal.SHADE, 37, 22, 25);

      drawFace(body, y0, doGesture ? 'happy' : k === 15 ? 'blink' : 'open', 0);

      extras.rect(pal.MAIN, 9, y0 + 13, 3, 3);
      extras.put(pal.SHADE, 9, y0 + 15);
      hands.rect(CREAM, 9, 25 + hL, 3, 2);
      hands.put(CREAM_S, 11, 26 + hL);

      if (doGesture) {
        drawWaveArm(extras, y0, k, pal, false);
      } else {
        extras.rect(pal.MAIN, 28, y0 + 13, 3, 3);
        extras.put(pal.SHADE, 30, y0 + 15);
        hands.rect(CREAM, 28, 25 + hR, 3, 2);
        hands.put(CREAM_S, 30, 26 + hR);
      }

      if (hasGear) {
        Gear.hat(hatLayer, hatId, 19.5, y0, k);
        Gear.tool(toolLayer, toolId, frame);
      }

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);
      stampOutlined(target, toolLayer, true);
      stampOutlined(target, hands, true);
      flush(ctx, target);
      return;
    }

    if (isBoss) {
      const dy = k % 8 >= 4 ? -1 : 0;
      const y0 = 11 + dy;
      const checks = (Math.floor(k / 4) % 3) + 1;

      drawHead(body, y0, pal);
      drawTorso(body, y0, pal, true);
      drawLegs(body, y0, pal);

      drawBossGlasses(body, y0, doGesture ? 'happy' : k === 15 ? 'blink' : 'open', doGesture ? 0 : -1);
      body.row(DARK, y0 + 8, 18, 21);
      if (doGesture) body.row(CORAL, y0 + 8, 19, 20);

      drawClipboard(toolLayer, 7, 22, checks);
      hands.rect(SUIT, 11, y0 + 13, 2, 2);
      hands.put(SHIRT, 10, y0 + 14);
      hands.rect(CREAM, 9, y0 + 14, 2, 2);

      if (doGesture) {
        drawWaveArm(extras, y0, k, pal, true);
      } else {
        const tap = k % 4 < 2 ? 0 : 1;
        hands.rect(SUIT, 26, y0 + 13, 2, 2);
        hands.put(SHIRT, 25, y0 + 14);
        hands.rect(CREAM, 23, y0 + 14 + tap, 2, 2);
        hands.put(DARK, 22, y0 + 15 + tap);
      }

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, toolLayer, true);
      stampOutlined(target, hands, true);
      flush(ctx, target);
      return;
    }

    // Base working state: typing on a small keyboard
    const dy = k % 8 >= 4 ? -1 : 0;
    const y0 = 9 + dy;
    const tap = k % 4 < 2 ? 0 : 1;
    const ex = k < 5 ? -1 : k >= 10 && k < 14 ? 1 : 0;

    drawHead(body, y0, pal);
    drawTorso(body, y0, pal, false);
    body.rect(pal.MAIN, 14, 35, 4, 1);
    body.row(pal.SHADE, 36, 14, 17);
    body.rect(pal.MAIN, 22, 35, 4, 1);
    body.row(pal.SHADE, 36, 22, 25);

    drawFace(body, y0, doGesture ? 'happy' : k === 15 ? 'blink' : 'open', doGesture ? 0 : ex);
    drawKeyboard(toolLayer, k);

    extras.rect(pal.MAIN, 10, y0 + 13, 3, 4);
    hands.rect(CREAM, 11, 25 + tap, 3, 2);
    hands.put(CREAM_S, 13, 26 + tap);

    if (doGesture) {
      drawWaveArm(extras, y0, k, pal, false);
    } else {
      extras.rect(pal.MAIN, 27, y0 + 13, 3, 4);
      hands.rect(CREAM, 26, 26 - tap, 3, 2);
      hands.put(CREAM_S, 28, 27 - tap);
    }

    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, toolLayer, true);
    stampOutlined(target, hands, true);
    flush(ctx, target);
  }

  // The pixel style. Characters.paint chooses between this one and the paper one.
  function pixel(ctx, look, state, frame, gesture = false) {
    if (!ctx) return;
    const n = normalizeLook(look);
    const st = normalizeState(state);
    const f = Math.floor(Number(frame) || 0);
    const g = Boolean(gesture);

    if (n.character === 'echo' && typeof Echo !== 'undefined') {
      Echo.paint(ctx, st, f, g, n.kind, n);
    } else if (n.character === 'quill' && typeof Quill !== 'undefined') {
      Quill.paint(ctx, st, f, g, n.kind, n);
    } else if (n.character === 'dew' && typeof Dew !== 'undefined') {
      Dew.paint(ctx, st, f, g, n.kind, n);
    } else {
      paintRobot(ctx, st, f, g, n.kind, n);
    }
  }

  function paint(ctx, look, state, frame, gesture = false) {
    if (ctx && typeof Skin !== 'undefined') {
      const v = ctx.canvas;
      if (Skin.paper()) {
        // A canvas of the page takes the size it has on the screen; the office and the game bring their own.
        if (v.classList.contains('inked')) Ink.fit(ctx, v.clientWidth || 96, v.clientHeight || 96, N);
        Cast.paint(ctx, normalizeLook(look), normalizeState(state), frame, gesture, Ink.night());
        return;
      }
      if (v.dataset.ink) { v.width = v.height = N; delete v.dataset.ink; } // back from the paper style
    }
    pixel(ctx, look, state, frame, gesture);
  }

  return { paint, pixel, N, key };
})();
