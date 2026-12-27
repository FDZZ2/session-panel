'use strict';
// The characters of the paper style: the same ones as in characters.js, drawn with a pen in a box of 200 x 200.
// Contract: Cast.paint(ctx, look, state, frame, gesture, dark), in the units of Characters (40 x 40).
const Cast = (() => {
  const L = 'ln', F = 'thin', P = 'paper';
  const dot = Ink.ring;

  const BODY = {
    quill: 'M53 66C49 50 51 36 56 25C66 32 78 38 88 40C96 38 106 38 113 40C123 37 134 31 144 24C149 36 151 50 148 66C157 86 161 110 156 132C151 160 128 173 100 173C72 173 49 160 44 132C40 108 44 86 53 66Z',
    echo: 'M48 52C60 41 90 38 116 39C148 40 167 50 169 72C171 94 170 114 161 127C150 141 120 142 90 141C80 151 62 160 40 161C48 151 51 143 49 135C35 126 31 108 32 90C32 72 36 61 48 52Z',
    dew: 'M102 18C106 42 122 60 139 80C158 103 165 126 157 145C151 154 143 152 138 144C134 160 122 163 115 150C109 167 95 167 89 151C83 163 70 161 65 146C59 155 48 153 44 142C38 122 47 102 62 82C80 60 97 42 102 18Z',
    robot: 'M52 74C52 58 60 48 76 47C92 45 110 45 125 47C141 48 149 58 149 74C150 84 150 94 148 102C156 112 156 134 151 146C144 154 58 155 50 147C45 134 45 112 53 102C51 94 51 84 52 74Z',
  };
  const SLEEP = {
    quill: 'M50 100C45 88 46 78 51 70C60 76 70 80 80 81C94 79 108 79 120 81C130 79 141 75 150 69C155 78 155 90 150 101C160 122 164 144 158 160C150 175 126 177 100 177C74 177 50 175 42 160C36 144 40 120 50 100Z',
    echo: 'M44 92C58 83 90 81 116 82C148 83 168 92 170 112C172 132 170 150 162 159C150 169 120 170 90 169C80 176 62 181 40 181C47 175 50 170 48 164C34 158 29 144 30 126C31 110 34 99 44 92Z',
    dew: 'M112 66C118 80 134 88 150 104C166 121 172 144 165 160C160 173 150 176 136 174C124 178 112 178 101 175C88 179 74 178 64 174C50 177 38 172 34 160C28 142 38 118 58 102C78 88 104 84 112 66Z',
    robot: 'M52 106C52 92 60 84 76 83C92 81 110 81 125 83C141 84 149 92 149 106C150 114 150 122 148 130C157 140 158 160 152 171C144 178 58 179 49 172C43 160 44 140 53 130C51 122 51 114 52 106Z',
  };
  const EYES = { quill: [80, 121, 75], echo: [80, 124, 84], dew: [82, 121, 98], robot: [84, 117, 72] };
  const SHOULDER = { quill: [50, 151, 106], echo: [38, 164, 112], dew: [50, 152, 122], robot: [50, 150, 118] };
  const DROP = { quill: 47, echo: 40, dew: 40, robot: 35 }; // how much the face goes down when asleep

  // Arms, from the shoulder. Drawn for the right side; the left one is its mirror.
  const ARMS = {
    down: ['M-5 -7C8 -5 17 6 18 21C14 26 6 27 1 24C1 15 -2 9 -7 7Z', [10, 29]],
    up: ['M-7 -6C4 -8 11 -16 14 -30C20 -34 28 -32 31 -28C29 -10 17 7 -5 10Z', [25, -38]],
    front: ['M-3 -8C8 -2 11 12 4 26C-1 29 -9 28 -12 24C-9 16 -9 9 -11 3Z', [-6, 32]],
  };
  function hand(who, x, y, s, raised) {
    if (who !== 'quill') return dot(x, y - 0, 8.5);
    return raised ? `M${x - 9 * s} ${y + 7}C${x - 13 * s} ${y - 4} ${x - 8 * s} ${y - 13} ${x - 2 * s} ${y - 9}C${x + 1 * s} ${y - 17} ${x + 9 * s} ${y - 13} ${x + 7 * s} ${y - 6}C${x + 14 * s} ${y - 8} ${x + 14 * s} ${y + 3} ${x + 6 * s} ${y + 8}Z`
      : `M${x - 8 * s} ${y - 7}C${x - 13 * s} ${y + 3} ${x - 7 * s} ${y + 11} ${x - 1 * s} ${y + 8}C${x + 3 * s} ${y + 13} ${x + 10 * s} ${y + 8} ${x + 8 * s} ${y - 6}Z`;
  }
  // reach: how much further in and down the hand goes, to hold something. The sleeve turns to it and gets longer, not thinner.
  function stretch(d, [hx, hy], [dx, dy]) {
    if (!dx && !dy) return d;
    const l = Math.hypot(hx, hy), m = Math.hypot(hx - dx, hy + dy), [ux, uy, vx, vy] = [hx / l, hy / l, (hx - dx) / m, (hy + dy) / m], n = d.match(/-?\d*\.?\d+/g).map(Number);
    let i = 0;
    return d.replace(/-?\d*\.?\d+/g, () => { const k = i++, [x, y] = [n[k - (k % 2)], n[k | 1]], a = ((x * ux + y * uy) * m) / l, b = y * ux - x * uy; return (k % 2 ? a * vy + b * vx : a * vx - b * vy).toFixed(1); });
  }
  function arm(who, side, pose, boss, move, reach = [0, 0]) {
    const s = side === 'left' ? -1 : 1, [lx, rx, y0] = SHOULDER[who], x = s < 0 ? lx : rx, y = y0;
    const [d, h] = ARMS[pose], sleeve = Ink.put(stretch(d, h, reach), x, y, s), hx = x + (h[0] - reach[0]) * s, hy = y + h[1] + reach[1], g = hand(who, hx, hy, s, pose === 'up');
    const skin = who === 'quill' ? 'main' : 'paper';
    return { m: move || '', o: [x, y], p: [
      [P, g], who === 'quill' ? [skin, g] : null, [L, g],
      [P, sleeve], [boss ? 'suit' : who === 'dew' ? 'pale' : 'main', sleeve], [L, sleeve]] };
  }

  function face(who, mood, boss, dy) {
    const [a, b, y0] = EYES[who], y = y0 + dy, m = (a + b) / 2, p = [];
    if (boss) for (const x of [a, b]) {
      const g = `M${x - 15} ${y - 12}C${x - 6} ${y - 15} ${x + 7} ${y - 15} ${x + 15} ${y - 12}C${x + 18} ${y - 3} ${x + 17} ${y + 7} ${x + 13} ${y + 13}C${x + 5} ${y + 16} ${x - 6} ${y + 16} ${x - 13} ${y + 13}C${x - 17} ${y + 6} ${x - 18} ${y - 4} ${x - 15} ${y - 12}Z`;
      p.push(['lens', g], ['bold', g], [F, `M${x + 7} ${y - 9}L${x + 11} ${y - 5}`]);
    }
    if (boss) p.push(['bold', `M${a + 16} ${y - 3}C${m - 3} ${y - 8} ${m + 3} ${y - 8} ${b - 16} ${y - 3}`]);
    for (const x of [a, b]) {
      if (mood === 'happy') p.push([L, `M${x - 8} ${y + 3}C${x - 5} ${y - 6} ${x + 5} ${y - 6} ${x + 8} ${y + 3}`]);
      else if (mood === 'asleep') p.push([L, `M${x - 8} ${y}C${x - 4} ${y + 6} ${x + 4} ${y + 6} ${x + 8} ${y}`]);
      else p.push(['ink', `M${x} ${y - 7.5}C${x + 5.5} ${y - 7.5} ${x + 6} ${y + 7} ${x} ${y + 7}C${x - 6} ${y + 7} ${x - 5.5} ${y - 7.5} ${x} ${y - 7.5}Z`], ['paper', dot(x + 1.6, y - 3, 2)]);
    }
    const open = mood === 'happy' || mood === 'calls';
    if (who === 'quill') {
      p.push(['beak', `M${m - 7} ${y + 8}C${m - 2} ${y + 5} ${m + 3} ${y + 5} ${m + 7} ${y + 8}C${m + 4} ${y + 14} ${m + 2} ${y + 17} ${m} ${y + 19}C${m - 3} ${y + 16} ${m - 5} ${y + 13} ${m - 7} ${y + 8}Z`], [L, `M${m - 7} ${y + 8}C${m - 2} ${y + 5} ${m + 3} ${y + 5} ${m + 7} ${y + 8}C${m + 4} ${y + 14} ${m + 2} ${y + 17} ${m} ${y + 19}C${m - 3} ${y + 16} ${m - 5} ${y + 13} ${m - 7} ${y + 8}`]);
      if (open) p.push(['mouth', `M${m - 6} ${y + 21}C${m - 3} ${y + 23} ${m + 3} ${y + 23} ${m + 6} ${y + 21}C${m + 4} ${y + 29} ${m - 4} ${y + 29} ${m - 6} ${y + 21}Z`], [F, `M${m - 6} ${y + 21}C${m - 3} ${y + 23} ${m + 3} ${y + 23} ${m + 6} ${y + 21}C${m + 4} ${y + 29} ${m - 4} ${y + 29} ${m - 6} ${y + 21}`]);
    } else {
      const v = y + 15;
      if (mood === 'asleep') p.push([L, `M${m - 4} ${v}C${m - 1} ${v + 3} ${m + 2} ${v + 3} ${m + 5} ${v}`]);
      else if (open) p.push(['mouth', `M${m - 9} ${v - 1}C${m - 4} ${v + 1} ${m + 5} ${v + 1} ${m + 9} ${v - 2}C${m + 8} ${v + 11} ${m - 7} ${v + 12} ${m - 9} ${v - 1}Z`], [L, `M${m - 9} ${v - 1}C${m - 4} ${v + 1} ${m + 5} ${v + 1} ${m + 9} ${v - 2}C${m + 8} ${v + 11} ${m - 7} ${v + 12} ${m - 9} ${v - 1}`]);
      else p.push([L, `M${m - 8} ${v}C${m - 4} ${v + 6} ${m + 4} ${v + 6} ${m + 8} ${v - 1}`]);
    }
    return p;
  }
  const SUIT = {
    robot: ['M52 104C66 110 86 114 100 130C116 114 134 110 149 103C156 114 155 134 151 146C144 154 58 155 50 147C46 134 46 114 52 104Z', 'M85 112L100 134L116 112C108 108 93 108 85 112Z', 100, 113, 146],
    quill: ['M43 122C62 126 84 128 100 148C116 128 138 125 157 121C160 146 142 172 100 173C58 173 41 146 43 122Z', 'M83 129L100 153L117 129C108 125 92 125 83 129Z', 100, 129, 166],
    echo: ['M33 105C52 112 80 112 101 131C122 112 148 111 169 103C168 124 158 138 128 141L90 141C80 151 62 160 40 161C48 151 51 143 49 135C38 128 34 116 33 105Z', 'M84 112L101 135L118 112C110 108 92 108 84 112Z', 101, 113, 140],
    dew: ['M44 131C62 135 84 134 101 150C118 134 140 133 160 128C160 134 160 139 157 145C151 154 143 152 138 144C134 160 122 163 115 150C109 167 95 167 89 151C83 163 70 161 65 146C59 155 48 153 44 142C43 139 43 135 44 131Z', 'M86 134L101 153L116 134C109 130 93 130 86 134Z', 101, 135, 161],
  };
  function suit(who) {
    const [d, shirt, x, t, b] = SUIT[who], pin = who === 'dew' ? 21 : 27;
    const tie = `M${x - 5} ${t}L${x + 6} ${t}L${x + 3} ${t + 7}L${x + 7} ${b - 6}L${x} ${b}L${x - 6} ${b - 6}L${x - 2} ${t + 7}Z`;
    return [['suit', d], [L, d], ['paper', shirt], [L, shirt.replace('Z', '')], ['tie', tie], [F, tie], ['pin', `M${x + pin} ${t + 12}L${x + pin + 11} ${t + 10}L${x + pin + 12} ${t + 16}L${x + pin + 1} ${t + 18}Z`]];
  }
  function board(x, y, ticks) {
    const p = [], b = `M${x} ${y + 4}L${x + 40} ${y}L${x + 45} ${y + 50}L${x + 5} ${y + 54}Z`, s = `M${x + 5} ${y + 9}L${x + 36} ${y + 6}L${x + 40} ${y + 45}L${x + 9} ${y + 48}Z`;
    p.push(['board', b], [L, b], ['paper', s], [F, s], ['paper', `M${x + 12} ${y}L${x + 27} ${y - 2}L${x + 28} ${y + 8}L${x + 13} ${y + 9}Z`], [L, `M${x + 12} ${y}L${x + 27} ${y - 2}L${x + 28} ${y + 8}L${x + 13} ${y + 9}Z`]);
    for (let i = 0; i < 3; i++) {
      const yy = y + 19 + i * 10;
      if (i < ticks) p.push(['pencil', `M${x + 10 + i} ${yy}C${x + 12 + i} ${yy + 1} ${x + 13 + i} ${yy + 3} ${x + 14 + i} ${yy + 4}C${x + 16 + i} ${yy} ${x + 18 + i} ${yy - 3} ${x + 20 + i} ${yy - 5}`]);
      p.push([F, `M${x + 23 + i} ${yy}L${x + 34 + i} ${yy - 1}`]);
    }
    return p;
  }
  const FEET = {
    robot: ['M70 150C70 160 70 168 69 180L92 180C93 170 92 160 92 151Z', 'M110 151C110 160 110 170 109 180L133 180C132 168 132 160 132 150Z'],
    quill: ['M74 170C72 176 70 180 66 183M76 171C77 177 78 181 78 185M80 171C84 176 87 179 91 181', 'M120 171C117 176 114 179 110 181M124 171C124 177 124 181 123 185M127 170C130 176 132 180 136 182'],
    echo: ['M76 139C77 150 76 160 76 170C68 170 62 174 62 179L90 179C91 168 90 152 91 139Z', 'M118 139C119 150 118 160 118 170C126 170 137 173 138 179L105 179C104 168 105 152 104 139Z'],
  };
  const TINT = { yellow: '#f6c945', lime: '#a9d25a', green: '#58b877', teal: '#5cc4b8', blue: '#6ea3f0', violet: '#a795f0', red: '#ee7d6f', orange: '#f6a45c' };
  // The pencil colors around Dew
  const HALO = [['yellow', 'M91 31C84 50 70 64 57 80'], ['lime', 'M50 89C41 101 35 112 34 126'], ['green', 'M33 134C33 143 36 152 42 157'], ['teal', 'M58 160C65 170 76 172 85 165'], ['blue', 'M97 173C108 176 117 172 121 165'], ['blue', 'M130 167C137 166 142 163 146 158'], ['violet', 'M159 158C168 150 170 139 168 128'], ['red', 'M166 118C162 104 155 92 146 81'], ['orange', 'M139 72C128 59 118 46 113 30']];
  const HALO_SLEEP = [['yellow', 'M103 72C96 82 78 86 62 93'], ['lime', 'M50 98C38 108 30 120 26 134'], ['green', 'M24 142C22 152 24 163 29 171'], ['violet', 'M171 170C177 160 178 148 175 136'], ['red', 'M172 126C167 113 158 102 147 93'], ['orange', 'M139 86C131 81 124 76 121 68']];

  function detail(who, boss) {
    if (who === 'quill') {
      const mask = 'M100 64C91 49 63 48 58 72C54 97 78 108 100 97C122 108 147 97 143 72C138 48 110 49 100 64Z';
      const belly = 'M66 128C76 116 124 116 134 127C138 150 122 166 100 166C78 166 62 150 66 128Z';
      return [['paper', mask], [F, mask], ...(boss ? [] : [['paper', belly], [F, 'M78 130C80 136 86 136 88 130M96 130C98 136 104 136 106 130M114 130C116 136 121 136 123 130M87 144C89 150 95 150 97 144M105 144C107 150 112 150 114 144']])];
    }
    if (who === 'robot') return [[L, 'M100 46L100 33M52 103C80 106 120 106 149 102'], ['beak', Ink.ring(100, 28, 6)], [F, Ink.ring(100, 28, 6)], ...(boss ? [] : [['paper', 'M80 118L121 117L121 131L80 132Z'], [F, 'M80 118L121 117L121 131L80 132Z'], ['pencil', 'M88 125L92 125M100 125L113 124']])];
    if (who === 'echo') return [[F, 'M52 66C60 56 80 52 98 52M108 52L114 52']];
    return [['fine', 'M100 44C96 56 86 66 78 77']];
  }
  function tool(who) {
    if (who === 'quill') return [{ p: [ // a long paper, and the pen
      ['paper', 'M34 138L166 135L168 184L36 186Z'], [L, 'M34 138L166 135L168 184L36 186Z'], [F, 'M50 152L104 150M50 163L128 161M50 174L86 173']] }];
    if (who === 'echo' || who === 'robot') return [{ p: [ // a laptop, seen from behind
      ['paper', 'M46 124C80 121 122 121 156 124L162 180L40 180Z'], ['wash', 'M46 124C80 121 122 121 156 124L162 180L40 180Z'], [L, 'M46 124C80 121 122 121 156 124L161 178L41 178Z'], [L, 'M30 180L172 180C171 187 166 188 160 188L42 188C36 188 31 187 30 180Z'], ['pencil', 'M88 144L78 153L88 162M112 144L122 153L112 162M104 141L97 165']] }];
    return [{ p: [ // paper blocks
      ['yellow', 'M48 152L80 150L82 182L50 184Z'], [L, 'M48 152L80 150L82 182L50 184Z'], ['red', 'M84 154L114 155L113 184L83 184Z'], [L, 'M84 154L114 155L113 184L83 184Z'], ['green', 'M117 151L149 153L148 184L116 183Z'], [L, 'M117 151L149 153L148 184L116 183Z']] },
    { m: 'lift', p: [['blue', 'M85 121L114 119L116 148L87 150Z'], [L, 'M85 121L114 119L116 148L87 150Z']] }];
  }
  const CARD = [{ m: 'hop', p: [['butter', 'M8 14L38 10L42 56L12 60Z'], ['butter', 'M8 14L38 10L42 56L12 60Z'], [L, 'M8 14L38 10L42 56L12 60Z'], ['bold', 'M24 22C25 30 25 35 26 41'], ['ink', dot(27, 47, 3)]] }];
  const SPARKS = [{ m: 'spark', p: [['pencil', 'M22 34L30 42M32 20L36 30M168 42L176 33M164 30L167 20']] }];
  const ZZZ = [{ m: 'rise', p: [['pencil', 'M160 62L174 60L161 74L176 73']] }, { m: 'rise late', p: [['pencil', 'M178 36L188 35L179 45L190 44']] }];

  const PEN = { m: 'tap', o: [142, 140], p: [['paper', 'M118 157C122 136 134 112 158 100C160 122 146 146 124 153Z'], ['wash', 'M118 157C122 136 134 112 158 100C160 122 146 146 124 153Z'], [L, 'M118 157C122 136 134 112 158 100C160 122 146 146 124 153'], [F, 'M116 162C124 146 136 126 150 110']] };
  // Where the hat rests, and how much it goes down when asleep
  const HEAD = { quill: 47, echo: 47, dew: 60, robot: 50 }, HEAD_SLEEP = { quill: 87, echo: 90, dew: 98, robot: 87 };
  // The headphones go around each head: [left ear, right ear, the band]. The other hats rest on top.
  const EARS = {
    quill: [[49, 80], [152, 80], 'M50 68C55 28 146 28 151 68'], echo: [[36, 86], [167, 86], 'M37 74C39 27 165 28 168 74'],
    dew: [[56, 102], [149, 102], 'M58 90C66 68 84 53 102 52C120 53 138 68 147 90'], robot: [[50, 80], [151, 80], 'M51 68C54 36 146 36 150 68'],
  };
  const EARS_SLEEP = {
    quill: [[47, 122], [155, 122], 'M48 110C54 71 147 71 154 110'], echo: [[34, 126], [169, 126], 'M35 114C38 71 164 71 169 114'],
    dew: [[43, 134], [165, 134], 'M44 122C58 102 88 86 112 85C132 87 152 103 164 122'], robot: [[49, 118], [152, 118], 'M50 106C54 73 147 73 151 106'],
  };
  function headphones(who, asleep) {
    const [l, r, band] = (asleep ? EARS_SLEEP : EARS)[who], out = [['halo', band, '#2b2a28'], ['bold', band, '#8d99ad']];
    for (const [[x, y], s] of [[l, 1], [r, -1]]) {
      const cup = Ink.put('M-9 -12C-6 -16 4 -16 6 -13C8 -5 8 6 6 13C3 16 -6 16 -9 12C-12 5 -12 -5 -9 -12Z', x, y, s, 1), pad = Ink.put('M2 -13C9 -14 11 -8 11 0C11 8 9 14 2 13C4 5 4 -5 2 -13Z', x, y, s, 1);
      out.push(['piece', cup, '#4a5468'], [L, cup], ['piece', pad, '#e0705c'], [F, pad]);
    }
    return out;
  }
  const name = (p) => (typeof p === 'object' ? JSON.stringify(p) : p);
  function hat(look, state) {
    if (!look.hat) return null;
    if (look.hat === 'headphones') return headphones(look.character, state === 'idle');
    const y = (state === 'idle' ? HEAD_SLEEP : HEAD)[look.character];
    return Trace.piece(`hat ${name(look.hat)}`, (l) => Gear.hat(l, look.hat, 19.5, 20, 2), 6, -20, y - 120);
  }
  const gear = (look, step) => [{ p: Trace.piece(`tool ${step} ${name(look.tool)}`, (l) => Gear.tool(l, look.tool, step), 5, 0, 5) }];

  // The hands go to the sides of the tool: a narrow one, or a low one, is held too
  function reach(look) {
    const who = look.character, [lx, rx, y] = SHOULDER[who], hand = y + ARMS.front[1][1];
    const at = Trace.span(`hold ${name(look.tool)}`, [2, 6, 10, 14].map((step) => (l) => Gear.tool(l, look.tool, step)), Math.round((hand - 5) / 5), Math.round((hand - 5) / 5) + 3);
    if (!at) return [[0, 0], [0, 0]];
    const down = Math.max(0, Math.min(12, at[2] * 5 + 7 - hand)), close = (n) => Math.max(0, Math.min(26, n));
    return [[close(at[0] * 5 + 2 - (lx + 6)), down], [close(rx - 6 - (at[1] * 5 - 2)), down]];
  }

  // state: working, waiting, done, idle. pose "hello" is only for portraits.
  function build(look, state, hello, step) {
    const who = look.character, boss = look.kind === 'boss', out = [];
    const asleep = state === 'idle', body = (asleep ? SLEEP : BODY)[who], dy = asleep ? DROP[who] : 0;
    const wash = who === 'dew' ? 'pale' : 'main';
    const halo = who === 'dew' ? (asleep ? HALO_SLEEP : HALO).map(([c, d]) => ['halo', d, TINT[c]]) : [];
    if (asleep) {
      out.push({ m: 'breathe', o: [100, 178], p: [...halo, [P, body], [wash, body], [L, body], ...sleepDetail(who, boss), ...face(who, 'asleep', boss, dy), ...(hat(look, state) || [])] });
      return [...out, ...ZZZ];
    }
    const work = state === 'working', up = !work;
    const mood = state === 'done' || hello ? 'happy' : state === 'waiting' ? 'calls' : 'calm';
    const inner = [];
    if (halo.length) out.push({ m: 'breathe', o: [100, 178], p: halo });
    if (who === 'echo' || who === 'robot') out.push({ p: FEET[who].flatMap((d) => [[P, d], ['main', d], [L, d]]) });
    if (who === 'quill') out.push({ p: FEET.quill.map((d) => ['ln', d]) });
    const [near, far] = work && look.tool && !boss ? reach(look) : [];
    const right = arm(who, 'right', up || hello ? 'up' : 'front', boss, up || hello ? 'wave' : 'tap', up || hello ? undefined : far);
    const left = arm(who, 'left', work ? 'front' : state === 'done' && !boss ? 'up' : 'down', boss, state === 'done' && !boss ? 'wave late' : work ? 'tap late' : '', work ? near : undefined);
    if (up) out.push(right);
    if (!work && !boss) out.push(left);
    inner.push([P, body], [wash, body], [L, body], ...detail(who, boss), ...(boss ? suit(who) : []), ...face(who, mood, boss, 0), ...(hat(look, state) || []));
    out.push({ m: 'breathe', o: [100, 178], p: inner });
    if (boss) {
      const [lx, , y] = SHOULDER[who];
      if (work) out.push({ m: 'tap', p: board(lx + 27, y + 24, 2) }, left, right);
      else out.push({ m: '', p: board(lx - 44, y + 8, state === 'waiting' ? 1 : 3) }, left);
    } else if (work && look.tool) out.push(...gear(look, step), left, right);
    else if (work) out.push(...tool(who), left, ...(who === 'quill' ? [PEN] : []), right);
    if (state === 'waiting') out.push(...CARD);
    if (state === 'done') out.push(...SPARKS);
    return out;
  }
  function sleepDetail(who, boss) {
    const o = [];
    if (who === 'quill') { const m = 'M100 112C91 97 63 96 58 119C54 143 78 153 100 143C122 153 147 143 143 119C138 96 110 97 100 112Z'; o.push(['paper', m], [F, m]); }
    if (boss) {
      const d = { robot: 'M50 134C70 140 88 142 101 156C116 142 134 140 151 133C157 146 156 162 152 171C144 178 58 179 49 172C44 160 44 144 50 134Z', quill: 'M41 146C60 152 86 154 100 168C114 154 140 151 159 145C162 158 158 168 150 172C130 178 70 178 50 172C41 166 39 156 41 146Z', echo: 'M31 144C52 151 86 150 101 162C116 150 148 149 170 142C170 152 166 158 160 161C146 169 120 170 90 169C80 176 62 181 40 181C47 175 50 170 48 164C38 160 32 153 31 144Z', dew: 'M32 148C54 155 88 154 102 166C116 154 146 153 169 146C169 154 168 164 161 170C146 178 124 178 101 175C80 179 60 177 46 175C36 170 31 158 32 148Z' }[who];
      const y = { robot: 142, quill: 154, echo: 150, dew: 155 }[who];
      const sh = `M88 ${y - 1}L101 ${y + 13}L114 ${y - 1}Z`;
      o.push(['suit', d], [L, d], ['paper', sh], [F, sh], ['tie', `M97 ${y}L106 ${y}L104 ${y + 6}L107 ${y + 17}L101 ${y + 21}L96 ${y + 17}L99 ${y + 6}Z`]);
    }
    return o;
  }
  const MAIN = { quill: '#f6b27c', echo: '#8fd3c4', robot: '#c3ccd6' }, ready = new Map();
  function paint(ctx, look, state, frame, gesture, dark) {
    const f = Math.max(0, Math.floor(Number(frame) || 0)), tools = look.kind === 'project' && state === 'working';
    const step = tools ? 2 + 4 * (Math.floor(f / 4) % 4) : 2, hello = Boolean(gesture) && state !== 'idle' && state !== 'waiting';
    const key = `${Characters.key(look)}|${state}|${hello}|${step}`;
    let d = ready.get(key);
    if (!d) {
      if (ready.size > 300) ready.clear();
      const dye = look.kind === 'project' && Gear.COLORS[look.color] ? Gear.COLORS[look.color].main : null;
      d = { drawing: Ink.make(build(look, state, hello, step), look.character.length * 5 + 3), colors: { ...Ink.colors(false), main: dye ? Ink.mix(dye, 0.62) : MAIN[look.character], pale: dye ? Ink.mix(dye, 0.26) : '#eaf0fb' } };
      ready.set(key, d);
    }
    ctx.save();
    ctx.scale(0.2, 0.2);
    ctx.translate(100, 184); ctx.scale(0.94, 0.94); ctx.translate(-100, -184); // room for the border
    Ink.paint(ctx, d.drawing, { colors: d.colors, tick: f, edge: dark, still: frame === 2 && !hello && state === 'done' });
    ctx.restore();
  }
  return { paint };
})();
