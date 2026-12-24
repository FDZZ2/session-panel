'use strict';
// Dew, the Antigravity mascot: a teardrop-shaped little ghost with a colorful halo and glow around it.
// Includes two skins: 'base' (builds a rocket) and 'boss' (an executive director who delegates tasks).
const Dew = (() => {
  const N = 40;
  const DARK = '#1c282c';
  const skins = ['base', 'boss', 'project'];
  const ROCKET_CYCLE = 48; // multiple of 16 to keep the floating and halo continuous
  const DELEGATION_CYCLE = 48; // multiple of 16: 3 delegation turns (blue, yellow, green)

  const DY_FLOAT = [0, 0, -1, -1, -2, -2, -1, -1, 0, 0, -1, -1, -2, -2, -1, -1];
  const TS_TIP = [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0];
  const HM_WAVE = [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 3, 3, 3, 0, 0];
  const ARM_BOB = [0, 1, 1, 1, 0, 0, -1, -1, -1, -1, 0, 0, 1, 1, 0, 0];
  const LIGHT_PULSE = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25];
  const DY_HAPPY = [0, -1, -2, -1, 0, -1, -2, -1, 0, -1, -2, -1, 0, -1, -2, -1];

  const WHITE = '#f8fbff';
  const LIGHT = '#ffffff';
  const SHADE1 = '#d6e6fb';
  const SHADE2 = '#bcd5f7';

  const BLUE = '#4285f4';
  const BLUE_LIGHT = '#74a8fa';
  const BLUE_SHADE = '#255bb5';
  const YELLOW = '#fbbc05';
  const YELLOW_LIGHT = '#ffe066';
  const YELLOW_SHADE = '#d48c00';
  const GREEN = '#34a853';
  const GREEN_LIGHT = '#68cc82';
  const GREEN_SHADE = '#1e7a37';
  const RED = '#ea4335';
  const RED_LIGHT = '#ff7a70';
  const RED_SHADE = '#b3261e';

  // Executive uniform palette for BOSS
  const GOLD = '#fbbc05';
  const GOLD_LIGHT = '#fff2a6';
  const GOLD_MID = '#ffd34d';
  const SUIT = '#26324d';
  const LAPEL = '#3a4a6e';
  const SUIT_SHADE = '#182036';
  const TIE = '#c8372d';
  const GOLD_PIN = '#e0a91f'; // only gold touch on the BOSS (2 px on the pocket)
  const LENS = '#dff0ff';
  const BOARD = '#8d5a34';
  const BOARD_LIGHT = '#b0784c';
  const BOARD_SHADE = '#5e391e';
  const CLIP = '#9aa7b2';
  const CLIP_LIGHT = '#d8e1e8';

  const norm = (f, mod = 16) => ((Math.floor(Number(f) || 0) % mod) + mod) % mod;

  function createLayer() {
    const buf = new Array(N * N).fill(null);
    const inside = (x, y) => x >= 1 && x <= N - 2 && y >= 1 && y <= N - 2;

    const put = (c, x, y) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (inside(ix, iy)) buf[iy * N + ix] = c;
    };

    const rect = (c, x, y, w = 1, h = 1) => {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const iw = Math.round(w);
      const ih = Math.round(h);
      for (let dy = 0; dy < ih; dy++) {
        for (let dx = 0; dx < iw; dx++) put(c, x0 + dx, y0 + dy);
      }
    };

    const row = (c, y, x0, x1) => {
      const iy = Math.round(y);
      const a = Math.round(Math.min(x0, x1));
      const b = Math.round(Math.max(x0, x1));
      for (let x = a; x <= b; x++) put(c, x, iy);
    };

    return { buf, put, rect, row, inside };
  }

  function stampOutlined(target, layer, useExistingBorder) {
    const d = target.buf;
    const s = layer.buf;
    const border = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (s[i] !== null) continue;
        if (!useExistingBorder && d[i] !== null) continue;
        if (
          (x > 0 && s[i - 1] !== null) ||
          (x < N - 1 && s[i + 1] !== null) ||
          (y > 0 && s[i - N] !== null) ||
          (y < N - 1 && s[i + N] !== null)
        ) {
          border.push(i);
        }
      }
    }
    for (let i = 0; i < border.length; i++) d[border[i]] = DARK;
    for (let i = 0; i < N * N; i++) {
      if (s[i] !== null) d[i] = s[i];
    }
  }

  // Translucent glow around the silhouette. Bounded cache by state, phase, and skin (maximum 132 keys).
  const glows = new Map();
  function drawGlow(ctx, body, key, radius, strength, rgb = '176, 208, 255') {
    let points = glows.get(key);
    if (!points) {
      const edge = [];
      body.buf.forEach((c, i) => {
        if (c !== null && [i - 1, i + 1, i - N, i + N].some((j) => j < 0 || j >= N * N || body.buf[j] === null)) {
          edge.push([i % N, Math.floor(i / N)]);
        }
      });
      points = [];
      if (edge.length > 0) {
        for (let y = 1; y < N - 1; y++) {
          for (let x = 1; x < N - 1; x++) {
            if (body.buf[y * N + x] !== null) continue;
            const d = Math.min(...edge.map(([a, b]) => Math.hypot(a - x, b - y)));
            const border = Math.min(1, Math.min(x, y, N - 1 - x, N - 1 - y) / 3);
            const alpha = Math.round(strength * Math.max(0, 1 - d / radius) * border * 50) / 50;
            if (alpha > 0) points.push([x, y, `rgba(${rgb}, ${alpha})`]);
          }
        }
      }
      glows.set(key, points);
    }
    for (const [x, y, c] of points) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  function flush(ctx, layer, glow) {
    const buf = layer.buf;
    ctx.clearRect(0, 0, N, N);
    drawGlow(ctx, ...glow);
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

  function drawZ(L, c, x, y) {
    L.row(c, y, x, x + 2);
    L.put(c, x + 1, y + 1);
    L.row(c, y + 2, x, x + 2);
  }

  function drawHand(layer, x, y, pal = null) {
    const W = pal ? pal.white : WHITE;
    const L = pal ? pal.light : LIGHT;
    const S1 = pal ? pal.shade1 : SHADE1;
    layer.rect(W, x, y, 2, 2);
    layer.put(L, x, y);
    layer.put(S1, x + 1, y + 1);
  }

  function drawSpark(target, c, x, y) {
    target.put(LIGHT, x, y);
    target.put(c, x - 1, y);
    target.put(c, x + 1, y);
    target.put(c, x, y - 1);
    target.put(c, x, y + 1);
  }

  function drawBursts(target, bursts) {
    for (let i = 0; i < bursts.length; i++) {
      const e = bursts[i];
      target.put(LIGHT, e.x, e.y);
      target.put(e.c, e.x - 1, e.y - 1);
      target.put(e.c, e.x + 1, e.y - 1);
      target.put(e.c, e.x - 1, e.y + 1);
      target.put(e.c, e.x + 1, e.y + 1);
    }
  }

  // Original bubble path (kept for the gesture state)
  const B_LEFT = [
    [2, 16, 1], [2, 13, 1], [2, 10, 2], [2, 8, 2],
    [3, 6, 2],  [4, 5, 2],  [5, 4, 2],  [6, 3, 2],
    [7, 2, 2],  [8, 2, 2],  [9, 2, 2],  [10, 2, 1],
    [11, 2, 1], [11, 2, 1], [12, 2, 1], [12, 3, 3],
  ];

  // Original teardrop body (curved tip, wide 22 px belly, wavy 3-bump hem)
  function traceWorkingBody(body, y0, k, gesture, eyes = null, pal = null) {
    const W = pal ? pal.white : WHITE;
    const L = pal ? pal.light : LIGHT;
    const S1 = pal ? pal.shade1 : SHADE1;
    const S2 = pal ? pal.shade2 : SHADE2;
    const happy = gesture || (eyes && eyes.mode === 'happy');
    const BLUSH = happy ? '#ff7a7a' : '#ff9e9e';
    const ts = TS_TIP[k];
    const hm = HM_WAVE[k];

    // Narrow tip gently curved to the right
    body.row(L, y0 + 0, 20 + ts, 21 + ts);
    body.row(W, y0 + 1, 19 + ts, 21 + ts);
    body.put(L, 19 + ts, y0 + 1);
    body.row(W, y0 + 2, 18, 21 + ts);
    body.put(L, 18, y0 + 2);
    body.row(W, y0 + 3, 17, 22);
    body.row(W, y0 + 4, 17, 22);
    body.row(W, y0 + 5, 16, 23);
    body.row(W, y0 + 6, 15, 24);
    body.row(W, y0 + 7, 14, 25);
    body.row(W, y0 + 8, 13, 26);
    body.row(W, y0 + 9, 12, 27);
    body.row(W, y0 + 10, 11, 28);
    body.row(W, y0 + 11, 10, 29);
    body.row(W, y0 + 12, 10, 29);

    // Widest section (22 px)
    body.row(W, y0 + 13, 9, 30);
    body.row(W, y0 + 14, 9, 30);
    body.row(W, y0 + 15, 9, 30);

    // Inward curve (2 px per side) before the hem
    body.row(W, y0 + 16, 10, 29);
    body.row(W, y0 + 17, 11, 28);
    body.row(W, y0 + 18, 11, 28);

    // Curved highlight at upper left following the teardrop
    body.put(L, 17, y0 + 5);
    body.put(L, 16, y0 + 6);
    body.put(L, 15, y0 + 7);
    body.put(L, 14, y0 + 8);
    body.row(L, y0 + 9, 13, 14);
    body.row(L, y0 + 10, 12, 13);
    body.put(L, 12, y0 + 11);

    // Pale blue shade on the right side and bottom
    body.row(S1, y0 + 11, 28, 29);
    body.row(S1, y0 + 12, 28, 29);
    body.row(S1, y0 + 13, 29, 30);
    body.row(S1, y0 + 14, 29, 30);
    body.row(S1, y0 + 15, 28, 30);
    body.row(S1, y0 + 16, 27, 29);
    body.row(S1, y0 + 17, 11, 28);
    body.row(S1, y0 + 18, 11, 28);

    // Swaying lower hem of 3 gentle waves
    if (hm === 2) {
      body.row(S1, y0 + 19, 12, 15);
      body.row(S1, y0 + 19, 18, 22);
      body.row(S1, y0 + 19, 24, 28);
      body.row(S2, y0 + 20, 13, 15);
      body.row(S2, y0 + 20, 19, 22);
      body.row(S2, y0 + 20, 25, 27);
      body.row(S2, y0 + 21, 20, 21);
    } else if (hm === 3) {
      body.row(S1, y0 + 19, 11, 15);
      body.row(S1, y0 + 19, 17, 21);
      body.row(S1, y0 + 19, 24, 27);
      body.row(S2, y0 + 20, 12, 14);
      body.row(S2, y0 + 20, 17, 20);
      body.row(S2, y0 + 20, 24, 26);
      body.row(S2, y0 + 21, 18, 19);
    } else {
      body.row(S1, y0 + 19, 11, 15);
      body.row(S1, y0 + 19, 17, 22);
      body.row(S1, y0 + 19, 24, 28);
      body.row(S2, y0 + 20, 12, 14);
      body.row(S2, y0 + 20, 18, 21);
      body.row(S2, y0 + 20, 25, 27);
      body.row(S2, y0 + 21, 19, 20);
    }

    // Clean little face on the belly, never covered
    if (happy) {
      body.put(DARK, 14, y0 + 13);
      body.row(DARK, y0 + 12, 15, 16);
      body.put(DARK, 17, y0 + 13);
      body.put(DARK, 22, y0 + 13);
      body.row(DARK, y0 + 12, 23, 24);
      body.put(DARK, 25, y0 + 13);
      body.row(DARK, y0 + 14, 18, 21);
      body.row('#f28b82', y0 + 15, 19, 20);
    } else {
      const blink = eyes && typeof eyes.blink === 'boolean' ? eyes.blink : k === 14;
      if (blink) {
        body.rect(DARK, 15, y0 + 12, 2, 1);
        body.rect(DARK, 23, y0 + 12, 2, 1);
      } else {
        const ex = eyes && eyes.ex ? eyes.ex : 0;
        const ey = eyes && eyes.ey ? eyes.ey : 0;
        if (ex === 0 && ey === 1) {
          // Looking down (toward the rocket) without colliding with the blush
          body.rect(DARK, 15, y0 + 12, 2, 3);
          body.put(LIGHT, 15, y0 + 12);
          body.rect(DARK, 23, y0 + 12, 2, 3);
          body.put(LIGHT, 23, y0 + 12);
        } else {
          const exL = 15 + ex;
          const exR = 23 + ex;
          const bx = ex > 0 ? 1 : 0;
          body.rect(DARK, exL, y0 + 11, 2, 3);
          body.put(LIGHT, exL + bx, y0 + 11 + ey);
          body.rect(DARK, exR, y0 + 11, 2, 3);
          body.put(LIGHT, exR + bx, y0 + 11 + ey);
        }
      }
      body.row(DARK, y0 + 15, 19, 20);
    }
    body.rect(BLUSH, 13, y0 + 14, 2, 1);
    body.rect(BLUSH, 25, y0 + 14, 2, 1);
  }

  // Original little hands and bubbles to faithfully preserve the gesture
  function traceOriginalExtras(extras, y0, k, gesture, pal = null) {
    if (gesture) {
      const wave = k % 4 < 2 ? 0 : 1;
      drawHand(extras, 5, y0 + 15, pal);
      drawHand(extras, 31 + wave, y0 + 8 + wave, pal);
    } else {
      const arm = ARM_BOB[k];
      drawHand(extras, 4, y0 + 14 - arm, pal);
      drawHand(extras, 34, y0 + 14 + arm, pal);
    }

    const bubbles = [
      { c: BLUE,   p: (k + 0) % 16,  right: false },
      { c: YELLOW, p: (k + 4) % 16,  right: true  },
      { c: GREEN,  p: (k + 8) % 16,  right: false },
      { c: RED,    p: (k + 12) % 16, right: true  },
    ];
    const bursts = [];

    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const [bx0, by, kind] = B_LEFT[b.p];
      if (kind === 3) {
        bursts.push({ c: b.c, x: b.right ? 39 - bx0 : bx0, y: by });
        continue;
      }
      if (kind === 1) {
        const x = b.right ? 38 - bx0 : bx0;
        extras.rect(b.c, x, by, 2, 2);
        extras.put(LIGHT, x, by);
      } else {
        const x = b.right ? 37 - bx0 : bx0;
        extras.put(b.c, x + 1, by);
        extras.row(b.c, by + 1, x, x + 2);
        extras.put(b.c, x + 1, by + 2);
        extras.put(LIGHT, x + 1, by + 1);
      }
    }

    return bursts;
  }

  // Melted teardrop body resting on the ground (original)
  function traceResting(body, extras, k, pal = null) {
    const W = pal ? pal.white : WHITE;
    const L = pal ? pal.light : LIGHT;
    const S1 = pal ? pal.shade1 : SHADE1;
    const S2 = pal ? pal.shade2 : SHADE2;
    const BLUSH = '#ff9e9e';
    const breath = k % 8 >= 4 ? 1 : 0;

    body.row(L, 19 + breath, 22, 25);
    body.row(W, 20 + breath, 19, 26);
    body.put(L, 19, 20 + breath);
    body.row(W, 21 + breath, 16, 24);
    body.row(W, 21 + breath, 26, 27);
    body.put(S1, 27, 21 + breath);

    body.row(W, 22, 14, 25);
    body.row(W, 23, 12, 27);
    body.row(W, 24, 10, 29);
    for (let y = 25; y <= 27; y++) body.row(W, y, 9, 30);
    for (let y = 28; y <= 33; y++) body.row(W, y, 8, 31);
    body.row(S1, 34, 9, 30);
    body.row(S2, 35, 10, 29);

    body.row(L, 23, 13, 15);
    body.row(L, 24, 12, 13);
    body.row(L, 25, 11, 12);
    for (let y = 29; y <= 33; y++) body.row(S1, y, 29, 31);
    body.row(S1, 33, 8, 31);

    body.put(DARK, 14, 28);
    body.row(DARK, 29, 15, 16);
    body.put(DARK, 17, 28);
    body.put(DARK, 22, 28);
    body.row(DARK, 29, 23, 24);
    body.put(DARK, 25, 28);
    body.rect(BLUSH, 12, 30, 2, 1);
    body.rect(BLUSH, 26, 30, 2, 1);
    body.row(DARK, 31, 19, 20);

    extras.rect(S1, 5, 33, 2, 2);
    extras.put(W, 5, 33);
    extras.rect(S1, 33, 33, 2, 2);
    extras.put(W, 33, 33);
  }

  // ---------------------------------------------------------------------------
  // Halo hugging the silhouette (same multicolor halo for 'base' and 'boss')
  // ---------------------------------------------------------------------------
  const HALO_INNER = [
    '#4285f4', '#3bb3a9', '#34a853', '#96c93d',
    '#fbbc05', '#f27c22', '#ea4335', '#8b74f2',
  ];
  const HALO_OUTER = [
    '#74a8fa', '#66cabd', '#68cc82', '#bad962',
    '#ffd34d', '#f7a159', '#f27a70', '#a696f7',
  ];

  function computeDistances(body) {
    const dist = new Uint8Array(N * N);
    dist.fill(99);
    const s = body.buf;

    for (let i = 0; i < N * N; i++) {
      if (s[i] !== null) dist[i] = 0;
    }

    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        if (dist[i] !== 99) continue;
        if (dist[i - 1] === 0 || dist[i + 1] === 0 || dist[i - N] === 0 || dist[i + N] === 0) {
          dist[i] = 1;
        }
      }
    }

    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        if (dist[i] !== 99) continue;
        if (
          dist[i - 1] === 1 || dist[i + 1] === 1 || dist[i - N] === 1 || dist[i + N] === 1 ||
          dist[i - N - 1] === 0 || dist[i - N + 1] === 0 ||
          dist[i + N - 1] === 0 || dist[i + N + 1] === 0
        ) {
          dist[i] = 2;
        }
      }
    }

    for (let layer = 3; layer <= 4; layer++) {
      const prev = layer - 1;
      for (let y = 1; y < N - 1; y++) {
        for (let x = 1; x < N - 1; x++) {
          const i = y * N + x;
          if (dist[i] !== 99) continue;
          if (
            dist[i - 1] === prev || dist[i + 1] === prev ||
            dist[i - N] === prev || dist[i + N] === prev
          ) {
            dist[i] = layer;
          }
        }
      }
    }

    return dist;
  }

  function drawSoftHalo(target, body, y0, k, gesture) {
    const dist = computeDistances(body);
    const cx = 19.5;
    const cy = y0 + 13;
    const progress = gesture ? (k % 8) / 8 : k / 16;

    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const d = dist[y * N + x];
        if (d < 2 || d > 4) continue;

        if (d === 4) {
          if ((x + y) % 2 !== 0) continue;
          if (!gesture && (x * 5 + y * 3 + k) % 3 === 0) continue;
        } else if (d === 3 && !gesture && (x * 7 + y * 2 + k) % 7 === 0) {
          continue;
        }

        const ang = Math.atan2(y - cy, x - cx) / (Math.PI * 2);
        const weave = (((x * 3 + y * 5) % 5) - 2) * 0.016;
        const pos = (((ang + 1 - progress + weave) % 1) + 1) % 1;
        const idx = Math.floor(pos * 8) % 8;
        target.put(d === 2 ? HALO_INNER[idx] : HALO_OUTER[idx], x, y);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // CHANGE 1: Rocket construction in 'working' (base skin)
  // Full rocket: 14 px wide (13..26) x 15 px tall (23..37).
  // 48-frame cycle: 4 pieces of >= 3x3 px, flash, hold, liftoff, and reset.
  // ---------------------------------------------------------------------------
  function drawPartBlock(L, x, y, w, h, main, light, shade, kind) {
    if (kind === 'cone') {
      // Solid 4-row cone with at least 3x3 solid at all sizes (w = 5, 6, 7)
      const tipW = w === 6 ? 4 : 3;
      const midW = w === 7 ? 5 : tipW;
      const xTip = x + Math.floor((w - tipW) / 2);
      const xMid = x + Math.floor((w - midW) / 2);
      L.row(light, y, xTip, xTip + tipW - 1);
      L.row(main, y + 1, xMid, xMid + midW - 1);
      L.put(light, xMid, y + 1);
      L.put(shade, xMid + midW - 1, y + 1);
      L.row(main, y + 2, x, x + w - 1);
      L.put(light, x, y + 2);
      L.put(shade, x + w - 1, y + 2);
      L.row(shade, y + 3, x, x + w - 1);
      L.put(main, x + 1, y + 3);
      L.put(light, x, y + 3);
      return;
    }

    L.rect(main, x, y, w, h);
    L.row(light, y, x, x + w - 2);
    for (let dy = 0; dy < h - 1; dy++) L.put(light, x, y + dy);
    for (let dy = 1; dy < h; dy++) L.put(shade, x + w - 1, y + dy);
    L.row(shade, y + h - 1, x + 1, x + w - 1);

    if (kind === 'cabin' && w >= 5 && h >= 4) {
      // Small porthole to identify the cabin in flight
      const wx = x + Math.floor((w - 2) / 2);
      L.put(LIGHT, wx, y + 1);
      L.put(BLUE_LIGHT, wx + 1, y + 1);
      L.put(BLUE_SHADE, wx, y + 2);
      L.put(BLUE_SHADE, wx + 1, y + 2);
    }
  }

  function drawBlueBase(L, ry) {
    // Side fins + nozzle (14 px wide: 13..26, y = 34..37 + ry)
    L.row(BLUE_LIGHT, 34 + ry, 15, 21);
    L.row(BLUE, 34 + ry, 22, 23);
    L.put(BLUE_SHADE, 24, 34 + ry);

    L.row(BLUE_LIGHT, 35 + ry, 14, 15);
    L.row(BLUE, 35 + ry, 16, 23);
    L.row(BLUE_SHADE, 35 + ry, 24, 25);

    L.row(BLUE_LIGHT, 36 + ry, 13, 14);
    L.row(BLUE, 36 + ry, 15, 23);
    L.row(BLUE_SHADE, 36 + ry, 24, 26);

    // Fin feet
    L.put(BLUE_LIGHT, 13, 37 + ry);
    L.put(BLUE, 14, 37 + ry);
    L.put(BLUE_SHADE, 15, 37 + ry);
    L.put(BLUE, 24, 37 + ry);
    L.row(BLUE_SHADE, 37 + ry, 25, 26);

    // Center nozzle
    L.put('#788a91', 18, 37 + ry);
    L.row('#3b4a50', 37 + ry, 19, 21);
  }

  function drawYellowBody(L, ry) {
    // Lower fuselage (8x3 solid: 16..23, y = 31..33 + ry)
    L.rect(YELLOW, 16, 31 + ry, 8, 3);
    for (let dy = 0; dy < 3; dy++) {
      L.put(YELLOW_LIGHT, 16, 31 + ry + dy);
      L.put(YELLOW_SHADE, 23, 31 + ry + dy);
    }
    L.row(YELLOW_LIGHT, 31 + ry, 16, 19);
    L.row(YELLOW_SHADE, 33 + ry, 17, 23);
  }

  function drawGreenCabin(L, ry) {
    // Upper cabin with 2x2 porthole (8x4 solid: 16..23, y = 27..30 + ry)
    L.rect(GREEN, 16, 27 + ry, 8, 4);
    for (let dy = 0; dy < 4; dy++) {
      L.put(GREEN_LIGHT, 16, 27 + ry + dy);
      L.put(GREEN_SHADE, 23, 27 + ry + dy);
    }
    L.row(GREEN_LIGHT, 27 + ry, 16, 19);
    L.row(GREEN_SHADE, 30 + ry, 17, 23);

    // 2x2 porthole
    L.put(LIGHT, 19, 28 + ry);
    L.put(BLUE_LIGHT, 20, 28 + ry);
    L.put(BLUE_LIGHT, 19, 29 + ry);
    L.put(BLUE_SHADE, 20, 29 + ry);
  }

  function drawRedCone(L, ry) {
    // Red nose cone (8x4: 16..23, y = 23..26 + ry)
    L.put(RED_LIGHT, 19, 23 + ry);
    L.put(RED, 20, 23 + ry);
    L.row(RED_LIGHT, 24 + ry, 18, 19);
    L.put(RED, 20, 24 + ry);
    L.put(RED_SHADE, 21, 24 + ry);
    L.row(RED_LIGHT, 25 + ry, 17, 18);
    L.row(RED, 25 + ry, 19, 20);
    L.row(RED_SHADE, 25 + ry, 21, 22);
    L.row(RED_LIGHT, 26 + ry, 16, 17);
    L.row(RED, 26 + ry, 18, 21);
    L.row(RED_SHADE, 26 + ry, 22, 23);
  }

  function drawWorkingRocket(ctx, f) {
    const k = norm(f, 16);
    const c = norm(f, ROCKET_CYCLE);
    const dy = DY_FLOAT[k];
    const y0 = 5 + dy; // face between y0+11 (14..16) and y0+15 (18..20), always above the rocket (22+)

    let ex = 0;
    let ey = 0;
    let blink = false;
    let hLeft = [5, y0 + 14 - ARM_BOB[k]];
    let hRight = [33, y0 + 14 + ARM_BOB[k]];

    const rocket = createLayer();
    const ry = c >= 37 && c <= 40 ? -1 : 0;

    // Pieces already placed according to cycle progress
    if (c >= 4 && c <= 40) drawBlueBase(rocket, ry);
    if (c >= 10 && c <= 39) drawYellowBody(rocket, ry);
    if (c >= 16 && c <= 38) drawGreenCabin(rocket, ry);
    if (c >= 22 && c <= 37) drawRedCone(rocket, ry);

    // Piece in flight, hand grip, and gaze tracking
    const sparks = [];
    const glints = [];

    if (c <= 5) {
      // 1. Blue base from the left
      const steps = [
        [3, 21, 5, 4, 7, 22, -1, 0],
        [5, 25, 5, 4, 9, 26, -1, 1],
        [8, 29, 6, 4, 7, 30, -1, 1],
        [11, 32, 8, 4, 10, 33, 0, 1],
      ];
      if (c < 4) {
        const [bx, by, bw, bh, hx, hy, gx, gy] = steps[c];
        drawPartBlock(rocket, bx, by, bw, bh, BLUE, BLUE_LIGHT, BLUE_SHADE, 'base');
        hLeft = [hx, hy];
        ex = gx;
        ey = gy;
      } else if (c === 4) {
        hLeft = [12, 34];
        ey = 1;
      } else {
        hLeft = [9, 32];
        ey = 1;
        glints.push([BLUE_LIGHT, 19, 33], [LIGHT, 20, 33]);
      }
    } else if (c <= 11) {
      // 2. Yellow body from the right
      const steps = [
        [32, 20, 5, 3, 31, 21, 1, 0],
        [29, 24, 5, 3, 28, 25, 1, 1],
        [24, 27, 6, 3, 29, 28, 1, 1],
        [20, 30, 7, 3, 26, 30, 0, 1],
      ];
      if (c < 10) {
        const [bx, by, bw, bh, hx, hy, gx, gy] = steps[c - 6];
        drawPartBlock(rocket, bx, by, bw, bh, YELLOW, YELLOW_LIGHT, YELLOW_SHADE, 'body');
        hRight = [hx, hy];
        ex = gx;
        ey = gy;
      } else if (c === 10) {
        hRight = [24, 31];
        ey = 1;
      } else {
        hRight = [28, 28];
        ey = 1;
        glints.push([YELLOW_LIGHT, 19, 30], [LIGHT, 20, 30]);
      }
    } else if (c <= 17) {
      // 3. Green cabin from the left
      const steps = [
        [3, 18, 5, 4, 7, 19, -1, 0],
        [6, 21, 5, 4, 5, 22, -1, 1],
        [9, 24, 6, 4, 8, 25, -1, 1],
        [13, 26, 7, 4, 12, 27, 0, 1],
      ];
      if (c < 16) {
        const [bx, by, bw, bh, hx, hy, gx, gy] = steps[c - 12];
        drawPartBlock(rocket, bx, by, bw, bh, GREEN, GREEN_LIGHT, GREEN_SHADE, 'cabin');
        hLeft = [hx, hy];
        ex = gx;
        ey = gy;
      } else if (c === 16) {
        hLeft = [14, 28];
        ey = 1;
      } else {
        hLeft = [10, 26];
        ey = 1;
        glints.push([GREEN_LIGHT, 19, 26], [LIGHT, 20, 26]);
      }
    } else if (c <= 23) {
      // 4. Red cone from the right
      const steps = [
        [32, 16, 5, 4, 31, 17, 1, 0],
        [29, 19, 5, 4, 33, 20, 1, 0],
        [25, 21, 6, 4, 30, 22, 1, 1],
        [20, 22, 7, 4, 26, 23, 0, 1],
      ];
      if (c < 22) {
        const [bx, by, bw, bh, hx, hy, gx, gy] = steps[c - 18];
        drawPartBlock(rocket, bx, by, bw, bh, RED, RED_LIGHT, RED_SHADE, 'cone');
        hRight = [hx, hy];
        ex = gx;
        ey = gy;
      } else if (c === 22) {
        hRight = [23, 24];
        ey = 1;
      } else {
        hRight = [29, 22];
        ey = 1;
        glints.push([RED_LIGHT, 19, 22], [LIGHT, 20, 22]);
      }
    } else if (c <= 26) {
      // Completion flash
      hLeft = [5, y0 + 11];
      hRight = [33, y0 + 11];
      ey = 1;
      if (c === 24) {
        sparks.push([GOLD, 13, 24], [GOLD, 26, 24]);
      } else if (c === 25) {
        sparks.push([GOLD_LIGHT, 15, 22], [GOLD_LIGHT, 24, 22], [YELLOW, 12, 26], [YELLOW, 27, 26]);
      } else {
        sparks.push([GOLD, 14, 23], [GOLD, 25, 23]);
      }
    } else if (c <= 35) {
      // Completed rocket on display (12 frames total including 24..26)
      ey = 1;
      blink = c === 31;
      if (c === 29) {
        glints.push([LIGHT, 19, 25], [LIGHT, 18, 26]);
      } else if (c === 30) {
        glints.push([LIGHT, 18, 29], [LIGHT, 19, 30]);
      } else if (c === 31) {
        glints.push([LIGHT, 18, 32], [LIGHT, 19, 33]);
      }
    } else if (c === 36) {
      // Ignition on the pad
      hLeft = [5, y0 + 12];
      hRight = [33, y0 + 12];
      ey = 1;
      glints.push([LIGHT, 19, 37], [LIGHT, 20, 37], [RED, 18, 38], [YELLOW, 19, 38], [YELLOW, 20, 38], [RED, 21, 38]);
    } else if (c === 37) {
      // 1 px lift with flame and soft smoke
      hLeft = [5, y0 + 12];
      hRight = [33, y0 + 12];
      ey = 1;
      glints.push(
        [YELLOW, 18, 37], [LIGHT, 19, 37], [LIGHT, 20, 37], [YELLOW, 21, 37],
        [RED, 18, 38], [RED, 19, 38], [YELLOW, 20, 38], [RED, 21, 38],
        [SHADE1, 15, 37], [SHADE1, 24, 37]
      );
    } else if (c === 38) {
      // Disassembling into the air: red cone leaves
      drawPartBlock(rocket, 32, 15, 5, 4, RED, RED_LIGHT, RED_SHADE, 'cone');
      glints.push([RED, 19, 37], [YELLOW, 20, 37]);
      ex = 1;
    } else if (c === 39) {
      // Green cabin leaves and the cone sparkles
      drawPartBlock(rocket, 3, 17, 5, 4, GREEN, GREEN_LIGHT, GREEN_SHADE, 'cabin');
      sparks.push([RED_LIGHT, 35, 9]);
      ex = -1;
    } else if (c === 40) {
      // Yellow body leaves and the cabin sparkles
      drawPartBlock(rocket, 32, 20, 5, 3, YELLOW, YELLOW_LIGHT, YELLOW_SHADE, 'body');
      sparks.push([GREEN_LIGHT, 4, 11]);
      ex = 1;
    } else if (c === 41) {
      // Blue base leaves and the body sparkles
      drawPartBlock(rocket, 3, 23, 5, 4, BLUE, BLUE_LIGHT, BLUE_SHADE, 'base');
      sparks.push([YELLOW_LIGHT, 35, 14]);
      ex = -1;
    } else if (c === 42) {
      // Final sparkle of the blue base
      sparks.push([BLUE_LIGHT, 5, 17]);
    } else if (c === 43) {
      glints.push([SHADE1, 15, 30], [SHADE1, 24, 28]);
    } else if (c === 47) {
      ex = -1;
    }

    const target = createLayer();
    const body = createLayer();
    const hands = createLayer();

    traceWorkingBody(body, y0, k, false, { ex, ey, blink });
    drawHand(hands, hLeft[0], hLeft[1]);
    drawHand(hands, hRight[0], hRight[1]);

    drawSoftHalo(target, body, y0, k, false, false);
    stampOutlined(target, body, true);
    stampOutlined(target, rocket, true);
    stampOutlined(target, hands, true);

    for (let i = 0; i < glints.length; i++) {
      const [col, x, y] = glints[i];
      target.put(col, x, y);
    }
    for (let i = 0; i < sparks.length; i++) {
      const [col, x, y] = sparks[i];
      drawSpark(target, col, x, y);
    }

    const pulse = LIGHT_PULSE[Math.floor(k / 2)];
    flush(ctx, target, [body, `b_w_${k}`, 9 + pulse * 2, 0.19 + pulse * 0.04]);
  }

  // ---------------------------------------------------------------------------
  // CHANGE 2: Executive uniform, glasses, clipboard, and delegation for BOSS
  // ---------------------------------------------------------------------------
  function traceBossSuit(body, y0) {
    // Navy suit shoulders leaving the mouth clear (19..20, y0+15)
    body.row(SUIT, y0 + 15, 9, 12);
    body.put(LAPEL, 13, y0 + 15);
    body.put(LAPEL, 26, y0 + 15);
    body.row(SUIT, y0 + 15, 27, 29);
    body.put(SUIT_SHADE, 30, y0 + 15);

    // Open V-front jacket with white shirt, lapels, 2 px red tie, and gold pin on the pocket
    body.row(SUIT, y0 + 16, 10, 14);
    body.row(LAPEL, y0 + 16, 15, 16);
    body.row(WHITE, y0 + 16, 17, 18);
    body.row(TIE, y0 + 16, 19, 20); // tie knot (2 px)
    body.row(WHITE, y0 + 16, 21, 22);
    body.row(LAPEL, y0 + 16, 23, 24);
    body.row(SUIT, y0 + 16, 25, 28);
    body.put(SUIT_SHADE, 29, y0 + 16);

    body.row(SUIT, y0 + 17, 11, 15);
    body.row(LAPEL, y0 + 17, 16, 17);
    body.put(WHITE, 18, y0 + 17);
    body.row(TIE, y0 + 17, 19, 20);
    body.put(WHITE, 21, y0 + 17);
    body.row(LAPEL, y0 + 17, 22, 23);
    body.row(SUIT, y0 + 17, 24, 27);
    body.row(GOLD_PIN, y0 + 17, 25, 26); // only gold touch: pin/pen on the pocket (2 px)
    body.put(SUIT_SHADE, 28, y0 + 17);

    body.row(SUIT, y0 + 18, 11, 16);
    body.put(LAPEL, 17, y0 + 18);
    body.put(SUIT_SHADE, 18, y0 + 18);
    body.row(TIE, y0 + 18, 19, 20);
    body.put(SUIT_SHADE, 21, y0 + 18);
    body.put(LAPEL, 22, y0 + 18);
    body.row(SUIT, y0 + 18, 23, 26);
    body.row(SUIT_SHADE, y0 + 18, 27, 28);
    // Rows y0+19..21 are untouched: the original wavy hem stays visible underneath
  }

  function traceBossGlasses(body, y0, mode, eyes = null) {
    // Clear the previous eye area to redraw them crisp inside the clear lenses
    body.rect(WHITE, 14, y0 + 10, 12, 4);

    // 4x3 clear lenses on each side
    body.rect(LENS, 14, y0 + 10, 4, 3);
    body.rect(LENS, 22, y0 + 10, 4, 3);

    // Thin rectangular frame (6x5 per eye), bridge, and temples
    body.row(DARK, y0 + 9, 13, 18);
    body.row(DARK, y0 + 9, 21, 26);
    body.row(DARK, y0 + 13, 13, 18);
    body.row(DARK, y0 + 13, 21, 26);
    for (let y = y0 + 10; y <= y0 + 12; y++) {
      body.put(DARK, 13, y);
      body.put(DARK, 18, y);
      body.put(DARK, 21, y);
      body.put(DARK, 26, y);
    }
    body.row(DARK, y0 + 10, 19, 20); // bridge
    body.row(DARK, y0 + 10, 11, 12); // left temple
    body.row(DARK, y0 + 10, 27, 28); // right temple

    if (mode === 'happy') {
      // Happy closed eyes inside the lenses
      body.put(DARK, 14, y0 + 12);
      body.row(DARK, y0 + 11, 15, 16);
      body.put(DARK, 17, y0 + 12);
      body.put(DARK, 22, y0 + 12);
      body.row(DARK, y0 + 11, 23, 24);
      body.put(DARK, 25, y0 + 12);
      body.put(LIGHT, 14, y0 + 10);
      body.put(LIGHT, 22, y0 + 10);
    } else if (eyes && eyes.blink) {
      body.row(DARK, y0 + 11, 15, 16);
      body.row(DARK, y0 + 11, 23, 24);
    } else {
      const ex = eyes && eyes.ex ? eyes.ex : 0;
      const ey = eyes && eyes.ey ? eyes.ey : 0;
      const exL = 15 + ex;
      const exR = 23 + ex;
      const oy = y0 + 10 + ey;
      const bx = ex > 0 ? 1 : 0;
      if (ex >= 0) {
        body.put(LIGHT, 14, y0 + 10);
        body.put(LIGHT, 22, y0 + 10);
      }
      body.rect(DARK, exL, oy, 2, 2);
      body.put(LIGHT, exL + bx, oy);
      body.rect(DARK, exR, oy, 2, 2);
      body.put(LIGHT, exR + bx, oy);
    }
  }

  function traceRestingSuitAndGlasses(body, extras) {
    // Clear lenses and rectangular frame over the sleeping eyes
    body.rect(LENS, 14, 27, 4, 3);
    body.rect(LENS, 22, 27, 4, 3);
    body.put(LIGHT, 14, 27);
    body.put(LIGHT, 22, 27);

    body.row(DARK, 26, 13, 18);
    body.row(DARK, 26, 21, 26);
    body.row(DARK, 30, 13, 18);
    body.row(DARK, 30, 21, 26);
    for (let y = 27; y <= 29; y++) {
      body.put(DARK, 13, y);
      body.put(DARK, 18, y);
      body.put(DARK, 21, y);
      body.put(DARK, 26, y);
    }
    body.row(DARK, 27, 19, 20);
    body.row(DARK, 27, 11, 12);
    body.row(DARK, 27, 27, 28);

    // Closed sleeping eyes inside the lenses
    body.put(DARK, 14, 28);
    body.row(DARK, 29, 15, 16);
    body.put(DARK, 17, 28);
    body.put(DARK, 22, 28);
    body.row(DARK, 29, 23, 24);
    body.put(DARK, 25, 28);

    // Blush slightly outward under the corners of the glasses
    body.row('#ff9e9e', 30, 11, 12);
    body.row('#ff9e9e', 30, 27, 28);

    // Executive jacket over the sleeping base (y=32..35, under the mouth at y=31)
    body.row(SUIT, 32, 8, 14);
    body.row(LAPEL, 32, 15, 16);
    body.row(WHITE, 32, 17, 18);
    body.row(TIE, 32, 19, 20);
    body.row(WHITE, 32, 21, 22);
    body.row(LAPEL, 32, 23, 24);
    body.row(SUIT, 32, 25, 29);
    body.row(SUIT_SHADE, 32, 30, 31);

    body.row(SUIT, 33, 8, 15);
    body.row(LAPEL, 33, 16, 17);
    body.put(WHITE, 18, 33);
    body.row(TIE, 33, 19, 20);
    body.put(WHITE, 21, 33);
    body.row(LAPEL, 33, 22, 23);
    body.row(SUIT, 33, 24, 28);
    body.row(GOLD_PIN, 33, 25, 26);
    body.row(SUIT_SHADE, 33, 29, 31);

    body.row(SUIT, 34, 9, 16);
    body.put(LAPEL, 17, 34);
    body.put(SUIT_SHADE, 18, 34);
    body.row(TIE, 34, 19, 20);
    body.put(SUIT_SHADE, 21, 34);
    body.put(LAPEL, 22, 34);
    body.row(SUIT, 34, 23, 27);
    body.row(SUIT_SHADE, 34, 28, 30);

    body.row(SUIT_SHADE, 35, 10, 29);
    body.row(SUIT, 35, 11, 23);

    // White cuffs connecting the tucked hands to the sleeves
    extras.put(WHITE, 7, 33);
    extras.put(SHADE1, 7, 34);
    extras.put(WHITE, 32, 33);
    extras.put(SHADE1, 32, 34);
  }

  function drawClipboard(layer, x, y, checks) {
    // 8x10 clipboard: brown board, metal clip, white sheet, and 3 lines
    layer.rect(BOARD, x, y + 1, 8, 9);
    for (let dy = 1; dy <= 8; dy++) layer.put(BOARD_LIGHT, x, y + dy);
    for (let dy = 2; dy <= 9; dy++) layer.put(BOARD_SHADE, x + 7, y + dy);
    layer.row(BOARD_SHADE, y + 9, x + 1, x + 7);

    // Top metal clip
    layer.rect(CLIP, x + 2, y, 4, 2);
    layer.row(CLIP_LIGHT, y, x + 2, x + 4);

    // White sheet
    layer.rect(LIGHT, x + 1, y + 2, 6, 7);
    layer.row('#e2eaf2', y + 8, x + 1, x + 6);

    // 3 lines with green checkmark or pending mark
    for (let r = 0; r < 3; r++) {
      const ly = y + 3 + r * 2;
      if (r < checks) {
        layer.put(GREEN, x + 1, ly);
        layer.put(GREEN, x + 2, ly + 1);
        layer.put(GREEN, x + 3, ly);
        layer.row(CLIP, ly, x + 4, x + 6);
      } else {
        layer.put(CLIP, x + 1, ly);
        layer.row(CLIP, ly, x + 3, x + 6);
      }
    }
  }

  function drawSlidingFolder(layer, fx, fy, main, light, shade) {
    // 6x6 folder strictly clipped to 2..37 so the outline stays in 1..38
    const putClip = (col, px, py) => {
      if (px >= 2 && px <= 37 && py >= 2 && py <= 37) layer.put(col, px, py);
    };
    putClip(light, fx, fy);
    putClip(light, fx + 1, fy);
    putClip(main, fx + 2, fy);

    for (let dy = 1; dy <= 5; dy++) {
      for (let dx = 0; dx <= 5; dx++) {
        let col = main;
        if (dy === 5 || dx === 5) col = shade;
        else if (dy === 1 || dx === 0) col = light;
        putClip(col, fx + dx, fy + dy);
      }
    }
    for (let dx = 1; dx <= 4; dx++) putClip(LIGHT, fx + dx, fy + 3);
  }

  function drawWorkingBoss(ctx, f) {
    const k = norm(f, 16);
    const c = norm(f, DELEGATION_CYCLE);
    const dy = DY_FLOAT[k];
    const y0 = 10 + dy;

    const turn = Math.floor(c / 16); // 0: blue right, 1: yellow left, 2: green right
    const p = c % 16;
    const toLeft = turn === 1;
    const checks = p >= 4 ? turn + 1 : turn;

    const folderPalette = [
      [BLUE, BLUE_LIGHT, BLUE_SHADE],
      [YELLOW, YELLOW_LIGHT, YELLOW_SHADE],
      [GREEN, GREEN_LIGHT, GREEN_SHADE],
    ];
    const [cMain, cLight, cShade] = folderPalette[turn];

    // While writing, the clipboard sits in front (centered); then it returns to the side to point
    const cx = p <= 6 ? 16 : p === 7 ? (toLeft ? 21 : 11) : toLeft ? 26 : 6;
    const cy = y0 + 17;
    const ly = cy + 3 + turn * 2;

    let ex = 0;
    let ey = 0;
    let blink = false;

    const target = createLayer();
    const body = createLayer();
    const folder = createLayer();
    const board = createLayer();
    const arms = createLayer();

    drawClipboard(board, cx, cy, checks);

    if (p <= 6) {
      // Phase A: writing with both short arms from their own side (<= 6 px, no elbows)
      ex = 0;
      ey = 1;
      const hyBase = turn === 0 ? y0 + 19 : turn === 1 ? y0 + 20 : y0 + 21;
      const hy = p === 3 || p === 4 ? hyBase - 1 : hyBase;

      if (toLeft) {
        // Short right hand holding the right edge of the clipboard
        drawHand(arms, 24, y0 + 20);
        arms.put(WHITE, 26, y0 + 20);
        arms.put(SHADE1, 26, y0 + 21);
        arms.rect(SUIT, 27, y0 + 20, 2, 2);
        arms.row(SUIT_SHADE, y0 + 21, 27, 28);

        // Short left hand writing with an executive pen
        const hx = p === 0 ? 13 : 14;
        arms.rect(SUIT, hx - 3, hy, 2, 2);
        arms.row(SUIT_SHADE, hy + 1, hx - 3, hx - 2);
        arms.put(WHITE, hx - 1, hy);
        arms.put(SHADE1, hx - 1, hy + 1);
        drawHand(arms, hx, hy);
        arms.put(CLIP_LIGHT, hx + 2, hy);
        arms.put(LAPEL, hx + 3, hy + 1);
        arms.put(DARK, hx + 4, ly);
      } else {
        // Short left hand holding the left edge of the clipboard
        arms.rect(SUIT, 11, y0 + 20, 2, 2);
        arms.row(SUIT_SHADE, y0 + 21, 11, 12);
        arms.put(WHITE, 13, y0 + 20);
        arms.put(SHADE1, 13, y0 + 21);
        drawHand(arms, 14, y0 + 20);

        // Short right hand writing with an executive pen
        const hx = p === 0 ? 25 : 24;
        drawHand(arms, hx, hy);
        arms.put(WHITE, hx + 2, hy);
        arms.put(SHADE1, hx + 2, hy + 1);
        arms.rect(SUIT, hx + 3, hy, 2, 2);
        arms.row(SUIT_SHADE, hy + 1, hx + 3, hx + 4);
        if (turn === 2) {
          arms.put(CLIP_LIGHT, hx - 1, hy + 1);
          arms.put(LAPEL, hx - 2, hy + 2);
          arms.put(DARK, hx - 3, ly);
        } else {
          arms.put(CLIP_LIGHT, hx - 1, hy);
          arms.put(LAPEL, hx - 2, hy + 1);
          arms.put(DARK, hx - 3, ly);
        }
      }
    } else if (p === 7) {
      // Phase B1: clipboard returns to the side with both short arms
      ex = toLeft ? -1 : 1;
      ey = 0;
      if (toLeft) {
        arms.rect(SUIT, 30, y0 + 18, 2, 2);
        arms.row(WHITE, y0 + 19, 30, 31);
        drawHand(arms, 29, y0 + 19);

        arms.rect(SUIT, 10, y0 + 16, 2, 2);
        arms.row(SUIT_SHADE, y0 + 17, 10, 11);
        arms.rect(WHITE, 9, y0 + 16, 1, 2);
        drawHand(arms, 7, y0 + 16);
      } else {
        arms.rect(SUIT, 8, y0 + 18, 2, 2);
        arms.row(WHITE, y0 + 19, 8, 9);
        drawHand(arms, 9, y0 + 19);

        arms.rect(SUIT, 28, y0 + 16, 2, 2);
        arms.row(SUIT_SHADE, y0 + 17, 28, 29);
        arms.rect(WHITE, 30, y0 + 16, 1, 2);
        drawHand(arms, 31, y0 + 16);
      }
    } else {
      // Phase B2 (p=8) and Phase C (p=9..15): clipboard at the side with short arm and pointing at the folder
      ex = toLeft ? -1 : 1;
      ey = 0;
      blink = p >= 9 && p === 14;

      if (toLeft) {
        // Short right arm holding the clipboard at the side (<= 6 px, no elbow)
        arms.rect(SUIT, 30, y0 + 16, 3, 2);
        arms.put(SUIT_SHADE, 32, y0 + 17);
        arms.put(WHITE, 33, y0 + 17);
        arms.put(SHADE1, 33, y0 + 18);
        drawHand(arms, 34, y0 + 18);

        if (p === 8) {
          arms.rect(SUIT, 10, y0 + 16, 2, 2);
          arms.row(SUIT_SHADE, y0 + 17, 10, 11);
          arms.rect(WHITE, 9, y0 + 16, 1, 2);
          drawHand(arms, 7, y0 + 16);
        } else {
          arms.rect(SUIT, 9, y0 + 15, 2, 2);
          arms.row(SUIT_SHADE, y0 + 16, 9, 10);
          arms.rect(WHITE, 8, y0 + 15, 1, 2);
          drawHand(arms, 6, y0 + 15);
          arms.put(LIGHT, 5, y0 + 15); // finger pointing firmly to the left
          const fx = [7, 5, 3, 2, 0, -2, -4][p - 9];
          drawSlidingFolder(folder, fx, 29, cMain, cLight, cShade);
        }
      } else {
        // Short left arm holding the clipboard at the side (<= 6 px, no elbow)
        arms.rect(SUIT, 7, y0 + 16, 3, 2);
        arms.put(SUIT_SHADE, 7, y0 + 17);
        arms.put(WHITE, 6, y0 + 17);
        arms.put(SHADE1, 6, y0 + 18);
        drawHand(arms, 4, y0 + 18);

        if (p === 8) {
          arms.rect(SUIT, 28, y0 + 16, 2, 2);
          arms.row(SUIT_SHADE, y0 + 17, 28, 29);
          arms.rect(WHITE, 30, y0 + 16, 1, 2);
          drawHand(arms, 31, y0 + 16);
        } else {
          arms.rect(SUIT, 29, y0 + 15, 2, 2);
          arms.row(SUIT_SHADE, y0 + 16, 29, 30);
          arms.rect(WHITE, 31, y0 + 15, 1, 2);
          drawHand(arms, 32, y0 + 15);
          arms.put(LIGHT, 34, y0 + 15); // finger pointing firmly to the right
          const fx = [27, 29, 31, 32, 34, 36, 38][p - 9];
          drawSlidingFolder(folder, fx, 29, cMain, cLight, cShade);
        }
      }
    }

    traceWorkingBody(body, y0, k, false, { ex, ey, blink });
    traceBossSuit(body, y0);
    traceBossGlasses(body, y0, 'normal', { ex, ey, blink });

    drawSoftHalo(target, body, y0, k, false);
    stampOutlined(target, body, true);
    stampOutlined(target, folder, true);
    stampOutlined(target, board, true);
    stampOutlined(target, arms, true);

    const pulse = LIGHT_PULSE[Math.floor(k / 2)];
    flush(ctx, target, [body, `boss_w_${k}`, 9 + pulse * 2, 0.19 + pulse * 0.04]);
  }

  // ---------------------------------------------------------------------------
  // 'waiting' (sign with !) and 'done' (celebration) states on both skins
  // ---------------------------------------------------------------------------
  function drawWaitingSign(extras, yb) {
    // Stick and 6x8 cream sign with red exclamation mark (identical on both skins)
    extras.rect('#8d6e63', 33, yb + 8, 1, 3);
    extras.rect('#fff6cc', 31, yb, 6, 8);
    extras.row(LIGHT, yb, 31, 36);
    extras.row(GOLD_MID, yb + 7, 31, 36);
    extras.rect('#d93025', 33, yb + 1, 2, 4);
    extras.rect('#d93025', 33, yb + 6, 2, 1);
  }

  function drawWaiting(ctx, k, isBoss) {
    const dy = DY_FLOAT[k];
    const y0 = 10 + dy;
    const yb = k % 8 < 4 ? 3 : 4;

    const target = createLayer();
    const body = createLayer();
    const extras = createLayer();
    const hands = createLayer();

    traceWorkingBody(body, y0, k, false, { ex: 0, ey: 0, blink: k === 14 });
    if (isBoss) {
      traceBossSuit(body, y0);
      traceBossGlasses(body, y0, 'normal', { ex: 0, ey: 0, blink: k === 14 });
      drawClipboard(extras, 4, y0 + 15, 2);
      drawWaitingSign(extras, yb);
      // Sleeve, cuff, and left hand holding the clipboard under the arm
      hands.rect(SUIT, 7, y0 + 16, 4, 2);
      hands.put(SUIT, 6, y0 + 17);
      hands.row(SUIT_SHADE, y0 + 18, 4, 6);
      hands.put(WHITE, 4, y0 + 19);
      drawHand(hands, 3, y0 + 20);
      // Raised right hand holding the sign with sleeve and cuff
      drawHand(hands, 32, yb + 10);
      hands.row(WHITE, yb + 12, 32, 33);
      hands.rect(SUIT, 31, yb + 13, 3, 2);
      hands.row(SUIT_SHADE, yb + 14, 31, 33);
    } else {
      drawWaitingSign(extras, yb);
      drawHand(hands, 5, y0 + 14);
      drawHand(hands, 32, yb + 10);
    }

    drawSoftHalo(target, body, y0, k, false);
    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, hands, true);

    const pulse = LIGHT_PULSE[Math.floor(k / 2)];
    const key = `${isBoss ? 'boss' : 'b'}_wt_${k}`;
    flush(ctx, target, [body, key, 9 + pulse * 2, 0.19 + pulse * 0.04]);
  }

  function drawDone(ctx, k, isBoss) {
    const dy = DY_HAPPY[k];
    const y0 = 10 + dy;
    const flap = k % 4 < 2 ? 0 : 1;
    const pair = k % 4 < 2 ? 0 : 1;

    const target = createLayer();
    const body = createLayer();
    const extras = createLayer();
    const hands = createLayer();

    traceWorkingBody(body, y0, k, false, { mode: 'happy' });
    if (isBoss) {
      traceBossSuit(body, y0);
      traceBossGlasses(body, y0, 'happy');

      // Clipboard raised high with all 3 green checkmarks
      const cy = y0 + 9 + flap;
      drawClipboard(extras, 2, cy, 3);
      drawHand(hands, 4, cy + 9);
      hands.row(WHITE, cy + 11, 4, 5);
      hands.rect(SUIT, 4, cy + 12, 3, 2);
      hands.row(SUIT_SHADE, cy + 13, 4, 6);

      // Thumbs up with the right hand
      const hy = y0 + 9 + flap;
      hands.put(LIGHT, 32, hy - 1);
      hands.rect(WHITE, 32, hy, 3, 2);
      hands.put(LIGHT, 32, hy);
      hands.put(SHADE1, 34, hy + 1);
      hands.put(WHITE, 32, hy + 2);
      hands.put(SHADE1, 33, hy + 2);
      hands.rect(SUIT, 30, hy + 3, 3, 2);
      hands.put(SUIT_SHADE, 32, hy + 4);
    } else {
      drawHand(hands, 6, y0 + 7 + flap);
      drawHand(hands, 32, y0 + 7 + flap);
    }

    drawSoftHalo(target, body, y0, k, false);
    stampOutlined(target, body, true);
    stampOutlined(target, extras, false);
    stampOutlined(target, hands, true);

    if (isBoss) {
      drawSpark(target, YELLOW, 7, 5 + pair);
      drawSpark(target, BLUE_LIGHT, 32, 5 + (1 - pair));
      drawSpark(target, GREEN_LIGHT, 35, 29 + pair);
      target.put(RED_LIGHT, 12, 4 + (1 - pair));
      target.put(BLUE_LIGHT, 27, 4 + pair);
    } else {
      drawSpark(target, YELLOW, 7, 5 + pair);
      drawSpark(target, BLUE_LIGHT, 32, 5 + (1 - pair));
      drawSpark(target, GREEN_LIGHT, 4, 24 + (1 - pair));
      drawSpark(target, RED_LIGHT, 35, 24 + pair);
      target.put(GOLD_LIGHT, 12, 4 + (1 - pair));
      target.put(BLUE_LIGHT, 27, 4 + pair);
    }

    const pulse = LIGHT_PULSE[Math.floor(k / 2)];
    const key = `${isBoss ? 'boss' : 'b'}_dn_${k}`;
    flush(ctx, target, [body, key, 9 + pulse * 2, 0.19 + pulse * 0.04]);
  }

  // ---------------------------------------------------------------------------
  // Project skin: pale tinted body with halo, hat, and work tool from Gear
  // ---------------------------------------------------------------------------
  function projectPalette(look) {
    if (typeof Gear === 'undefined' || !look || !look.color || !Gear.COLORS[look.color]) {
      return { white: WHITE, light: LIGHT, shade1: SHADE1, shade2: SHADE2, z: '#7fb0ff' };
    }
    const col = Gear.COLORS[look.color];
    return {
      white: col.pale,
      light: LIGHT,
      shade1: col.soft,
      shade2: col.soft,
      z: col.soft,
    };
  }

  function paintProject(ctx, state, frame, gesture, look) {
    const k = norm(frame, 16);
    const pal = projectPalette(look);
    const hatId = look && look.hat;
    const toolId = look && look.tool;
    const hasGear = typeof Gear !== 'undefined';

    if (state === 'idle' && !gesture) {
      const target = createLayer();
      const body = createLayer();
      const extras = createLayer();
      const hatLayer = createLayer();
      const high = k % 8 < 4 ? 0 : 1;
      const breath = k % 8 >= 4 ? 1 : 0;

      traceResting(body, extras, k, pal);
      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, 23 + breath, k);

      const dim = [
        ['#74a8fa', 11, 22 + high],
        ['#74a8fa', 6, 29],
        ['#68cc82', 6, 31],
        ['#ffd34d', 28, 19 + high],
        ['#ffd34d', 32, 26],
        ['#f27a70', 33, 30],
        ['#68cc82', 17, 19 + high],
      ];
      for (let i = 0; i < dim.length; i++) target.put(dim[i][0], dim[i][1], dim[i][2]);
      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);

      const zk = Math.floor(k / 4) % 4;
      if (zk > 0) drawZ(target, pal.z, 31, 14 - zk);

      flush(ctx, target, [body, `p_i_${high}`, 6, 0.14]);
      return;
    }

    if (gesture) {
      const dy = k % 4 < 2 ? -2 : -1;
      const y0 = 10 + dy;
      const target = createLayer();
      const body = createLayer();
      const extras = createLayer();
      const hatLayer = createLayer();

      traceWorkingBody(body, y0, k, true, null, pal);
      const bursts = traceOriginalExtras(extras, y0, k, true, pal);
      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, y0 + 6, k);

      drawSoftHalo(target, body, y0, k, true);
      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);
      drawBursts(target, bursts);

      target.put('#ffd34d', 20, Math.max(2, y0 - 5));
      target.put('#74a8fa', 16, Math.max(2, y0 - 3));
      target.put('#f27a70', 25, Math.max(2, y0 - 3));

      flush(ctx, target, [body, `p_g_${k}`, 11, 0.23]);
      return;
    }

    if (state === 'waiting') {
      const dy = DY_FLOAT[k];
      const y0 = 10 + dy;
      const yb = k % 8 < 4 ? 3 : 4;

      const target = createLayer();
      const body = createLayer();
      const extras = createLayer();
      const hatLayer = createLayer();
      const hands = createLayer();

      traceWorkingBody(body, y0, k, false, { ex: 0, ey: 0, blink: k === 14 }, pal);
      drawWaitingSign(extras, yb);
      drawHand(hands, 5, y0 + 14, pal);
      drawHand(hands, 32, yb + 10, pal);
      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, y0 + 6, k);

      drawSoftHalo(target, body, y0, k, false);
      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      stampOutlined(target, hatLayer, true);
      stampOutlined(target, hands, true);

      const pulse = LIGHT_PULSE[Math.floor(k / 2)];
      flush(ctx, target, [body, `p_wt_${k}`, 9 + pulse * 2, 0.19 + pulse * 0.04]);
      return;
    }

    if (state === 'done') {
      const dy = DY_HAPPY[k];
      const y0 = 10 + dy;
      const flap = k % 4 < 2 ? 0 : 1;
      const pair = k % 4 < 2 ? 0 : 1;

      const target = createLayer();
      const body = createLayer();
      const hatLayer = createLayer();
      const hands = createLayer();

      traceWorkingBody(body, y0, k, false, { mode: 'happy' }, pal);
      drawHand(hands, 6, y0 + 7 + flap, pal);
      drawHand(hands, 32, y0 + 7 + flap, pal);
      if (hasGear) Gear.hat(hatLayer, hatId, 19.5, y0 + 6, k);

      drawSoftHalo(target, body, y0, k, false);
      stampOutlined(target, body, true);
      stampOutlined(target, hatLayer, true);
      stampOutlined(target, hands, true);

      drawSpark(target, YELLOW, 7, 5 + pair);
      drawSpark(target, BLUE_LIGHT, 32, 5 + (1 - pair));
      drawSpark(target, GREEN_LIGHT, 4, 24 + (1 - pair));
      drawSpark(target, RED_LIGHT, 35, 24 + pair);
      target.put(GOLD_LIGHT, 12, 4 + (1 - pair));
      target.put(BLUE_LIGHT, 27, 4 + pair);

      const pulse = LIGHT_PULSE[Math.floor(k / 2)];
      flush(ctx, target, [body, `p_dn_${k}`, 9 + pulse * 2, 0.19 + pulse * 0.04]);
      return;
    }

    // Working state: calm behind tool, at most 1 px vertical movement, tip pokes above hat
    const dy = k % 8 >= 4 ? -1 : 0;
    const y0 = 6 + dy;
    const hL = k % 4 < 2 ? 0 : 1;
    const hR = 1 - hL;

    const target = createLayer();
    const body = createLayer();
    const hatLayer = createLayer();
    const toolLayer = createLayer();
    const hands = createLayer();

    traceWorkingBody(body, y0, k, false, { ex: 0, ey: 1, blink: k === 14 }, pal);
    drawHand(hands, 9, 25 + hL, pal);
    drawHand(hands, 29, 25 + hR, pal);
    if (hasGear) {
      Gear.hat(hatLayer, hatId, 19.5, y0 + 6, k);
      Gear.tool(toolLayer, toolId, frame);
    }

    drawSoftHalo(target, body, y0, k, false);
    stampOutlined(target, body, true);
    stampOutlined(target, hatLayer, true);
    stampOutlined(target, toolLayer, true);
    stampOutlined(target, hands, true);

    const pulse = LIGHT_PULSE[Math.floor(k / 2)];
    flush(ctx, target, [body, `p_w_${dy}`, 9 + pulse * 2, 0.19 + pulse * 0.04]);
  }

  // ---------------------------------------------------------------------------
  // Public entry point
  // ---------------------------------------------------------------------------
  function paint(ctx, state, frame, gesture = false, skin = 'base', look = null) {
    if (skin === 'project') {
      paintProject(ctx, state, frame, gesture, look);
      return;
    }
    const isBoss = skin === 'boss';
    const k = norm(frame, 16);

    // Sleeping state (preserved from original.js, with suit and glasses on 'boss')
    if (state === 'idle' && !gesture) {
      const target = createLayer();
      const body = createLayer();
      const extras = createLayer();
      const high = k % 8 < 4 ? 0 : 1;

      traceResting(body, extras, k);
      if (isBoss) {
        traceRestingSuitAndGlasses(body, extras);
      }

      const dim = [
        ['#74a8fa', 11, 22 + high],
        ['#74a8fa', 6, 29],
        ['#68cc82', 6, 31],
        ['#ffd34d', 28, 19 + high],
        ['#ffd34d', 32, 26],
        ['#f27a70', 33, 30],
        ['#68cc82', 17, 19 + high],
      ];
      for (let i = 0; i < dim.length; i++) target.put(dim[i][0], dim[i][1], dim[i][2]);
      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);

      const zk = Math.floor(k / 4) % 4;
      if (zk > 0) drawZ(target, '#7fb0ff', 31, 14 - zk);

      const key = `${isBoss ? 'boss' : 'b'}_i_${high}`;
      flush(ctx, target, [body, key, 6, 0.14]);
      return;
    }

    // Gesture state (preserved from original.js, with suit and glasses on 'boss')
    if (gesture) {
      const dy = k % 4 < 2 ? -2 : -1;
      const y0 = 10 + dy;
      const wave = k % 4 < 2 ? 0 : 1;
      const target = createLayer();
      const body = createLayer();
      const extras = createLayer();

      traceWorkingBody(body, y0, k, true);
      if (isBoss) {
        traceBossSuit(body, y0);
        traceBossGlasses(body, y0, 'happy');
      }
      const bursts = traceOriginalExtras(extras, y0, k, true);
      if (isBoss) {
        // White cuffs and navy sleeves on the waving hands
        extras.put(WHITE, 7, y0 + 15);
        extras.put(SHADE1, 7, y0 + 16);
        extras.rect(SUIT, 8, y0 + 15, 1, 2);
        extras.put(WHITE, 30 + wave, y0 + 10 + wave);
        extras.rect(SUIT, 29, y0 + 11 + wave, 1, 2);
      }

      drawSoftHalo(target, body, y0, k, true);
      stampOutlined(target, body, true);
      stampOutlined(target, extras, false);
      drawBursts(target, bursts);

      target.put('#ffd34d', 20, Math.max(2, y0 - 5));
      target.put('#74a8fa', 16, Math.max(2, y0 - 3));
      target.put('#f27a70', 25, Math.max(2, y0 - 3));

      const key = `${isBoss ? 'boss' : 'b'}_g_${k}`;
      flush(ctx, target, [body, key, 11, 0.23]);
      return;
    }

    if (state === 'waiting') {
      drawWaiting(ctx, k, isBoss);
      return;
    }

    if (state === 'done') {
      drawDone(ctx, k, isBoss);
      return;
    }

    if (isBoss) {
      drawWorkingBoss(ctx, frame);
    } else {
      drawWorkingRocket(ctx, frame);
    }
  }

  return { paint, N, skins };
})();
