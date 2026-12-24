'use strict';

// ============================================================================
// Echo: ChatGPT character in 40x40 (no DOM access)
// Available skins: 'base' and 'boss'
// States: 'working', 'waiting', 'done', 'idle'
// ============================================================================
const Echo = (() => {
  const N = 40;
  const skins = ['base', 'boss', 'project'];
  const DARK = '#1c282c';

  const PALETTES = {
    base: {
      MAIN: '#2ea18f',
      LIGHT: '#7ee0cc',
      SHADE: '#1d7064',
      BLUSH: '#f58c73',
      CREAM: '#f7f4eb',
      CREAM_S: '#dcd5c5',
      AMBER: '#f2b841',
      CORAL: '#e86c52',
      WHITE: '#ffffff',
      INK: '#2c3e47',
      INK_L: '#465f6b',
      Z1: '#67c7b7',
      Z2: '#9be2d6',
    },
    boss: {
      // Same base colors as Echo (body, face, silhouette and tail)
      MAIN: '#2ea18f',
      LIGHT: '#7ee0cc',
      SHADE: '#1d7064',
      BLUSH: '#f58c73',
      CREAM: '#f7f4eb',
      CREAM_S: '#dcd5c5',
      CORAL: '#e86c52',
      WHITE: '#ffffff',
      Z1: '#67c7b7',
      Z2: '#9be2d6',
      // Executive management uniform
      SUIT: '#26324d',
      LAPEL: '#3a4a6e',
      SUIT_S: '#182036',
      SHIRT: '#f8fbff',
      TIE: '#c8372d',
      TIE_S: '#9e251e',
      LENS: '#cfe9ee',
      PIN: '#e0a91f', // Only gold accent (2 px pin on the pocket)
      // Clipboard and pen
      BOARD: '#9c6438',
      BOARD_L: '#bf814c',
      BOARD_S: '#6e4222',
      METAL: '#9aa8b4',
      METAL_L: '#dce5ec',
      METAL_S: '#5b6975',
      LINE: '#98a6b0',
      GREEN: '#24a84b',
      PEN: '#2c3e47',
      PEN_L: '#5b6975',
      // Delegated folders (blue, yellow, green)
      BLUE: '#3b82c4',
      BLUE_L: '#7ab8f0',
      BLUE_S: '#25598c',
      YELLOW: '#f5dc56',
      YELLOW_L: '#fcf2a4',
      YELLOW_S: '#ccb032',
      EMERALD: '#34a862',
      EMERALD_L: '#7de0a3',
      EMERALD_S: '#1f703f',
    },
  };

  function normFrame(f) {
    return ((Math.floor(Number(f) || 0) % 16) + 16) % 16;
  }

  function normFrame48(f) {
    return ((Math.floor(Number(f) || 0) % 48) + 48) % 48;
  }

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

  function drawSparkle(target, c, x, y, large) {
    target.put('#ffffff', x, y);
    target.put(c, x - 1, y);
    target.put(c, x + 1, y);
    target.put(c, x, y - 1);
    target.put(c, x, y + 1);
    if (large) {
      target.put(c, x - 2, y);
      target.put(c, x + 2, y);
      target.put(c, x, y - 2);
      target.put(c, x, y + 2);
    }
  }

  // Unified tail 1: short, thick, with a blunt rounded tip (3x3 px)
  function drawTail(L, xT, yT, pal) {
    L.row(pal.MAIN, yT - 1, xT + 2, xT + 4);
    L.row(pal.MAIN, yT, xT, xT + 3);
    L.row(pal.MAIN, yT + 1, xT, xT + 2);
    L.put(pal.SHADE, xT + 3, yT + 1);
    L.row(pal.SHADE, yT + 2, xT, xT + 2);
  }

  function drawBubble(L, xL, xR, y0, pal) {
    L.row(pal.LIGHT, y0, xL + 3, xR - 3);
    L.row(pal.MAIN, y0 + 1, xL + 2, xR - 2);
    L.row(pal.MAIN, y0 + 2, xL + 1, xR - 1);
    for (let y = y0 + 3; y <= y0 + 11; y++) {
      L.row(pal.MAIN, y, xL, xR);
    }
    L.row(pal.MAIN, y0 + 12, xL + 1, xR - 1);
    L.row(pal.SHADE, y0 + 13, xL + 2, xR - 2);
    L.row(pal.SHADE, y0 + 14, xL + 3, xR - 3);

    // Top-left highlight
    L.row(pal.LIGHT, y0 + 1, xL + 2, xL + 6);
    L.row(pal.LIGHT, y0 + 2, xL + 1, xL + 3);
    L.put(pal.LIGHT, xL + 1, y0 + 3);
    L.put(pal.LIGHT, xL, y0 + 4);
    L.put(pal.LIGHT, xL, y0 + 5);

    // Curved right and bottom shade
    for (let y = y0 + 6; y <= y0 + 11; y++) {
      L.put(pal.SHADE, xR, y);
    }
    L.put(pal.SHADE, xR - 1, y0 + 11);
    L.row(pal.SHADE, y0 + 12, xR - 3, xR - 1);

    drawTail(L, xL - 1, y0 + 14, pal);
  }

  // Happy done face (also used when gesture is true)
  function drawDoneFace(L, yEye, yBlush, yMouth, pal, wideRest) {
    L.put(DARK, 13, yEye + 1);
    L.row(DARK, yEye, 14, 15);
    L.put(DARK, 16, yEye + 1);
    L.put(DARK, 23, yEye + 1);
    L.row(DARK, yEye, 24, 25);
    L.put(DARK, 26, yEye + 1);
    const rx = wideRest ? 11 : 12;
    const dx = wideRest ? 27 : 26;
    L.rect(pal.BLUSH, rx, yBlush, 2, 1);
    L.rect(pal.BLUSH, dx, yBlush, 2, 1);
    L.row(DARK, yMouth, 17, 22);
    L.row(DARK, yMouth + 1, 18, 21);
    L.row(pal.CORAL, yMouth + 1, 19, 20);
  }

  // ==========================================================================
  // Boss skin: office director (suit, tie, glasses and folders)
  // ==========================================================================
  // Light executive glasses: 1 px frame, 5x4 lenses and open 2x2 pupils
  function drawGlasses(L, yTop, pal, mode, ex, dx = 0) {
    // Light 5x4 lenses inside the frame
    L.rect(pal.LENS, 12 + dx, yTop + 1, 5, 4);
    L.rect(pal.LENS, 23 + dx, yTop + 1, 5, 4);

    if (mode === 'blink') {
      L.row(DARK, yTop + 3, 13 + dx, 15 + dx);
      L.row(DARK, yTop + 3, 24 + dx, 26 + dx);
    } else if (mode === 'happy') {
      L.put(DARK, 13 + dx, yTop + 3);
      L.put(DARK, 14 + dx, yTop + 2);
      L.put(DARK, 15 + dx, yTop + 3);
      L.put(DARK, 24 + dx, yTop + 3);
      L.put(DARK, 25 + dx, yTop + 2);
      L.put(DARK, 26 + dx, yTop + 3);
    } else if (mode === 'sleeping') {
      L.put(DARK, 13 + dx, yTop + 2);
      L.put(DARK, 14 + dx, yTop + 3);
      L.put(DARK, 15 + dx, yTop + 2);
      L.put(DARK, 24 + dx, yTop + 2);
      L.put(DARK, 25 + dx, yTop + 3);
      L.put(DARK, 26 + dx, yTop + 2);
    } else {
      const pLeft = ex < 0 ? 13 : 14;
      const pRight = ex > 0 ? 25 : 24;
      L.rect(DARK, pLeft + dx, yTop + 2, 2, 2);
      L.rect(DARK, pRight + dx, yTop + 2, 2, 2);
    }

    // Exact 1 px frame (#1c282c) with 1 px tall bridge
    L.row(DARK, yTop, 11 + dx, 17 + dx);
    L.row(DARK, yTop, 22 + dx, 28 + dx);
    L.row(DARK, yTop + 5, 11 + dx, 17 + dx);
    L.row(DARK, yTop + 5, 22 + dx, 28 + dx);
    L.rect(DARK, 11 + dx, yTop, 1, 6);
    L.rect(DARK, 17 + dx, yTop, 1, 6);
    L.rect(DARK, 22 + dx, yTop, 1, 6);
    L.rect(DARK, 28 + dx, yTop, 1, 6);
    L.row(DARK, yTop + 2, 18 + dx, 21 + dx);
  }

  function drawSuit(L, y0, pal, lying, dx = 0) {
    if (lying) {
      // Continuous teal strip on the left to join the tail to the bubble
      L.row(pal.SUIT, 30, 9, 15);
      L.put(pal.LAPEL, 16, 30);
      L.row(pal.SHIRT, 30, 17, 18);
      L.row(pal.TIE, 30, 19, 20);
      L.row(pal.SHIRT, 30, 21, 22);
      L.put(pal.LAPEL, 23, 30);
      L.row(pal.SUIT, 30, 24, 31);
      L.put(pal.SUIT_S, 32, 30);

      L.row(pal.SUIT, 31, 10, 16);
      L.put(pal.LAPEL, 17, 31);
      L.put(pal.SHIRT, 18, 31);
      L.row(pal.TIE_S, 31, 19, 20);
      L.put(pal.SHIRT, 21, 31);
      L.put(pal.LAPEL, 22, 31);
      L.row(pal.SUIT, 31, 23, 26);
      L.row(pal.PIN, 31, 27, 28);
      L.row(pal.SUIT, 31, 29, 31);
      L.put(pal.SUIT_S, 32, 31);

      L.row(pal.SUIT, 32, 11, 17);
      L.put(pal.LAPEL, 18, 32);
      L.row(pal.TIE, 32, 19, 20);
      L.put(pal.LAPEL, 21, 32);
      L.row(pal.SUIT, 32, 22, 26);
      L.row(pal.LAPEL, 32, 27, 29);
      L.put(pal.SUIT, 30, 32);
      L.put(pal.SUIT_S, 31, 32);

      L.row(pal.SUIT_S, 33, 11, 18);
      L.row(pal.TIE, 33, 19, 20);
      L.row(pal.SUIT_S, 33, 21, 30);

      drawTail(L, 6, 33, pal);
      return;
    }

    // Jacket from y0+11 to leave the mouth clear; integrated teal tail
    L.row(pal.SUIT, y0 + 11, 10 + dx, 14 + dx);
    L.row(pal.LAPEL, y0 + 11, 15 + dx, 16 + dx);
    L.row(pal.SHIRT, y0 + 11, 17 + dx, 18 + dx);
    L.row(pal.TIE, y0 + 11, 19 + dx, 20 + dx);
    L.row(pal.SHIRT, y0 + 11, 21 + dx, 22 + dx);
    L.row(pal.LAPEL, y0 + 11, 23 + dx, 24 + dx);
    L.row(pal.SUIT, y0 + 11, 25 + dx, 30 + dx);
    L.put(pal.SUIT_S, 31 + dx, y0 + 11);

    L.row(pal.SUIT, y0 + 12, 11 + dx, 15 + dx);
    L.row(pal.LAPEL, y0 + 12, 16 + dx, 17 + dx);
    L.put(pal.SHIRT, 18 + dx, y0 + 12);
    L.row(pal.TIE_S, y0 + 12, 19 + dx, 20 + dx);
    L.put(pal.SHIRT, 21 + dx, y0 + 12);
    L.row(pal.LAPEL, y0 + 12, 22 + dx, 23 + dx);
    L.row(pal.SUIT, y0 + 12, 24 + dx, 25 + dx);
    L.row(pal.PIN, y0 + 12, 26 + dx, 27 + dx);
    L.row(pal.SUIT, y0 + 12, 28 + dx, 29 + dx);
    L.put(pal.SUIT_S, 30 + dx, y0 + 12);

    L.row(pal.SUIT, y0 + 13, 12 + dx, 16 + dx);
    L.row(pal.LAPEL, y0 + 13, 17 + dx, 18 + dx);
    L.row(pal.TIE, y0 + 13, 19 + dx, 20 + dx);
    L.row(pal.LAPEL, y0 + 13, 21 + dx, 22 + dx);
    L.row(pal.SUIT, y0 + 13, 23 + dx, 24 + dx);
    L.row(pal.LAPEL, y0 + 13, 25 + dx, 27 + dx);
    L.put(pal.SUIT, 28 + dx, y0 + 13);
    L.put(pal.SUIT_S, 29 + dx, y0 + 13);

    L.row(pal.SUIT_S, y0 + 14, 12 + dx, 18 + dx);
    L.row(pal.TIE, y0 + 14, 19 + dx, 20 + dx);
    L.row(pal.SUIT_S, y0 + 14, 21 + dx, 28 + dx);

    drawTail(L, 7 + dx, y0 + 14, pal);
  }

  // 8x9 clipboard (plus top metal clip) with up to 3 green checkmarks
  function drawClipboard(L, cx, cy, pal, checks) {
    L.rect(pal.BOARD, cx, cy, 8, 9);
    L.row(pal.BOARD_L, cy, cx, cx + 7);
    L.row(pal.BOARD_S, cy + 8, cx, cx + 7);

    // Metal clip
    L.row(pal.METAL_L, cy - 1, cx + 3, cx + 4);
    L.rect(pal.METAL, cx + 2, cy, 4, 2);
    L.put(pal.METAL_L, cx + 2, cy);
    L.put(pal.METAL_S, cx + 5, cy + 1);

    // White sheet and three lines
    L.rect(pal.SHIRT, cx + 1, cy + 2, 6, 6);
    for (let r = 0; r < 3; r++) {
      const ry = cy + 2 + r * 2;
      if (r < checks) {
        L.put(pal.GREEN, cx + 1, ry + 1);
        L.put(pal.GREEN, cx + 2, ry + 1);
        L.put(pal.GREEN, cx + 3, ry);
        L.row(pal.LINE, ry, cx + 5, cx + 6);
      } else {
        L.row(pal.LINE, ry, cx + 2, cx + 6);
      }
    }
  }

  // Colored folder (6x5 + tab) clipped to 2..37 so its outline stays in 1..38
  function drawClippedFolder(L, fx, fy, col, colL, colS, pal) {
    const putC = (c, x, y) => {
      if (x >= 2 && x <= N - 3 && y >= 2 && y <= N - 3) {
        L.put(c, x, y);
      }
    };
    for (let dx = 0; dx < 3; dx++) putC(colL, fx + dx, fy - 1);
    for (let dx = 0; dx < 6; dx++) putC(colL, fx + dx, fy);
    for (let dy = 1; dy <= 3; dy++) {
      for (let dx = 0; dx < 6; dx++) putC(col, fx + dx, fy + dy);
    }
    for (let dx = 1; dx <= 4; dx++) putC(pal.SHIRT, fx + dx, fy + 2);
    for (let dx = 0; dx < 6; dx++) putC(colS, fx + dx, fy + 4);
  }

  // Short executive right arm waving (navy sleeve, white cuff and cream hand)
  function drawRightWave(extras, y0, wave, pal, dx = 0) {
    extras.rect(pal.SUIT, 32 + dx, y0 + 5, 2, 3);
    extras.rect(pal.SUIT_S, 33 + dx, y0 + 6, 1, 2);
    extras.rect(pal.SUIT, 33 + dx, y0 + 2, 2, 4);
    extras.row(pal.SHIRT, y0 + 1, 33 + dx, 34 + dx);
    extras.rect(pal.CREAM, 33 + dx + wave, y0 - 1, 3, 2);
    extras.put(pal.CREAM_S, 35 + dx + wave, y0);
  }

  function paintBoss(ctx, state, f, gesture) {
    const k = normFrame(f);
    const f48 = normFrame48(f);
    const pal = PALETTES.boss;
    const doGesture = Boolean(gesture) && state !== 'waiting';

    const target = createLayer();
    const body = createLayer();
    const extras = createLayer();
    const board = createLayer();
    const hands = createLayer();

    if (state === 'idle') {
      const breath = k % 8 >= 4 ? 1 : 0;
      const y0 = 20 + breath;

      // Bubble resting and breathing slowly on the ground (base at y=33)
      body.row(pal.LIGHT, y0, 10, 29);
      body.row(pal.MAIN, y0 + 1, 9, 30);
      body.row(pal.MAIN, y0 + 2, 8, 31);
      for (let y = y0 + 3; y <= 31; y++) {
        body.row(pal.MAIN, y, 7, 32);
      }
      body.row(pal.SHADE, 32, 8, 31);
      body.row(pal.SHADE, 33, 9, 30);

      // Highlight and side shade
      body.row(pal.LIGHT, y0 + 1, 9, 14);
      body.row(pal.LIGHT, y0 + 2, 8, 10);
      body.put(pal.LIGHT, 8, y0 + 3);
      for (let y = y0 + 5; y <= 31; y++) {
        body.put(pal.SHADE, 32, y);
      }

      drawSuit(body, y0, pal, true, 0);
      drawGlasses(body, y0 + 1, pal, doGesture ? 'happy' : 'sleeping', 0, 0);

      body.rect(pal.BLUSH, 10, y0 + 7, 2, 1);
      body.rect(pal.BLUSH, 28, y0 + 7, 2, 1);
      if (doGesture) {
        body.row(DARK, 28, 17, 22);
        body.row(DARK, 29, 18, 21);
        body.row(pal.CORAL, 29, 19, 20);
      } else {
        body.row(DARK, 28 + breath, 19, 20);
      }

      // Tucked left hand with white cuff
      extras.rect(pal.SHIRT, 6, 29, 1, 2);
      extras.rect(pal.CREAM, 4, 29, 2, 1);
      extras.rect(pal.CREAM_S, 4, 30, 2, 1);

      if (doGesture) {
        const wave = k % 4 < 2 ? 0 : 1;
        extras.rect(pal.SUIT, 33, 24, 2, 3);
        extras.rect(pal.SUIT, 34, 22, 2, 3);
        extras.row(pal.SHIRT, 21, 34, 35);
        extras.rect(pal.CREAM, 34 + wave, 19, 3, 2);
        extras.put(pal.CREAM_S, 36 + wave, 20);
      } else {
        extras.rect(pal.SHIRT, 33, 29, 1, 2);
        extras.rect(pal.CREAM, 34, 29, 2, 1);
        extras.rect(pal.CREAM_S, 34, 30, 2, 1);
      }

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      if (!doGesture) {
        const zk = Math.floor(k / 4) % 4;
        if (zk > 0) drawZ(target, pal.Z1, 29, 15 - zk * 2);
        if (zk > 1) drawZ(target, pal.Z2, 33, 10 - zk);
      }
      flush(ctx, target);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][k % 8];
      const y0 = 12 + dy;

      drawBubble(body, 8, 31, y0, pal);

      // Feet
      body.rect(pal.SHADE, 15, y0 + 15, 2, 3);
      body.put(pal.SHADE, 14, y0 + 17);
      body.rect(pal.SHADE, 23, y0 + 15, 2, 3);
      body.put(pal.SHADE, 25, y0 + 17);

      drawSuit(body, y0, pal, false, 0);
      drawGlasses(body, y0 + 2, pal, 'open', 0, 0);

      body.rect(pal.BLUSH, 10, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 28, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 18, 21);
      body.row(pal.CORAL, y0 + 10, 19, 20);

      // Right hand waving with short sleeve and white cuff
      const wave = k % 4 < 2 ? 0 : 1;
      drawRightWave(extras, y0, wave, pal, 0);

      // Same exclamation alert as the base skin
      const yb = k % 8 < 4 ? 2 : 3;
      extras.rect(pal.CREAM, 3, yb, 5, 8);
      extras.rect(pal.CREAM_S, 3, yb + 7, 5, 1);
      extras.rect(pal.CORAL, 5, yb + 1, 1, 4);
      extras.put(pal.CORAL, 5, yb + 6);

      // Clipboard under the left arm (leaves the tail visible)
      drawClipboard(board, 2, y0 + 5, pal, 1);
      hands.rect(pal.SUIT, 7, y0 + 11, 2, 2);
      hands.put(pal.SUIT_S, 7, y0 + 12);
      hands.rect(pal.SHIRT, 6, y0 + 11, 1, 2);
      hands.rect(pal.CREAM, 4, y0 + 11, 2, 2);
      hands.put(pal.CREAM_S, 4, y0 + 12);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, board, true);
      stampOutlined(target, hands, true);
      flush(ctx, target);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][k % 8];
      const y0 = 12 + dy;

      drawBubble(body, 8, 31, y0, pal);

      // Feet
      body.rect(pal.SHADE, 15, y0 + 15, 2, 3);
      body.put(pal.SHADE, 14, y0 + 17);
      body.rect(pal.SHADE, 23, y0 + 15, 2, 3);
      body.put(pal.SHADE, 25, y0 + 17);

      drawSuit(body, y0, pal, false, 0);
      drawGlasses(body, y0 + 2, pal, 'happy', 0, 0);

      body.rect(pal.BLUSH, 10, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 28, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 17, 22);
      body.row(DARK, y0 + 10, 18, 21);
      body.row(pal.CORAL, y0 + 10, 19, 20);

      const wave = k % 4 < 2 ? 0 : 1;
      if (doGesture) {
        drawClipboard(board, 2, y0 + 5, pal, 3);
        hands.rect(pal.SUIT, 7, y0 + 11, 2, 2);
        hands.put(pal.SUIT_S, 7, y0 + 12);
        hands.rect(pal.SHIRT, 6, y0 + 11, 1, 2);
        hands.rect(pal.CREAM, 4, y0 + 11, 2, 2);
        hands.put(pal.CREAM_S, 4, y0 + 12);

        drawRightWave(extras, y0, wave, pal, 0);
      } else {
        // Clipboard with three green checkmarks held high on the left
        drawClipboard(board, 2, y0 - 1, pal, 3);
        extras.rect(pal.SUIT, 6, y0 + 10, 2, 2);
        extras.rect(pal.SUIT, 5, y0 + 9, 2, 2);
        hands.row(pal.SHIRT, y0 + 9, 5, 6);
        hands.rect(pal.CREAM, 4, y0 + 7, 3, 2);
        hands.put(pal.CREAM_S, 4, y0 + 8);

        // Happy thumbs up on the right (short arm connected to the white cuff)
        extras.rect(pal.SUIT, 32, y0 + 5, 2, 3);
        extras.rect(pal.SUIT_S, 33, y0 + 6, 1, 2);
        extras.rect(pal.SUIT, 33, y0 + 2, 2, 4);
        extras.row(pal.SHIRT, y0 + 1, 33, 34);
        extras.rect(pal.CREAM, 33, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 35, y0);
        extras.rect(pal.CREAM, 33, y0 - 2 - wave, 1, 1 + wave);
      }

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, board, true);
      stampOutlined(target, hands, true);

      const alt = k % 4 < 2 ? 0 : 1;
      drawSparkle(target, pal.EMERALD, 19, 4 + alt, true);
      drawSparkle(target, pal.CORAL, 12, 5 + (1 - alt), false);
      drawSparkle(target, pal.LIGHT, 28, 5 + (1 - alt), false);
      flush(ctx, target);
      return;
    }

    // Working state: smooth 48-frame cycle (blue, yellow, green)
    // Short arms; while writing, clipboard centered; while delegating, folder at hand height
    const turn = Math.floor(f48 / 16);
    const t = f48 % 16;
    const toRight = turn !== 1;
    const cMain = turn === 0 ? pal.BLUE : turn === 1 ? pal.YELLOW : pal.EMERALD;
    const cLight = turn === 0 ? pal.BLUE_L : turn === 1 ? pal.YELLOW_L : pal.EMERALD_L;
    const cShade = turn === 0 ? pal.BLUE_S : turn === 1 ? pal.YELLOW_S : pal.EMERALD_S;
    const checks = turn + (t >= 3 ? 1 : 0);

    const dy = [0, 0, -1, -1, 0, 0, -1, -1][t % 8];
    const y0 = 14 + dy;
    let dx = 0;
    if (!doGesture && t >= 6) {
      if (t === 6 || t === 15) {
        dx = toRight ? -2 : 2;
      } else {
        dx = toRight ? -4 : 4;
      }
    }

    drawBubble(body, 8 + dx, 31 + dx, y0, pal);

    // Steady feet
    body.rect(pal.SHADE, 15 + dx, y0 + 15, 2, 3);
    body.put(pal.SHADE, 14 + dx, y0 + 17);
    body.rect(pal.SHADE, 23 + dx, y0 + 15, 2, 3);
    body.put(pal.SHADE, 25 + dx, y0 + 17);

    drawSuit(body, y0, pal, false, dx);

    if (doGesture) {
      drawGlasses(body, y0 + 2, pal, 'happy', 0, dx);
      body.rect(pal.BLUSH, 10 + dx, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 28 + dx, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 17 + dx, 22 + dx);
      body.row(DARK, y0 + 10, 18 + dx, 21 + dx);
      body.row(pal.CORAL, y0 + 10, 19 + dx, 20 + dx);
    } else {
      const ex = t <= 5 ? 0 : t <= 14 ? (toRight ? 1 : -1) : 0;
      drawGlasses(body, y0 + 2, pal, t === 15 ? 'blink' : 'open', ex, dx);
      body.rect(pal.BLUSH, 10 + dx, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 28 + dx, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 18 + dx, 21 + dx);
      if (t >= 7 && t <= 12) {
        body.row(pal.CORAL, y0 + 10, 19 + dx, 20 + dx);
      }
    }

    const folder = createLayer();

    if (doGesture) {
      drawClipboard(board, 2, y0 + 5, pal, Math.max(1, checks));
      hands.rect(pal.SUIT, 7, y0 + 11, 2, 2);
      hands.put(pal.SUIT_S, 7, y0 + 12);
      hands.rect(pal.SHIRT, 6, y0 + 11, 1, 2);
      hands.rect(pal.CREAM, 4, y0 + 11, 2, 2);
      hands.put(pal.CREAM_S, 4, y0 + 12);

      const wave = k % 4 < 2 ? 0 : 1;
      drawRightWave(extras, y0, wave, pal, 0);
    } else if (t <= 5) {
      // Writing phase: clipboard centered on chest/belly, two short arms
      const cy = y0 + 12;
      const ry = cy + 2 + turn * 2;
      const bx = t % 2;

      drawClipboard(board, 16, cy, pal, checks);

      if (toRight) {
        // Short left hand holds the left edge
        hands.rect(pal.SUIT, 11, y0 + 12, 3, cy + 4 - (y0 + 12) + 1);
        hands.row(pal.SUIT_S, cy + 4, 11, 13);
        hands.rect(pal.SHIRT, 14, cy + 3, 1, 2);
        hands.rect(pal.CREAM, 15, cy + 3, 2, 2);
        hands.put(pal.CREAM_S, 15, cy + 4);

        // Short right hand with pen touches the active line from its side
        hands.rect(pal.SUIT, 26, y0 + 12, 3, ry + 1 - (y0 + 12) + 1);
        hands.row(pal.SUIT_S, ry + 1, 26, 28);
        hands.rect(pal.SHIRT, 25, ry, 1, 2);
        hands.rect(pal.CREAM, 23, ry, 2, 2);
        hands.put(pal.CREAM_S, 24, ry + 1);
        hands.put(pal.PEN_L, 22, ry + 1);
        hands.put(pal.PEN, 21, ry);
        hands.put(DARK, 20 - bx, ry);
      } else {
        // Turn 1: short right hand holds, short left hand writes
        hands.rect(pal.SUIT, 26, y0 + 12, 3, cy + 4 - (y0 + 12) + 1);
        hands.row(pal.SUIT_S, cy + 4, 26, 28);
        hands.rect(pal.SHIRT, 25, cy + 3, 1, 2);
        hands.rect(pal.CREAM, 23, cy + 3, 2, 2);
        hands.put(pal.CREAM_S, 24, cy + 4);

        hands.rect(pal.SUIT, 11, y0 + 12, 3, ry + 1 - (y0 + 12) + 1);
        hands.row(pal.SUIT_S, ry + 1, 11, 13);
        hands.rect(pal.SHIRT, 14, ry, 1, 2);
        hands.rect(pal.CREAM, 15, ry, 2, 2);
        hands.put(pal.CREAM_S, 15, ry + 1);
        hands.put(pal.PEN_L, 17, ry + 1);
        hands.put(pal.PEN, 18, ry);
        hands.put(DARK, 19 + bx, ry);
      }
    } else if (t === 6 || t === 15) {
      // Smooth transition: clipboard moves toward the side (tie visible)
      const cy = y0 + 12;
      if (toRight) {
        drawClipboard(board, 9, cy, pal, checks);
        extras.rect(pal.SUIT, 6, cy + 1, 2, 3);
        hands.rect(pal.SHIRT, 8, cy + 3, 1, 2);
        hands.rect(pal.CREAM, 9, cy + 3, 2, 2);
        hands.put(pal.CREAM_S, 9, cy + 4);

        extras.rect(pal.SUIT, 29, y0 + 11, 2, 3);
        hands.row(pal.SHIRT, y0 + 14, 29, 30);
        hands.rect(pal.CREAM, 29, y0 + 15, 2, 2);
      } else {
        drawClipboard(board, 23, cy, pal, checks);
        extras.rect(pal.SUIT, 32, cy + 1, 2, 3);
        hands.rect(pal.SHIRT, 31, cy + 3, 1, 2);
        hands.rect(pal.CREAM, 29, cy + 3, 2, 2);
        hands.put(pal.CREAM_S, 30, cy + 4);

        extras.rect(pal.SUIT, 9, y0 + 11, 2, 3);
        hands.row(pal.SHIRT, y0 + 14, 9, 10);
        hands.rect(pal.CREAM, 9, y0 + 15, 2, 2);
      }
    } else {
      // Handoff phase (t=7..14): clipboard to one side, short arm points, folder at its height
      const cy = y0 + 12;
      if (toRight) {
        drawClipboard(board, 6, cy, pal, checks);
        extras.rect(pal.SUIT, 4, cy + 1, 2, 3);
        hands.rect(pal.SHIRT, 5, cy + 3, 1, 2);
        hands.rect(pal.CREAM, 6, cy + 3, 2, 2);
        hands.put(pal.CREAM_S, 6, cy + 4);

        extras.rect(pal.SUIT, 27, y0 + 11, 2, 2);
        extras.row(pal.SUIT_S, y0 + 12, 27, 28);
        hands.rect(pal.SHIRT, 29, y0 + 11, 1, 2);
        hands.rect(pal.CREAM, 30, y0 + 11, 1, 2);
        hands.put(pal.CREAM_S, 30, y0 + 12);
        hands.put(pal.CREAM, 31, y0 + 11);

        const xsRight = [28, 29, 30, 31, 32, 34, 35, 36];
        drawClippedFolder(folder, xsRight[t - 7], y0 + 9, cMain, cLight, cShade, pal);
      } else {
        drawClipboard(board, 26, cy, pal, checks);
        extras.rect(pal.SUIT, 34, cy + 1, 2, 3);
        hands.rect(pal.SHIRT, 34, cy + 3, 1, 2);
        hands.rect(pal.CREAM, 32, cy + 3, 2, 2);
        hands.put(pal.CREAM_S, 33, cy + 4);

        extras.rect(pal.SUIT, 11, y0 + 11, 2, 2);
        extras.row(pal.SUIT_S, y0 + 12, 11, 12);
        hands.rect(pal.SHIRT, 10, y0 + 11, 1, 2);
        hands.rect(pal.CREAM, 9, y0 + 11, 1, 2);
        hands.put(pal.CREAM_S, 9, y0 + 12);
        hands.put(pal.CREAM, 8, y0 + 11);

        const xsLeft = [6, 5, 4, 3, 2, 0, -1, -2];
        drawClippedFolder(folder, xsLeft[t - 7], y0 + 9, cMain, cLight, cShade, pal);
      }
    }

    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, board, true);
    stampOutlined(target, folder, true);
    stampOutlined(target, hands, true);
    flush(ctx, target);
  }

  // ==========================================================================
  // Project skin: tinted body with hat and work tool from Gear
  // ==========================================================================
  function projectPalette(look) {
    const base = PALETTES.base;
    if (typeof Gear === 'undefined' || !look || !look.color || !Gear.COLORS[look.color]) {
      return base;
    }
    const col = Gear.COLORS[look.color];
    return {
      MAIN: col.main,
      LIGHT: col.light,
      SHADE: col.shade,
      BLUSH: base.BLUSH,
      CREAM: base.CREAM,
      CREAM_S: base.CREAM_S,
      AMBER: base.AMBER,
      CORAL: base.CORAL,
      WHITE: base.WHITE,
      INK: base.INK,
      INK_L: base.INK_L,
      Z1: col.soft,
      Z2: col.pale,
    };
  }

  function paintProject(ctx, state, frame, gesture, look) {
    const k = normFrame(frame);
    const pal = projectPalette(look);
    const hatId = look && look.hat;
    const toolId = look && look.tool;
    const doGesture = Boolean(gesture) && state !== 'waiting';
    const hasGear = typeof Gear !== 'undefined';

    const target = createLayer();
    const body = createLayer();
    const extras = createLayer();
    const hatLayer = createLayer();

    if (state === 'idle') {
      const breath = k % 8 >= 4 ? 1 : 0;
      const y0 = 20 + breath;

      // Bubble resting and breathing slowly on the ground (base at y=33)
      body.row(pal.LIGHT, y0, 10, 29);
      body.row(pal.MAIN, y0 + 1, 9, 30);
      body.row(pal.MAIN, y0 + 2, 8, 31);
      for (let y = y0 + 3; y <= 31; y++) {
        body.row(pal.MAIN, y, 7, 32);
      }
      body.row(pal.SHADE, 32, 8, 31);
      body.row(pal.SHADE, 33, 9, 30);

      // Highlight and side shade
      body.row(pal.LIGHT, y0 + 1, 9, 14);
      body.row(pal.LIGHT, y0 + 2, 8, 10);
      body.put(pal.LIGHT, 8, y0 + 3);
      for (let y = y0 + 5; y <= 31; y++) {
        body.put(pal.SHADE, 32, y);
      }

      drawTail(body, 6, 33, pal);

      if (doGesture) {
        drawDoneFace(body, 25 + breath, 27 + breath, 29, pal, true);
      } else {
        body.put(DARK, 13, 25 + breath);
        body.row(DARK, 26 + breath, 14, 15);
        body.put(DARK, 16, 25 + breath);
        body.put(DARK, 23, 25 + breath);
        body.row(DARK, 26 + breath, 24, 25);
        body.put(DARK, 26, 25 + breath);
        body.rect(pal.BLUSH, 11, 27 + breath, 2, 1);
        body.rect(pal.BLUSH, 27, 27 + breath, 2, 1);
        body.row(DARK, 29, 19, 20);
      }

      extras.rect(pal.CREAM, 5, 29, 2, 1);
      extras.rect(pal.CREAM_S, 5, 30, 2, 1);

      if (doGesture) {
        const wave = k % 4 < 2 ? 0 : 1;
        extras.rect(pal.MAIN, 33, 25, 2, 2);
        extras.rect(pal.MAIN, 34, 22, 2, 4);
        extras.rect(pal.CREAM, 34 + wave, 19, 3, 2);
        extras.put(pal.CREAM_S, 36 + wave, 20);
      } else {
        extras.rect(pal.CREAM, 33, 29, 2, 1);
        extras.rect(pal.CREAM_S, 33, 30, 2, 1);
      }

      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, y0, k);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);

      if (!doGesture) {
        const zk = Math.floor(k / 4) % 4;
        if (zk > 0) drawZ(target, pal.Z1, 29, 15 - zk * 2);
        if (zk > 1) drawZ(target, pal.Z2, 33, 10 - zk);
      }
      flush(ctx, target);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][k % 8];
      const y0 = 12 + dy;

      drawBubble(body, 8, 31, y0, pal);

      body.rect(pal.SHADE, 15, y0 + 15, 2, 3);
      body.put(pal.SHADE, 14, y0 + 17);
      body.rect(pal.SHADE, 23, y0 + 15, 2, 3);
      body.put(pal.SHADE, 25, y0 + 17);

      body.rect(DARK, 14, y0 + 5, 2, 3);
      body.put(pal.WHITE, 14, y0 + 5);
      body.rect(DARK, 24, y0 + 5, 2, 3);
      body.put(pal.WHITE, 24, y0 + 5);
      body.rect(pal.BLUSH, 12, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 26, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 18, 21);
      body.row(pal.CORAL, y0 + 10, 19, 20);

      extras.rect(pal.CREAM, 4, y0 + 8, 2, 2);
      extras.put(pal.CREAM_S, 5, y0 + 9);
      const wave = k % 4 < 2 ? 0 : 1;
      extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
      extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
      extras.rect(pal.CREAM, 33 + wave, y0 - 1, 3, 2);
      extras.put(pal.CREAM_S, 35 + wave, y0);

      const yb = k % 8 < 4 ? 2 : 3;
      extras.rect(pal.CREAM, 3, yb, 5, 8);
      extras.rect(pal.CREAM_S, 3, yb + 7, 5, 1);
      extras.rect(pal.CORAL, 5, yb + 1, 1, 4);
      extras.put(pal.CORAL, 5, yb + 6);

      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, y0, k);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);
      flush(ctx, target);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][k % 8];
      const y0 = 14 + dy;

      drawBubble(body, 8, 31, y0, pal);

      body.rect(pal.SHADE, 15, y0 + 15, 2, 3);
      body.put(pal.SHADE, 14, y0 + 17);
      body.rect(pal.SHADE, 23, y0 + 15, 2, 3);
      body.put(pal.SHADE, 25, y0 + 17);

      drawDoneFace(body, y0 + 5, y0 + 8, y0 + 9, pal, false);

      const wave = k % 4 < 2 ? 0 : 1;
      if (doGesture) {
        extras.rect(pal.CREAM, 4, y0 + 8, 2, 2);
        extras.put(pal.CREAM_S, 5, y0 + 9);

        extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
        extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
        extras.rect(pal.CREAM, 33 + wave, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 35 + wave, y0);
      } else {
        extras.rect(pal.MAIN, 6, y0 + 5, 2, 2);
        extras.rect(pal.MAIN, 5, y0 + 2, 2, 4);
        extras.rect(pal.CREAM, 3 + wave, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 3 + wave, y0);

        extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
        extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
        extras.rect(pal.CREAM, 34 - wave, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 36 - wave, y0);
      }

      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, y0, k);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);

      const alt = k % 4 < 2 ? 0 : 1;
      drawSparkle(target, pal.AMBER, 19, 3 + alt, false);
      drawSparkle(target, pal.CORAL, 11, 5 + (1 - alt), false);
      drawSparkle(target, pal.LIGHT, 28, 5 + (1 - alt), false);
      flush(ctx, target);
      return;
    }

    // Working state: calm behind tool, at most 1 px vertical movement, short arms
    const dy = k % 8 >= 4 ? -1 : 0;
    const y0 = 10 + dy;
    const hL = k % 4 < 2 ? 0 : 1;
    const hR = 1 - hL;

    drawBubble(body, 8, 31, y0, pal);

    // Feet peeking beneath the tool (bottom outline on row 38)
    body.rect(pal.SHADE, 15, 36, 2, 2);
    body.put(pal.SHADE, 14, 37);
    body.rect(pal.SHADE, 23, 36, 2, 2);
    body.put(pal.SHADE, 25, 37);

    if (doGesture) {
      drawDoneFace(body, y0 + 5, y0 + 8, y0 + 9, pal, false);
    } else {
      if (k === 15) {
        body.rect(DARK, 14, y0 + 6, 2, 1);
        body.rect(DARK, 24, y0 + 6, 2, 1);
      } else {
        body.rect(DARK, 14, y0 + 5, 2, 3);
        body.put(pal.WHITE, 14, y0 + 5);
        body.rect(DARK, 24, y0 + 5, 2, 3);
        body.put(pal.WHITE, 24, y0 + 5);
      }
      body.rect(pal.BLUSH, 12, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 26, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 18, 21);
    }

    const toolLayer = createLayer();
    const hands = createLayer();

    // Short left arm and hand resting on tool
    extras.rect(pal.MAIN, 8, y0 + 12, 2, 3);
    extras.put(pal.SHADE, 9, y0 + 14);
    hands.rect(pal.CREAM, 9, 25 + hL, 3, 2);
    hands.put(pal.CREAM_S, 11, 26 + hL);

    if (doGesture) {
      const wave = k % 4 < 2 ? 0 : 1;
      extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
      extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
      extras.rect(pal.CREAM, 33 + wave, y0 - 1, 3, 2);
      extras.put(pal.CREAM_S, 35 + wave, y0);
    } else {
      // Short right arm and hand resting on tool
      extras.rect(pal.MAIN, 30, y0 + 12, 2, 3);
      extras.put(pal.SHADE, 31, y0 + 14);
      hands.rect(pal.CREAM, 28, 25 + hR, 3, 2);
      hands.put(pal.CREAM_S, 30, 26 + hR);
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
  }

  function paint(ctx, state, frame, gesture = false, skin = 'base', look = null) {
    if (skin === 'boss') {
      paintBoss(ctx, state, frame, gesture);
      return;
    }
    if (skin === 'project') {
      paintProject(ctx, state, frame, gesture, look);
      return;
    }

    const k = normFrame(frame);
    const pal = PALETTES.base;
    const doGesture = Boolean(gesture) && state !== 'waiting';

    const target = createLayer();
    const body = createLayer();
    const extras = createLayer();

    if (state === 'idle') {
      const breath = k % 8 >= 4 ? 1 : 0;
      const y0 = 20 + breath;

      // Bubble resting and breathing slowly on the ground (base at y=33)
      body.row(pal.LIGHT, y0, 10, 29);
      body.row(pal.MAIN, y0 + 1, 9, 30);
      body.row(pal.MAIN, y0 + 2, 8, 31);
      for (let y = y0 + 3; y <= 31; y++) {
        body.row(pal.MAIN, y, 7, 32);
      }
      body.row(pal.SHADE, 32, 8, 31);
      body.row(pal.SHADE, 33, 9, 30);

      // Highlight and side shade
      body.row(pal.LIGHT, y0 + 1, 9, 14);
      body.row(pal.LIGHT, y0 + 2, 8, 10);
      body.put(pal.LIGHT, 8, y0 + 3);
      for (let y = y0 + 5; y <= 31; y++) {
        body.put(pal.SHADE, 32, y);
      }

      // Soft tail identical to the other states
      drawTail(body, 6, 33, pal);

      if (doGesture) {
        drawDoneFace(body, 25 + breath, 27 + breath, 29, pal, true);
      } else {
        // Calm closed eyes and sleeping little mouth
        body.put(DARK, 13, 25 + breath);
        body.row(DARK, 26 + breath, 14, 15);
        body.put(DARK, 16, 25 + breath);
        body.put(DARK, 23, 25 + breath);
        body.row(DARK, 26 + breath, 24, 25);
        body.put(DARK, 26, 25 + breath);
        body.rect(pal.BLUSH, 11, 27 + breath, 2, 1);
        body.rect(pal.BLUSH, 27, 27 + breath, 2, 1);
        body.row(DARK, 29, 19, 20);
      }

      // Tucked left hand
      extras.rect(pal.CREAM, 5, 29, 2, 1);
      extras.rect(pal.CREAM_S, 5, 30, 2, 1);

      if (doGesture) {
        const wave = k % 4 < 2 ? 0 : 1;
        extras.rect(pal.MAIN, 33, 25, 2, 2);
        extras.rect(pal.MAIN, 34, 22, 2, 4);
        extras.rect(pal.CREAM, 34 + wave, 19, 3, 2);
        extras.put(pal.CREAM_S, 36 + wave, 20);
      } else {
        extras.rect(pal.CREAM, 33, 29, 2, 1);
        extras.rect(pal.CREAM_S, 33, 30, 2, 1);
      }

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      if (!doGesture) {
        const zk = Math.floor(k / 4) % 4;
        if (zk > 0) drawZ(target, pal.Z1, 29, 15 - zk * 2);
        if (zk > 1) drawZ(target, pal.Z2, 33, 10 - zk);
      }
      flush(ctx, target);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][k % 8];
      const y0 = 12 + dy;

      drawBubble(body, 8, 31, y0, pal);

      // Feet
      body.rect(pal.SHADE, 15, y0 + 15, 2, 3);
      body.put(pal.SHADE, 14, y0 + 17);
      body.rect(pal.SHADE, 23, y0 + 15, 2, 3);
      body.put(pal.SHADE, 25, y0 + 17);

      // Big attentive eyes, blush and eager mouth
      body.rect(DARK, 14, y0 + 5, 2, 3);
      body.put(pal.WHITE, 14, y0 + 5);
      body.rect(DARK, 24, y0 + 5, 2, 3);
      body.put(pal.WHITE, 24, y0 + 5);
      body.rect(pal.BLUSH, 12, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 26, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 18, 21);
      body.row(pal.CORAL, y0 + 10, 19, 20);

      // Left hand down and right hand raised waving
      extras.rect(pal.CREAM, 4, y0 + 8, 2, 2);
      extras.put(pal.CREAM_S, 5, y0 + 9);
      const wave = k % 4 < 2 ? 0 : 1;
      extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
      extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
      extras.rect(pal.CREAM, 33 + wave, y0 - 1, 3, 2);
      extras.put(pal.CREAM_S, 35 + wave, y0);

      // Attention alert in the top left
      const yb = k % 8 < 4 ? 2 : 3;
      extras.rect(pal.CREAM, 3, yb, 5, 8);
      extras.rect(pal.CREAM_S, 3, yb + 7, 5, 1);
      extras.rect(pal.CORAL, 5, yb + 1, 1, 4);
      extras.put(pal.CORAL, 5, yb + 6);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      flush(ctx, target);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][k % 8];
      const y0 = 12 + dy;

      drawBubble(body, 8, 31, y0, pal);

      // Feet
      body.rect(pal.SHADE, 15, y0 + 15, 2, 3);
      body.put(pal.SHADE, 14, y0 + 17);
      body.rect(pal.SHADE, 23, y0 + 15, 2, 3);
      body.put(pal.SHADE, 25, y0 + 17);

      drawDoneFace(body, y0 + 5, y0 + 8, y0 + 9, pal, false);

      const wave = k % 4 < 2 ? 0 : 1;
      if (doGesture) {
        extras.rect(pal.CREAM, 4, y0 + 8, 2, 2);
        extras.put(pal.CREAM_S, 5, y0 + 9);

        extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
        extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
        extras.rect(pal.CREAM, 33 + wave, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 35 + wave, y0);
      } else {
        extras.rect(pal.MAIN, 6, y0 + 5, 2, 2);
        extras.rect(pal.MAIN, 5, y0 + 2, 2, 4);
        extras.rect(pal.CREAM, 3 + wave, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 3 + wave, y0);

        extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
        extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
        extras.rect(pal.CREAM, 34 - wave, y0 - 1, 3, 2);
        extras.put(pal.CREAM_S, 36 - wave, y0);
      }

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      const alt = k % 4 < 2 ? 0 : 1;
      drawSparkle(target, pal.AMBER, 19, 4 + alt, true);
      drawSparkle(target, pal.CORAL, 11, 6 + (1 - alt), false);
      drawSparkle(target, pal.LIGHT, 28, 6 + (1 - alt), false);
      flush(ctx, target);
      return;
    }

    // Working state (base skin): dark console in front, feet inside 1..38
    const dy = [0, 0, -1, -1, 0, 0, -1, -1][k % 8];
    const y0 = 5 + dy;
    const wa = k % 4 < 2 ? 0 : 1;

    drawBubble(body, 8, 31, y0, pal);

    // Steady feet peeking out beneath the console (bottom outline on row 38)
    body.rect(pal.SHADE, 15, 36, 2, 2);
    body.put(pal.SHADE, 14, 37);
    body.rect(pal.SHADE, 23, 36, 2, 2);
    body.put(pal.SHADE, 25, 37);

    if (doGesture) {
      drawDoneFace(body, y0 + 5, y0 + 8, y0 + 9, pal, false);
    } else {
      // Full face above the console; eyes follow the active node (blink at k=15)
      if (k === 15) {
        body.rect(DARK, 14, y0 + 6, 2, 1);
        body.rect(DARK, 24, y0 + 6, 2, 1);
      } else {
        const ex = k < 5 ? -1 : k >= 9 && k <= 13 ? 1 : 0;
        body.rect(DARK, 14 + ex, y0 + 5, 2, 3);
        body.put(pal.WHITE, 14 + ex, y0 + 5);
        body.rect(DARK, 24 + ex, y0 + 5, 2, 3);
        body.put(pal.WHITE, 24 + ex, y0 + 5);
      }
      body.rect(pal.BLUSH, 12, y0 + 8, 2, 1);
      body.rect(pal.BLUSH, 26, y0 + 8, 2, 1);
      body.row(DARK, y0 + 9, 18, 21);
      if (k >= 10 && k <= 13) {
        body.row(pal.CORAL, y0 + 10, 19, 20);
      }
    }

    // Left arm reaching down toward the console
    extras.rect(pal.MAIN, 13, y0 + 15, 2, 23 - (y0 + 15) + 1);
    extras.rect(pal.SHADE, 14, y0 + 15, 1, 23 - (y0 + 15));

    // Console / dark panel in front
    const panel = createLayer();
    panel.rect(pal.INK, 8, 24, 24, 11);
    panel.row(pal.INK_L, 24, 8, 31);
    panel.rect(DARK, 10, 26, 20, 7);

    // Three nodes lighting up one by one
    panel.rect(pal.LIGHT, 11, 29, 2, 2);
    if (k <= 1 || (k >= 10 && k <= 13)) {
      panel.put(pal.WHITE, 11, 29);
    }

    panel.rect(k >= 4 ? pal.LIGHT : pal.INK_L, 19, 26, 2, 2);
    if (k === 4 || k === 5 || (k >= 10 && k <= 13)) {
      panel.put(pal.WHITE, 19, 26);
    }

    panel.rect(k >= 9 ? pal.AMBER : pal.INK_L, 27, 29, 2, 2);
    if (k >= 9 && k <= 13) {
      panel.put(pal.WHITE, 27, 29);
    }

    // Paths connecting the nodes step by step
    const bridgeA = [[13, 28], [14, 28], [15, 27], [16, 27], [17, 27], [18, 26]];
    const bridgeB = [[21, 26], [22, 27], [23, 27], [24, 27], [25, 28], [26, 28]];
    const nA = k < 5 ? Math.min(6, k + 2) : 6;
    const nB = k < 5 ? 0 : k < 10 ? Math.min(6, k - 3) : 6;

    for (let i = 0; i < nA; i++) {
      panel.put(k < 5 && i === nA - 1 ? pal.WHITE : pal.LIGHT, bridgeA[i][0], bridgeA[i][1]);
    }
    for (let i = 0; i < nB; i++) {
      panel.put(k < 10 && i === nB - 1 ? pal.WHITE : pal.AMBER, bridgeB[i][0], bridgeB[i][1]);
    }

    // Circuit closure on the bottom line
    if (k >= 10 && k <= 13) {
      panel.row(pal.CORAL, 31, 14, 25);
    } else if (k >= 14) {
      panel.row(pal.LIGHT, 31, 14, 25);
    }

    // Cream hands resting on the console
    const hands = createLayer();
    hands.rect(pal.CREAM, 12, 23, 3, 2);
    hands.put(pal.CREAM_S, 14, 24);

    if (doGesture) {
      const wave = k % 4 < 2 ? 0 : 1;
      extras.rect(pal.MAIN, 32, y0 + 5, 2, 2);
      extras.rect(pal.MAIN, 33, y0 + 2, 2, 4);
      extras.rect(pal.CREAM, 33 + wave, y0 - 1, 3, 2);
      extras.put(pal.CREAM_S, 35 + wave, y0);
    } else {
      // Short simple right arm from the side to the tool
      const rightArmH = (23 + wa) - (y0 + 13) + 1;
      extras.rect(pal.MAIN, 30, y0 + 13, 2, rightArmH);
      extras.rect(pal.SHADE, 31, y0 + 13, 1, rightArmH - 1);

      hands.put(pal.AMBER, 32, 22 + wa);
      hands.rect(pal.CREAM, 29, 23 + wa, 3, 2);
      hands.row(pal.CREAM_S, 24 + wa, 30, 31);
      hands.put(pal.AMBER, 29, 25 + wa);
      hands.put(pal.AMBER, 28, 26 + wa);
      hands.put(pal.CORAL, 27, 26 + wa);
    }

    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, panel, true);
    stampOutlined(target, hands, true);

    // Golden sparkle when the connection closes
    if (!doGesture && k >= 10 && k <= 13) {
      drawSparkle(target, pal.AMBER, 35, 6, true);
      target.put(pal.CORAL, 37, 4);
    }

    flush(ctx, target);
  }

  return { paint, N, skins };
})();
