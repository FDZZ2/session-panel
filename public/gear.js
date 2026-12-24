'use strict';

// ============================================================================
// Gear: shared palettes, hats, and work tools (no DOM access)
// Contract: Gear.hat(layer, id, cx, topY, frame)
//           Gear.tool(layer, id, frame)
//           Gear.COLORS, Gear.HATS, Gear.TOOLS
// ============================================================================
const Gear = (() => {
  const HATS = [
    'cap',
    'hardhat',
    'beret',
    'beanie',
    'headphones',
    'bow',
    'visor',
    'leaf',
  ];

  const TOOLS = [
    'laptop',
    'sketch',
    'book',
    'paint',
    'blocks',
    'calculator',
    'magnifier',
    'toolbox',
  ];

  const COLORS = {
    blue: {
      main: '#3b74d6',
      light: '#78abff',
      shade: '#234c9c',
      soft: '#acc9fa',
      pale: '#dce9fd',
    },
    brown: {
      main: '#8c5a38',
      light: '#be8a62',
      shade: '#5c381f',
      soft: '#d6b499',
      pale: '#efe0d2',
    },
    sky: {
      main: '#38a6de',
      light: '#82d4ff',
      shade: '#1e71a3',
      soft: '#aee2fa',
      pale: '#def3fd',
    },
    magenta: {
      main: '#c93b8b',
      light: '#f57cc0',
      shade: '#8c1f5d',
      soft: '#f2acd3',
      pale: '#fce0ef',
    },
    purple: {
      main: '#7d4ec9',
      light: '#b48df2',
      shade: '#512b91',
      soft: '#ceb7f5',
      pale: '#ece2fc',
    },
    red: {
      main: '#d43f3f',
      light: '#ff807d',
      shade: '#942124',
      soft: '#f7b2b0',
      pale: '#fde2e1',
    },
    green: {
      main: '#3aa357',
      light: '#7ad991',
      shade: '#216e37',
      soft: '#a9e3b8',
      pale: '#ddf7e4',
    },
    mustard: {
      main: '#d4a024',
      light: '#f7d263',
      shade: '#966c10',
      soft: '#f5df98',
      pale: '#fbf2d4',
    },
    slate: {
      main: '#667b8f',
      light: '#9cb1c4',
      shade: '#425263',
      soft: '#bccbd9',
      pale: '#e2e9f0',
    },
    pink: {
      main: '#e86f99',
      light: '#ffa6c5',
      shade: '#b0426a',
      soft: '#fac0d5',
      pale: '#fde6ee',
    },
    navy: {
      main: '#304378',
      light: '#6279b5',
      shade: '#1c284d',
      soft: '#9faed6',
      pale: '#d8dff2',
    },
    olive: {
      main: '#7b8c32',
      light: '#b0c261',
      shade: '#505e1a',
      soft: '#cbd69a',
      pale: '#eaf0d5',
    },
  };

  function norm16(frame) {
    return ((Math.floor(Number(frame) || 0) % 16) + 16) % 16;
  }

  // --------------------------------------------------------------------------
  // Hats: centered on x = cx, bottom row sits on y = topY
  // --------------------------------------------------------------------------
  function drawCap(layer, xL, yB) {
    const MAIN = '#3468b8';
    const LIGHT = '#73a7f5';
    const SHADE = '#1f427d';
    const PANEL = '#f7f1e3';
    const BRIM = '#223557';
    const BRIM_L = '#4d6994';

    // Top button
    layer.row(LIGHT, yB - 4, xL, xL + 1);
    // Rounded crown with cream front patch
    layer.row(MAIN, yB - 3, xL - 3, xL + 4);
    layer.row(LIGHT, yB - 3, xL - 3, xL);
    layer.put(SHADE, xL + 4, yB - 3);

    layer.row(MAIN, yB - 2, xL - 4, xL + 5);
    layer.put(LIGHT, xL - 4, yB - 2);
    layer.row(PANEL, yB - 2, xL - 1, xL + 2);
    layer.put(SHADE, xL + 5, yB - 2);

    layer.row(MAIN, yB - 1, xL - 4, xL + 5);
    layer.row(PANEL, yB - 1, xL - 1, xL + 2);
    layer.row(SHADE, yB - 1, xL + 4, xL + 5);

    // Visor brim peaking to the right (width 13: xL-5 .. xL+7)
    layer.row(SHADE, yB, xL - 5, xL - 1);
    layer.row(BRIM, yB, xL, xL + 7);
    layer.row(BRIM_L, yB, xL + 2, xL + 5);
  }

  function drawHardhat(layer, xL, yB) {
    const MAIN = '#f2be22';
    const LIGHT = '#fff099';
    const SHINE = '#ffffff';
    const SHADE = '#c48912';
    const DEEP = '#8f5e0a';

    // Raised center rib
    layer.row(LIGHT, yB - 4, xL - 1, xL + 2);
    layer.put(SHINE, xL, yB - 4);
    layer.put(SHADE, xL + 2, yB - 4);

    // Glossy dome
    layer.row(MAIN, yB - 3, xL - 3, xL + 4);
    layer.row(LIGHT, yB - 3, xL - 3, xL - 1);
    layer.put(SHINE, xL - 1, yB - 3);
    layer.put(SHADE, xL + 4, yB - 3);

    layer.row(MAIN, yB - 2, xL - 4, xL + 5);
    layer.row(LIGHT, yB - 2, xL - 4, xL - 2);
    layer.row(SHADE, yB - 2, xL + 4, xL + 5);

    layer.row(MAIN, yB - 1, xL - 4, xL + 5);
    layer.put(LIGHT, xL - 4, yB - 1);
    layer.row(SHADE, yB - 1, xL + 3, xL + 5);

    // Flared protective brim (width 12: xL-5 .. xL+6)
    layer.row(SHADE, yB, xL - 5, xL + 6);
    layer.row(MAIN, yB, xL - 4, xL + 2);
    layer.row(LIGHT, yB, xL - 4, xL - 2);
    layer.row(DEEP, yB, xL + 4, xL + 6);
  }

  function drawBeret(layer, xL, yB) {
    const MAIN = '#8c3054';
    const LIGHT = '#c96388';
    const SHINE = '#f0a3bf';
    const SHADE = '#5c1c36';
    const BAND = '#362030';

    // Tiny stem on top
    layer.put(SHADE, xL, yB - 4);
    layer.put(MAIN, xL + 1, yB - 4);

    // Puffy tilted crown overhanging to the left
    layer.row(MAIN, yB - 3, xL - 4, xL + 4);
    layer.row(LIGHT, yB - 3, xL - 3, xL + 1);
    layer.row(SHINE, yB - 3, xL - 2, xL - 1);
    layer.put(SHADE, xL + 4, yB - 3);

    layer.row(MAIN, yB - 2, xL - 5, xL + 6);
    layer.row(LIGHT, yB - 2, xL - 4, xL - 1);
    layer.row(SHADE, yB - 2, xL + 4, xL + 6);

    layer.row(MAIN, yB - 1, xL - 4, xL + 5);
    layer.row(SHADE, yB - 1, xL - 4, xL - 3);
    layer.row(SHADE, yB - 1, xL + 3, xL + 5);

    // Snug dark headband
    layer.row(BAND, yB, xL - 4, xL + 4);
  }

  function drawBeanie(layer, xL, yB) {
    const MAIN = '#cf4052';
    const LIGHT = '#f07885';
    const SHADE = '#8a2030';
    const CREAM = '#f7f0df';
    const SHINE = '#ffffff';
    const CUFF_S = '#d9ccb4';

    // Fluffy cream pom-pom
    layer.row(SHINE, yB - 5, xL, xL + 1);
    layer.row(CREAM, yB - 4, xL - 1, xL + 2);
    layer.put(SHINE, xL - 1, yB - 4);
    layer.put(CUFF_S, xL + 2, yB - 4);

    // Knit dome
    layer.row(MAIN, yB - 3, xL - 3, xL + 4);
    layer.row(LIGHT, yB - 3, xL - 3, xL - 1);
    layer.put(SHADE, xL + 4, yB - 3);

    layer.row(MAIN, yB - 2, xL - 4, xL + 5);
    layer.row(LIGHT, yB - 2, xL - 4, xL - 2);
    layer.row(SHADE, yB - 2, xL + 4, xL + 5);

    // Folded ribbed cuff (width 12: xL-5 .. xL+6)
    layer.row(CREAM, yB - 1, xL - 5, xL + 6);
    layer.put(SHINE, xL - 4, yB - 1);
    layer.put(CUFF_S, xL - 2, yB - 1);
    layer.put(CUFF_S, xL + 1, yB - 1);
    layer.put(CUFF_S, xL + 4, yB - 1);
    layer.put(CUFF_S, xL + 6, yB - 1);

    layer.row(CREAM, yB, xL - 5, xL + 6);
    layer.put(CUFF_S, xL - 5, yB);
    layer.put(CUFF_S, xL - 2, yB);
    layer.put(CUFF_S, xL + 1, yB);
    layer.put(CUFF_S, xL + 4, yB);
    layer.row(CUFF_S, yB, xL + 5, xL + 6);
  }

  function drawHeadphones(layer, xL, yB) {
    const BAND = '#3c4654';
    const METAL = '#9aa8b8';
    const SHELL = '#e05848';
    const SHELL_L = '#ff9182';
    const SHELL_S = '#a33226';
    const PAD = '#262e38';

    // Top arch rising above head (keeps ear tufts visible inside)
    layer.row(BAND, yB - 4, xL - 5, xL + 6);
    layer.row(METAL, yB - 4, xL - 3, xL + 2);
    layer.row(BAND, yB - 3, xL - 7, xL - 5);
    layer.put(METAL, xL - 6, yB - 3);
    layer.row(BAND, yB - 3, xL + 6, xL + 8);
    layer.put(METAL, xL + 7, yB - 3);

    // Side band arms dropping to earcups
    for (let y = yB - 2; y <= yB; y++) {
      layer.put(BAND, xL - 9, y);
      layer.put(BAND, xL + 10, y);
    }
    layer.put(METAL, xL - 9, yB - 2);
    layer.put(METAL, xL + 10, yB - 2);

    // Left cushioned earcup (xL-10 .. xL-8)
    layer.rect(SHELL, xL - 10, yB + 1, 2, 4);
    layer.put(SHELL_L, xL - 10, yB + 1);
    layer.put(SHELL_S, xL - 10, yB + 4);
    layer.put(SHELL_S, xL - 9, yB + 4);
    layer.rect(PAD, xL - 8, yB + 1, 1, 4);

    // Right cushioned earcup (xL+9 .. xL+11)
    layer.rect(PAD, xL + 9, yB + 1, 1, 4);
    layer.rect(SHELL, xL + 10, yB + 1, 2, 4);
    layer.put(SHELL_L, xL + 10, yB + 1);
    layer.put(SHELL_S, xL + 11, yB + 4);
    layer.put(SHELL_S, xL + 10, yB + 4);
  }

  function drawBow(layer, xL, yB) {
    const MAIN = '#e85278';
    const LIGHT = '#ff99b3';
    const GLINT = '#ffd4e0';
    const SHADE = '#a62b4d';
    const KNOT_L = '#ffe699';

    // Left puffed loop
    layer.row(LIGHT, yB - 4, xL - 3, xL - 1);
    layer.put(GLINT, xL - 3, yB - 4);
    layer.row(MAIN, yB - 3, xL - 4, xL - 1);
    layer.put(LIGHT, xL - 4, yB - 3);
    layer.row(MAIN, yB - 2, xL - 4, xL - 1);
    layer.put(SHADE, xL - 4, yB - 2);
    layer.row(SHADE, yB - 1, xL - 3, xL - 1);

    // Right puffed loop
    layer.row(LIGHT, yB - 4, xL + 2, xL + 4);
    layer.put(GLINT, xL + 3, yB - 4);
    layer.row(MAIN, yB - 3, xL + 2, xL + 5);
    layer.put(LIGHT, xL + 4, yB - 3);
    layer.row(MAIN, yB - 2, xL + 2, xL + 5);
    layer.put(SHADE, xL + 5, yB - 2);
    layer.row(SHADE, yB - 1, xL + 2, xL + 4);

    // Center knot with tiny warm highlight
    layer.rect(MAIN, xL, yB - 3, 2, 3);
    layer.put(KNOT_L, xL, yB - 3);
    layer.put(LIGHT, xL + 1, yB - 3);
    layer.row(SHADE, yB - 1, xL, xL + 1);

    // Tiny ribbon tails
    layer.row(MAIN, yB, xL - 2, xL - 1);
    layer.put(SHADE, xL - 2, yB);
    layer.row(MAIN, yB, xL + 2, xL + 3);
    layer.put(SHADE, xL + 3, yB);
  }

  function drawVisor(layer, xL, yB) {
    const BAND = '#f7f9fc';
    const BAND_L = '#ffffff';
    const BAND_S = '#c8d4e0';
    const BILL = '#2db86c';
    const BILL_L = '#7ee8ad';
    const GLINT = '#d6ffea';
    const BILL_S = '#1b7d48';

    // Open-top headband with green racing stripe
    layer.row(BAND_L, yB - 3, xL - 4, xL + 5);
    layer.row(BAND, yB - 2, xL - 5, xL + 5);
    layer.row(BILL, yB - 2, xL - 2, xL + 2);
    layer.put(BAND_S, xL + 5, yB - 2);

    // Glossy green sun bill (width 13: xL-5 .. xL+7)
    layer.row(BILL, yB - 1, xL - 5, xL + 6);
    layer.row(BILL_L, yB - 1, xL - 3, xL + 3);
    layer.put(GLINT, xL, yB - 1);
    layer.put(BILL_S, xL + 6, yB - 1);

    layer.row(BILL_S, yB, xL - 4, xL + 7);
    layer.row(BILL, yB, xL + 1, xL + 6);
    layer.row(BILL_L, yB, xL + 3, xL + 5);
  }

  function drawLeaf(layer, xL, yB, k) {
    const STEM = '#7a5230';
    const STEM_L = '#a8764c';
    const LEAF = '#45b84d';
    const LEAF_L = '#94eb88';
    const DEW = '#e6ffd9';
    const VEIN = '#267d30';
    const sway = k >= 8 ? 1 : 0;

    // Curved stem anchored on top of head
    layer.put(STEM, xL, yB);
    layer.put(STEM_L, xL, yB - 1);
    layer.put(STEM, xL + sway, yB - 2);

    // Left leaf
    layer.row(LEAF_L, yB - 4, xL - 3 + sway, xL - 1 + sway);
    layer.put(DEW, xL - 2 + sway, yB - 4);
    layer.row(LEAF, yB - 3, xL - 4 + sway, xL - 1 + sway);
    layer.put(VEIN, xL - 2 + sway, yB - 3);
    layer.row(VEIN, yB - 2, xL - 3 + sway, xL - 1 + sway);

    // Right leaf tilted higher
    layer.row(LEAF_L, yB - 5, xL + 2 + sway, xL + 4 + sway);
    layer.put(DEW, xL + 3 + sway, yB - 5);
    layer.row(LEAF, yB - 4, xL + 1 + sway, xL + 5 + sway);
    layer.put(VEIN, xL + 3 + sway, yB - 4);
    layer.row(LEAF, yB - 3, xL + 1 + sway, xL + 4 + sway);
    layer.row(VEIN, yB - 3, xL + 2 + sway, xL + 3 + sway);
  }

  // A piece designed for one project (docs/character-design.md): rows of letters and a palette. The server checks it.
  function drawPiece(layer, piece, cx, bottom, k) {
    const frames = piece.frames || [piece.rows], rows = frames[Math.floor((k * frames.length) / 16)] || [], colors = piece.palette || {};
    rows.forEach((row, j) => {
      const x = Math.ceil(cx - row.length / 2), y = bottom - rows.length + 1 + j;
      for (let i = 0; i < row.length; i++) {
        if (colors[row[i]] && x + i >= 0 && x + i < 40 && y >= 0 && y < 40) layer.put(colors[row[i]], x + i, y);
      }
    });
  }
  // The five tones of a color that is not in the list.
  function learn(color) {
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/.test(color) || COLORS[color]) return;
    const mix = (to, part) => `#${[1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - part) + to * part).toString(16).padStart(2, '0')).join('')}`;
    COLORS[color] = { main: color, light: mix(255, 0.36), shade: mix(0, 0.36), soft: mix(255, 0.6), pale: mix(255, 0.82) };
  }

  function hat(layer, id, cx, topY, frame) {
    if (!layer || !id) return;
    if (typeof id === 'object') { drawPiece(layer, id, 20, Math.round(topY) + (id.down || 0), norm16(frame)); return; }
    const xL = Math.floor(Number(cx) || 19.5);
    const yB = Math.round(Number(topY) || 0);
    const k = norm16(frame);

    if (id === 'cap') drawCap(layer, xL, yB);
    else if (id === 'hardhat') drawHardhat(layer, xL, yB);
    else if (id === 'beret') drawBeret(layer, xL, yB);
    else if (id === 'beanie') drawBeanie(layer, xL, yB);
    else if (id === 'headphones') drawHeadphones(layer, xL, yB);
    else if (id === 'bow') drawBow(layer, xL, yB);
    else if (id === 'visor') drawVisor(layer, xL, yB);
    else if (id === 'leaf') drawLeaf(layer, xL, yB, k);
  }

  // --------------------------------------------------------------------------
  // Tools: strictly inside x 8..31, y 25..35, centered on x = 19.5
  // Every tool loops every 16 frames and looks complete at frame = 2
  // --------------------------------------------------------------------------
  function drawLaptop(layer, k) {
    const s = (k + 10) % 16; // s === 12 at k === 2 (complete hero frame)
    const LID = '#98a6b5';
    const LID_L = '#d4dee8';
    const LID_S = '#5f6c7a';
    const SCR = '#1f2b38';
    const DECK = '#b4c0cc';
    const KEY = '#3f4c59';
    const C1 = '#67d9a8';
    const C2 = '#78b7ff';
    const C3 = '#f5cb5c';
    const C4 = '#f28b82';

    // Lid frame (11..28, 25..32)
    layer.rect(LID, 11, 25, 18, 8);
    layer.row(LID_L, 25, 11, 28);
    layer.row(LID_S, 32, 11, 28);
    // Dark screen interior (12..27, 26..31)
    layer.rect(SCR, 12, 26, 16, 6);

    // Progressive code lines with scrolling cursor
    const l1 = s < 3 ? 4 + s * 3 : 12;
    const l2 = s < 3 ? 0 : s < 6 ? 3 + (s - 3) * 3 : 10;
    const l3 = s < 6 ? 0 : s < 9 ? 3 + (s - 6) * 3 : 11;
    const l4 = s < 9 ? 0 : s < 12 ? 3 + (s - 9) * 2 : 9;

    if (l1 > 0) layer.row(C1, 27, 13, 12 + l1);
    if (l2 > 0) layer.row(C2, 28, 14, 13 + l2);
    if (l3 > 0) layer.row(C3, 29, 14, 13 + l3);
    if (l4 > 0) layer.row(C4, 30, 13, 12 + l4);

    // Blinking cursor
    if (s % 2 === 0 || s === 12) {
      if (s < 3) layer.put('#ffffff', 13 + l1, 27);
      else if (s < 6) layer.put('#ffffff', 14 + l2, 28);
      else if (s < 9) layer.put('#ffffff', 14 + l3, 29);
      else layer.put('#ffffff', 13 + l4, 30);
    }

    // Keyboard deck (9..30, 33..35)
    layer.rect(DECK, 9, 33, 22, 2);
    layer.row(LID_S, 35, 9, 30);
    layer.row(LID_L, 33, 9, 30);
    for (let x = 11; x <= 27; x += 2) {
      layer.put(KEY, x, 33);
    }
    layer.row('#7d8b99', 34, 17, 22); // Trackpad
  }

  function drawSketch(layer, k) {
    const s = (k + 10) % 16; // s === 12 at k === 2 (complete house sketch)
    const BOARD = '#9c683c';
    const BOARD_L = '#c48d59';
    const BOARD_S = '#694020';
    const PAPER = '#fbf7ec';
    const PAPER_S = '#e2d9c5';
    const INK = '#2f455c';
    const ROOF = '#d45a46';
    const SUN = '#f2b838';
    const GRASS = '#56a85d';
    const PEN = '#f2c14e';
    const PEN_S = '#b88324';

    // Drafting board (10..29, 25..35)
    layer.rect(BOARD, 10, 25, 20, 11);
    layer.row(BOARD_L, 25, 10, 29);
    layer.row(BOARD_S, 35, 10, 29);
    // Paper sheet (11..28, 26..34)
    layer.rect(PAPER, 11, 26, 18, 9);
    layer.row(PAPER_S, 34, 11, 28);

    // Phase 1: house walls (s >= 0)
    if (s >= 0) {
      layer.row(INK, 33, 14, 21);
      layer.rect(INK, 14, 30, 1, 4);
      layer.rect(INK, 21, 30, 1, 4);
    }
    // Phase 2: pitched roof & chimney (s >= 3)
    if (s >= 3) {
      layer.row(ROOF, 29, 13, 22);
      layer.row(ROOF, 28, 15, 20);
      layer.row(ROOF, 27, 17, 18);
      layer.put(ROOF, 20, 27);
    }
    // Phase 3: door & window (s >= 6)
    if (s >= 6) {
      layer.rect(BOARD, 17, 31, 2, 3);
      layer.put('#6aa9e8', 15, 31);
    }
    // Phase 4: sun & ground line (s >= 9)
    if (s >= 9) {
      layer.row(GRASS, 33, 12, 13);
      layer.row(GRASS, 33, 22, 26);
      layer.rect(SUN, 24, 27, 2, 2);
      layer.put('#ffe699', 24, 27);
    }

    // Moving pencil tip resting neatly on the right when complete
    const pts = [
      [15, 31], [19, 30], [21, 32], [14, 28],
      [17, 27], [20, 28], [17, 32], [15, 31],
      [18, 31], [24, 28], [26, 28], [25, 32],
      [27, 32], [27, 32], [27, 31], [27, 31],
    ];
    const [px, py] = pts[s];
    layer.put(INK, px, py);
    layer.put(PEN, Math.min(28, px + 1), Math.max(26, py - 1));
    layer.put(PEN_S, Math.min(28, px + 1), Math.max(26, py - 2));
  }

  function drawBook(layer, k) {
    const COVER = '#8a3242';
    const COVER_L = '#ba5064';
    const COVER_S = '#591b27';
    const PAGE = '#fbf7eb';
    const PAGE_L = '#ffffff';
    const PAGE_S = '#ddd4c0';
    const LINE = '#7a828a';
    const RIBBON = '#f2b838';

    // Open hardcover (9..30, 27..35)
    layer.rect(COVER, 9, 27, 22, 9);
    layer.row(COVER_L, 27, 9, 30);
    layer.row(COVER_S, 35, 9, 30);

    // Cream left and right pages
    layer.rect(PAGE, 10, 27, 9, 7);
    layer.rect(PAGE, 21, 27, 9, 7);
    layer.row(PAGE_L, 27, 10, 18);
    layer.row(PAGE_L, 27, 21, 29);
    layer.row(PAGE_S, 33, 10, 18);
    layer.row(PAGE_S, 33, 21, 29);

    // Spine groove and gold ribbon bookmark
    layer.rect(COVER_S, 19, 27, 2, 7);
    layer.rect(RIBBON, 19, 32, 1, 3);

    // Printed text lines
    layer.row(LINE, 29, 11, 17);
    layer.row(LINE, 31, 11, 16);
    layer.row(LINE, 29, 22, 28);
    layer.row(LINE, 31, 22, 27);

    // Turning page animation (frames 6..13); wide open & complete at k = 2
    if (k >= 6 && k <= 7) {
      // Lifts from right edge
      layer.rect(PAGE_L, 24, 26, 4, 7);
      layer.rect(PAGE_S, 28, 26, 1, 7);
    } else if (k >= 8 && k <= 9) {
      // Stands high right-of-center
      layer.rect(PAGE_L, 21, 25, 3, 8);
      layer.rect(PAGE_S, 23, 25, 1, 8);
    } else if (k >= 10 && k <= 11) {
      // Crosses spine at peak
      layer.rect(PAGE_L, 17, 25, 3, 8);
      layer.rect(PAGE_S, 17, 25, 1, 8);
    } else if (k >= 12 && k <= 13) {
      // Settles onto left side
      layer.rect(PAGE_L, 12, 26, 4, 7);
      layer.rect(PAGE_S, 11, 26, 1, 7);
    }
  }

  function drawPaint(layer, k) {
    const s = (k + 10) % 16; // s === 12 at k === 2 (complete landscape)
    const FRAME = '#9c683c';
    const FRAME_S = '#694020';
    const CANVAS = '#fbf7ec';
    const SKY = '#80ccf7';
    const HILL = '#57b563';
    const HILL_D = '#338540';
    const SUN = '#f5ca42';
    const FLOWER = '#e86854';

    // Framed canvas (12..27, 25..33)
    layer.rect(FRAME, 12, 25, 16, 9);
    layer.row(FRAME_S, 33, 12, 27);
    layer.rect(CANVAS, 13, 26, 14, 7);

    // Progressive landscape strokes
    if (s >= 0) {
      layer.rect(SKY, 13, 26, 14, Math.min(4, Math.floor(s / 1) + 1));
    }
    if (s >= 3) {
      layer.row(HILL, 30, 13, 26);
      layer.row(HILL, 29, 15, 22);
      layer.row(HILL_D, 31, 13, 26);
      layer.row(HILL_D, 32, 13, 26);
    }
    if (s >= 6) {
      layer.rect(SUN, 23, 27, 2, 2);
      layer.put('#fff3a6', 23, 27);
      layer.row('#ffffff', 27, 15, 18);
    }
    if (s >= 9) {
      layer.put(FLOWER, 15, 31);
      layer.put('#f7b2d4', 19, 31);
      layer.put(FLOWER, 24, 30);
    }

    // Wooden ledge tray with 3 paint dabs (10..29, 34..35)
    layer.row(FRAME, 34, 10, 29);
    layer.row(FRAME_S, 35, 10, 29);
    layer.row(FLOWER, 34, 12, 13);
    layer.row(SUN, 34, 16, 17);
    layer.row(SKY, 34, 20, 21);

    // Moving brush stroke tip
    if (s < 12) {
      const bx = 14 + (s % 4) * 3;
      const by = s < 3 ? 27 : s < 6 ? 30 : s < 9 ? 28 : 31;
      layer.put('#593822', bx + 1, by - 1);
      layer.put('#ffffff', bx, by);
    } else {
      // Resting brush across right side of ledge
      layer.row('#593822', 34, 24, 27);
      layer.put('#e86854', 28, 34);
    }
  }

  function drawBlocks(layer, k) {
    const s = (k + 10) % 16; // s === 12 at k === 2 (full 6-block pyramid)
    const MAT = '#7c8b99';
    const count = s < 12 ? Math.min(6, Math.floor(s / 2) + 1) : 6;

    const specs = [
      [11, 32, '#d44c47', '#f78c87', '#942824'], // bottom left
      [17, 32, '#3d82d6', '#82b6f7', '#235291'], // bottom center
      [23, 32, '#43ab5e', '#86de9b', '#266e39'], // bottom right
      [14, 29, '#f0b832', '#ffe082', '#b07e14'], // middle left
      [20, 29, '#8b57cc', '#c39ef0', '#58308c'], // middle right
      [17, 26, '#e86f99', '#ffa8c7', '#a63f63'], // top
    ];

    // Base shelf mat (10..29, 35)
    layer.row(MAT, 35, 10, 29);

    for (let i = 0; i < count; i++) {
      const [bx, by, main, light, shade] = specs[i];
      layer.rect(main, bx, by, 6, 3);
      layer.row(light, by, bx, bx + 4);
      layer.row(shade, by + 2, bx + 1, bx + 5);
      layer.put(shade, bx + 5, by + 1);
      layer.put(light, bx, by + 1);
    }

    // Sparkle glint on top block when complete
    if (s >= 12) {
      layer.put('#ffffff', 18, 26);
      layer.put('#ffe699', 19, 25);
    }
  }

  function drawCalculator(layer, k) {
    const step = Math.floor(k / 2); // 0..7; step === 1 at k === 2..3 (complete result)
    const BODY = '#5c6b7a';
    const BODY_L = '#8999a8';
    const BODY_S = '#384452';
    const LCD = '#a9cf95';
    const LCD_D = '#264024';
    const KEY = '#d9e0e6';
    const KEY_S = '#9aa8b5';
    const EQ = '#eb7d34';
    const LIT = '#fff399';
    const LIT_W = '#ffffff';

    // Body (12..27, 25..35)
    layer.rect(BODY, 12, 25, 16, 11);
    layer.row(BODY_L, 25, 12, 27);
    layer.row(BODY_S, 35, 12, 27);

    // Green LCD display (14..25, 26..28)
    layer.rect(LCD, 14, 26, 12, 3);

    // LCD digits update over 8 steps; step 1 shows a full crisp result
    const digits = [
      [21, 23, 24],
      [15, 17, 19, 21, 23, 24],
      [22, 24],
      [19, 21, 23],
      [16, 18, 20, 22, 24],
      [18, 21, 24],
      [15, 18, 21, 24],
      [20, 22, 23, 24],
    ];
    for (const dx of digits[step]) {
      layer.put(LCD_D, dx, 27);
    }
    if (step === 1) {
      layer.row(LCD_D, 27, 16, 17);
      layer.put(LCD_D, 20, 27);
      layer.put(LCD_D, 23, 27);
    }

    // 4x3 keypad grid; active key lights up per step
    const litMap = [
      [0, 0], [3, 2], [2, 0], [1, 1],
      [0, 2], [3, 1], [1, 0], [2, 2],
    ];
    const [lx, ly] = litMap[step];

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const kx = 14 + c * 3;
        const ky = 30 + r * 2;
        const isEq = r === 2 && c === 3;
        const isLit = c === lx && r === ly;
        if (isLit) {
          layer.put(LIT_W, kx, ky);
          layer.put(LIT, kx + 1, ky);
        } else if (isEq) {
          layer.row(EQ, ky, kx, kx + 1);
        } else {
          layer.put(KEY, kx, ky);
          layer.put(KEY_S, kx + 1, ky);
        }
      }
    }
  }

  function drawMagnifier(layer, k) {
    const step = Math.floor(k / 2); // 0..7; step === 1 at k === 2..3 (centered)
    const MAP = '#f5eedc';
    const MAP_L = '#fffdf5';
    const MAP_S = '#d4c9af';
    const WATER = '#6bb4e6';
    const LAND = '#98c775';
    const ROUTE = '#806852';
    const MARK = '#d9483b';
    const RIM = '#9aa8b5';
    const RIM_S = '#596673';
    const GLASS = '#cceeff';
    const HANDLE = '#8c5630';

    // Map sheet (9..30, 26..35)
    layer.rect(MAP, 9, 26, 22, 10);
    layer.row(MAP_L, 26, 9, 30);
    layer.row(MAP_S, 35, 9, 30);

    // Map features: river, hills, dotted trail, two markers
    layer.rect(WATER, 10, 31, 6, 3);
    layer.rect(WATER, 15, 32, 4, 2);
    layer.rect(LAND, 22, 27, 6, 3);
    layer.put(ROUTE, 14, 29);
    layer.put(ROUTE, 17, 29);
    layer.put(ROUTE, 20, 30);
    layer.put(ROUTE, 23, 31);
    layer.put(MARK, 12, 28);
    layer.put(MARK, 26, 32);

    // Lens moves over 8 positions; step 1 sits squarely at center
    const positions = [
      [13, 27], [17, 26], [21, 27], [22, 29],
      [19, 29], [16, 28], [13, 29], [15, 26],
    ];
    const [ox, oy] = positions[step];

    // Wooden handle angled down-right (clamped strictly inside x<=30, y<=34)
    layer.put(HANDLE, ox + 5, oy + 5);
    layer.put('#63381b', ox + 6, oy + 5);

    // Round silver lens frame (6x6)
    layer.row(RIM, oy, ox + 1, ox + 4);
    layer.row(RIM_S, oy + 5, ox + 1, ox + 4);
    layer.rect(RIM, ox, oy + 1, 1, 4);
    layer.rect(RIM_S, ox + 5, oy + 1, 1, 4);

    // Glass interior with diagonal glint
    layer.rect(GLASS, ox + 1, oy + 1, 4, 4);
    layer.put('#ffffff', ox + 1, oy + 1);
    layer.put('#ffffff', ox + 2, oy + 1);
    layer.put('#e6f8ff', ox + 1, oy + 2);
    layer.put(WATER, ox + 3, oy + 3);
  }

  function drawToolbox(layer, k) {
    const phase = Math.floor(k / 4); // 0..3 (phase 0 at k = 2: hero pose)
    const BOX = '#d14338';
    const BOX_L = '#f2786e';
    const BOX_S = '#8f241c';
    const TRAY = '#3d4652';
    const LATCH = '#f2c14e';
    const STEEL = '#c7d3de';
    const STEEL_L = '#f2f7fc';
    const STEEL_S = '#6a7885';
    const GRIP = '#3d82d6';

    // Open lid behind tray (11..28, 27..28)
    layer.rect(BOX_S, 11, 27, 18, 2);
    layer.row(BOX_L, 27, 11, 28);
    layer.rect(TRAY, 12, 28, 16, 2);

    // Small blue screwdriver handle peeking out on the left
    layer.rect(GRIP, 12, 27, 2, 2);
    layer.put('#82b6f7', 12, 27);

    // Front body of red toolbox (10..29, 30..35)
    layer.rect(BOX, 10, 30, 20, 6);
    layer.row(BOX_L, 30, 10, 29);
    layer.row(BOX_S, 35, 10, 29);
    layer.rect(LATCH, 18, 31, 4, 2);
    layer.row('#ffe699', 31, 18, 20);

    // Shiny silver wrench turning through 4 orientations above the open box
    if (phase === 0) {
      // Diagonal-right (complete hero orientation at k = 2)
      layer.put(STEEL_S, 17, 29);
      layer.put(STEEL, 18, 28);
      layer.put(STEEL, 19, 27);
      layer.put(STEEL_L, 20, 26);
      layer.put(STEEL, 21, 26);
      layer.put(STEEL, 21, 25);
      layer.put(STEEL_L, 22, 25);
    } else if (phase === 1) {
      // Upright center
      layer.rect(STEEL, 19, 26, 2, 4);
      layer.row(STEEL_L, 25, 18, 21);
      layer.put(TRAY, 19, 25);
      layer.put(STEEL_S, 20, 29);
    } else if (phase === 2) {
      // Diagonal-left
      layer.put(STEEL_S, 22, 29);
      layer.put(STEEL, 21, 28);
      layer.put(STEEL, 20, 27);
      layer.put(STEEL_L, 19, 26);
      layer.put(STEEL, 18, 26);
      layer.put(STEEL, 18, 25);
      layer.put(STEEL_L, 17, 25);
    } else {
      // Horizontal tilt with bright glint
      layer.row(STEEL, 26, 16, 23);
      layer.row(STEEL_L, 26, 17, 21);
      layer.put(STEEL_S, 23, 27);
      layer.put(STEEL_L, 16, 25);
      layer.put('#ffffff', 22, 25);
    }
  }

  function tool(layer, id, frame) {
    if (!layer || !id) return;
    const k = norm16(frame);
    if (typeof id === 'object') { drawPiece(layer, id, 20, 35, k); return; }

    if (id === 'laptop') drawLaptop(layer, k);
    else if (id === 'sketch') drawSketch(layer, k);
    else if (id === 'book') drawBook(layer, k);
    else if (id === 'paint') drawPaint(layer, k);
    else if (id === 'blocks') drawBlocks(layer, k);
    else if (id === 'calculator') drawCalculator(layer, k);
    else if (id === 'magnifier') drawMagnifier(layer, k);
    else if (id === 'toolbox') drawToolbox(layer, k);
  }

  return { hat, tool, learn, COLORS, HATS, TOOLS };
})();
