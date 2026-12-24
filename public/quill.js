'use strict';
// Quill and its boss version: the orange owl on a 40x40 grid with a #1c282c outline drawn in code.
const Quill = (() => {
  const N = 40;
  const OUTLINE = '#1c282c';
  const CREAM = '#f6eedc';
  const CREAM_SHADE = '#dcd0b8';
  const GOLD = '#e8b44c';
  const GOLD_SHADE = '#b88324';
  const BLUSH = '#e88b98';
  const WHITE = '#ffffff';
  const WOOD = '#7a5438';
  const INK = '#3a3042';

  const SKINS = {
    base: {
      main: '#ee8434', light: '#ffbd7d', shade: '#b0521f',
      wing: '#ee8434', wingLight: '#ffbd7d', wingShade: '#b0521f',
      z1: '#f7bd8f', z2: '#f8d8c4', sparkle: '#ffbd7d', alert: '#ee8434',
    },
    boss: {
      main: '#ee8434', light: '#ffbd7d', shade: '#b0521f',
      wing: '#26324d', wingLight: '#3a4a6e', wingShade: '#182036',
      z1: '#f7bd8f', z2: '#f8d8c4', sparkle: '#ffbd7d', alert: '#ee8434',
    },
  };

  const skins = ['base', 'boss', 'project'];

  function mod(n, m) {
    const x = Math.floor(Number(n) || 0);
    return ((x % m) + m) % m;
  }

  // Reusable layers to avoid array allocations on every frame
  function createLayer() {
    const buf = new Array(N * N);
    buf.fill(null);

    const clear = () => {
      buf.fill(null);
    };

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
        const iy = y0 + dy;
        if (iy < 1 || iy > N - 2) continue;
        const rowOffset = iy * N;
        for (let dx = 0; dx < iw; dx++) {
          const ix = x0 + dx;
          if (ix >= 1 && ix <= N - 2) {
            buf[rowOffset + ix] = c;
          }
        }
      }
    };

    const row = (c, y, x0, x1) => {
      const iy = Math.round(y);
      if (iy < 1 || iy > N - 2) return;
      const a = Math.max(1, Math.round(Math.min(x0, x1)));
      const b = Math.min(N - 2, Math.round(Math.max(x0, x1)));
      const rowOffset = iy * N;
      for (let x = a; x <= b; x++) {
        buf[rowOffset + x] = c;
      }
    };

    return { buf, clear, put, rect, row };
  }

  const target = createLayer();
  const body = createLayer();
  const extras = createLayer();
  const tool = createLayer();
  const hat = createLayer();
  const hands = createLayer();
  const borderIdx = new Uint16Array(N * N);

  function stampOutlined(dest, layer, respectExisting) {
    const d = dest.buf;
    const s = layer.buf;
    let borderLen = 0;

    for (let y = 0; y < N; y++) {
      const rowOffset = y * N;
      for (let x = 0; x < N; x++) {
        const i = rowOffset + x;
        if (s[i] !== null) continue;
        if (!respectExisting && d[i] !== null) continue;
        const touches =
          (x > 0 && s[i - 1] !== null) ||
          (x < N - 1 && s[i + 1] !== null) ||
          (y > 0 && s[i - N] !== null) ||
          (y < N - 1 && s[i + N] !== null);
        if (touches) {
          borderIdx[borderLen++] = i;
        }
      }
    }

    for (let i = 0; i < borderLen; i++) {
      d[borderIdx[i]] = OUTLINE;
    }
    for (let i = 0; i < N * N; i++) {
      if (s[i] !== null) d[i] = s[i];
    }
  }

  function flush(ctx, layer) {
    const buf = layer.buf;
    ctx.clearRect(0, 0, N, N);
    for (let y = 0; y < N; y++) {
      const rowOffset = y * N;
      let x = 0;
      while (x < N) {
        const c = buf[rowOffset + x];
        if (c === null) {
          x++;
          continue;
        }
        let end = x + 1;
        while (end < N && buf[rowOffset + end] === c) end++;
        ctx.fillStyle = c;
        ctx.fillRect(x, y, end - x, 1);
        x = end;
      }
    }
  }

  function drawZ(dest, c, x, y) {
    dest.row(c, y, x, x + 2);
    dest.put(c, x + 1, y + 1);
    dest.row(c, y + 2, x, x + 2);
  }

  function drawSparkle(dest, c, x, y) {
    dest.put(WHITE, x, y);
    dest.put(c, x + 1, y);
    dest.put(c, x, y + 1);
    dest.put(c, x + 1, y + 1);
  }

  // Exact silhouette of Quill taken from the base design
  function traceOwl(L, y0, s, withBaseChest) {
    // Ear tufts
    L.row(s.light, y0, 12, 13);
    L.put(s.main, 14, y0);
    L.row(s.main, y0, 25, 26);
    L.put(s.shade, 27, y0);
    L.row(s.main, y0 + 1, 11, 15);
    L.row(s.light, y0 + 1, 11, 12);
    L.row(s.main, y0 + 1, 24, 28);
    L.put(s.shade, 28, y0 + 1);

    // Rounded head and body
    L.row(s.main, y0 + 2, 11, 28);
    L.row(s.light, y0 + 2, 11, 15);
    L.row(s.shade, y0 + 2, 27, 28);
    for (let y = y0 + 3; y <= y0 + 14; y++) {
      L.row(s.main, y, 10, 29);
    }
    L.row(s.main, y0 + 15, 11, 28);
    L.row(s.main, y0 + 16, 12, 27);
    L.row(s.shade, y0 + 17, 13, 26);
    L.row(s.shade, y0 + 18, 15, 24);

    // Left highlight and right shade
    L.row(s.light, y0 + 3, 10, 12);
    for (let y = y0 + 4; y <= y0 + 9; y++) {
      L.put(s.light, 10, y);
    }
    for (let y = y0 + 4; y <= y0 + 14; y++) {
      L.put(s.shade, 29, y);
    }
    for (let y = y0 + 5; y <= y0 + 13; y++) {
      L.put(s.shade, 28, y);
    }
    L.put(s.shade, 28, y0 + 15);
    L.put(s.shade, 27, y0 + 15);
    L.row(s.shade, y0 + 16, 25, 27);

    // Heart-shaped cream facial disc
    L.row(CREAM, y0 + 4, 13, 18);
    L.row(CREAM, y0 + 4, 21, 26);
    L.row(CREAM, y0 + 5, 12, 27);
    for (let y = y0 + 6; y <= y0 + 10; y++) {
      L.row(CREAM, y, 11, 28);
    }
    L.row(CREAM, y0 + 11, 12, 27);
    L.row(CREAM, y0 + 12, 14, 25);
    L.put(CREAM_SHADE, 28, y0 + 10);
    L.row(CREAM_SHADE, y0 + 11, 26, 27);
    L.row(CREAM_SHADE, y0 + 12, 22, 25);

    // Cream chest
    L.row(CREAM, y0 + 14, 15, 24);
    L.row(CREAM, y0 + 15, 14, 25);
    L.row(CREAM_SHADE, y0 + 16, 15, 24);
    if (withBaseChest) {
      L.put(s.shade, 16, y0 + 15);
      L.put(s.shade, 20, y0 + 15);
      L.put(s.shade, 23, y0 + 15);
      L.put(s.main, 18, y0 + 16);
      L.put(s.main, 21, y0 + 16);
    }
  }

  function drawFeet(L, y0) {
    L.rect(GOLD, 15, y0 + 19, 2, 2);
    L.put(GOLD_SHADE, 14, y0 + 20);
    L.rect(GOLD, 23, y0 + 19, 2, 2);
    L.put(GOLD_SHADE, 25, y0 + 20);
  }

  function drawWorkingEyes(L, y0, ex, blinking) {
    if (blinking) {
      L.rect(OUTLINE, 14, y0 + 7, 2, 1);
      L.rect(OUTLINE, 24, y0 + 7, 2, 1);
    } else {
      L.rect(OUTLINE, 14 + ex, y0 + 6, 2, 3);
      L.put(WHITE, 14 + ex, y0 + 6);
      L.rect(OUTLINE, 24 + ex, y0 + 6, 2, 3);
      L.put(WHITE, 24 + ex, y0 + 6);
    }
    L.rect(BLUSH, 12, y0 + 9, 2, 1);
    L.rect(BLUSH, 26, y0 + 9, 2, 1);
    L.put(GOLD, 19, y0 + 8);
    L.put(GOLD_SHADE, 20, y0 + 8);
    L.row(OUTLINE, y0 + 10, 18, 21);
  }

  function drawWavingWing(E, y0, s, frame) {
    E.rect(s.wing, 7, y0 + 9, 3, 5);
    E.rect(s.wingShade, 7, y0 + 13, 3, 2);
    const wave = mod(frame, 4) < 2 ? 0 : 1;
    E.rect(s.wing, 30, y0 + 8, 2, 4);
    E.rect(s.wing, 31, y0 + 5, 3, 4);
    E.rect(s.wingLight, 32 + wave, y0 + 2, 3, 3);
    E.put(s.wingShade, 34 + wave, y0 + 4);
  }

  // Exclusive helpers for the boss skin (office director in a suit)
  const BOSS_NAVY = '#26324d';
  const BOSS_LAPEL = '#3a4a6e';
  const BOSS_SHADE = '#182036';
  const BOSS_SHIRT = '#f8fbff';
  const BOSS_TIE = '#c8372d';
  const BOSS_KNOT = '#9e241c';
  const BOSS_PIN = '#e0a91f';

  function drawBossGlasses(L, y0, mode, ex, blinking) {
    const LENS = '#e6f4fc';
    const SHINE = '#f7fcff';

    // Dark rectangular frame with bridge and light lenses
    L.row(OUTLINE, y0 + 5, 11, 17);
    L.row(OUTLINE, y0 + 9, 11, 17);
    L.rect(OUTLINE, 11, y0 + 5, 1, 5);
    L.rect(OUTLINE, 17, y0 + 5, 1, 5);
    L.rect(LENS, 12, y0 + 6, 5, 3);
    L.put(SHINE, 12, y0 + 6);

    L.row(OUTLINE, y0 + 5, 22, 28);
    L.row(OUTLINE, y0 + 9, 22, 28);
    L.rect(OUTLINE, 22, y0 + 5, 1, 5);
    L.rect(OUTLINE, 28, y0 + 5, 1, 5);
    L.rect(LENS, 23, y0 + 6, 5, 3);
    L.put(SHINE, 23, y0 + 6);

    L.row(OUTLINE, y0 + 6, 18, 21);

    if (mode === 'idle') {
      L.row(OUTLINE, y0 + 7, 13, 15);
      L.row(OUTLINE, y0 + 7, 24, 26);
      return;
    }

    if (mode === 'done') {
      L.put(OUTLINE, 13, y0 + 8);
      L.put(OUTLINE, 14, y0 + 7);
      L.put(OUTLINE, 15, y0 + 8);
      L.put(OUTLINE, 24, y0 + 8);
      L.put(OUTLINE, 25, y0 + 7);
      L.put(OUTLINE, 26, y0 + 8);
      return;
    }

    if (blinking) {
      L.row(OUTLINE, y0 + 7, 14, 15);
      L.row(OUTLINE, y0 + 7, 24, 25);
      return;
    }

    L.rect(OUTLINE, 14 + ex, y0 + 6, 2, 3);
    L.put(WHITE, 14 + ex, y0 + 6);
    L.rect(OUTLINE, 24 + ex, y0 + 6, 2, 3);
    L.put(WHITE, 24 + ex, y0 + 6);
  }

  function drawBossSuit(L, y0, sleeping) {
    if (sleeping) {
      L.row(BOSS_NAVY, 30, 9, 12);
      L.row(BOSS_NAVY, 30, 27, 29);
      L.put(BOSS_SHADE, 30, 30);

      L.row(BOSS_NAVY, 31, 9, 15);
      L.row(BOSS_NAVY, 31, 24, 29);
      L.put(BOSS_SHADE, 30, 31);
      L.put(BOSS_LAPEL, 16, 31);
      L.put(BOSS_LAPEL, 23, 31);
      L.row(BOSS_SHIRT, 31, 17, 22);
      L.row(BOSS_TIE, 31, 19, 20);

      L.row(BOSS_NAVY, 32, 10, 16);
      L.row(BOSS_NAVY, 32, 23, 28);
      L.put(BOSS_SHADE, 29, 32);
      L.put(BOSS_LAPEL, 17, 32);
      L.put(BOSS_LAPEL, 22, 32);
      L.row(BOSS_SHIRT, 32, 18, 21);
      L.row(BOSS_TIE, 32, 19, 20);
      L.row(BOSS_PIN, 32, 25, 26);

      L.row(BOSS_SHADE, 33, 11, 28);
      L.row(BOSS_TIE, 33, 19, 20);
      return;
    }

    // Open V navy jacket with lapels, white shirt and 2 px red tie
    L.row(BOSS_NAVY, y0 + 13, 10, 27);
    L.row(BOSS_SHADE, y0 + 13, 28, 29);
    L.row(BOSS_LAPEL, y0 + 13, 14, 15);
    L.row(BOSS_LAPEL, y0 + 13, 24, 25);
    L.row(BOSS_SHIRT, y0 + 13, 16, 23);
    L.row(BOSS_TIE, y0 + 13, 19, 20);

    L.row(BOSS_NAVY, y0 + 14, 10, 27);
    L.row(BOSS_SHADE, y0 + 14, 28, 29);
    L.row(BOSS_LAPEL, y0 + 14, 15, 16);
    L.row(BOSS_LAPEL, y0 + 14, 23, 24);
    L.row(BOSS_SHIRT, y0 + 14, 17, 22);
    L.row(BOSS_KNOT, y0 + 14, 19, 20);

    L.row(BOSS_NAVY, y0 + 15, 11, 27);
    L.put(BOSS_SHADE, 28, y0 + 15);
    L.put(BOSS_LAPEL, 16, y0 + 15);
    L.put(BOSS_LAPEL, 23, y0 + 15);
    L.row(BOSS_SHIRT, y0 + 15, 17, 22);
    L.row(BOSS_TIE, y0 + 15, 19, 20);

    L.row(BOSS_NAVY, y0 + 16, 12, 25);
    L.row(BOSS_SHADE, y0 + 16, 26, 27);
    L.put(BOSS_LAPEL, 17, y0 + 16);
    L.put(BOSS_LAPEL, 22, y0 + 16);
    L.row(BOSS_SHIRT, y0 + 16, 18, 21);
    L.row(BOSS_TIE, y0 + 16, 19, 20);

    L.row(BOSS_NAVY, y0 + 17, 13, 24);
    L.row(BOSS_SHADE, y0 + 17, 25, 26);
    L.put(BOSS_LAPEL, 18, y0 + 17);
    L.put(BOSS_LAPEL, 21, y0 + 17);
    L.row(BOSS_TIE, y0 + 17, 19, 20);

    L.row(BOSS_SHADE, y0 + 18, 15, 24);

    // Pocket and gold pen/pin (the only gold on the suit, 2 px)
    L.row(BOSS_LAPEL, y0 + 16, 24, 26);
    L.rect(BOSS_PIN, 25, y0 + 14, 1, 2);
  }

  function drawClipboard(L, cx, cy, checks) {
    // 9 wide x 10 tall
    L.row('#b8c5cc', cy, cx + 2, cx + 6);
    L.row('#dce5ea', cy, cx + 3, cx + 5);
    L.rect('#8a5a34', cx, cy + 1, 9, 9);
    L.rect('#5e3a1e', cx + 8, cy + 1, 1, 9);
    L.row('#5e3a1e', cy + 9, cx, cx + 8);
    L.row('#7d8c94', cy + 1, cx + 2, cx + 6);
    L.rect(BOSS_SHIRT, cx + 1, cy + 2, 7, 7);

    for (let i = 0; i < 3; i++) {
      const ry = cy + 3 + i * 2;
      L.row('#7f8b90', ry, cx + 4, cx + 6);
      if (i < checks) {
        L.put('#2e9e4f', cx + 2, ry);
        L.put('#47c46a', cx + 3, ry - 1);
      } else {
        L.put('#b0bcc2', cx + 2, ry);
      }
    }
  }

  function drawFolder(L, fx, fy, colorIdx) {
    // 6x5 folder clipped inside 2..37 so it never touches the outer edge
    const palettes = [
      ['#3f8fd6', '#7ec4f0', '#26659e'], // blue
      ['#e8b830', '#ffe27a', '#b58918'], // yellow
      ['#45a85a', '#7fd690', '#2b783c'], // green
    ];
    const pal = palettes[colorIdx % 3];
    const mid = pal[0];
    const light = pal[1];
    const shade = pal[2];
    const cPut = (c, x, y) => {
      if (x >= 2 && x <= 37 && y >= 2 && y <= 37) L.put(c, x, y);
    };

    cPut(mid, fx + 1, fy);
    cPut(mid, fx + 2, fy);
    for (let dx = 0; dx < 6; dx++) {
      cPut(light, fx + dx, fy + 1);
      cPut(mid, fx + dx, fy + 2);
      cPut(mid, fx + dx, fy + 3);
      cPut(shade, fx + dx, fy + 4);
    }
    cPut(BOSS_SHIRT, fx + 1, fy + 2);
    cPut(BOSS_SHIRT, fx + 2, fy + 2);
    cPut(BOSS_SHIRT, fx + 3, fy + 2);
  }

  function drawBossWavingArm(E, y0, s, frame) {
    const wave = mod(frame, 4) < 2 ? 0 : 1;
    E.rect(BOSS_NAVY, 30, y0 + 8, 2, 4);
    E.rect(BOSS_NAVY, 31, y0 + 6, 3, 3);
    E.put(BOSS_LAPEL, 31, y0 + 6);
    E.put(BOSS_SHADE, 33, y0 + 8);
    E.row(BOSS_SHIRT, y0 + 5, 32 + wave, 33 + wave);
    E.rect(s.main, 32 + wave, y0 + 2, 3, 3);
    E.put(s.light, 32 + wave, y0 + 2);
    E.put(s.shade, 34 + wave, y0 + 4);
  }

  function paintBoss(s, state, frame, gesture) {
    // Gesture: faces forward and waves in executive suit
    if (gesture && state !== 'waiting') {
      const dy = [0, -1, 0, 0][mod(frame, 4)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, false);
      drawFeet(body, y0);
      drawBossSuit(body, y0, false);
      drawBossGlasses(body, y0, 'gesture', 0, false);
      body.rect(BLUSH, 12, y0 + 10, 2, 1);
      body.rect(BLUSH, 26, y0 + 10, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      // Tucked left sleeve with white cuff and orange hand
      extras.rect(BOSS_NAVY, 7, y0 + 9, 3, 4);
      extras.put(BOSS_LAPEL, 7, y0 + 9);
      extras.put(BOSS_SHADE, 9, y0 + 12);
      extras.row(BOSS_SHIRT, y0 + 13, 7, 9);
      extras.row(s.main, y0 + 14, 7, 9);
      extras.put(s.shade, 9, y0 + 14);

      drawBossWavingArm(extras, y0, s, frame);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      return;
    }

    if (state === 'idle') {
      const breath = mod(frame, 8) >= 4 ? 1 : 0;
      const y0 = 18 + breath;

      body.row(s.light, y0, 11, 13);
      body.row(s.main, y0, 26, 28);
      body.row(s.main, y0 + 1, 10, 15);
      body.row(s.main, y0 + 1, 24, 29);
      body.row(s.main, y0 + 2, 10, 29);
      body.row(s.light, y0 + 2, 10, 14);
      for (let y = y0 + 3; y <= 31; y++) {
        body.row(s.main, y, 9, 30);
      }
      body.row(s.shade, 32, 10, 29);
      body.row(s.shade, 33, 11, 28);
      for (let y = y0 + 4; y <= 31; y++) {
        body.put(s.shade, 30, y);
      }

      // Wide cream facial disc
      body.row(CREAM, 22 + breath, 13, 18);
      body.row(CREAM, 22 + breath, 21, 26);
      body.row(CREAM, 23 + breath, 12, 27);
      for (let y = 24 + breath; y <= 29; y++) {
        body.row(CREAM, y, 11, 28);
      }
      body.row(CREAM_SHADE, 30, 13, 26);

      drawBossSuit(body, y0, true);
      drawBossGlasses(body, y0, 'idle', 0, false);
      body.rect(BLUSH, 12, 28 + breath, 2, 1);
      body.rect(BLUSH, 26, 28 + breath, 2, 1);
      body.put(GOLD, 19, 27 + breath);
      body.put(GOLD_SHADE, 20, 27 + breath);
      body.row(OUTLINE, 29, 19, 20);

      // Tucked navy sleeves with white cuffs and orange wing tips
      extras.rect(BOSS_NAVY, 7, 26, 2, 4);
      extras.put(BOSS_SHADE, 7, 29);
      extras.row(BOSS_SHIRT, 30, 7, 8);
      extras.row(s.main, 31, 7, 8);
      extras.put(s.shade, 7, 31);

      extras.rect(BOSS_NAVY, 31, 26, 2, 4);
      extras.put(BOSS_SHADE, 32, 29);
      extras.row(BOSS_SHIRT, 30, 31, 32);
      extras.row(s.main, 31, 31, 32);
      extras.put(s.shade, 32, 31);

      extras.row(GOLD, 34, 14, 16);
      extras.row(GOLD, 34, 23, 25);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      const zk = Math.floor(mod(frame, 16) / 4) % 4;
      if (zk > 0) drawZ(target, s.z1, 29, 15 - zk * 2);
      if (zk > 1) drawZ(target, s.z2, 33, 10 - zk);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][mod(frame, 8)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, false);
      drawFeet(body, y0);
      drawBossSuit(body, y0, false);
      drawBossGlasses(body, y0, 'waiting', 0, false);
      body.rect(BLUSH, 12, y0 + 10, 2, 1);
      body.rect(BLUSH, 26, y0 + 10, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      drawBossWavingArm(extras, y0, s, frame);

      // Same attention badge as the base skin
      const yb = mod(frame, 8) < 4 ? 3 : 4;
      extras.rect(CREAM, 3, yb, 5, 8);
      extras.rect(CREAM_SHADE, 3, yb + 7, 5, 1);
      extras.rect(s.alert, 5, yb + 1, 1, 4);
      extras.put(s.alert, 5, yb + 6);

      // Clipboard under the left arm
      drawClipboard(tool, 3, y0 + 11, 1);
      tool.rect(BOSS_NAVY, 8, y0 + 12, 3, 4);
      tool.put(BOSS_LAPEL, 8, y0 + 12);
      tool.put(BOSS_SHADE, 10, y0 + 15);
      tool.rect(BOSS_SHIRT, 7, y0 + 14, 1, 2);
      tool.rect(s.main, 5, y0 + 14, 2, 3);
      tool.put(s.light, 5, y0 + 14);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, tool, true);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][mod(frame, 8)];
      const y0 = 12 + dy;
      const flap = mod(frame, 4) < 2 ? 0 : 1;
      traceOwl(body, y0, s, false);
      drawFeet(body, y0);
      drawBossSuit(body, y0, false);
      drawBossGlasses(body, y0, 'done', 0, false);
      body.rect(BLUSH, 12, y0 + 10, 2, 1);
      body.rect(BLUSH, 26, y0 + 10, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 17, 22);
      body.row(OUTLINE, y0 + 11, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      // Right arm raised with thumbs up
      extras.rect(BOSS_NAVY, 30, y0 + 10, 2, 4);
      extras.rect(BOSS_NAVY, 31, y0 + 8 - flap, 3, 3);
      extras.put(BOSS_LAPEL, 31, y0 + 8 - flap);
      extras.row(BOSS_SHIRT, y0 + 7 - flap, 32, 34);
      extras.rect(s.main, 32, y0 + 4 - flap, 4, 3);
      extras.put(s.shade, 35, y0 + 6 - flap);
      extras.rect(s.main, 32, y0 + 2 - flap, 2, 2);
      extras.put(s.light, 32, y0 + 2 - flap);

      // Clipboard held up with three green checkmarks
      const cy = y0 + 5 - flap;
      drawClipboard(tool, 2, cy, 3);
      tool.rect(BOSS_NAVY, 8, y0 + 12, 3, 4);
      tool.rect(BOSS_NAVY, 7, cy + 8, 3, Math.max(2, y0 + 13 - (cy + 8) + 1));
      tool.rect(BOSS_SHIRT, 7, cy + 8, 2, 2);
      tool.rect(s.main, 5, cy + 8, 2, 2);
      tool.put(s.light, 5, cy + 8);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, tool, true);

      const shift = mod(frame, 4) < 2 ? 0 : 1;
      drawSparkle(target, '#47c46a', 19, 4 + shift);
      drawSparkle(target, BLUSH, 13, 6 + (1 - shift));
      drawSparkle(target, s.light, 27, 6 + (1 - shift));
      return;
    }

    // Working state: delegates tasks in a 48-frame cycle (frame mod 48)
    const k = mod(frame, 48);
    const turn = Math.floor(k / 16); // 0: blue right, 1: yellow left, 2: green right
    const sub = k % 16;
    const toRight = turn !== 1;
    const y0 = 10;

    const ex = sub < 6 ? 0 : sub <= 13 ? (toRight ? 1 : -1) : 0;
    traceOwl(body, y0, s, false);
    drawFeet(body, y0);
    drawBossSuit(body, y0, false);
    drawBossGlasses(body, y0, 'working', ex, sub === 15);
    body.rect(BLUSH, 12, y0 + 10, 2, 1);
    body.rect(BLUSH, 26, y0 + 10, 2, 1);
    body.put(GOLD, 19, y0 + 8);
    body.put(GOLD_SHADE, 20, y0 + 8);
    body.row(OUTLINE, y0 + 10, 18, 21);

    if (sub <= 5) {
      // While writing, brings the clipboard forward with two short arms
      const cx = toRight ? 16 : 15;
      const cy = 25;
      const checks = turn + (sub >= 4 ? 1 : 0);
      const ry = cy + 3 + turn * 2;
      drawClipboard(tool, cx, cy, checks);

      if (toRight) {
        // Short left hand holds the clipboard
        tool.rect(BOSS_NAVY, 10, 25, 4, 4);
        tool.put(BOSS_LAPEL, 10, 25);
        tool.put(BOSS_SHADE, 10, 28);
        tool.rect(BOSS_SHIRT, 14, 27, 1, 2);
        tool.rect(s.main, 15, 27, 2, 3);
        tool.put(s.light, 15, 27);

        // Short right hand checks the line from its side with the pen
        const handY = Math.min(31, ry);
        const nibX = sub >= 4 ? 20 : 19;
        tool.rect(BOSS_NAVY, 26, 25, 4, Math.max(4, handY - 24));
        tool.put(BOSS_LAPEL, 29, 25);
        tool.put(BOSS_SHADE, 29, handY);
        tool.rect(BOSS_SHIRT, 25, handY, 1, 2);
        tool.rect(s.main, 23, handY, 2, 2);
        tool.put(s.light, 23, handY);
        tool.put(BOSS_NAVY, 22, ry);
        tool.put(BOSS_NAVY, 21, ry);
        if (nibX < 20) tool.put(BOSS_NAVY, 20, ry);
        tool.put(OUTLINE, nibX, ry);
      } else {
        // Short right hand holds the clipboard
        tool.rect(BOSS_NAVY, 26, 25, 4, 4);
        tool.put(BOSS_LAPEL, 29, 25);
        tool.put(BOSS_SHADE, 29, 28);
        tool.rect(BOSS_SHIRT, 25, 27, 1, 2);
        tool.rect(s.main, 23, 27, 2, 3);
        tool.put(s.light, 24, 27);

        // Short left hand checks the line from its side with the pen
        tool.rect(BOSS_NAVY, 10, 25, 4, 6);
        tool.put(BOSS_LAPEL, 10, 25);
        tool.put(BOSS_SHADE, 10, 30);
        tool.rect(BOSS_SHIRT, 14, 29, 1, 2);
        tool.rect(s.main, 15, 29, 2, 2);
        tool.put(s.light, 15, 29);
        if (sub < 4) {
          tool.put(OUTLINE, 17, 30);
        } else {
          tool.put(BOSS_NAVY, 17, 31);
          tool.put(OUTLINE, 18, 30);
        }
      }
    } else {
      // Then returns the clipboard to the side; the tie stays visible
      const cx = toRight ? 4 : 27;
      const cy = 24;
      drawClipboard(tool, cx, cy, turn + 1);

      if (toRight) {
        tool.rect(BOSS_NAVY, 9, 24, 3, 3);
        tool.put(BOSS_LAPEL, 9, 24);
        tool.row(BOSS_SHIRT, 27, 9, 11);
        tool.rect(s.main, 9, 28, 3, 2);
        tool.put(s.light, 9, 28);
      } else {
        tool.rect(BOSS_NAVY, 28, 24, 2, 3);
        tool.put(BOSS_LAPEL, 29, 24);
        tool.row(BOSS_SHIRT, 27, 27, 28);
        tool.rect(s.main, 27, 28, 2, 2);
        tool.put(s.light, 28, 28);
      }

      if (sub <= 13) {
        // Points with a short firm arm while the folder travels on its own
        const step = sub - 6;
        if (toRight) {
          tool.rect(BOSS_NAVY, 29, 23, 3, 3);
          tool.row(BOSS_LAPEL, 23, 29, 31);
          tool.row(BOSS_SHADE, 25, 30, 31);
          tool.rect(BOSS_SHIRT, 32, 23, 1, 3);
          tool.rect(s.main, 33, 23, 2, 3);
          tool.put(s.light, 33, 23);
          tool.put(s.shade, 34, 25);
          tool.put(s.main, 35, 24);
          drawFolder(tool, 30 + step, 27, turn);
        } else {
          tool.rect(BOSS_NAVY, 8, 23, 3, 3);
          tool.row(BOSS_LAPEL, 23, 8, 10);
          tool.row(BOSS_SHADE, 25, 8, 9);
          tool.rect(BOSS_SHIRT, 7, 23, 1, 3);
          tool.rect(s.main, 5, 23, 2, 3);
          tool.put(s.light, 5, 23);
          tool.put(s.shade, 5, 25);
          tool.put(s.main, 4, 24);
          drawFolder(tool, 4 - step, 27, turn);
        }
      } else {
        // Brief pause holding the pen with a short arm
        if (toRight) {
          tool.rect(BOSS_NAVY, 29, 24, 3, 3);
          tool.put(BOSS_SHADE, 31, 26);
          tool.row(BOSS_SHIRT, 27, 29, 31);
          tool.rect(s.main, 29, 28, 3, 2);
          tool.put(s.light, 29, 28);
          tool.put(BOSS_NAVY, 31, 27);
          tool.put(OUTLINE, 32, 28);
        } else {
          tool.rect(BOSS_NAVY, 8, 24, 3, 3);
          tool.put(BOSS_SHADE, 8, 26);
          tool.row(BOSS_SHIRT, 27, 8, 10);
          tool.rect(s.main, 8, 28, 3, 2);
          tool.put(s.light, 8, 28);
          tool.put(BOSS_NAVY, 8, 27);
          tool.put(OUTLINE, 7, 28);
        }
      }
    }

    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, tool, true);
  }

  // Working animation (ends in a pause and shows a complete open-eyed frame at frame = 14)
  function workBase(s, frame) {
    const k = mod(frame, 16);
    const dy = [0, 0, -1, -1, 0, 0, -1, -1][k % 8];
    const y0 = 6 + dy;
    traceOwl(body, y0, s, true);
    const ex = k < 5 ? -1 : k >= 10 && k < 14 ? 1 : 0;
    drawWorkingEyes(body, y0, ex, k === 15);

    extras.rect(s.wing, 7, y0 + 12, 3, 5);
    extras.rect(s.wingShade, 7, y0 + 16, 3, 1);
    extras.rect(s.wing, 30, y0 + 12, 3, 4);
    extras.rect(s.wingShade, 30, y0 + 15, 3, 1);

    // Unrolled scroll with wooden rollers
    tool.rect(CREAM, 8, 26, 24, 9);
    tool.row(WHITE, 26, 8, 31);
    tool.row(CREAM_SHADE, 34, 8, 31);
    for (let y = 27; y <= 33; y++) tool.put(CREAM_SHADE, 31, y);

    tool.rect(WOOD, 6, 26, 2, 9);
    tool.row(GOLD, 25, 6, 7);
    tool.row(GOLD_SHADE, 35, 6, 7);

    tool.rect(WOOD, 32, 26, 2, 9);
    tool.row(GOLD, 25, 32, 33);
    tool.row(GOLD_SHADE, 35, 32, 33);

    const l1 = k < 5 ? [4, 7, 10, 14, 17][k] : 17;
    const l2 = k < 5 ? 0 : k < 10 ? [3, 6, 10, 13, 16][k - 5] : 16;
    const l3 = k < 10 ? 0 : k < 14 ? [3, 6, 10, 14][k - 10] : 14;
    if (l1 > 0) tool.row(INK, 28, 10, 9 + l1);
    if (l2 > 0) tool.row(INK, 30, 10, 9 + l2);
    if (l3 > 0) tool.row(INK, 32, 10, 9 + l3);

    if (k >= 14) {
      tool.rect(GOLD, 27, 31, 2, 2);
      tool.put(GOLD_SHADE, 28, 32);
    }

    let qx = 9 + l1;
    let qy = 28;
    if (k >= 5 && k < 10) {
      qx = 9 + l2;
      qy = 30;
    } else if (k >= 10 && k < 14) {
      qx = 9 + l3;
      qy = 32;
    } else if (k >= 14) {
      qx = 28;
      qy = 30;
    }
    tool.put(INK, qx, qy);
    tool.put(GOLD, qx + 1, qy - 1);
    tool.rect(CREAM, qx + 2, qy - 3, 2, 2);
    tool.rect(CREAM, qx + 3, qy - 5, 2, 2);
    tool.put(CREAM_SHADE, qx + 4, qy - 4);
    tool.put(WHITE, qx + 3, qy - 5);
    tool.put(CREAM, qx + 5, qy - 6);
    tool.put(GOLD, qx + 6, qy - 6);

    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, tool, true);
    if (k === 14) {
      drawSparkle(target, GOLD, 33, 20);
    }
  }

  function projectSkin(look) {
    if (typeof Gear === 'undefined' || !look || !look.color || !Gear.COLORS[look.color]) {
      return SKINS.base;
    }
    const col = Gear.COLORS[look.color];
    return {
      main: col.main,
      light: col.light,
      shade: col.shade,
      wing: col.main,
      wingLight: col.light,
      wingShade: col.shade,
      z1: col.soft,
      z2: col.pale,
      sparkle: col.light,
      alert: col.main,
    };
  }

  function paintProject(state, frame, gesture, look) {
    const s = projectSkin(look);
    const hatId = look && look.hat;
    const toolId = look && look.tool;
    const hasGear = typeof Gear !== 'undefined';

    if (gesture && state !== 'waiting') {
      const dy = [0, -1, 0, 0][mod(frame, 4)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, true);
      drawFeet(body, y0);

      body.rect(OUTLINE, 14, y0 + 6, 2, 3);
      body.put(WHITE, 14, y0 + 6);
      body.rect(OUTLINE, 24, y0 + 6, 2, 3);
      body.put(WHITE, 24, y0 + 6);
      body.rect(BLUSH, 12, y0 + 9, 2, 1);
      body.rect(BLUSH, 26, y0 + 9, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      drawWavingWing(extras, y0, s, frame);
      if (hasGear) Gear.hat(hat, hatId, 19.5, y0 + 2, frame);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hat, true);
      return;
    }

    if (state === 'idle') {
      const breath = mod(frame, 8) >= 4 ? 1 : 0;
      const y0 = 18 + breath;

      body.row(s.light, y0, 11, 13);
      body.row(s.main, y0, 26, 28);
      body.row(s.main, y0 + 1, 10, 15);
      body.row(s.main, y0 + 1, 24, 29);
      body.row(s.main, y0 + 2, 10, 29);
      body.row(s.light, y0 + 2, 10, 14);
      for (let y = y0 + 3; y <= 31; y++) {
        body.row(s.main, y, 9, 30);
      }
      body.row(s.shade, 32, 10, 29);
      body.row(s.shade, 33, 11, 28);
      for (let y = y0 + 4; y <= 31; y++) {
        body.put(s.shade, 30, y);
      }

      body.row(CREAM, 22 + breath, 13, 18);
      body.row(CREAM, 22 + breath, 21, 26);
      body.row(CREAM, 23 + breath, 12, 27);
      for (let y = 24 + breath; y <= 29; y++) {
        body.row(CREAM, y, 11, 28);
      }
      body.row(CREAM_SHADE, 30, 13, 26);
      body.row(CREAM_SHADE, 32, 15, 24);

      body.put(OUTLINE, 13, 25 + breath);
      body.row(OUTLINE, 26 + breath, 14, 15);
      body.put(OUTLINE, 16, 25 + breath);
      body.put(OUTLINE, 23, 25 + breath);
      body.row(OUTLINE, 26 + breath, 24, 25);
      body.put(OUTLINE, 26, 25 + breath);
      body.rect(BLUSH, 11, 27 + breath, 2, 1);
      body.rect(BLUSH, 27, 27 + breath, 2, 1);
      body.put(GOLD, 19, 27 + breath);
      body.put(GOLD_SHADE, 20, 27 + breath);
      body.row(OUTLINE, 29, 19, 20);

      extras.rect(s.wing, 7, 26, 2, 5);
      extras.rect(s.wingShade, 7, 30, 2, 2);
      extras.rect(s.wing, 31, 26, 2, 5);
      extras.rect(s.wingShade, 31, 30, 2, 2);
      extras.row(GOLD, 34, 14, 16);
      extras.row(GOLD, 34, 23, 25);

      if (hasGear) Gear.hat(hat, hatId, 19.5, y0 + 2, frame);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hat, true);

      const zk = Math.floor(mod(frame, 16) / 4) % 4;
      if (zk > 0) drawZ(target, s.z1, 29, 15 - zk * 2);
      if (zk > 1) drawZ(target, s.z2, 33, 10 - zk);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][mod(frame, 8)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, true);
      drawFeet(body, y0);

      body.rect(OUTLINE, 14, y0 + 6, 2, 3);
      body.put(WHITE, 14, y0 + 6);
      body.rect(OUTLINE, 24, y0 + 6, 2, 3);
      body.put(WHITE, 24, y0 + 6);
      body.rect(BLUSH, 12, y0 + 9, 2, 1);
      body.rect(BLUSH, 26, y0 + 9, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      drawWavingWing(extras, y0, s, frame);

      const yb = mod(frame, 8) < 4 ? 3 : 4;
      extras.rect(CREAM, 3, yb, 5, 8);
      extras.rect(CREAM_SHADE, 3, yb + 7, 5, 1);
      extras.rect(s.alert, 5, yb + 1, 1, 4);
      extras.put(s.alert, 5, yb + 6);

      if (hasGear) Gear.hat(hat, hatId, 19.5, y0 + 2, frame);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hat, true);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][mod(frame, 8)];
      const y0 = 13 + dy;
      traceOwl(body, y0, s, true);
      drawFeet(body, y0);

      body.put(OUTLINE, 13, y0 + 7);
      body.row(OUTLINE, y0 + 6, 14, 15);
      body.put(OUTLINE, 16, y0 + 7);
      body.put(OUTLINE, 23, y0 + 7);
      body.row(OUTLINE, y0 + 6, 24, 25);
      body.put(OUTLINE, 26, y0 + 7);
      body.rect(BLUSH, 12, y0 + 9, 2, 1);
      body.rect(BLUSH, 26, y0 + 9, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 17, 22);
      body.row(OUTLINE, y0 + 11, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      const flap = mod(frame, 4) < 2 ? 0 : 1;
      extras.rect(s.wing, 7, y0 + 8, 3, 4);
      extras.rect(s.wingLight, 5, y0 + 5 - flap, 4, 4);
      extras.rect(s.wing, 4, y0 + 3 - flap, 3, 3);

      extras.rect(s.wing, 30, y0 + 8, 3, 4);
      extras.rect(s.wing, 31, y0 + 5 - flap, 4, 4);
      extras.rect(s.wingShade, 33, y0 + 3 - flap, 3, 3);

      if (hasGear) Gear.hat(hat, hatId, 19.5, y0 + 2, frame);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hat, true);

      const shift = mod(frame, 4) < 2 ? 0 : 1;
      drawSparkle(target, GOLD, 19, 3 + shift);
      drawSparkle(target, BLUSH, 11, 5 + (1 - shift));
      drawSparkle(target, s.light, 28, 5 + (1 - shift));
      return;
    }

    // Working state: calm behind tool, at most 1 px vertical movement, short wings
    const k = mod(frame, 16);
    const dy = k % 8 >= 4 ? -1 : 0;
    const y0 = 8 + dy;
    const hL = k % 4 < 2 ? 0 : 1;
    const hR = 1 - hL;

    traceOwl(body, y0, s, true);
    drawWorkingEyes(body, y0, 0, k === 15);

    body.rect(GOLD, 15, 36, 2, 2);
    body.put(GOLD_SHADE, 14, 37);
    body.rect(GOLD, 23, 36, 2, 2);
    body.put(GOLD_SHADE, 25, 37);

    extras.rect(s.wing, 8, y0 + 13, 2, 4);
    extras.put(s.wingShade, 8, y0 + 16);
    extras.rect(s.wing, 30, y0 + 13, 2, 4);
    extras.put(s.wingShade, 31, y0 + 16);

    hands.rect(s.wing, 9, 25 + hL, 3, 2);
    hands.put(s.wingLight, 9, 25 + hL);
    hands.put(s.wingShade, 11, 26 + hL);

    hands.rect(s.wing, 28, 25 + hR, 3, 2);
    hands.put(s.wingLight, 28, 25 + hR);
    hands.put(s.wingShade, 30, 26 + hR);

    if (hasGear) {
      Gear.hat(hat, hatId, 19.5, y0 + 2, frame);
      Gear.tool(tool, toolId, frame);
    }

    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, hat, true);
    stampOutlined(target, tool, true);
    stampOutlined(target, hands, true);
  }

  // Public API: ctx 40x40 (cleared), state, increasing integer frame, gesture, skin, look
  function paint(ctx, state, frame, gesture = false, skin = 'base', look = null) {
    if (skin === 'project') {
      target.clear();
      body.clear();
      extras.clear();
      tool.clear();
      hat.clear();
      hands.clear();
      paintProject(state, frame, gesture, look);
      flush(ctx, target);
      return;
    }
    const skinKey = Object.prototype.hasOwnProperty.call(SKINS, skin) ? skin : 'base';
    const s = SKINS[skinKey];

    target.clear();
    body.clear();
    extras.clear();
    tool.clear();

    if (skinKey === 'boss') {
      paintBoss(s, state, frame, gesture);
      flush(ctx, target);
      return;
    }

    // Gesture: faces forward and waves (except when waiting, which already calls attention)
    if (gesture && state !== 'waiting') {
      const dy = [0, -1, 0, 0][mod(frame, 4)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, true);
      drawFeet(body, y0);

      body.rect(OUTLINE, 14, y0 + 6, 2, 3);
      body.put(WHITE, 14, y0 + 6);
      body.rect(OUTLINE, 24, y0 + 6, 2, 3);
      body.put(WHITE, 24, y0 + 6);
      body.rect(BLUSH, 12, y0 + 9, 2, 1);
      body.rect(BLUSH, 26, y0 + 9, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      drawWavingWing(extras, y0, s, frame);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      flush(ctx, target);
      return;
    }

    if (state === 'idle') {
      const breath = mod(frame, 8) >= 4 ? 1 : 0;
      const y0 = 18 + breath;

      body.row(s.light, y0, 11, 13);
      body.row(s.main, y0, 26, 28);
      body.row(s.main, y0 + 1, 10, 15);
      body.row(s.main, y0 + 1, 24, 29);
      body.row(s.main, y0 + 2, 10, 29);
      body.row(s.light, y0 + 2, 10, 14);
      for (let y = y0 + 3; y <= 31; y++) {
        body.row(s.main, y, 9, 30);
      }
      body.row(s.shade, 32, 10, 29);
      body.row(s.shade, 33, 11, 28);
      for (let y = y0 + 4; y <= 31; y++) {
        body.put(s.shade, 30, y);
      }

      // Wide cream facial disc
      body.row(CREAM, 22 + breath, 13, 18);
      body.row(CREAM, 22 + breath, 21, 26);
      body.row(CREAM, 23 + breath, 12, 27);
      for (let y = 24 + breath; y <= 29; y++) {
        body.row(CREAM, y, 11, 28);
      }
      body.row(CREAM_SHADE, 30, 13, 26);

      // Cream chest
      body.row(CREAM_SHADE, 32, 15, 24);

      // Closed eyes, blush, small beak and calm mouth
      body.put(OUTLINE, 13, 25 + breath);
      body.row(OUTLINE, 26 + breath, 14, 15);
      body.put(OUTLINE, 16, 25 + breath);
      body.put(OUTLINE, 23, 25 + breath);
      body.row(OUTLINE, 26 + breath, 24, 25);
      body.put(OUTLINE, 26, 25 + breath);
      body.rect(BLUSH, 11, 27 + breath, 2, 1);
      body.rect(BLUSH, 27, 27 + breath, 2, 1);
      body.put(GOLD, 19, 27 + breath);
      body.put(GOLD_SHADE, 20, 27 + breath);
      body.row(OUTLINE, 29, 19, 20);

      // Tucked wings and peeking feet
      extras.rect(s.wing, 7, 26, 2, 5);
      extras.rect(s.wingShade, 7, 30, 2, 2);
      extras.rect(s.wing, 31, 26, 2, 5);
      extras.rect(s.wingShade, 31, 30, 2, 2);
      extras.row(GOLD, 34, 14, 16);
      extras.row(GOLD, 34, 23, 25);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      const zk = Math.floor(mod(frame, 16) / 4) % 4;
      if (zk > 0) drawZ(target, s.z1, 29, 15 - zk * 2);
      if (zk > 1) drawZ(target, s.z2, 33, 10 - zk);
      flush(ctx, target);
      return;
    }

    if (state === 'waiting') {
      const dy = [0, -1, -2, -1, 0, 0, 0, 0][mod(frame, 8)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, true);
      drawFeet(body, y0);

      body.rect(OUTLINE, 14, y0 + 6, 2, 3);
      body.put(WHITE, 14, y0 + 6);
      body.rect(OUTLINE, 24, y0 + 6, 2, 3);
      body.put(WHITE, 24, y0 + 6);
      body.rect(BLUSH, 12, y0 + 9, 2, 1);
      body.rect(BLUSH, 26, y0 + 9, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      drawWavingWing(extras, y0, s, frame);

      // Attention badge at the top left
      const yb = mod(frame, 8) < 4 ? 3 : 4;
      extras.rect(CREAM, 3, yb, 5, 8);
      extras.rect(CREAM_SHADE, 3, yb + 7, 5, 1);
      extras.rect(s.alert, 5, yb + 1, 1, 4);
      extras.put(s.alert, 5, yb + 6);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      flush(ctx, target);
      return;
    }

    if (state === 'done') {
      const dy = [0, -1, -2, -1, 0, -1, -2, -1][mod(frame, 8)];
      const y0 = 12 + dy;
      traceOwl(body, y0, s, true);
      drawFeet(body, y0);

      body.put(OUTLINE, 13, y0 + 7);
      body.row(OUTLINE, y0 + 6, 14, 15);
      body.put(OUTLINE, 16, y0 + 7);
      body.put(OUTLINE, 23, y0 + 7);
      body.row(OUTLINE, y0 + 6, 24, 25);
      body.put(OUTLINE, 26, y0 + 7);
      body.rect(BLUSH, 12, y0 + 9, 2, 1);
      body.rect(BLUSH, 26, y0 + 9, 2, 1);
      body.put(GOLD, 19, y0 + 8);
      body.put(GOLD_SHADE, 20, y0 + 8);
      body.row(OUTLINE, y0 + 10, 17, 22);
      body.row(OUTLINE, y0 + 11, 18, 21);
      body.row(BLUSH, y0 + 11, 19, 20);

      // Both wings raised in celebration
      const flap = mod(frame, 4) < 2 ? 0 : 1;
      extras.rect(s.wing, 7, y0 + 8, 3, 4);
      extras.rect(s.wingLight, 5, y0 + 5 - flap, 4, 4);
      extras.rect(s.wing, 4, y0 + 3 - flap, 3, 3);

      extras.rect(s.wing, 30, y0 + 8, 3, 4);
      extras.rect(s.wing, 31, y0 + 5 - flap, 4, 4);
      extras.rect(s.wingShade, 33, y0 + 3 - flap, 3, 3);

      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      const shift = mod(frame, 4) < 2 ? 0 : 1;
      drawSparkle(target, GOLD, 19, 4 + shift);
      drawSparkle(target, BLUSH, 11, 6 + (1 - shift));
      drawSparkle(target, s.light, 28, 6 + (1 - shift));
      flush(ctx, target);
      return;
    }

    workBase(s, frame);
    flush(ctx, target);
  }

  return { paint, N, skins };
})();
