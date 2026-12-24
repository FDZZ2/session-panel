'use strict';
// Pixel-art scenes per project for arbitrary sizes (strip or panel).
// In strip mode (120x44 base) the central area stays clear for the character.
const Rooms = (() => {
  const W = 120, H = 44;
  const EDGE = '#1c282c';
  const NIGHT = [48, 53, 56];
  const darkCache = {};
  const dimCache = {};

  // At night, walls and floors use a dark base with the project hue amplified.
  function blendDark(hex) {
    if (darkCache[hex]) return darkCache[hex];
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const avg = (r + g + b) / 3;
    const m = (v, t) => Math.max(0, Math.round(t + (v - avg) * 1.8 + (avg - 232) * 0.3)).toString(16).padStart(2, '0');
    const result = '#' + m(r, NIGHT[0]) + m(g, NIGHT[1]) + m(b, NIGHT[2]);
    darkCache[hex] = result;
    return result;
  }

  // Dims props to 80% brightness in dark mode.
  function dimObject(hex) {
    if (dimCache[hex]) return dimCache[hex];
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const m = (v) => Math.round(v * 0.8).toString(16).padStart(2, '0');
    const result = '#' + m(r) + m(g) + m(b);
    dimCache[hex] = result;
    return result;
  }

  const PALETTE = {
    ledger:    { wall: '#e4efe3', pattern: '#d2e2d1', floor: '#c8d6c7', line: '#aebfb0' },
    blueprint: { wall: '#d7e5f4', pattern: '#c4d8ec', floor: '#b9cce0', line: '#9bb3cc' },
    web:       { wall: '#dcebf2', pattern: '#d0e2eb', floor: '#c5d3d9', line: '#a7b8c0' },
    trophy:    { wall: '#f0e0e5', pattern: '#e2cbd3', floor: '#d6c4ca', line: '#baa4ac' },
    clock:     { wall: '#f3e6d8', pattern: '#ebd9c7', floor: '#d9c8b6', line: '#bda893' },
    monitor:   { wall: '#dceee8', pattern: '#cce2da', floor: '#bfd4cd', line: '#a1bab2' },
    library:   { wall: '#e7e1f2', pattern: '#dcd4eb', floor: '#ccc4db', line: '#b0a6c4' },
    drafting:  { wall: '#f2e0dc', pattern: '#e7cfc9', floor: '#d6c1bc', line: '#baa19b' },
    house:     { wall: '#eaf0d2', pattern: '#dce5bd', floor: '#cdd6ae', line: '#adb98a' },
    map:       { wall: '#f5efd4', pattern: '#e9dfba', floor: '#dad0ab', line: '#bdb189' },
    space:     { wall: '#1d2547', pattern: '#8f9bd0', floor: '#2b3564', line: '#46528c', night: true },
    plain:     { wall: '#dfe6e2', pattern: '#d4ddd8', floor: '#c5cec9', line: '#a9b5af' },
  };

  // Single-object dimensions for panel mode.
  const PANEL_OBJ = {
    ledger:    { w: 11, h: 14 },
    blueprint: { w: 13, h: 16 },
    web:       { w: 13, h: 15 },
    trophy:    { w: 11, h: 14 },
    clock:     { w: 11, h: 11 },
    monitor:   { w: 12, h: 11 },
    library:   { w: 14, h: 17 },
    drafting:  { w: 14, h: 15 },
    house:     { w: 14, h: 17 },
    map:       { w: 14, h: 15 },
    space:     { w: 14, h: 12 },
    plain:     { w: 14, h: 17 },
  };

  // Animation data per room type.
  const CAL_DAYS = [
    [5, 9, 2, 2],
    [8, 9, 1, 2],
    [2, 12, 2, 1],
    [5, 12, 2, 1],
    [2, 7, 2, 1],
    [5, 7, 2, 1],
  ];
  const PLAN_LINES = [
    [3, 4, 7, 1],
    [3, 13, 7, 1],
    [3, 4, 1, 10],
    [9, 4, 1, 10],
    [6, 4, 1, 5],
    [3, 8, 2, 1],
    [7, 10, 2, 1],
  ];
  const BARS_M1 = [
    [2, 4, 3, 5],
    [3, 3, 4, 4],
    [4, 2, 5, 3],
    [3, 3, 4, 5],
    [2, 5, 2, 4],
    [1, 4, 3, 3],
  ];
  const BARS_M2 = [
    [3, 5, 2, 4],
    [4, 4, 3, 3],
    [2, 3, 4, 5],
    [3, 2, 5, 4],
    [5, 4, 3, 2],
    [4, 5, 2, 3],
  ];

  // Returns a small key that changes only when the drawing changes.
  function phase(room, f) {
    const key = PALETTE[room] ? room : 'plain';
    const n = Math.max(0, Math.floor(f || 0));
    if (key === 'ledger') return Math.floor(n / 8) % 6;
    if (key === 'blueprint') return Math.floor(n / 6) % 8;
    if (key === 'web') return Math.floor(n / 12) % 4;
    if (key === 'trophy') {
      const t = Math.floor(n / 3) % 16;
      return t < 12 ? 0 : t - 11;
    }
    if (key === 'clock') {
      const s = Math.floor(n / 6) % 8;
      return `${Math.floor(s / 2)}-${s === 2 || s === 6 ? 1 : 0}`;
    }
    if (key === 'monitor') return Math.floor(n / 6) % 6;
    if (key === 'library') return Math.floor(n / 5) % 12;
    if (key === 'drafting') return Math.floor(n / 6) % 8;
    if (key === 'space') return Math.floor(n / 6) % 8;
    if (key === 'house') return Math.min(4, (Math.floor(n / 8) + 4) % 7);
    if (key === 'map') return Math.floor(n / 8) % 2;
    return Math.floor(n / 6) % 12;
  }

  function paintPattern(room, p, color, width, floorY) {
    if (room === 'ledger') {
      for (let y = 5; y < floorY; y += 6) p(color, 0, y, width, 1);
    } else if (room === 'blueprint') {
      for (let y = 5; y < floorY; y += 6) p(color, 0, y, width, 1);
      for (let x = 5; x < width; x += 6) p(color, x, 0, 1, floorY);
    } else if (room === 'web' || room === 'plain') {
      for (let x = 6; x < width; x += 12) p(color, x, 0, 1, floorY);
    } else if (room === 'trophy') {
      for (let y = 4, row = 0; y < floorY; y += 8, row++) {
        for (let x = row % 2 ? 4 : 0; x < width; x += 8) p(color, x, y, 1, 1);
      }
    } else if (room === 'clock') {
      for (let x = 5; x < width; x += 12) p(color, x, 0, 1, floorY);
    } else if (room === 'monitor') {
      for (let y = 7; y < floorY; y += 8) p(color, 0, y, width, 1);
    } else if (room === 'library') {
      for (let x = 4; x < width; x += 10) p(color, x, 0, 1, floorY);
    } else if (room === 'drafting') {
      for (let y = 6; y < floorY; y += 8) p(color, 0, y, width, 1);
    } else if (room === 'space') { // stars
      for (let x = 3, i = 0; x < width; x += 7, i++) p(color, x, 2 + (i * 11) % Math.max(1, floorY - 4), 1, 1);
    } else if (room === 'house') { // block wall
      for (let y = 6, row = 0; y < floorY; y += 8, row++) {
        p(color, 0, y, width, 1);
        for (let x = row % 2 ? 6 : 12; x < width; x += 12) p(color, x, y - 5, 1, 5);
      }
    } else if (room === 'map') { // survey crosses
      for (let y = 5; y < floorY - 1; y += 10) {
        for (let x = 6; x < width - 1; x += 12) { p(color, x - 1, y, 3, 1); p(color, x, y - 1, 1, 3); }
      }
    }
  }

  // Reusable sub-drawings shared between strip and panel modes.
  function drawCalendar(po, box, ox, oy, ph) {
    po(EDGE, ox + 2, oy, 1, 2);
    po(EDGE, ox + 8, oy, 1, 2);
    box(ox, oy + 1, 11, 13, '#f7faf7');
    po('#c96452', ox + 1, oy + 2, 9, 3);
    po(EDGE, ox + 1, oy + 5, 9, 1);
    po('#aebfb0', ox + 8, oy + 7, 1, 1);
    po('#aebfb0', ox + 2, oy + 9, 2, 2);
    for (let i = 0; i < CAL_DAYS.length; i++) {
      const [rx, ry, rw, rh] = CAL_DAYS[i];
      po(i === ph ? '#c96452' : '#aebfb0', ox + rx, oy + ry, rw, rh);
    }
  }

  function drawBlueprint(po, box, ox, oy, ph) {
    box(ox, oy, 13, 3, '#7b99b8');
    box(ox + 1, oy + 2, 11, 14, '#f7fafc');
    const count = ph === 0 || ph === 7 ? PLAN_LINES.length : ph;
    for (let i = 0; i < count; i++) {
      const [rx, ry, rw, rh] = PLAN_LINES[i];
      po('#5b88b8', ox + rx, oy + ry, rw, rh);
    }
  }

  function drawTrophy(po, box, ox, oy, ph) {
    box(ox, oy + 11, 11, 3, '#8a5a34');
    box(ox + 3, oy + 8, 5, 4, '#8a5a34');
    po(EDGE, ox + 4, oy + 6, 3, 2);
    po('#e6b325', ox + 5, oy + 6, 1, 2);
    box(ox + 2, oy, 7, 7, '#e6b325');
    po('#f7dc79', ox + 3, oy + 1, 2, 4);
    po(EDGE, ox + 1, oy + 1, 1, 4);
    po(EDGE, ox + 9, oy + 1, 1, 4);
    if (ph > 0) {
      const gx = ox + 2 + ph;
      po('#fff6cc', gx, oy + 1, 1, 5);
    }
  }

  function drawClock(po, box, ox, oy, hand) {
    box(ox, oy, 11, 11, '#b88b5a');
    po('#faf8f4', ox + 2, oy + 2, 7, 7);
    po('#b88b5a', ox + 5, oy + 2, 1, 1);
    po('#b88b5a', ox + 8, oy + 5, 1, 1);
    po('#b88b5a', ox + 5, oy + 8, 1, 1);
    po('#b88b5a', ox + 2, oy + 5, 1, 1);
    if (hand === 0) {
      po(EDGE, ox + 5, oy + 3, 1, 3);
      po(EDGE, ox + 6, oy + 5, 2, 1);
    } else if (hand === 1) {
      po(EDGE, ox + 5, oy + 5, 1, 3);
      po(EDGE, ox + 6, oy + 5, 2, 1);
    } else if (hand === 2) {
      po(EDGE, ox + 5, oy + 5, 1, 3);
      po(EDGE, ox + 3, oy + 5, 2, 1);
    } else {
      po(EDGE, ox + 5, oy + 3, 1, 3);
      po(EDGE, ox + 3, oy + 5, 2, 1);
    }
    po('#c95448', ox + 5, oy + 5, 1, 1);
  }

  function drawMonitor(po, box, ox, oy, heights, alt) {
    box(ox, oy, 12, 10, '#4a5d63');
    po('#25373d', ox + 2, oy + 2, 8, 6);
    for (let i = 0; i < 4; i++) {
      const h = heights[i];
      const color = (alt ? i === 0 : i === 3) ? '#ffb524' : '#5cc9bd';
      po(color, ox + 2 + i * 2, oy + 8 - h, 1, h);
    }
  }

  function drawWindow(po, box, ox, oy, frameColor, sky, cloudColor, cloudW, cloudOffset, ph) {
    box(ox + 1, oy, 12, 15, frameColor);
    po(sky, ox + 3, oy + 2, 8, 11);
    // Cloud clipped inside the glass (8 px) and behind the mullions.
    const rawX = ((ph + cloudOffset) % 12) - (cloudW - 1);
    const start = Math.max(0, rawX);
    const end = Math.min(8, rawX + cloudW);
    if (end > start) po(cloudColor, ox + 3 + start, oy + 4, end - start, 2);
    po(frameColor, ox + 6, oy + 2, 2, 11);
    po(frameColor, ox + 3, oy + 7, 8, 1);
    box(ox, oy + 14, 14, 3, frameColor);
  }

  function drawDraftingBoard(po, box, ox, oy, ph) {
    box(ox, oy, 14, 15, '#faf7f5');
    po('#6c7a80', ox + 1, oy + 13, 12, 1);
    for (let i = 0; i < 7; i++) po('#5a93c2', ox + 4, oy + 3 + i, i + 1, 1);
    po('#5a93c2', ox + 4, oy + 10, 7, 1);
    po('#faf7f5', ox + 6, oy + 7, 2, 2);
    // Red line drawn step by step along the hypotenuse.
    const count = ph === 0 || ph === 7 ? 7 : ph;
    for (let i = 0; i < count; i++) po('#c95448', ox + 5 + i, oy + 2 + i, 1, 1);
  }

  // Ringed planet; a moon passes in front and behind.
  function drawPlanet(po, ox, oy, ph) {
    const moon = [-1, 2, 5, 8, 11, 8, 5, 2][ph], drawMoon = () => po('#f3f0d8', ox + 1 + moon, oy + (ph < 4 ? 8 : 3), 2, 2);
    if (ph >= 4) drawMoon();
    po('#e58a5a', ox + 4, oy, 6, 12); po('#e58a5a', ox + 2, oy + 1, 10, 10); po('#e58a5a', ox + 1, oy + 3, 12, 6);
    po('#f6b27e', ox + 4, oy + 1, 4, 2); po('#c46a43', ox + 3, oy + 8, 8, 2);
    po('#ffe2a8', ox, oy + 6, 14, 1);
    if (ph < 4) drawMoon();
  }

  // Volumetric house built up in stages: base, ground floor, upper floor, and roof.
  function drawHouse(po, box, ox, oy, ph) {
    box(ox, oy + 14, 14, 3, '#7fa832');
    const story = (y) => {
      box(ox + 1, y, 8, 6, '#faf8ef');
      box(ox + 8, y, 5, 6, '#cdbf9c');
      po('#5a93c2', ox + 3, y + 2, 2, 2);
      po('#5a93c2', ox + 6, y + 2, 1, 2);
      po('#5a93c2', ox + 10, y + 2, 1, 2);
    };
    if (ph > 0) story(oy + 9);
    if (ph > 1) story(oy + 4);
    if (ph > 2) { po(EDGE, ox, oy + 3, 14, 2); po('#56708a', ox + 1, oy + 3, 12, 1); }
    if (ph > 3) { po(EDGE, ox + 2, oy + 1, 10, 2); po('#56708a', ox + 3, oy + 2, 8, 1); po(EDGE, ox + 4, oy, 6, 1); }
  }

  // Neighborhood map with streets, parks, and a red pin bobbing 1 px.
  function drawMap(po, box, ox, oy, ph) {
    box(ox, oy, 14, 15, '#ece6d0');
    po('#9dc488', ox + 1, oy + 1, 4, 4);
    po('#9dc488', ox + 9, oy + 10, 4, 4);
    po('#dfc596', ox + 7, oy + 1, 6, 4);
    po('#dfc596', ox + 1, oy + 7, 4, 3);
    po('#dfc596', ox + 7, oy + 7, 3, 2);
    po('#d9b882', ox + 1, oy + 11, 4, 3);
    po('#fafaf5', ox + 1, oy + 5, 12, 2);
    po('#fafaf5', ox + 5, oy + 1, 2, 13);
    po('#fafaf5', ox + 1, oy + 10, 8, 1);
    po('#fafaf5', ox + 10, oy + 7, 1, 7);
    po('#7f8a84', ox + 8, oy + 9, 3, 1);
    const py = ph ? -1 : 0;
    po(EDGE, ox + 8, oy + 2 + py, 3, 1);
    po(EDGE, ox + 7, oy + 3 + py, 5, 3);
    po(EDGE, ox + 8, oy + 6 + py, 3, 1);
    po(EDGE, ox + 9, oy + 7 + py, 1, 2);
    po('#d93b32', ox + 8, oy + 3 + py, 3, 3);
    po('#d93b32', ox + 9, oy + 6 + py, 1, 1);
    po('#ffffff', ox + 9, oy + 4 + py, 1, 1);
  }

  function paintStripObjects(room, po, box, dx, dy, ph) {
    const P = (c, x, y, w, h) => po(c, x + dx, y + dy, w, h);
    const C = (x, y, w, h, r) => box(x + dx, y + dy, w, h, r);

    if (room === 'ledger') {
      // Shelf with 4 binders
      C(29, 21, 14, 3, '#b38b59');
      C(30, 12, 4, 10, '#5b6fc4');
      C(33, 11, 4, 11, '#d99b38');
      C(36, 13, 4, 9, '#c96452');
      C(39, 11, 4, 11, '#4f9a83');
      P('#f7faf7', 31, 14, 2, 1);
      P('#f7faf7', 34, 13, 2, 1);
      P('#f7faf7', 37, 15, 2, 1);
      P('#f7faf7', 40, 13, 2, 1);
      drawCalendar(po, box, 79 + dx, 8 + dy, ph);
    } else if (room === 'blueprint') {
      drawBlueprint(po, box, 30 + dx, 8 + dy, ph);
      // Scale model on shelf
      C(78, 23, 13, 3, '#7b99b8');
      C(79, 12, 6, 12, '#f7fafc');
      C(84, 16, 6, 8, '#dce8f2');
      P('#5b88b8', 81, 14, 2, 1);
      P('#5b88b8', 81, 17, 2, 1);
      P('#5b88b8', 81, 20, 2, 1);
      P('#5b88b8', 86, 18, 2, 1);
      P('#5b88b8', 86, 20, 2, 1);
    } else if (room === 'web') {
      // Framed picture of a museum facade with columns
      C(29, 9, 14, 14, '#8a6c4f');
      C(30, 10, 12, 12, '#cfe6f5');
      P('#f4f1ea', 35, 12, 2, 1);
      P('#f4f1ea', 33, 13, 6, 1);
      P('#f4f1ea', 32, 14, 8, 1);
      P('#f4f1ea', 32, 15, 2, 5);
      P('#9fb5c2', 34, 15, 1, 5);
      P('#f4f1ea', 35, 15, 2, 5);
      P('#9fb5c2', 37, 15, 1, 5);
      P('#f4f1ea', 38, 15, 2, 5);
      P('#d9d2c5', 31, 20, 10, 1);
      // Tall potted plant with leaves swaying 1 px
      const sx = [0, 1, 0, -1][ph];
      C(81, 30, 7, 9, '#c47451');
      C(80, 29, 9, 3, '#d98864');
      P(EDGE, 84, 17, 1, 12);
      C(82 + sx, 14, 5, 5, '#6db37a');
      C(79 + sx, 18, 5, 4, '#4d8f5d');
      C(85 + sx, 19, 5, 4, '#6db37a');
      C(79 + sx, 23, 5, 4, '#6db37a');
      C(85 + sx, 24, 4, 4, '#4d8f5d');
    } else if (room === 'trophy') {
      // Two framed diplomas with gold seals
      C(30, 7, 12, 10, '#faf6ee');
      P('#9ea3a8', 32, 10, 5, 1);
      P('#9ea3a8', 32, 12, 4, 1);
      P('#e6b325', 38, 12, 2, 2);
      P('#c44d58', 39, 14, 1, 2);
      C(31, 19, 12, 10, '#faf6ee');
      P('#9ea3a8', 33, 22, 5, 1);
      P('#9ea3a8', 33, 24, 4, 1);
      P('#e6b325', 39, 24, 2, 2);
      P('#c44d58', 40, 26, 1, 2);
      if (ph === 2 || ph === 3) {
        P('#fff6cc', 38, 12, 1, 1);
        P('#fff6cc', 39, 24, 1, 1);
      }
      drawTrophy(po, box, 79 + dx, 12 + dy, ph);
    } else if (room === 'clock') {
      const parts = String(ph).split('-');
      const hand = Number(parts[0]) || 0;
      const note = Number(parts[1]) || 0;
      // Corkboard with colored sticky notes; the green one flutters 1 px
      C(29, 9, 14, 15, '#b88b5a');
      P('#dfc5a4', 31, 11, 10, 11);
      P('#f2c94c', 32, 12, 3, 3);
      P('#76b8c4', 37, 12, 3, 3);
      P('#e07b6e', 32, 17, 3, 3);
      P('#8ec27a', 37, 16 + note, 3, 3);
      drawClock(po, box, 79 + dx, 10 + dy, hand);
    } else if (room === 'monitor') {
      drawMonitor(po, box, 30 + dx, 9 + dy, BARS_M1[ph], false);
      drawMonitor(po, box, 30 + dx, 20 + dy, BARS_M2[ph], true);
      P(EDGE, 33, 30, 6, 1);
      // Cabinet with three lights blinking in turn
      C(79, 17, 11, 22, '#6b8287');
      P('#8ba1a6', 80, 18, 9, 5);
      P(ph === 1 ? '#3a4c52' : '#6ac458', 81, 20, 2, 2);
      P(ph === 3 ? '#3a4c52' : '#ffb524', 84, 20, 2, 2);
      P(ph === 5 ? '#3a4c52' : '#5cc9bd', 87, 20, 2, 2);
      P(EDGE, 80, 23, 9, 1);
      P('#4a5d63', 81, 26, 7, 1);
      P('#4a5d63', 81, 29, 7, 1);
      P('#4a5d63', 81, 32, 7, 1);
      P('#4a5d63', 81, 35, 7, 1);
    } else if (room === 'library') {
      // Tall bookcase with colored books
      C(29, 9, 14, 30, '#9c7450');
      P('#705136', 31, 11, 10, 26);
      P('#9c7450', 31, 19, 10, 2);
      P('#9c7450', 31, 28, 10, 2);
      P('#c95c5c', 31, 13, 2, 6);
      P('#4f82b5', 33, 12, 2, 7);
      P('#e0b044', 35, 14, 2, 5);
      P('#5b9e6d', 37, 12, 2, 7);
      P('#c95c5c', 39, 13, 2, 6);
      P('#4f82b5', 31, 22, 2, 6);
      P('#5b9e6d', 33, 21, 2, 7);
      P('#c95c5c', 35, 22, 2, 6);
      P('#e0b044', 37, 23, 2, 5);
      P('#4f82b5', 39, 21, 2, 7);
      P('#e0b044', 31, 31, 2, 6);
      P('#c95c5c', 33, 30, 2, 7);
      P('#4f82b5', 35, 31, 2, 6);
      P('#5b9e6d', 37, 30, 2, 7);
      P('#e0b044', 39, 32, 2, 5);
      drawWindow(po, box, 78 + dx, 8 + dy, '#f7f5fa', '#a9d6f5', '#f7fafc', 4, 4, ph);
    } else if (room === 'drafting') {
      // Drafting table with set square
      P(EDGE, 31, 26, 2, 13);
      P(EDGE, 39, 26, 2, 13);
      P('#6c7a80', 32, 32, 8, 2);
      drawDraftingBoard(po, box, 29 + dx, 12 + dy, ph);
      // Pencil cup on shelf
      C(79, 23, 11, 3, '#a87d56');
      P(EDGE, 83, 11, 1, 5);
      P('#e6b325', 83, 12, 1, 4);
      P(EDGE, 85, 12, 1, 4);
      P('#c95448', 85, 13, 1, 3);
      P(EDGE, 87, 11, 1, 5);
      P('#4f82b5', 87, 12, 1, 4);
      C(81, 16, 8, 8, '#d8e3e6');
      P('#8fa7ad', 82, 19, 6, 2);
    } else if (room === 'space') {
      drawPlanet(po, 28 + dx, 10 + dy, ph);
      const lift = [0, 0, 1, 1, 2, 2, 1, 1][ph]; // satellite
      P('#5c8cff', 80, 13 + lift, 4, 6); P('#5c8cff', 90, 13 + lift, 4, 6);
      P('#a9b6ca', 84, 15 + lift, 6, 1); P('#e8edf5', 85, 13 + lift, 4, 6);
      P(ph % 4 < 2 ? '#ff7a6b' : '#7a3a3a', 86, 11 + lift, 2, 2);
    } else if (room === 'house') {
      // Scale model on a table
      P(EDGE, 31, 30, 2, 9);
      P(EDGE, 39, 30, 2, 9);
      C(27, 27, 18, 4, '#a87d56');
      drawHouse(po, box, 29 + dx, 11 + dy, ph);
      // Material swatches on the wall
      C(79, 9, 13, 15, '#faf8ef');
      P('#c47451', 81, 11, 4, 5);
      P('#9aa9a5', 86, 11, 4, 5);
      P('#a87d56', 81, 17, 4, 5);
      P('#7fa832', 86, 17, 4, 5);
    } else if (room === 'map') {
      drawMap(po, box, 29 + dx, 9 + dy, ph);
      // Post with a real-estate sign showing only a tiny house icon
      P(EDGE, 78, 13, 5, 1);
      C(79, 14, 3, 23, '#faf8f0');
      C(81, 16, 12, 3, '#faf8f0');
      P('#faf8f0', 81, 17, 1, 1);
      P(EDGE, 85, 19, 1, 1);
      P(EDGE, 90, 19, 1, 1);
      C(83, 20, 10, 11, '#fff8e2');
      P('#2d5a3c', 84, 21, 8, 2);
      P('#c45c42', 87, 24, 2, 1);
      P('#c45c42', 86, 25, 4, 1);
      P('#c45c42', 85, 26, 6, 1);
      P('#c79a1e', 86, 27, 4, 2);
      P('#8f6b0f', 87, 28, 2, 1);
      C(78, 36, 9, 3, '#7fa832');
    } else {
      drawWindow(po, box, 28 + dx, 8 + dy, '#f2f5f3', '#b7d9eb', '#f2f5f3', 3, 3, ph);
      // Coat peg with cap
      C(80, 12, 8, 4, '#a6825c');
      P(EDGE, 83, 15, 2, 3);
      C(80, 17, 7, 6, '#4e7a8c');
      C(84, 19, 5, 3, '#3a5f6e');
      P('#d9e3e0', 83, 18, 1, 1);
    }
  }

  function paintPanelObject(room, po, box, ox, oy, ph) {
    if (room === 'ledger') {
      drawCalendar(po, box, ox, oy, ph);
    } else if (room === 'blueprint') {
      drawBlueprint(po, box, ox, oy, ph);
    } else if (room === 'web') {
      // Compact plant centered in 13x15 with room for swaying leaves
      const sx = [0, 1, 0, -1][ph];
      box(ox + 2, oy + 12, 9, 3, '#8a6c4f');
      box(ox + 3, oy + 9, 7, 4, '#c47451');
      box(ox + 2, oy + 8, 9, 2, '#d98864');
      po(EDGE, ox + 6, oy + 3, 1, 5);
      box(ox + 4 + sx, oy, 5, 4, '#6db37a');
      box(ox + 1 + sx, oy + 3, 5, 4, '#4d8f5d');
      box(ox + 7 + sx, oy + 3, 5, 4, '#6db37a');
    } else if (room === 'trophy') {
      drawTrophy(po, box, ox, oy, ph);
    } else if (room === 'clock') {
      const hand = Number(String(ph).split('-')[0]) || 0;
      drawClock(po, box, ox, oy, hand);
    } else if (room === 'monitor') {
      drawMonitor(po, box, ox, oy, BARS_M1[ph], false);
      po(EDGE, ox + 3, oy + 10, 6, 1);
    } else if (room === 'library') {
      drawWindow(po, box, ox, oy, '#f7f5fa', '#a9d6f5', '#f7fafc', 4, 4, ph);
    } else if (room === 'drafting') {
      drawDraftingBoard(po, box, ox, oy, ph);
    } else if (room === 'space') {
      drawPlanet(po, ox, oy, ph);
    } else if (room === 'house') {
      drawHouse(po, box, ox, oy, ph);
    } else if (room === 'map') {
      drawMap(po, box, ox, oy, ph);
    } else {
      drawWindow(po, box, ox, oy, '#f2f5f3', '#b7d9eb', '#f2f5f3', 3, 3, ph);
    }
  }

  function paint(ctx, room, f = 0, opts = {}) {
    const width = Math.max(1, Math.round(opts.width || W));
    const height = Math.max(1, Math.round(opts.height || H));
    const mode = opts.mode === 'panel' ? 'panel' : 'strip';
    const dark = Boolean(opts.dark);
    const key = PALETTE[room] ? room : 'plain';
    const palette = PALETTE[key];
    const floorY = Math.max(0, height - 6);
    const ph = phase(key, f);

    const p = (c, x, y, w = 1, h = 1) => {
      ctx.fillStyle = dark && !palette.night ? blendDark(c) : c;
      ctx.fillRect(x, y, w, h);
    };
    const po = (c, x, y, w = 1, h = 1) => {
      ctx.fillStyle = dark ? dimObject(c) : c;
      ctx.fillRect(x, y, w, h);
    };
    const box = (x, y, w, h, fill) => {
      po(EDGE, x, y, w, h);
      if (fill) po(fill, x + 1, y + 1, w - 2, h - 2);
    };

    p(palette.wall, 0, 0, width, floorY);
    paintPattern(key, p, palette.pattern, width, floorY);
    p(palette.line, 0, floorY, width, 1);
    p(palette.floor, 0, floorY + 1, width, Math.max(0, height - floorY - 1));

    if (mode === 'panel') {
      const obj = PANEL_OBJ[key];
      const space = height - 38;
      // Only hang the prop if it fits completely above the character.
      if (space >= obj.h + 2 && width >= obj.w + 4) {
        const ox = Math.floor((width - obj.w) / 2);
        const oy = Math.max(1, Math.floor((space - obj.h) / 2));
        paintPanelObject(key, po, box, ox, oy, ph);
      }
    } else {
      const dx = Math.round(width / 2) - 60;
      const dy = floorY - 38;
      paintStripObjects(key, po, box, dx, dy, ph);
    }
  }

  return { paint, phase, W, H };
})();
