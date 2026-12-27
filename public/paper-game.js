'use strict';
// The hidden game in the paper style. game.js plays it; here its places and signs are drawn with a pen.
// Everything receives the units of the game; one of them is two units of the pen, as in the office.
const PaperGame = (() => {
  const { ring, rect, put } = Ink, { solid, at, ART, STAND } = PaperOffice;
  const GREEN = '#58b877', AMBER = '#f2b43c', RED = '#d9604c';
  const ready = new Map();
  const colors = () => Ink.colors(Ink.night());
  // Draws a piece with its origin at x, y. Each piece is prepared once.
  function pen(ctx, name, build, x, y, tick = 0, scale = 0.5) {
    let d = ready.get(name);
    if (!d) { if (ready.size > 150) ready.clear(); ready.set(name, d = Ink.make(build(), 23)); }
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    Ink.paint(ctx, d, { colors: colors(), tick, still: !tick });
    ctx.restore();
  }

  /* ---------- Signs: what the others ask for, the lives and the sound ---------- */
  const SIGNS = {
    coffee: [['paper', 'M12 26L62 26L58 78L18 78Z'], ['beak', 'M14 34L60 34L58 46L16 46Z'], ['ln', 'M12 26L62 26L58 78L18 78ZM62 36C80 34 80 60 60 60'], ['thin', 'M28 16C24 10 32 8 28 2M44 16C40 10 48 8 44 2']],
    plan: [['wash', 'M8 24L74 24L74 68L8 68Z'], ['ln', 'M8 24L74 24L74 68L8 68Z'], ['pencil', 'M20 56L20 40L34 32L48 40L48 56M58 36L66 36M58 48L66 48']],
    idea: [['butter', 'M40 12C16 12 14 40 30 52L30 62L52 62L52 52C68 40 64 12 40 12Z'], ['ln', 'M40 12C16 12 14 40 30 52L30 62L52 62L52 52C68 40 64 12 40 12ZM32 72L50 72'], ['pencil', 'M34 34L41 42L48 34']],
  };
  const sign = (ctx, kind, x, y, tick) => pen(ctx, `sign ${kind}`, () => [{ p: SIGNS[kind] }], x, y, tick, 12 / 82);
  const HEART = 'M10 16C2 11 1 7 2 4.5C3.4 1 8.4 1.4 10 5C11.8 1.2 16.8 1 18.2 4.4C19.2 7.4 17.4 11.4 10 16Z';
  const heart = (ctx, x, y, full) => pen(ctx, `heart ${full}`, () => [{ p: [['paper', HEART], ...(full ? [['tie', HEART]] : []), [full ? 'line' : 'grey', HEART]] }], x, y);
  const SPEAKER = 'M2 8L6 8L12 3L12 19L6 14L2 14Z';
  const speaker = (ctx, on) => pen(ctx, `speaker ${on}`, () => [{ p: [['wash', SPEAKER], ['line', SPEAKER], ['line', on ? 'M16 8C18 10 18 13 16 15M20 4C24 8 24 14 20 18' : 'M17 7L24 15M24 7L17 15']] }], 0, 0);

  /* ---------- Handing out the errands ---------- */
  const view = (w, h, night) => { // what a window shows, w x h
    const hill = `M1 ${h - 12}C${w * 0.2} ${h - 26} ${w * 0.36} ${h - 20} ${w * 0.5} ${h - 10}C${w * 0.68} ${h - 24} ${w * 0.84} ${h - 22} ${w - 1} ${h - 9}`, sun = [w * 0.72, Math.min(13, h * 0.28)];
    const cloud = put('M6 20C0 20 0 11 8 11C8 3 20 1 24 8C30 2 42 6 40 13C47 13 47 20 41 20Z', w * 0.1, 3, 0.55);
    const moon = put('M4 -7C-6 -6 -7 6 3 7C-1 4 -1 -4 4 -7Z', ...sun), star = (x, y) => `M${x - 2} ${y}L${x + 2} ${y}M${x} ${y - 2}L${x} ${y + 2}`;
    const sky = night ? [['yellow', moon], ['hair', `${moon}${star(w * 0.16, 9)}${star(w * 0.34, 15)}${star(w * 0.58, 8)}`]] : [['yellow', ring(...sun, 6)], ['hair', ring(...sun, 6)], ['paper', cloud], ['hair', cloud]];
    return [...solid(rect(0, 0, w, h), 'wash'), ...sky, ['leaf', `${hill}L${w - 1} ${h - 1}L1 ${h - 1}Z`], ['hair', hill], ['hair', `M${w / 2} 0L${w / 2} ${h}`], ['line', rect(0, 0, w, h)], ['line', `M-6 ${h + 5}L${w + 6} ${h + 5}`]];
  };
  function office(W, H, floor, deskY, night) {
    const w = W * 2, h = H * 2, f = floor * 2, plants = h - f > 146, p = [['line', `M0 ${f}L${w} ${f}`]], r = Ink.dice(41);
    const rug = ring(w / 2, h - 19, 62, 15);
    p.push(['wash', put(rug, 3, 2)], ['mark', rug], ['hatch', ring(w / 2, h - 19, 52, 10)]);
    for (let i = 0; i < 9; i++) { const x = r() * w, y = f + 48 + r() * Math.max(6, h - f - 66), l = 12 + r() * 24; if (Math.abs(x + l / 2 - w / 2) > 84 && !(plants && y > h - 90 && (x < 58 || x + l > w - 58))) p.push(['grey', `M${x.toFixed(0)} ${y.toFixed(0)}L${(x + l).toFixed(0)} ${y.toFixed(0)}`]); }
    p.push(...at(view(72, 36, night), w / 2 - 36, 10));
    if (deskY - 46 >= 25) p.push(...at(ART.monitor, w * 0.17 - 26, 9), ...at(ART.map, w * 0.83 - 26, 9));
    if (plants) p.push(...at(STAND.web, 4, h - 82), ...at(STAND.plain, w - 52, h - 82));
    return [{ p }];
  }
  const desk = (w, failed) => {
    const top = rect(-w, 0, w * 2, 9), front = rect(-w + 6, 9, w * 2 - 12, 17), wash = failed ? 'red' : 'wood';
    return [{ p: [...solid(front, wash), ['hair', `M0 9L0 26M${-w / 2 - 3} 17L${-w / 2 + 4} 17M${w / 2 - 4} 17L${w / 2 + 3} 17`], ...solid(top, wash), ...solid(`M${-w + 6} -4L${-w + 21} -5L${-w + 22} -1L${-w + 7} 0Z`), ...solid(`M${w - 15} -10L${w - 5} -10L${w - 6} 0L${w - 14} 0Z`, 'blue')] }];
  };
  const BUBBLE = 'M4 1C14 0 24 0 32 1C35 1 36 3 36 6C37 16 37 26 36 35C36 38 34 40 31 40L22 40L18 47L14 40L5 40C2 40 0 38 0 35C-1 25 -1 15 0 6C0 3 1 1 4 1Z';
  function bubble(ctx, x, y, item, part, tick) {
    pen(ctx, 'bubble', () => [{ p: [['paper', BUBBLE], ['line', BUBBLE]] }], x, y, tick);
    sign(ctx, item, x + 3, y + 2, tick);
    ctx.fillStyle = part > 0.5 ? GREEN : part > 0.25 ? AMBER : RED;
    ctx.fillRect(x + 2.5, y + 15.4, Math.max(0.8, 13 * part), 2.6);
    pen(ctx, 'bar', () => [{ p: [['hair', rect(0, 0, 26, 5.5)]] }], x + 2.5, y + 15.3, tick);
  }
  const shade = (ctx, x, y) => pen(ctx, 'shade', () => [{ p: [['grey', 'M-13 0L13 0M-8 4L10 4']] }], x, y);
  const cross = (ctx, x, y) => pen(ctx, 'cross', () => [{ p: [['bold', 'M-9 -9L9 9M9 -9L-9 9', RED]] }], x, y);
  const plus = (ctx, x, y, hot) => pen(ctx, `plus ${hot}`, () => [{ p: [['ln', 'M-7 5L5 5M-1 -1L-1 11M10 0L13 -2L13 11', GREEN], ...(hot ? [['beak', 'M24 -4L27 3L34 4L29 9L30 16L24 12L18 16L19 9L14 4L21 3Z'], ['hair', 'M24 -4L27 3L34 4L29 9L30 16L24 12L18 16L19 9L14 4L21 3Z']] : [])] }], x, y);
  const frame = (ctx, w, h, good, x = 0, y = 0) => pen(ctx, `frame ${w} ${h} ${good}`, () => [{ p: [['bold', rect(5, 5, w * 2 - 10, h * 2 - 10), good ? GREEN : RED]] }], x, y);

  // s: what is happening. look(who, state, x, y, height, turned) draws a character.
  function errands(ctx, s) {
    const { W, H, tick } = s, c = colors();
    ctx.fillStyle = c.paper; ctx.fillRect(0, 0, W, H);
    pen(ctx, `office ${W} ${H} ${Ink.night()}`, () => office(W, H, Math.round(H * 0.52), s.deskY, Ink.night()), 0, 0, tick);
    s.crew.forEach((m, i) => {
      s.look(m.look, m.happy ? 'done' : 'working', m.x - 20, s.deskY - 26, 30, i * 2, m.happy);
      pen(ctx, `desk ${s.deskW} ${m.failed}`, () => desk(s.deskW, m.failed), m.x, s.deskY, tick);
    });
    for (const b of s.bubbles) bubble(ctx, b.x, b.y, b.item, b.part, tick);
    if (s.boss) {
      const { x, y, turned, bob, item, wrong } = s.boss;
      shade(ctx, x, y);
      s.look(s.boss.look, 'done', x - 20, y - 34 - bob, 40, 0, true, turned);
      if (item) sign(ctx, item, turned ? x - 25 : x + 13, y - 27 - bob, tick);
      if (wrong) { cross(ctx, x, y - 40); frame(ctx, W, H, false); }
    }
    for (const f of s.floats) plus(ctx, f.x, f.y, f.hot);
  }

  /* ---------- Finding the BOSS: six places to hide, with their feet at 0, 0 ---------- */
  const LEAVES = 'M0 -24C-14 -26 -32 -30 -32 -44C-20 -46 -8 -40 0 -26ZM0 -24C14 -26 32 -30 32 -45C20 -47 8 -40 0 -26ZM-1 -24C-20 -34 -24 -46 -20 -58C-8 -54 0 -42 0 -26ZM1 -24C20 -34 24 -47 19 -59C7 -54 0 -42 0 -26ZM0 -22C-9 -34 -9 -48 0 -60C9 -48 9 -34 0 -22Z';
  const PLACES = {
    plant: () => [{ m: 'sway', o: [0, -22], p: [['paper', LEAVES], ['leaf', LEAVES], ['line', LEAVES]] }, { p: [...solid('M-18 -26L18 -26L14 0L-14 0Z', 'orange'), ...solid(rect(-21, -31, 42, 8), 'orange'), ['hair', 'M-9 -14L9 -14']] }],
    cabinet: () => [{ p: [...solid(rect(-27, -52, 54, 52), 'blue'), ['hair', `${rect(-22, -46, 44, 19)}${rect(-22, -23, 44, 19)}`], ['line', 'M-6 -36L6 -36M-6 -13L6 -13'], ...solid(rect(-19, -59, 26, 7), 'red'), ['hair', 'M-13 -56L0 -56']] }],
    box: () => [{ p: [...solid('M-29 -37L-40 -27L-32 -21L-27 -30Z', 'wood'), ...solid('M29 -37L41 -28L33 -21L27 -30Z', 'wood'), ...solid(rect(-29, -38, 58, 38), 'wood'), ['yellow', rect(-5, -38, 10, 17)], ['hair', `${rect(-5, -38, 10, 17)}M12 -9L24 -9M12 -14L21 -14`], ['mark', 'M-20 -8L-20 -19M-24 -15L-20 -20L-16 -15']] }],
    desk: () => [{ p: [['line', 'M-27 -36L-27 -30'], ...solid(rect(-39, -54, 25, 19), 'table'), ['mark', 'M-34 -48L-24 -48M-34 -42L-20 -42'], ...solid('M12 -34L27 -36L28 -31L13 -30Z'), ...solid(rect(-33, -24, 66, 24), 'wood'), ['hair', 'M0 -24L0 0M-20 -14L-13 -14M13 -14L20 -14'], ...solid(rect(-39, -31, 78, 9), 'wood')] }],
    coffeemaker: () => [{ p: [...solid(rect(-30, -26, 60, 26), 'wood'), ['hair', 'M0 -22L0 0M-7 -14L-7 -8M7 -14L7 -8'], ...solid(rect(-33, -31, 66, 8), 'wood'), ...at([...solid('M0 30L0 4C0 0 4 0 8 0L26 0C31 0 32 1 32 5L32 30Z', 'red'), ['paper', rect(7, 13, 18, 14)], ['hair', `${rect(7, 13, 18, 14)}M6 7L11 7M20 7L26 7`], ...solid('M12 19L20 19L19 27L13 27Z')], -34, -55, 0.8), ...solid('M17 -41L28 -41L26 -31L19 -31Z', 'blue'), ['hair', 'M28 -39C33 -39 32 -33 27 -34']] }, { m: 'rise', p: [['hair', 'M-20 -58C-24 -63 -16 -66 -20 -72']] }],
  };
  const curtain = (h) => { // h: from the floor to the top of its room
    const side = (s) => put(`M4 ${-h + 9}C14 ${-h + 7} 24 ${-h + 8} 30 ${-h + 9}C27 ${-h * 0.6} 21 ${-h * 0.4} 27 -5C20 -3 12 -4 4 -5Z`, s * -52, 0, s, 1);
    return [{ p: [...[1, -1].flatMap((s) => [...solid(side(s), 'blue'), ['hair', put(`M12 ${-h + 12}C10 ${-h * 0.6} 11 ${-h * 0.4} 12 -9M20 ${-h + 12}C18 ${-h * 0.6} 16 ${-h * 0.4} 19 -9`, s * -52, 0, s, 1)]]), ['ln', `M-54 ${-h + 7}L54 ${-h + 7}`]] }];
  };
  const TINT = { plant: 'teal', cabinet: 'violet', box: 'yellow', curtain: 'wood', desk: 'leaf', coffeemaker: 'orange' };
  const MARKS = { good: ['bold', 'M-9 0L-3 8L10 -9', GREEN], bad: ['bold', 'M-8 -8L8 8M8 -8L-8 8', RED] };

  // peek: draws whoever looks out. sill: from there down, the wall hides it.
  function place(ctx, id, x, y, w, h, { peek, mark, tick, sill }) {
    const c = colors(), cx = x + w / 2, floor = y + h - 12, foot = y + h - 4;
    ctx.fillStyle = Ink.mix(c[TINT[id]], 0.42, c.paper); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = Ink.mix(c[TINT[id]], 0.85, c.paper); ctx.fillRect(x, floor, w, 12);
    pen(ctx, `floor ${w}`, () => [{ p: [['hair', `M0 0L${w * 2} 0`]] }], x, floor);
    if (id === 'curtain') pen(ctx, `view ${sill - y} ${Ink.night()}`, () => [{ p: view(68, (sill - y - 5) * 2, Ink.night()) }], cx - 17, y + 5);
    if (peek) peek();
    if (id === 'curtain') pen(ctx, `curtain ${h}`, () => curtain(h * 2 - 8), cx, foot);
    else pen(ctx, id, PLACES[id], cx, foot, tick);
    if (mark) {
      frame(ctx, w, h, mark === 'good', x, y);
      pen(ctx, `mark ${mark}`, () => [{ p: [['paper', ring(0, 0, 17)], ['line', ring(0, 0, 17)], MARKS[mark]] }], x + w - 13, y + 13);
    }
  }
  const walls = (ctx, W, H, cols, rows) => pen(ctx, `walls ${W} ${H}`, () => [{ p: [['line', [...Array.from({ length: cols - 1 }, (_, i) => `M${(W * 2 * (i + 1)) / cols} 0L${(W * 2 * (i + 1)) / cols} ${H * 2}`), ...Array.from({ length: rows - 1 }, (_, i) => `M0 ${(H * 2 * (i + 1)) / rows}L${W * 2} ${(H * 2 * (i + 1)) / rows}`), rect(2, 2, W * 2 - 4, H * 2 - 4)].join('')]] }], 0, 0);

  return { errands, place, walls, sign, heart, speaker, places: [...Object.keys(PLACES), 'curtain'] };
})();
