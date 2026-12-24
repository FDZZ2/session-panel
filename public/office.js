'use strict';
// Pixel-art break room shown when all sessions have finished.
// 100% deterministic drawing: identical arguments produce the exact same image.
// No Math.random, no Date, no gradients, no glow or blur.
window.Office = (() => {
  const SPRITE = 40;

  // Flat, soft, slightly muted palettes so characters stand out.
  const PAL = {
    light: {
      wall: '#dde3df',
      stripe: '#d4dcd7',
      trim: '#c5cec9',
      wainscot: '#ced6d1',
      baseboard: '#8f9995',
      floorLine: '#7d8783',
      floor: '#c6b69f',
      plank: '#b8a68e',
      edge: '#384448',
      floorShadow: '#a89780',
      sofa: '#6e8e94',
      sofaShade: '#57747a',
      sofaLight: '#81a1a7',
      rug: '#c49a7c',
      rugDark: '#a67a5e',
      rugLight: '#d4b196',
      wood: '#8f6f52',
      woodLight: '#a68466',
      woodShade: '#6e533b',
      coffeeBody: '#606d73',
      coffeeLight: '#a8b4b8',
      coffeeDark: '#3c464a',
      coffeeLiq: '#593d2b',
      steam: '#eef3f5',
      sky: '#b7d4e6',
      sun: '#edd48c',
      cloud: '#edf3f5',
      moon: '#e8dfc0',
      starA: '#d4d9ec',
      starB: '#7d89ad',
      frame: '#eef2f0',
      lamp: '#c9a86a',
      lampLight: '#e0c68d',
      pot: '#ad6c52',
      potShade: '#945840',
      leaf: '#6a9972',
      leafShade: '#537d5b',
      clock: '#e8ece9',
      clockHand: '#2b3438',
      desk: '#9a846e',
      deskLight: '#b09a84',
      monitor: '#4c585e',
      screen: '#2b3438',
      glare: '#374247',
      chair: '#5c686e',
      mug: '#e8e4dc',
      mug2: '#a7bcc2',
      bookA: '#a3645a',
      bookB: '#5c7c99',
      bookC: '#b09457',
      bookD: '#688f6e',
      water: '#5cbcff',
      plane: '#edf2f5',
      planeShade: '#b5c8d6',
      can: '#5c8aa3',
      canLight: '#85b0c7',
      broom: '#b09264',
      broomShade: '#8a6f48',
      dust: '#d8cbb8',
    },
    dark: {
      wall: '#2c3236',
      stripe: '#272d30',
      trim: '#384044',
      wainscot: '#262c2f',
      baseboard: '#1f2528',
      floorLine: '#1a2022',
      floor: '#38322c',
      plank: '#2f2a25',
      edge: '#151b1e',
      floorShadow: '#28231e',
      sofa: '#3c5258',
      sofaShade: '#2e4045',
      sofaLight: '#4a646b',
      rug: '#59453a',
      rugDark: '#47362d',
      rugLight: '#6b5346',
      wood: '#4f3e30',
      woodLight: '#5e4a3a',
      woodShade: '#3b2d23',
      coffeeBody: '#3d474c',
      coffeeLight: '#687378',
      coffeeDark: '#232a2e',
      coffeeLiq: '#382519',
      steam: '#8f999e',
      sky: '#1b243b',
      sun: '#edd48c',
      cloud: '#33405c',
      moon: '#e8dfc0',
      starA: '#d4d9ec',
      starB: '#7d89ad',
      frame: '#4c443c',
      lamp: '#7a6640',
      lampLight: '#d9c17e',
      pot: '#664234',
      potShade: '#523428',
      leaf: '#3c5c43',
      leafShade: '#2e4a34',
      clock: '#b8c0bd',
      clockHand: '#1c2428',
      desk: '#4d433a',
      deskLight: '#5c5045',
      monitor: '#30383c',
      screen: '#181e21',
      glare: '#20272b',
      chair: '#384145',
      mug: '#b8b4ac',
      mug2: '#6b7e84',
      bookA: '#70443e',
      bookB: '#3d556b',
      bookC: '#7a6539',
      bookD: '#446349',
      water: '#5cbcff',
      plane: '#cfd8df',
      planeShade: '#8ea2b3',
      can: '#456a7e',
      canLight: '#6992a8',
      broom: '#7a6443',
      broomShade: '#5c4b32',
      dust: '#5c5247',
    },
  };

  // Order of decorative chores.
  const CHORES = ['coffee', 'water', 'plane', 'book', 'sweep'];

  // Reusable offscreen canvases (avoid creating them per tick).
  let bgCanvas = null;
  let bgCtx = null;
  let bgKey = '';
  let spCanvas = null;
  let spCtx = null;
  let spTmpCanvas = null;
  let spTmpCtx = null;

  function ensureCanvases(width, height) {
    if (!bgCanvas) {
      bgCanvas = document.createElement('canvas');
      bgCtx = bgCanvas.getContext('2d');
      bgCtx.imageSmoothingEnabled = false;
    }
    if (bgCanvas.width !== width || bgCanvas.height !== height) {
      bgCanvas.width = width;
      bgCanvas.height = height;
      bgCtx.imageSmoothingEnabled = false;
      bgKey = '';
    }
    if (!spCanvas) {
      spCanvas = document.createElement('canvas');
      spCanvas.width = SPRITE;
      spCanvas.height = SPRITE;
      spCtx = spCanvas.getContext('2d', { willReadFrequently: true });
      spCtx.imageSmoothingEnabled = false;
    }
    if (!spTmpCanvas) {
      spTmpCanvas = document.createElement('canvas');
      spTmpCanvas.width = SPRITE;
      spTmpCanvas.height = SPRITE;
      spTmpCtx = spTmpCanvas.getContext('2d');
      spTmpCtx.imageSmoothingEnabled = false;
    }
  }

  function r(ctx, c, x, y, w, h) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = c;
    ctx.fillRect(ix, iy, iw, ih);
  }

  function box(ctx, edge, fill, x, y, w, h) {
    r(ctx, edge, x, y, w, h);
    if (w > 2 && h > 2 && fill) r(ctx, fill, x + 1, y + 1, w - 2, h - 2);
  }

  // Integer Bresenham algorithm for pixel-art clock hands.
  function pixelLine(ctx, c, x0, y0, x1, y1) {
    let ix = Math.round(x0);
    let iy = Math.round(y0);
    const tx = Math.round(x1);
    const ty = Math.round(y1);
    const dx = Math.abs(tx - ix);
    const sx = ix < tx ? 1 : -1;
    const dy = -Math.abs(ty - iy);
    const sy = iy < ty ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = c;
    for (let steps = 0; steps < 40; steps++) {
      ctx.fillRect(ix, iy, 1, 1);
      if (ix === tx && iy === ty) break;
      const e2 = err * 2;
      if (e2 >= dy) { err += dy; ix += sx; }
      if (e2 <= dx) { err += dx; iy += sy; }
    }
  }

  function measure(cssWidth, count) {
    const wCss = Math.max(240, Number(cssWidth) || 380);
    const nCount = Math.max(0, Math.floor(Number(count) || 0));
    const scale = wCss >= 720 ? 3 : 2;
    const width = Math.max(120, Math.floor(wCss / scale));
    const height = scale === 2
      ? (nCount >= 7 ? 164 : 148)
      : (nCount >= 10 ? 128 : 122);
    return { width, height, scale };
  }

  // Computes shared geometry for background, ambience, and characters.
  function layoutRoom(width, height) {
    const compact = width < 270;
    if (compact) {
      const wallH = height > 152 ? 60 : 58;
      const shelf = { x: 4, y: wallH + 3 - 34, w: 22, h: 34 };
      const coffee = { x: 32, w: 22, h: 14, y: wallH + 3 - 14 };
      const lamp = { x: coffee.x + 11, cordH: 10 };
      const win = { x: 60, y: 6, w: 52, h: 28, panes: 2 };
      const sofa = { x: 62, w: 64, bottom: wallH + 8, seatY: wallH, backY: wallH - 16 };
      const clock = { cx: Math.min(width - 65, 123), cy: 15, rad: 7 };
      const desk1 = { x: width - 56, w: 24, bottom: wallH + 8 };
      const desk2 = { x: width - 30, w: 24, bottom: wallH + 8 };
      const plant = { x: 6, w: 14, bottom: wallH + 38 };
      const plantCorner = { x: width - 18, w: 12, bottom: wallH + 38 };
      const rug = { x: Math.round(width * 0.5) - 45, y: wallH + 22, w: 90, h: 40 };
      const table = { x: Math.round(width * 0.5) - 20, y: wallH + 14, w: 40, h: 12 };
      return { compact, wallH, shelf, coffee, lamp, win, sofa, clock, desk1, desk2, plant, plantCorner, rug, table };
    }

    const wallH = Math.max(54, Math.min(68, Math.round(height * 0.49)));
    const shelf = { x: 10, y: wallH + 3 - 36, w: 32, h: 36 };
    const coffee = { x: Math.round(width * 0.17), w: 34, h: 15, y: wallH + 3 - 15 };
    const lamp = { x: coffee.x + 17, cordH: 11 };
    const sofaW = 96;
    const sofaCx = Math.round(width * 0.435);
    const sofa = { x: sofaCx - Math.round(sofaW / 2), w: sofaW, bottom: wallH + 8, seatY: wallH, backY: wallH - 16 };
    const winW = Math.min(96, Math.round(width * 0.23));
    const win = { x: sofaCx - Math.round(winW / 2), y: 6, w: winW, h: 30, panes: 3 };
    const clock = { cx: Math.round(width * 0.61), cy: 17, rad: 8 };
    const desk1 = { x: width - 94, w: 42, bottom: wallH + 10 };
    const desk2 = { x: width - 48, w: 42, bottom: wallH + 10 };
    const plant = { x: Math.round(width * 0.665), w: 16, bottom: wallH + 14 };
    const plantCorner = null;
    const rugW = 132;
    const rug = { x: sofaCx + 4 - Math.round(rugW / 2), y: wallH + 16, w: rugW, h: 30 };
    const table = { x: sofaCx + 2 - 20, y: wallH + 14, w: 40, h: 12 };
    return { compact, wallH, shelf, coffee, lamp, win, sofa, clock, desk1, desk2, plant, plantCorner, rug, table };
  }

  // Sky follows the real clock; light or dark theme only adjusts the room tones.
  const isNight = (hour) => hour < 7 || hour >= 19;
  const TONES = {};
  function getTones(dark, night) {
    const k = (dark ? 2 : 0) + (night ? 1 : 0);
    if (!TONES[k]) {
      const base = dark ? PAL.dark : PAL.light;
      const sky = night ? { sky: PAL.dark.sky } : dark ? { sky: '#54798f', cloud: '#86a3b3', sun: '#d8bf7c' } : {};
      TONES[k] = Object.assign({}, base, sky);
    }
    return TONES[k];
  }

  function drawWindowBase(ctx, p, win, night) {
    box(ctx, p.edge, p.frame, win.x, win.y, win.w, win.h);
    const gx = win.x + 2;
    const gy = win.y + 2;
    const gw = win.w - 4;
    const gh = win.h - 4;
    r(ctx, p.sky, gx, gy, gw, gh);
    if (!night) {
      // Soft daytime sun.
      const sx = gx + gw - 11;
      const sy = gy + 4;
      r(ctx, p.sun, sx + 1, sy, 4, 6);
      r(ctx, p.sun, sx, sy + 1, 6, 4);
    } else {
      // Crescent moon and fixed stars at night.
      const mx = gx + gw - 12;
      const my = gy + 4;
      r(ctx, p.moon, mx + 1, my, 4, 6);
      r(ctx, p.moon, mx, my + 1, 6, 4);
      r(ctx, p.sky, mx + 2, my + 1, 4, 4);
      const stars = [[4, 4], [11, 9], [19, 5], [27, 13], [35, 6], [42, 16], [56, 7], [65, 14]];
      for (let i = 0; i < stars.length; i++) {
        const ex = gx + stars[i][0];
        const ey = gy + stars[i][1];
        if (ex < gx + gw - 2 && ey < gy + gh - 2) {
          r(ctx, i % 2 ? p.starB : p.starA, ex, ey, 1, 1);
        }
      }
    }
    drawMullions(ctx, p, win);
    // Bottom sill.
    box(ctx, p.edge, p.frame, win.x - 1, win.y + win.h - 2, win.w + 2, 3);
  }

  function drawMullions(ctx, p, win) {
    const gx = win.x + 2;
    const gy = win.y + 2;
    const gw = win.w - 4;
    const gh = win.h - 4;
    for (let i = 1; i < win.panes; i++) {
      const mx = gx + Math.round((gw * i) / win.panes);
      r(ctx, p.frame, mx, gy, 2, gh);
    }
    const my = gy + Math.round(gh * 0.56);
    r(ctx, p.frame, gx, my, gw, 2);
  }

  function drawClock(ctx, p, clock, hour, minute) {
    const cx = clock.cx;
    const cy = clock.cy;
    const rad = clock.rad;
    for (let dy = -rad; dy <= rad; dy++) {
      const span = Math.floor(Math.sqrt(rad * rad - dy * dy));
      r(ctx, p.edge, cx - span, cy + dy, span * 2 + 1, 1);
    }
    const ri = rad - 1;
    for (let dy = -ri; dy <= ri; dy++) {
      const span = Math.floor(Math.sqrt(ri * ri - dy * dy));
      r(ctx, p.clock, cx - span, cy + dy, span * 2 + 1, 1);
    }
    // Four cardinal ticks.
    r(ctx, p.woodShade, cx, cy - ri + 1, 1, 1);
    r(ctx, p.woodShade, cx, cy + ri - 1, 1, 1);
    r(ctx, p.woodShade, cx - ri + 1, cy, 1, 1);
    r(ctx, p.woodShade, cx + ri - 1, cy, 1, 1);
    // Hands showing the time passed as parameters.
    const h = ((Math.floor(Number(hour) || 0) % 12) + 12) % 12;
    const m = ((Math.floor(Number(minute) || 0) % 60) + 60) % 60;
    const minAngle = ((m / 60) * Math.PI * 2) - Math.PI / 2;
    const hourAngle = (((h + m / 60) / 12) * Math.PI * 2) - Math.PI / 2;
    const minLen = Math.max(3, rad - 2);
    const hourLen = Math.max(2, rad - 4);
    pixelLine(ctx, p.clockHand, cx, cy, cx + Math.cos(minAngle) * minLen, cy + Math.sin(minAngle) * minLen);
    pixelLine(ctx, p.clockHand, cx, cy, cx + Math.cos(hourAngle) * hourLen, cy + Math.sin(hourAngle) * hourLen);
    r(ctx, p.pot, cx, cy, 1, 1);
  }

  function drawBookshelf(ctx, p, shelf) {
    box(ctx, p.edge, p.wood, shelf.x, shelf.y, shelf.w, shelf.h);
    r(ctx, p.woodShade, shelf.x + 2, shelf.y + 2, shelf.w - 4, shelf.h - 4);
    const colors = [p.bookA, p.bookB, p.bookC, p.bookD];
    const shelves = [shelf.y + 11, shelf.y + 22, shelf.y + 32];
    for (let i = 0; i < shelves.length; i++) {
      const sy = shelves[i];
      if (i < 2) r(ctx, p.wood, shelf.x + 1, sy, shelf.w - 2, 2);
      const bookH = 8;
      let bx = shelf.x + 3;
      const limit = i === 1 ? shelf.x + shelf.w - 8 : shelf.x + shelf.w - 3;
      let k = i * 2;
      while (bx + 3 <= limit) {
        const bw = (k % 3 === 0 && bx + 4 <= limit) ? 4 : 3;
        const bh = k % 2 === 0 ? bookH : bookH - 2;
        const col = colors[k % colors.length];
        r(ctx, col, bx, sy - bh, bw, bh);
        r(ctx, p.edge, bx + bw - 1, sy - bh, 1, bh);
        bx += bw;
        k++;
      }
    }
    // Small plant on top of the bookshelf.
    const px = shelf.x + Math.floor(shelf.w / 2) - 4;
    const py = shelf.y;
    box(ctx, p.edge, p.pot, px + 1, py - 4, 6, 4);
    r(ctx, p.leaf, px, py - 7, 8, 3);
    r(ctx, p.leafShade, px + 2, py - 9, 4, 2);
  }

  function drawCoffeeStation(ctx, p, coffee) {
    // Counter.
    box(ctx, p.edge, p.wood, coffee.x, coffee.y, coffee.w, coffee.h);
    r(ctx, p.woodLight, coffee.x + 1, coffee.y + 1, coffee.w - 2, 2);
    // Cabinet doors.
    const half = Math.floor((coffee.w - 4) / 2);
    r(ctx, p.woodShade, coffee.x + 2 + half, coffee.y + 4, 1, coffee.h - 6);
    r(ctx, p.coffeeLight, coffee.x + half, coffee.y + 7, 1, 2);
    r(ctx, p.coffeeLight, coffee.x + 4 + half, coffee.y + 7, 1, 2);
    // Coffee maker.
    const mw = 10;
    const mh = 11;
    const mx = coffee.x + 4;
    const my = coffee.y - mh;
    box(ctx, p.edge, p.coffeeBody, mx, my, mw, mh);
    r(ctx, p.coffeeLight, mx + 1, my + 1, mw - 2, 2);
    r(ctx, p.coffeeDark, mx + 2, my + 4, 6, 5);
    // Carafe with coffee.
    r(ctx, p.steam, mx + 3, my + 5, 4, 4);
    r(ctx, p.coffeeLiq, mx + 3, my + 7, 4, 2);
    // Mugs on the counter next to the machine.
    if (coffee.w >= 26) {
      box(ctx, p.edge, p.mug, mx + 14, coffee.y - 4, 4, 4);
      box(ctx, p.edge, p.mug2, mx + 19, coffee.y - 4, 4, 4);
    } else {
      box(ctx, p.edge, p.mug, mx + 12, coffee.y - 4, 4, 4);
    }
  }

  function drawLamp(ctx, p, lamp) {
    r(ctx, p.edge, lamp.x, 0, 1, lamp.cordH);
    box(ctx, p.edge, p.lamp, lamp.x - 5, lamp.cordH, 11, 5);
    r(ctx, p.lampLight, lamp.x - 4, lamp.cordH + 4, 9, 1);
  }

  function drawSofa(ctx, p, sofa) {
    // Soft shadow under the sofa.
    r(ctx, p.floorShadow, sofa.x + 1, sofa.bottom - 1, sofa.w - 2, 2);
    // Backrest.
    box(ctx, p.edge, p.sofa, sofa.x + 3, sofa.backY, sofa.w - 6, sofa.seatY - sofa.backY + 1);
    const cushionCount = sofa.w >= 84 ? 3 : 2;
    const cushionW = Math.floor((sofa.w - 8) / cushionCount);
    for (let i = 1; i < cushionCount; i++) {
      r(ctx, p.sofaShade, sofa.x + 4 + i * cushionW, sofa.backY + 2, 1, sofa.seatY - sofa.backY - 2);
    }
    r(ctx, p.sofaLight, sofa.x + 4, sofa.backY + 1, sofa.w - 8, 2);
    // Seat.
    box(ctx, p.edge, p.sofa, sofa.x + 2, sofa.seatY, sofa.w - 4, sofa.bottom - sofa.seatY - 1);
    r(ctx, p.sofaShade, sofa.x + 4, sofa.bottom - 3, sofa.w - 8, 1);
    for (let i = 1; i < cushionCount; i++) {
      r(ctx, p.sofaShade, sofa.x + 4 + i * cushionW, sofa.seatY + 1, 1, sofa.bottom - sofa.seatY - 3);
    }
    // Armrests.
    box(ctx, p.edge, p.sofaShade, sofa.x, sofa.seatY - 6, 5, sofa.bottom - (sofa.seatY - 6) - 1);
    box(ctx, p.edge, p.sofaShade, sofa.x + sofa.w - 5, sofa.seatY - 6, 5, sofa.bottom - (sofa.seatY - 6) - 1);
    // Wooden feet.
    r(ctx, p.woodShade, sofa.x + 3, sofa.bottom - 1, 3, 2);
    r(ctx, p.woodShade, sofa.x + sofa.w - 6, sofa.bottom - 1, 3, 2);
  }

  function drawRug(ctx, p, rug) {
    r(ctx, p.rugDark, rug.x, rug.y, rug.w, rug.h);
    r(ctx, p.rug, rug.x + 2, rug.y + 2, rug.w - 4, rug.h - 4);
    r(ctx, p.rugLight, rug.x + 4, rug.y + 4, rug.w - 8, rug.h - 8);
    r(ctx, p.rug, rug.x + 6, rug.y + 6, rug.w - 12, rug.h - 12);
    // Subtle center motif.
    const cx = rug.x + Math.floor(rug.w / 2);
    const cy = rug.y + Math.floor(rug.h / 2);
    r(ctx, p.rugDark, cx - 10, cy - 1, 20, 2);
    r(ctx, p.rugDark, cx - 4, cy - 4, 8, 8);
    r(ctx, p.rugLight, cx - 2, cy - 2, 4, 4);
    // Side fringe.
    for (let y = rug.y + 3; y < rug.y + rug.h - 2; y += 4) {
      r(ctx, p.rugLight, rug.x - 1, y, 1, 2);
      r(ctx, p.rugLight, rug.x + rug.w, y, 1, 2);
    }
  }

  function drawCoffeeTable(ctx, p, table) {
    r(ctx, p.floorShadow, table.x + 1, table.y + table.h - 1, table.w - 2, 2);
    // Legs.
    r(ctx, p.woodShade, table.x + 3, table.y + 5, 2, table.h - 5);
    r(ctx, p.woodShade, table.x + table.w - 5, table.y + 5, 2, table.h - 5);
    // Tabletop.
    box(ctx, p.edge, p.woodLight, table.x, table.y, table.w, 6);
    r(ctx, p.wood, table.x + 1, table.y + 4, table.w - 2, 1);
    // Two resting mugs.
    box(ctx, p.edge, p.mug, table.x + 9, table.y - 3, 4, 4);
    box(ctx, p.edge, p.mug2, table.x + table.w - 14, table.y - 3, 4, 4);
  }

  // Desks with OFF monitors and tucked chairs signal the end of work.
  function drawDesk(ctx, p, desk) {
    const topY = desk.bottom - 14;
    const monW = desk.w >= 34 ? 18 : 14;
    const monH = desk.w >= 34 ? 12 : 10;
    const monX = desk.x + Math.floor((desk.w - monW) / 2);
    const monY = topY - monH - 2;

    // Monitor turned off.
    box(ctx, p.edge, p.monitor, monX, monY, monW, monH);
    r(ctx, p.screen, monX + 2, monY + 2, monW - 4, monH - 4);
    // Diagonal dark glare (no lit pixels).
    r(ctx, p.glare, monX + 3, monY + 3, 2, 1);
    r(ctx, p.glare, monX + 4, monY + 4, 2, 1);
    // Monitor stand.
    r(ctx, p.edge, monX + Math.floor(monW / 2) - 1, monY + monH, 2, 2);
    r(ctx, p.edge, monX + Math.floor(monW / 2) - 3, topY - 1, 6, 1);

    // Shadow.
    r(ctx, p.floorShadow, desk.x + 1, desk.bottom - 1, desk.w - 2, 2);
    // Legs.
    r(ctx, p.edge, desk.x + 2, topY + 4, 2, desk.bottom - topY - 4);
    r(ctx, p.edge, desk.x + desk.w - 4, topY + 4, 2, desk.bottom - topY - 4);
    // Desktop.
    box(ctx, p.edge, p.desk, desk.x, topY, desk.w, 5);
    r(ctx, p.deskLight, desk.x + 1, topY + 1, desk.w - 2, 1);

    // Chair tucked under the desk.
    const chW = desk.w >= 34 ? 14 : 11;
    const chX = desk.x + Math.floor((desk.w - chW) / 2);
    const chY = topY + 5;
    box(ctx, p.edge, p.chair, chX, chY, chW, 7);
    r(ctx, p.edge, chX + 2, desk.bottom - 2, 2, 2);
    r(ctx, p.edge, chX + chW - 4, desk.bottom - 2, 2, 2);
  }

  function drawPlant(ctx, p, plant) {
    const potH = plant.w >= 14 ? 9 : 7;
    const potY = plant.bottom - potH;
    r(ctx, p.floorShadow, plant.x + 1, plant.bottom - 1, plant.w - 2, 2);
    box(ctx, p.edge, p.pot, plant.x + 1, potY, plant.w - 2, potH);
    box(ctx, p.edge, p.pot, plant.x, potY, plant.w, 3);
    r(ctx, p.potShade, plant.x + 2, potY + 3, plant.w - 4, 1);
    const cx = plant.x + Math.floor(plant.w / 2);
    r(ctx, p.edge, cx, potY - 12, 1, 12);
    // Flat layered foliage.
    r(ctx, p.leafShade, cx - 7, potY - 7, 6, 4);
    r(ctx, p.leaf, cx + 1, potY - 8, 6, 4);
    r(ctx, p.leaf, cx - 6, potY - 12, 6, 4);
    r(ctx, p.leafShade, cx + 1, potY - 13, 5, 4);
    r(ctx, p.leaf, cx - 3, potY - 17, 6, 5);
    r(ctx, p.edge, cx - 3, potY - 18, 6, 1);
  }

  function drawBackground(ctx, width, height, hour, minute, dark, night) {
    const p = getTones(dark, night);
    const s = layoutRoom(width, height);

    // Wall and subtle stripes.
    r(ctx, p.wall, 0, 0, width, s.wallH);
    for (let x = 8; x < width; x += 16) r(ctx, p.stripe, x, 0, 2, s.wallH);

    // Chair rail and lower wainscoting.
    const lamY = s.wallH - 18;
    r(ctx, p.trim, 0, lamY, width, 2);
    r(ctx, p.wainscot, 0, lamY + 2, width, 13);
    r(ctx, p.baseboard, 0, s.wallH - 3, width, 3);
    r(ctx, p.floorLine, 0, s.wallH, width, 1);

    // Wood floor with staggered plank seams.
    r(ctx, p.floor, 0, s.wallH + 1, width, height - s.wallH - 1);
    for (let y = s.wallH + 9, row = 0; y < height; y += 9, row++) {
      r(ctx, p.plank, 0, y, width, 1);
      for (let x = row % 2 ? 14 : 28; x < width; x += 28) {
        r(ctx, p.plank, x, y - 8, 1, 8);
      }
    }

    drawWindowBase(ctx, p, s.win, night);
    drawLamp(ctx, p, s.lamp);
    drawClock(ctx, p, s.clock, hour, minute);
    drawBookshelf(ctx, p, s.shelf);
    drawCoffeeStation(ctx, p, s.coffee);
    drawDesk(ctx, p, s.desk1);
    drawDesk(ctx, p, s.desk2);
    drawSofa(ctx, p, s.sofa);
    drawRug(ctx, p, s.rug);
    drawCoffeeTable(ctx, p, s.table);
    drawPlant(ctx, p, s.plant);
    if (s.plantCorner) drawPlant(ctx, p, s.plantCorner);
  }

  // Animated ambient layer (cloud or stars, coffee maker steam, and mug wisp).
  function drawAmbient(ctx, s, p, n, night) {
    const win = s.win;
    const gx = win.x + 2;
    const gy = win.y + 2;
    const gw = win.w - 4;
    const gh = win.h - 4;

    if (!night) {
      // Slow cloud drifting across the pane.
      const span = gw + 14;
      const rawX = Math.floor(n / 6) % span - 10;
      const cy = gy + 4;
      const clip = (x, y, w, h) => {
        const x0 = Math.max(gx, x);
        const x1 = Math.min(gx + gw, x + w);
        if (x1 > x0) r(ctx, p.cloud, x0, y, x1 - x0, h);
      };
      clip(gx + rawX + 2, cy, 6, 2);
      clip(gx + rawX, cy + 2, 10, 2);
      drawMullions(ctx, p, win);
    } else {
      // Soft twinkle on two stars.
      const phase = Math.floor(n / 10) % 4;
      const ex1 = gx + 11;
      const ey1 = gy + 9;
      const ex2 = gx + 27;
      const ey2 = gy + 13;
      if (ex1 < gx + gw - 2) r(ctx, phase === 0 ? p.sky : p.starA, ex1, ey1, 1, 1);
      if (ex2 < gx + gw - 2) r(ctx, phase === 2 ? p.sky : p.starB, ex2, ey2, 1, 1);
    }

    // Gentle steam rising from the coffee maker.
    const steamPhase = Math.floor(n / 3) % 6;
    const vx = s.coffee.x + 7;
    const vy = s.coffee.y - 12;
    r(ctx, p.steam, vx + (steamPhase % 2), vy - steamPhase, 1, 2);
    r(ctx, p.steam, vx + 2 - ((steamPhase + 1) % 2), vy - ((steamPhase + 3) % 6), 1, 2);

    // Tiny wisp of steam above the mug on the coffee table.
    const cupPhase = Math.floor((n + 3) / 4) % 5;
    const tx = s.table.x + 11;
    const ty = s.table.y - 4;
    r(ctx, p.steam, tx + (cupPhase % 2), ty - cupPhase, 1, 1);
  }

  // Deterministic back-and-forth walk path with pauses to look around.
  function walkPath(n, idx, minX, maxX, startPause) {
    const x0 = Math.round(minX);
    const x1 = Math.round(maxX);
    const dist = Math.max(8, x1 - x0);
    const speed = 3; // 1 px every 3 ticks (calm pace)
    const move = dist * speed;
    const pause = 18;
    const cycle = (move + pause) * 2;
    const offset = ((idx * 37) + startPause) % cycle;
    const t = (n + offset) % cycle;

    if (t < move) {
      const step = Math.floor(t / speed);
      return { x: x0 + step, dir: 1, walking: true, stepPhase: Math.floor(t / 3) % 4 };
    }
    if (t < move + pause) {
      return { x: x1, dir: t > move + pause / 2 ? -1 : 1, walking: false, stepPhase: 0 };
    }
    if (t < move * 2 + pause) {
      const dt = t - (move + pause);
      const step = Math.floor(dt / speed);
      return { x: x1 - step, dir: -1, walking: true, stepPhase: Math.floor(dt / 3) % 4 };
    }
    return { x: x0, dir: t > move * 2 + pause * 1.5 ? 1 : -1, walking: false, stepPhase: 0 };
  }

  // Assigns roles, chores, and positions based on the number of characters.
  function planCharacters(looks, s, width, height, n) {
    const total = looks.length;
    if (total === 0) return [];

    // Single character case: sipping coffee beside the sofa.
    if (total === 1) {
      return [{
        idx: 0,
        look: looks[0],
        role: 'chore',
        chore: 'coffee',
        x: Math.max(24, s.sofa.x - 14),
        y: s.wallH + 14,
        dir: 1,
        walking: false,
        stepPhase: 0,
      }];
    }

    const roles = looks.map((_, i) => {
      const base = i % 3;
      if (base === 0) return 'rest';
      if (base === 1) return 'chore';
      return 'walk';
    });

    // With 12 characters, turn the last walker into a 5th chore
    // so all 5 decorative chores appear while keeping ~1/3 balance.
    if (total === 12) roles[11] = 'chore';

    let restCount = 0;
    let taskCount = 0;
    let walkCount = 0;
    for (let i = 0; i < total; i++) {
      if (roles[i] === 'rest') restCount++;
      else if (roles[i] === 'chore') taskCount++;
      else walkCount++;
    }

    const hasSweep = taskCount >= 5;

    // Rest spots (sofa and rug).
    const restSlots = s.compact
      ? [
          { x: s.sofa.x + 16, y: s.wallH + 3, dir: 1 },
          { x: s.sofa.x + s.sofa.w - 16, y: s.wallH + 3, dir: -1 },
          { x: restCount >= 4 ? Math.round(width / 2) - 19 : Math.round(width / 2), y: s.wallH + 44, dir: 1 },
          { x: Math.round(width / 2) + 19, y: s.wallH + 44, dir: -1 },
        ]
      : [
          { x: s.sofa.x + 26, y: s.wallH + 3, dir: 1 },
          { x: s.sofa.x + s.sofa.w - 26, y: s.wallH + 3, dir: -1 },
          { x: s.rug.x + 18, y: s.wallH + (height >= 126 ? 35 : 32), dir: 1 },
          { x: s.rug.x + s.rug.w - 18, y: s.wallH + (height >= 126 ? 35 : 32), dir: -1 },
        ];

    // Decorative chore spots.
    const choreSlots = s.compact
      ? {
          coffee: { x: s.coffee.x + 20, y: s.wallH + 14, dir: -1 },
          water: { x: s.plant.x + 28, y: s.plant.bottom + 2, dir: -1 },
          plane: { x: Math.min(width - 48, s.sofa.x + s.sofa.w + 14), y: s.wallH + 14, dir: 1 },
          book: { x: s.shelf.x + s.shelf.w + 2, y: s.wallH + 6, dir: -1 },
          sweep: { x: 46, y: height - 8, dir: 1 },
        }
      : {
          coffee: { x: s.coffee.x + s.coffee.w + 2, y: s.wallH + 14, dir: -1 },
          water: { x: s.plant.x - 16, y: s.wallH + 14, dir: 1 },
          plane: { x: s.desk1.x + 4, y: s.wallH + 14, dir: 1 },
          book: { x: s.shelf.x + s.shelf.w + 6, y: s.wallH + 8, dir: -1 },
          sweep: { x: 58, y: height - 8, dir: 1 },
        };
    // With 4+ chores in compact mode, move `water` next to the right plant
    // so it does not overlap `book`.
    if (s.compact && taskCount >= 4 && s.plantCorner) {
      choreSlots.water = { x: s.plantCorner.x - 18, y: s.plantCorner.bottom + 2, dir: 1 };
    }

    // Clear walking lanes.
    const yLane1 = s.compact ? (height > 152 ? s.wallH + 70 : s.wallH + 58) : s.wallH + 38;
    const yLane2 = s.compact ? height - 8 : height - 6;
    const mid = Math.round(width / 2);

    const getLane = (wi) => {
      if (s.compact) {
        if (walkCount === 1) return { minX: 24, maxX: width - 24, y: yLane1 };
        if (walkCount === 2) {
          return wi === 0
            ? { minX: 24, maxX: width - 24, y: yLane1 }
            : { minX: 24, maxX: width - 24, y: yLane2 };
        }
        if (walkCount === 3) {
          if (wi === 0) return { minX: 24, maxX: mid - 21, y: yLane1 };
          if (wi === 1) return { minX: mid + 21, maxX: width - 24, y: yLane1 };
          return { minX: hasSweep ? 96 : 24, maxX: width - 24, y: yLane2 };
        }
        if (wi === 0) return { minX: 24, maxX: mid - 21, y: yLane1 };
        if (wi === 1) return { minX: mid + 21, maxX: width - 24, y: yLane1 };
        if (wi === 2) return { minX: hasSweep ? 96 : 24, maxX: Math.max(108, mid - 18), y: yLane2 };
        return { minX: mid + 21, maxX: width - 24, y: yLane2 };
      }

      // Wide mode (desktop).
      if (walkCount === 1) return { minX: 30, maxX: width - 34, y: yLane2 };
      if (walkCount === 2) {
        return wi === 0
          ? { minX: 26, maxX: s.rug.x - 18, y: yLane1 }
          : { minX: 30, maxX: width - 34, y: yLane2 };
      }
      if (walkCount === 3) {
        if (wi === 0) return { minX: 26, maxX: s.rug.x - 18, y: yLane1 };
        if (wi === 1) return { minX: s.rug.x + s.rug.w + 14, maxX: width - 28, y: yLane1 };
        return { minX: hasSweep ? 116 : 30, maxX: width - 34, y: yLane2 };
      }
      if (wi === 0) return { minX: 26, maxX: s.rug.x - 18, y: yLane1 };
      if (wi === 1) return { minX: s.rug.x + s.rug.w + 14, maxX: width - 28, y: yLane1 };
      if (wi === 2) return { minX: hasSweep ? 116 : 30, maxX: mid - 24, y: yLane2 };
      return { minX: mid + 24, maxX: width - 34, y: yLane2 };
    };

    const list = [];
    let ri = 0;
    let ti = 0;
    let wi = 0;

    for (let i = 0; i < total; i++) {
      const look = looks[i];
      const role = roles[i];

      if (role === 'rest') {
        const slot = restSlots[ri % restSlots.length];
        const extraX = ri >= restSlots.length ? 12 : 0;
        list.push({
          idx: i,
          look,
          role,
          chore: null,
          x: Math.min(width - 24, slot.x + extraX),
          y: slot.y,
          dir: slot.dir,
          walking: false,
          stepPhase: 0,
        });
        ri++;
      } else if (role === 'chore') {
        const chore = CHORES[ti % CHORES.length];
        const slot = choreSlots[chore];
        list.push({
          idx: i,
          look,
          role,
          chore,
          x: slot.x,
          y: slot.y,
          dir: slot.dir,
          walking: false,
          stepPhase: 0,
        });
        ti++;
      } else {
        const lane = getLane(wi);
        const pos = walkPath(n, i, lane.minX, lane.maxX, wi * 23);
        list.push({
          idx: i,
          look,
          role,
          chore: null,
          x: pos.x,
          y: lane.y,
          dir: pos.dir,
          walking: pos.walking,
          stepPhase: pos.stepPhase,
        });
        wi++;
      }
    }

    return list;
  }

  // Paints a walking character: body drops 1 px while one foot lifts and the other stays planted.
  function paintWalkingCharacter(look, step) {
    const FEET = 31, HALF = SPRITE / 2, lift = step === 1 ? 0 : HALF, plant = HALF - lift;
    spTmpCtx.clearRect(0, 0, SPRITE, SPRITE);
    Characters.paint(spTmpCtx, look, 'done', 0, true);
    spCtx.clearRect(0, 0, SPRITE, SPRITE);
    spCtx.drawImage(spTmpCanvas, plant, FEET, HALF, 4, plant, FEET, HALF, 4);
    spCtx.drawImage(spTmpCanvas, lift, FEET, HALF, 4, lift + 1, FEET - 1, HALF, 4);
    spCtx.drawImage(spTmpCanvas, 0, 0, SPRITE, FEET, 0, 1, SPRITE, FEET);
  }

  function paintSprite(ch, n) {
    const sleeping = ch.role === 'rest';
    const slowFrame = Math.floor(n / 3) + (ch.idx % 2 ? 2 : 4);

    if (ch.look && ch.look.character === 'dew') {
      Characters.paint(spCtx, ch.look, sleeping ? 'idle' : 'done', sleeping ? slowFrame : Math.floor(n / 2), false);
      return;
    }

    if (sleeping) {
      Characters.paint(spCtx, ch.look, 'idle', slowFrame, false);
      return;
    }

    if (ch.walking) {
      if (ch.stepPhase === 0) {
        paintWalkingCharacter(ch.look, 1);
        return;
      }
      if (ch.stepPhase === 2) {
        paintWalkingCharacter(ch.look, 2);
        return;
      }
      Characters.paint(spCtx, ch.look, 'done', 0, true);
      return;
    }

    // Friendly pose with no flag and no alert bubble (never 'working').
    const frame = ch.chore === 'coffee' ? Math.floor(n / 6) : Math.floor(n / 4);
    Characters.paint(spCtx, ch.look, 'done', frame, true);
  }

  function handAnchor(look) {
    if (look && look.character === 'dew') return { hx: 35, hy: 22, lx: 4, ly: 22 };
    return { hx: 35, hy: 16, lx: 8, ly: 26 };
  }

  // Chore props always sit beside the hand and never cover the face.
  function drawChoreProp(ctx, p, ch, n, width, baseY) {
    const anchor = handAnchor(ch.look);
    const dir = ch.dir;
    const xSprite = Math.round(ch.x) - 20;
    const ySprite = Math.round(baseY);
    const wx = (sx) => xSprite + (dir === 1 ? sx : SPRITE - 1 - sx);
    const wy = (sy) => ySprite + sy;
    const hx = wx(anchor.hx);
    const hy = wy(anchor.hy);
    const lx = wx(anchor.lx);
    const ly = wy(anchor.ly);
    const rectDir = (col, x, y, w, h) => {
      const rx = dir === 1 ? x : x - w + 1;
      r(ctx, col, rx, y, w, h);
    };

    if (ch.chore === 'coffee') {
      const mx = hx + dir * 1;
      const my = hy;
      rectDir(p.edge, mx, my, 5, 5);
      rectDir(p.mug, mx + dir, my + 1, 3, 3);
      r(ctx, p.edge, mx + dir * 5, my + 1, 1, 3);
      const steamPhase = Math.floor(n / 4) % 5;
      r(ctx, p.steam, mx + dir * 2, my - 2 - steamPhase, 1, 2);
      return;
    }

    if (ch.chore === 'water') {
      const rx = hx + dir * 1;
      const ry = hy;
      rectDir(p.edge, rx, ry, 7, 5);
      rectDir(p.can, rx + dir, ry + 1, 5, 3);
      rectDir(p.canLight, rx + dir, ry + 1, 5, 1);
      // Spout angled forward.
      r(ctx, p.edge, rx + dir * 7, ry, 1, 2);
      r(ctx, p.edge, rx + dir * 8, ry - 1, 1, 2);
      r(ctx, p.can, rx + dir * 7, ry + 1, 1, 1);
      // Falling water drops.
      const t = (n + 4) % 32;
      if (t < 20) {
        const drop = t % 6;
        const gx = rx + dir * 9;
        r(ctx, p.water, gx, ry + 1 + drop, 1, 2);
        r(ctx, p.water, gx + dir * 2, ry + 3 + ((drop + 3) % 6), 1, 2);
        r(ctx, p.water, gx + dir, ry + 5 + ((drop + 1) % 6), 1, 2);
      }
      return;
    }

    // Paper plane gliding in an arc and landing inside the canvas bounds.
    if (ch.chore === 'plane') {
      const t = (n + 14) % 48; // Visible gliding mid-air at n = 0.
      const maxDist = Math.max(18, Math.min(48, (dir === 1 ? width - 10 - hx : hx - 10)));
      let px = hx + dir * 2;
      let py = hy - 1;
      if (t >= 10 && t < 34) {
        const u = (t - 10) / 24;
        px = Math.round(hx + dir * (2 + u * maxDist));
        const arc = -Math.round(Math.sin(u * Math.PI) * 11) + Math.round(u * 16);
        py = Math.min(ch.y - 3, Math.max(6, hy - 1 + arc));
      } else if (t >= 34) {
        px = hx + dir * (2 + maxDist);
        py = ch.y - 2;
      }
      rectDir(p.edge, px, py, 6, 3);
      rectDir(p.plane, px + dir, py + 1, 4, 1);
      r(ctx, p.planeShade, px + dir * 2, py + 2, 2, 1);
      return;
    }

    if (ch.chore === 'book') {
      const t = (n + 6) % 36;
      const offset = t < 18 ? Math.floor((t / 18) * 3) : Math.floor(((36 - t) / 18) * 3);
      const bx = hx + dir * (1 + offset);
      const by = hy - 1;
      rectDir(p.edge, bx, by, 4, 6);
      rectDir(p.bookB, bx + dir, by + 1, 2, 4);
      r(ctx, p.mug, bx + dir * 2, by + 2, 1, 1);
      return;
    }

    if (ch.chore === 'sweep') {
      const t = n % 24;
      const sway = Math.round(Math.sin((t / 24) * Math.PI * 2) * 2);
      const floorY = ch.y - 1;
      const tipX = lx - dir * (3 + sway);
      // Broom handle.
      pixelLine(ctx, p.broomShade, lx, ly, tipX, floorY - 3);
      // Bristles on the floor.
      r(ctx, p.edge, tipX - 3, floorY - 3, 6, 4);
      r(ctx, p.broom, tipX - 2, floorY - 2, 4, 2);
      r(ctx, p.broomShade, tipX - 2, floorY - 1, 4, 1);
      if (t === 5 || t === 6 || t === 17 || t === 18) {
        r(ctx, p.dust, tipX - dir * 4, floorY - 1, 2, 1);
      }
    }
  }

  function paint(ctx, opts) {
    if (!ctx || !opts) return;
    const width = Math.max(120, Math.round(Number(opts.width) || 190));
    const height = Math.max(100, Math.round(Number(opts.height) || 148));
    const looks = Array.isArray(opts.looks) ? opts.looks.slice(0, 12) : [];
    const n = Math.max(0, Math.floor(Number(opts.n) || 0));
    const h = ((Math.floor(Number(opts.hour) || 0) % 12) + 12) % 12;
    const m = ((Math.floor(Number(opts.minute) || 0) % 60) + 60) % 60;
    const dark = Boolean(opts.dark);
    const night = isNight(Number(opts.hour) || 0);

    ensureCanvases(width, height);

    const key = width + 'x' + height + ':' + (dark ? 1 : 0) + (night ? 1 : 0) + ':' + h + ':' + m;
    if (key !== bgKey) {
      drawBackground(bgCtx, width, height, h, m, dark, night);
      bgKey = key;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bgCanvas, 0, 0);

    const p = getTones(dark, night);
    const room = layoutRoom(width, height);
    drawAmbient(ctx, room, p, n, night);

    const characters = planCharacters(looks, room, width, height, n);
    characters.sort((a, b) => (a.y - b.y) || (a.idx - b.idx));

    const bob = [0, -1, -2, -2, -1, 0, 1, 1];

    for (let i = 0; i < characters.length; i++) {
      const ch = characters[i];
      const isDew = Boolean(ch.look && ch.look.character === 'dew');
      const sleeping = ch.role === 'rest';

      // Floor shadow under each character.
      if (isDew && !sleeping) {
        r(ctx, p.floorShadow, Math.round(ch.x) - 4, Math.round(ch.y) - 1, 8, 2);
      } else if (!sleeping) {
        r(ctx, p.floorShadow, Math.round(ch.x) - 7, Math.round(ch.y) - 1, 14, 2);
      }

      paintSprite(ch, n);

      let drawY;
      if (isDew && sleeping) {
        drawY = Math.round(ch.y) - 36;
      } else if (isDew) {
        drawY = Math.round(ch.y) - 34 - 3 + bob[Math.floor(n / 2) % 8];
      } else {
        drawY = Math.round(ch.y) - 34;
      }

      const drawX = Math.round(ch.x) - 20;

      if (ch.dir === -1) {
        ctx.save();
        ctx.translate(drawX + SPRITE, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(spCanvas, 0, 0);
        ctx.restore();
      } else {
        ctx.drawImage(spCanvas, drawX, drawY);
      }

      if (ch.role === 'chore' && ch.chore) {
        drawChoreProp(ctx, p, ch, n, width, drawY);
      }
    }
  }

  return { paint, measure };
})();
