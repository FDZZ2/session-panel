'use strict';
// The office and the rooms of the paper style. The places come from Office.plan; here they are drawn with a pen.
// Contract: PaperOffice.paint(canvas, W, H, scale, plan, frame, dark, picked) and PaperOffice.room(canvas, type, frame, dark).
const PaperOffice = (() => {
  const { put, ring, rect } = Ink;
  // One unit of the plan is two units of the pen.
  const TINT = { ledger: 'green', blueprint: 'blue', web: 'teal', trophy: 'yellow', monitor: 'teal', library: 'violet', drafting: 'orange', house: 'red', map: 'yellow', plain: 'leaf', space: 'violet', clock: 'wood' };
  // A closed shape: paper under it, a wash a little off its place, and the line.
  const solid = (d, wash, line = 'line') => [['paper', d], ...(wash ? [[wash, put(d, 2.5, 2)]] : []), [line, d]];
  const at = (parts, x, y, s = 1) => parts.map(([k, d, c]) => [k, put(d, x, y, s), c]);

  /* ---------- What hangs on the wall of each room, in 52 x 40 ---------- */
  const ART = {
    ledger: [...solid(rect(2, 2, 48, 36), 'table'), ['green', rect(10, 20, 7, 12)], ['orange', rect(22, 12, 7, 20)], ['blue', rect(34, 16, 7, 16)], ['hair', `${rect(10, 20, 7, 12)}${rect(22, 12, 7, 20)}${rect(34, 16, 7, 16)}`]],
    blueprint: [...solid(rect(2, 2, 48, 36), 'blue'), ['hatch', 'M10 30L10 14L26 8L42 14L42 30ZM20 30L20 20L30 20L30 30M10 34L42 34']],
    web: [...solid(rect(2, 3, 48, 35), 'table'), ['hair', 'M2 12L50 12'], ['red', ring(8, 7.5, 1.8)], ['yellow', ring(14, 7.5, 1.8)], ['hatch', `${rect(9, 17, 14, 14)}M29 18L43 18M29 24L43 24M29 30L38 30`]],
    trophy: [...solid(rect(6, 2, 40, 34), 'table'), ['hair', 'M14 11L38 11M17 17L35 17'], ['yellow', ring(26, 26, 5)], ['hair', `${ring(26, 26, 5)}M23 30L21 36M29 30L31 36`]],
    monitor: [...solid(rect(2, 2, 48, 32), 'wash'), ['mark', 'M8 24L16 24L20 12L27 28L32 18L36 22L44 20'], ['hair', 'M20 38L32 38']],
    library: [...solid(rect(8, 1, 36, 38), 'table'), ['leaf', 'M26 32C15 28 14 16 26 7C38 16 37 28 26 32Z'], ['hair', 'M26 32C15 28 14 16 26 7C38 16 37 28 26 32M26 35L26 13M26 25L19 20M26 21L32 16']],
    drafting: [['orange', put('M8 36L8 4L44 36Z', 2.5, 2)], ['line', 'M8 36L8 4L44 36Z'], ['hair', 'M15 30L15 19L27 30ZM8 12L11 12M8 20L11 20']],
    house: [...solid(rect(4, 3, 44, 34), 'table'), ['red', 'M14 19L26 9L38 19Z'], ['hair', 'M12 20L26 8L40 20M16 18L16 31L36 31L36 18M23 31L23 23L29 23L29 31']],
    map: [...solid('M3 6L18 2L34 7L50 3L49 34L34 38L18 33L3 37Z', 'yellow'), ['hair', 'M18 2L18 33M34 7L34 38'], ['hatch', 'M8 27C14 18 20 28 27 20C31 15 35 18 38 14'], ['red', ring(40, 12, 3)], ['hair', ring(40, 12, 3)]],
    plain: [...solid(rect(3, 3, 46, 33), 'table'), ['leaf', 'M8 32L20 15L28 25L34 19L44 32Z'], ['hair', 'M8 32L20 15L28 25L34 19L44 32'], ['yellow', ring(37, 11, 3.5)], ['hair', ring(37, 11, 3.5)]],
    space: [['yellow', put(ring(26, 20, 11), 2, 1)], ['line', ring(26, 20, 11)], ['hair', 'M10 26C18 30 38 22 43 12M10 26C9 23 12 20 15 19M43 12C41 10 39 10 36 11M6 6L6 12M3 9L9 9M46 29L46 35M43 32L49 32M40 2L40 6M38 4L42 4']],
    clock: [...solid(ring(26, 20, 16), 'table'), ['line', 'M26 20L26 10M26 20L33 24'], ['hair', 'M26 6L26 8M26 32L26 34M12 20L14 20M38 20L40 20']],
  };
  /* ---------- What stands on the floor of each room, in 48 x 76, with its feet at 76 ---------- */
  const plant = (kind) => (kind === 'tall' ? [['leaf', 'M24 52C10 50 6 38 8 30C20 32 26 42 24 52ZM25 46C27 32 36 26 45 26C45 38 38 46 25 46ZM24 32C12 30 9 20 12 12C22 15 27 24 24 32Z'], ['hair', 'M24 54L24 24M24 52C10 50 6 38 8 30C20 32 26 42 24 52M25 46C27 32 36 26 45 26C45 38 38 46 25 46M24 32C12 30 9 20 12 12C22 15 27 24 24 32M24 32C24 20 28 12 34 8C38 18 34 28 24 32']]
    : [['leaf', 'M24 56C8 54 4 44 6 36C18 38 26 46 24 56ZM24 56C24 42 32 34 43 34C44 46 38 54 24 56ZM24 48C16 40 16 28 24 20C32 28 32 40 24 48Z'], ['hair', 'M24 56C8 54 4 44 6 36C18 38 26 46 24 56M24 56C24 42 32 34 43 34C44 46 38 54 24 56M24 48C16 40 16 28 24 20C32 28 32 40 24 48M24 56L24 34']]);
  const pot = solid('M13 56L35 56L32 76L16 76Z', 'orange');
  const STAND = {
    ledger: [...solid(rect(6, 28, 34, 48), 'table'), ['hair', 'M6 44L40 44M6 60L40 60M19 36L27 36M19 52L27 52M19 68L27 68'], ...at(plant('low'), 8, -8, 0.62), ...at(pot, 8, -19, 0.62)],
    blueprint: [['paper', rect(12, 26, 7, 30)], ['wash', rect(22, 18, 7, 38)], ['line', `${rect(12, 26, 7, 30)}${rect(22, 18, 7, 38)}M33 56L38 24L43 25L38 56`], ...solid('M6 48L42 48L38 76L10 76Z', 'wood')],
    web: [...plant('tall'), ...pot],
    trophy: [...solid('M12 26L36 26C36 42 30 48 24 48C18 48 12 42 12 26Z', 'yellow'), ['line', 'M12 30C4 30 6 41 15 41M36 30C44 30 42 41 33 41M24 48L24 56'], ...solid('M12 56L36 56L38 76L10 76Z', 'wood')],
    monitor: [...solid(rect(8, 14, 32, 62), 'table'), ['hair', 'M14 24L34 24M14 34L34 34M14 44L34 44M14 54L34 54M14 64L34 64'], ['green', ring(31, 19, 2)], ['hair', ring(31, 19, 2)]],
    library: [...solid(rect(4, 10, 40, 66), 'wood'), ['paper', `${rect(8, 14, 32, 16)}${rect(8, 35, 32, 16)}${rect(8, 56, 32, 16)}`], ['blue', `${rect(10, 17, 6, 13)}${rect(26, 38, 6, 13)}`], ['red', `${rect(17, 15, 5, 15)}${rect(12, 59, 6, 13)}`], ['yellow', `${rect(28, 18, 7, 12)}${rect(10, 36, 5, 15)}`], ['green', `${rect(17, 40, 6, 11)}${rect(24, 57, 6, 15)}`], ['hair', `${rect(10, 17, 6, 13)}${rect(26, 38, 6, 13)}${rect(17, 15, 5, 15)}${rect(12, 59, 6, 13)}${rect(28, 18, 7, 12)}${rect(10, 36, 5, 15)}${rect(17, 40, 6, 11)}${rect(24, 57, 6, 15)}M4 30L44 30M4 51L44 51M4 72L44 72`]],
    drafting: [...solid('M4 34L40 26L44 44L8 52Z', 'table'), ['hatch', 'M12 40L32 36M14 46L26 43'], ['line', 'M14 51L8 76M36 46L42 76M11 64L39 64'], ['line', 'M40 26L30 14'], ['yellow', 'M22 12L32 8L36 16L27 20Z'], ['hair', 'M22 12L32 8L36 16L27 20Z']],
    house: [...solid('M10 34C10 22 38 22 38 34L38 54L10 54Z', 'red'), ...solid(rect(5, 50, 38, 15), 'red'), ['line', 'M9 65L9 76M39 65L39 76']],
    map: [['blue', put(ring(24, 34, 15), 2, 1)], ['line', ring(24, 34, 15)], ['leaf', 'M16 28C20 22 27 24 26 30C24 36 17 35 16 28ZM28 38C32 34 36 38 34 42C31 46 27 43 28 38Z'], ['hair', 'M16 28C20 22 27 24 26 30C24 36 17 35 16 28M28 38C32 34 36 38 34 42C31 46 27 43 28 38'], ['line', 'M24 49L24 66M12 76C13 68 35 68 36 76Z']],
    plain: [...plant('low'), ...pot],
    space: [...solid('M8 36L36 18L41 27L13 45Z', 'blue'), ['line', 'M36 18L42 14L47 24L41 27M24 38L24 50M24 50L12 76M24 50L36 76M24 50L24 72']],
    clock: [['line', 'M24 8L24 74M12 76L24 70L36 76M24 14L12 20M24 14L36 20M24 24L16 28'], ...solid('M30 22C38 24 40 38 38 52L28 52C28 40 28 30 30 22Z', 'blue')],
  };

  const drawings = new Map();
  function ready(key, build) {
    let d = drawings.get(key);
    if (!d) { if (drawings.size > 120) drawings.clear(); drawings.set(key, d = Ink.make(build(), 17)); }
    return d;
  }

  /* ---------- One room, for the cards: a wash on the wall and its object above the character ---------- */
  function room(v, type, f, dark) {
    const w = v.clientWidth, h = v.clientHeight, ctx = v.getContext('2d'), key = ART[type] ? type : 'plain';
    if (!Ink.fit(ctx, w, h, w)) return;
    const c = Ink.colors(dark), floor = h - 16;
    ctx.fillStyle = Ink.mix(c[TINT[key]], 0.5, c.paper); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = Ink.mix(c[TINT[key]], 0.85, c.paper); ctx.fillRect(0, floor, w, h - floor);
    const space = h - 122; // above the character
    if (space < 42) return;
    const s = Math.min(1.25, space / 46);
    ctx.save(); ctx.translate((w - 52 * s) / 2, Math.max(8, (space - 40 * s) / 2 + 4)); ctx.scale(s, s);
    Ink.paint(ctx, ready(`art ${key}`, () => [{ p: ART[key] }]), { colors: c, tick: f });
    ctx.restore();
  }

  /* ---------- The office ---------- */
  function furniture(W, H, p, c) {
    const out = [], add = (...x) => out.push(...x), F = p.floor * 2, w2 = W * 2;
    // A few marks on the floor, as in a sketch
    const r = Ink.dice(97);
    for (let i = 0; i < W / 22; i++) { const x = r() * w2, y = F + 60 + r() * Math.max(10, H * 2 - F - 90), l = 18 + r() * 40; add(['grey', `M${x.toFixed(0)} ${y.toFixed(0)}L${(x + l).toFixed(0)} ${y.toFixed(0)}`]); }
    for (const rm of p.rooms) {
      const x = rm.x * 2, y = rm.y * 2, w = rm.w * 2, h = rm.h * 2, tint = c[TINT[rm.type]] || c.leaf, base = y + h - 14, key = ART[rm.type] ? rm.type : 'plain';
      add(['wall', rect(x, y, w, h), rm.occupied ? Ink.mix(tint, 0.55, c.paper) : Ink.mix(c.table, 0.6, c.paper)]);
      if (rm.occupied) add(['light', `M${x + w / 2 - 14} ${y + 24}L${x + w / 2 + 14} ${y + 24}L${x + w - 22} ${y + h - 4}L${x + 22} ${y + h - 4}Z`, Ink.mix(c.butter, 0.5, Ink.mix(tint, 0.55, c.paper))]);
      add(['ground', rect(x, base, w, 14), rm.occupied ? Ink.mix(tint, 0.95, c.paper) : c.table], ['hair', `M${x} ${base}L${x + w} ${base}`]);
      const side = w / 2 - 44, things = [...at(ART[key], x + 10, y + 16, Math.min(1, side / 54)), ...at(STAND[key], x + w - Math.min(54, side + 6), base + 4 - 76)];
      if (side > 34) add(...(rm.occupied ? things : things.map(([k, d]) => [k === 'paper' || !/^(line|hair|mark|hatch)$/.test(k) ? 'table' : 'grey', d])));
      add(['line', `M${x + w / 2} ${y}L${x + w / 2} ${y + 14}`], ...solid(`M${x + w / 2 - 14} ${y + 24}C${x + w / 2 - 12} ${y + 14} ${x + w / 2 + 12} ${y + 14} ${x + w / 2 + 14} ${y + 24}Z`, rm.occupied ? 'butter' : null));
      if (rm.plate) add(['plate', rect(x + 8, y + h - 9, 26, 5), rm.plate]);
      add(['line', rect(x, y, w, h)]);
    }
    add(['line', `M0 ${F}L${w2} ${F}`]);
    if (p.windowBox) {
      const b = p.windowBox, x = b.x * 2, y = b.y * 2, w = b.w * 2, h = b.h * 2;
      add(...solid(rect(x, y, w, h), 'wash'), ['line', `M${x - 8} ${y + h + 6}L${x + w + 8} ${y + h + 6}`]);
    }
    if (p.wallClock) add(...at(solid(ring(0, 0, 20), 'table'), p.wallClock.x * 2 + 20, p.wallClock.y * 2 + 20), ['hair', `M${p.wallClock.x * 2 + 20} ${p.wallClock.y * 2 + 3}L${p.wallClock.x * 2 + 20} ${p.wallClock.y * 2 + 6}`]);
    if (p.loungeRug) {
      const g = p.loungeRug, x = g.x * 2, y = g.y * 2, w = g.w * 2, h = g.h * 2, d = `M${x + 14} ${y}L${x + w - 14} ${y}C${x + w} ${y} ${x + w + 4} ${y + 6} ${x + w + 2} ${y + 18}L${x + w} ${y + h - 14}C${x + w} ${y + h} ${x + w - 10} ${y + h} ${x + w - 18} ${y + h}L${x + 16} ${y + h}C${x + 2} ${y + h} ${x - 2} ${y + h - 6} ${x - 1} ${y + h - 18}L${x} ${y + 14}C${x} ${y + 4} ${x + 4} ${y} ${x + 14} ${y}Z`;
      add(['wash', put(d, 4, 4)], ['mark', d], ['hatch', `M${x + 14} ${y + 11}L${x + w - 14} ${y + 11}M${x + 14} ${y + h - 11}L${x + w - 14} ${y + h - 11}`]);
    }
    if (p.sofa) {
      const s = p.sofa, x = s.x * 2, y = s.y * 2, w = s.w * 2, h = s.h * 2;
      add(['line', `M${x + 12} ${y + h - 6}L${x + 10} ${y + h + 4}M${x + w - 12} ${y + h - 6}L${x + w - 10} ${y + h + 4}`],
        ...solid(`M${x + 12} ${y + 32}C${x + 6} ${y + 4} ${x + 14} ${y} ${x + 30} ${y}L${x + w - 30} ${y}C${x + w - 14} ${y} ${x + w - 6} ${y + 4} ${x + w - 12} ${y + 32}Z`, 'teal'),
        ...solid(rect(x + 10, y + 28, w - 20, 22), 'teal'), ['hair', `M${x + w / 2} ${y + 4}L${x + w / 2} ${y + 48}`],
        ...solid(`M${x - 6} ${y + 52}L${x - 6} ${y + 24}C${x - 6} ${y + 12} ${x + 14} ${y + 12} ${x + 14} ${y + 24}L${x + 14} ${y + 52}Z`, 'teal'), ...solid(`M${x + w - 14} ${y + 52}L${x + w - 14} ${y + 24}C${x + w - 14} ${y + 12} ${x + w + 6} ${y + 12} ${x + w + 6} ${y + 24}L${x + w + 6} ${y + 52}Z`, 'teal'),
        ...solid(`M${x + 20} ${y + 16}L${x + 38} ${y + 14}L${x + 40} ${y + 32}L${x + 21} ${y + 33}Z`, 'orange'));
    }
    if (p.table) { const t = p.table, x = t.x * 2, y = t.y * 2, w = t.w * 2; add(['line', `M${x + 10} ${y + 18}L${x + 8} ${y + 30}M${x + w - 10} ${y + 18}L${x + w - 8} ${y + 30}`], ...solid(`M${x} ${y + 8}C${x} ${y - 2} ${x + w} ${y - 2} ${x + w} ${y + 8}C${x + w} ${y + 22} ${x} ${y + 22} ${x} ${y + 8}Z`, 'wood'), ...solid(`M${x + 20} ${y + 5}L${x + 40} ${y + 3}L${x + 43} ${y + 11}L${x + 22} ${y + 13}Z`, 'red')); }
    if (!p.phone && p.sofa) {
      const lx = Math.max(4, p.sofa.x - 14) * 2, ly = p.sofa.y * 2 + 48, sofaEnd = p.sofa.x + p.sofa.w;
      add(['line', `M${lx + 12} ${ly}L${lx + 12} ${ly - 46}M${lx + 3} ${ly}L${lx + 21} ${ly}`], ...solid(`M${lx + 4} ${ly - 64}L${lx + 20} ${ly - 64}L${lx + 26} ${ly - 44}L${lx - 2} ${ly - 44}Z`, 'butter'));
      const stx = sofaEnd + 23, acx = stx + 16;
      if (!p.wait || stx + 14 < p.from - 2) { const x = stx * 2, y = p.sofa.y * 2 + 26; add(['line', `M${x + 14} ${y + 14}L${x + 14} ${y + 32}M${x + 6} ${y + 33}L${x + 22} ${y + 33}`], ...solid(ring(x + 14, y + 11, 14, 5), 'wood'), ...solid(`M${x + 9} ${y}L${x + 18} ${y}L${x + 17} ${y + 9}L${x + 10} ${y + 9}Z`)); }
      if (!p.wait || acx + 28 < p.from - 2) add(...at([['line', 'M10 48L8 54M46 48L48 54'], ...solid('M8 26C4 4 12 0 28 0C44 0 52 4 48 26Z', 'orange'), ...solid(rect(8, 24, 40, 24), 'orange'), ...solid('M0 48L0 22C0 12 13 12 13 22L13 48Z', 'orange'), ...solid('M43 48L43 22C43 12 56 12 56 22L56 48Z', 'orange')], acx * 2, p.sofa.y * 2 + 4));
      if ((!p.wait && W >= 360) || (p.wait && p.from >= 224)) {
        const x = (p.wait ? p.from - 62 : Math.round(W * 0.44)) * 2, y = F + 28;
        add(['line', `M${x + 8} ${y + 40}L${x + 8} ${y + 48}M${x + 88} ${y + 40}L${x + 88} ${y + 48}`], ...solid(rect(x, y + 6, 96, 36), 'wood'), ['hair', `M${x + 48} ${y + 6}L${x + 48} ${y + 42}M${x + 38} ${y + 22}L${x + 38} ${y + 28}M${x + 58} ${y + 22}L${x + 58} ${y + 28}`],
          ...solid(rect(x + 10, y - 18, 22, 24), 'blue'), ['hair', `M${x + 14} ${y + 1}L${x + 20} ${y - 8}L${x + 28} ${y + 1}`], ['line', `M${x + 72} ${y + 6}L${x + 72} ${y - 8}`], ...solid(`M${x + 64} ${y - 22}L${x + 80} ${y - 22}L${x + 85} ${y - 8}L${x + 59} ${y - 8}Z`, 'butter'), ...at(pot, x - 42, y - 30));
      }
      if (!p.wait && W >= 400) add(...at([['line', 'M8 44L8 66M48 44L48 66M8 56L48 56'], ...solid(rect(0, 0, 56, 44), 'wood'), ['yellow', rect(6, 7, 13, 13)], ['paper', rect(24, 5, 14, 18)], ['teal', rect(42, 8, 9, 11)], ['red', rect(8, 25, 13, 12)], ['paper', rect(27, 28, 22, 10)], ['hair', `${rect(6, 7, 13, 13)}${rect(24, 5, 14, 18)}${rect(42, 8, 9, 11)}${rect(8, 25, 13, 12)}${rect(27, 28, 22, 10)}M27 10L35 10M27 15L34 15M31 33L45 33`]], Math.round(W * 0.64) * 2, F + 26));
      if (W >= 428) add(...at(pot, 8, H * 2 - 104), ...at(pot, w2 - 52, H * 2 - 104));
    } else if (p.phone && p.wait === 0) add(...at(pot, 2, F + 4), ...at(pot, w2 - 48, F + 4));
    if (p.coffeeCorner) {
      const k = p.coffeeCorner, x = k.x * 2, y = k.y * 2, w = k.w * 2;
      add(...solid(rect(x, y + 18, w, 46), 'wood'), ...solid(rect(x - 4, y + 14, w + 8, 7), 'wood'), ['hair', `M${x + w / 2} ${y + 22}L${x + w / 2} ${y + 62}M${x + w / 2 - 8} ${y + 38}L${x + w / 2 - 8} ${y + 44}M${x + w / 2 + 8} ${y + 38}L${x + w / 2 + 8} ${y + 44}`],
        ...at([...solid('M0 30L0 4C0 0 4 0 8 0L26 0C31 0 32 1 32 5L32 30Z', 'red'), ['paper', rect(7, 13, 18, 14)], ['hair', `${rect(7, 13, 18, 14)}M6 7L11 7M20 7L26 7`], ...solid('M12 19L20 19L19 27L13 27Z')], x + 6, y - 16));
      if (!k.slim) add(...solid(`M${x + 54} ${y + 4}L${x + 64} ${y + 4}L${x + 63} ${y + 14}L${x + 55} ${y + 14}Z`, 'blue'), ...solid(`M${x + 70} ${y + 4}L${x + 80} ${y + 4}L${x + 79} ${y + 14}L${x + 71} ${y + 14}Z`, 'yellow'));
      if (k.fridge) { const fx = x + w + 10; add(...solid(rect(fx, y + 2, 42, 62), 'blue'), ['hair', `M${fx} ${y + 24}L${fx + 42} ${y + 24}M${fx + 34} ${y + 9}L${fx + 34} ${y + 18}M${fx + 34} ${y + 30}L${fx + 34} ${y + 44}`], ...solid(rect(fx + 8, y + 32, 10, 9), 'butter')); }
      const cool = k.slim ? [k.x + 7, k.y + 42] : !p.wait && W >= 380 ? [k.x - 22, k.y + 2] : null;
      if (cool && p.base - (cool[1] + 28) >= 0) add(...at([...solid('M4 22C2 10 4 0 8 0L20 0C24 0 26 10 24 22Z', 'blue'), ...solid(rect(2, 22, 24, 40), 'table'), ['hair', 'M8 30L20 30M11 30L11 34M17 30L17 34']], cool[0] * 2, cool[1] * 2));
    }
    // Whoever needs the person stands on a mark of yellow pen.
    if (p.rug) { const g = p.rug, x = g.x * 2, y = g.y * 2 - 4, w = g.w * 2, h = g.h * 2 + 10; add(['butter', `M${x + 4} ${y + 8}C${x + w * 0.2} ${y} ${x + w * 0.5} ${y + 7} ${x + w * 0.7} ${y + 1}C${x + w * 0.85} ${y - 2} ${x + w * 0.94} ${y + 3} ${x + w} ${y + 5}C${x + w - 6} ${y + h * 0.4} ${x + w + 4} ${y + h * 0.6} ${x + w - 5} ${y + h - 4}C${x + w * 0.75} ${y + h + 3} ${x + w * 0.5} ${y + h - 5} ${x + w * 0.3} ${y + h + 1}C${x + w * 0.16} ${y + h + 3} ${x + w * 0.07} ${y + h} ${x} ${y + h - 5}C${x + 8} ${y + h * 0.6} ${x - 4} ${y + h * 0.35} ${x + 4} ${y + 8}Z`]); }
    return out;
  }

  // What moves by itself: the leaves, the sky, the steam and the clock.
  function life(W, H, p, dark) {
    const out = [], F = p.floor * 2, leaves = (kind, x, y) => out.push({ m: x % 3 ? 'sway' : 'sway late', o: [x + 24, y + 56], p: at(plant(kind), x, y) });
    if (!p.phone && p.sofa) {
      if ((!p.wait && W >= 360) || (p.wait && p.from >= 224)) leaves('low', (p.wait ? p.from - 62 : Math.round(W * 0.44)) * 2 - 42, F - 2);
      if (W >= 428) { leaves('low', 8, H * 2 - 104); leaves('tall', W * 2 - 52, H * 2 - 104); }
    } else if (p.phone && p.wait === 0) { leaves('low', 2, F + 4); leaves('tall', W * 2 - 48, F + 4); }
    if (p.windowBox) {
      const b = p.windowBox, x = b.x * 2, y = b.y * 2, w = b.w * 2, h = b.h * 2;
      if (dark) out.push({ p: [['yellow', `M${x + w - 34} ${y + 14}C${x + w - 50} ${y + 18} ${x + w - 48} ${y + 42} ${x + w - 28} ${y + 40}C${x + w - 40} ${y + 34} ${x + w - 42} ${y + 22} ${x + w - 34} ${y + 14}Z`], ['hair', `M${x + w - 34} ${y + 14}C${x + w - 50} ${y + 18} ${x + w - 48} ${y + 42} ${x + w - 28} ${y + 40}C${x + w - 40} ${y + 34} ${x + w - 42} ${y + 22} ${x + w - 34} ${y + 14}Z`]] }, ...[0, 1].map((i) => ({ m: i ? 'spark late' : 'spark', p: [['hair', Array.from({ length: Math.floor(w / 46) }, (_, n) => { const a = x + 16 + n * 42 + i * 18, q = y + 12 + ((n * 17 + i * 23) % Math.max(12, h - 44)); return a < x + w - 60 ? `M${a - 3} ${q}L${a + 3} ${q}M${a} ${q - 3}L${a} ${q + 3}` : ''; }).join('') || `M${x + 10} ${y + 10}L${x + 14} ${y + 10}`]] })));
      else {
        const sun = [x + w - 34, y + 25], cloud = (cx, cy, s) => { const d = put('M6 20C0 20 0 11 8 11C8 3 20 1 24 8C30 2 42 6 40 13C47 13 47 20 41 20Z', cx, cy, s); return [['paper', d], ['hair', d]]; };
        out.push({ p: [['yellow', ring(...sun, 11)], ['hair', `${ring(...sun, 11)}M${sun[0]} ${sun[1] - 16}L${sun[0]} ${sun[1] - 20}M${sun[0] + 16} ${sun[1]}L${sun[0] + 20} ${sun[1]}M${sun[0] - 16} ${sun[1]}L${sun[0] - 20} ${sun[1]}M${sun[0] + 11} ${sun[1] - 11}L${sun[0] + 14} ${sun[1] - 14}M${sun[0] - 11} ${sun[1] - 11}L${sun[0] - 14} ${sun[1] - 14}`]] });
        out.push({ m: 'drift', p: cloud(x + 24, y + 10, 1) });
        if (w > 150) out.push({ m: 'drift late', p: cloud(x + w * 0.45, y + 18, 0.8) });
      }
      const hill = `M${x + 1} ${y + h - 14}C${x + w * 0.2} ${y + h - 34} ${x + w * 0.35} ${y + h - 26} ${x + w * 0.5} ${y + h - 14}C${x + w * 0.66} ${y + h - 30} ${x + w * 0.85} ${y + h - 28} ${x + w - 1} ${y + h - 12}`;
      out.push({ p: [['leaf', `${hill}L${x + w - 1} ${y + h - 1}L${x + 1} ${y + h - 1}Z`], ['hair', hill], ['line', `M${x + w / 2} ${y}L${x + w / 2} ${y + h}`]] });
    }
    if (p.coffeeCorner) { const x = p.coffeeCorner.x * 2 + 18, y = p.coffeeCorner.y * 2 - 22; out.push({ m: 'rise', p: [['hair', `M${x} ${y}C${x - 5} ${y - 6} ${x + 5} ${y - 9} ${x} ${y - 16}`]] }, { m: 'rise late', p: [['hair', `M${x + 9} ${y}C${x + 4} ${y - 6} ${x + 14} ${y - 9} ${x + 9} ${y - 16}`]] }); }
    return out;
  }
  function clock(ctx, k, c) { // it tells the real time
    const d = new Date(), x = k.x * 2 + 20, y = k.y * 2 + 20;
    ctx.strokeStyle = c.ink; ctx.lineCap = 'round';
    for (const [a, l, w] of [[(d.getHours() % 12 + d.getMinutes() / 60) / 12, 8, 2.4], [d.getMinutes() / 60, 13, 1.7]]) {
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a * 6.283) * l, y - Math.cos(a * 6.283) * l); ctx.stroke();
    }
  }

  // In front of whoever sits there: 80 units wide, as the character.
  const CHIEF = (busy) => [{ p: [...solid(rect(-20, 66, 120, 28), 'wood'), ['hair', `${rect(-10, 72, 30, 16)}${rect(60, 72, 30, 16)}M1 80L9 80M71 80L79 80`], ...solid(rect(-24, 58, 128, 9), 'wood'), ['line', 'M-10 58L-10 42'], ...solid('M-18 42L-14 30L-5 30L-1 42Z', 'butter'),
    ...(busy ? [...solid(rect(76, 54, 22, 4)), ...solid(rect(74, 49, 22, 4)), ...solid(rect(77, 44, 22, 4))] : solid('M78 46L90 46L88 58L80 58Z', 'blue'))] }, ...(busy ? [{ m: 'tap', p: solid('M44 56L56 56L56 51L52 51L52 44L48 44L48 51L44 51Z', 'red') }] : [])];
  const CHAIR = [{ p: solid('M10 66L8 26C8 12 72 12 72 26L70 66Z', 'red') }];
  const DESK = [{ p: [...solid(rect(9, 66, 62, 14), 'wood'), ...solid(rect(2, 60, 76, 7), 'wood'), ...solid('M26 60L28 44L52 44L54 60Z', 'wash'), ['mark', 'M36 52L44 52'], ...solid('M62 52L70 52L69 60L63 60Z', 'red')] }];

  let backs = null, backKey = '', moving = null;
  function paint(v, W, H, S, p, f, dark, picked) {
    const ctx = v.getContext('2d'), c = Ink.colors(dark), scale = Math.min(3, window.devicePixelRatio || 1), w = Math.round(W * S * scale), h = Math.round(H * S * scale), key = `${p.planKey}|${W}|${H}|${w}|${dark}`;
    if (!w || !h) return;
    if (v.width !== w || v.height !== h) { v.width = w; v.height = h; }
    v.dataset.ink = '1';
    const units = w / (W * 2);
    if (key !== backKey) { // the still part is drawn once, in its three turns
      backKey = key;
      const d = Ink.make([{ p: furniture(W, H, p, c) }], 31);
      moving = Ink.make(life(W, H, p, dark), 53);
      backs ||= [0, 1, 2].map(() => document.createElement('canvas'));
      backs.forEach((b, i) => {
        b.width = w; b.height = h;
        const g = b.getContext('2d');
        g.fillStyle = c.paper; g.fillRect(0, 0, w, h);
        g.setTransform(units, 0, 0, units, 0, 0);
        Ink.paint(g, d, { colors: c, tick: i * 3, still: true });
      });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backs[Math.floor(f / 3) % 3], 0, 0);
    ctx.setTransform(units, 0, 0, units, 0, 0);
    Ink.paint(ctx, moving, { colors: c, tick: f });
    if (p.wallClock) clock(ctx, p.wallClock, c);
    const piece = (name, build, x, y, tick) => { ctx.save(); ctx.translate(x * 2, y * 2); Ink.paint(ctx, ready(name, build), { colors: c, tick }); ctx.restore(); };
    const chief = (busy, x, y, tick) => piece(`chief ${busy}`, () => CHIEF(busy), x, y, tick);
    if (p.chief && !p.out.some((s) => s.chief)) { piece('chair', () => CHAIR, p.chief.x, p.chief.y, 0); chief(false, p.chief.x, p.chief.y, 0); }
    for (const s of [...p.out].sort((a, b) => a.z - b.z || a.y - b.y)) {
      const busy = s.c.state === 'working', g = f + s.c.seed, hello = picked === s.c.id;
      if (s.chief) piece('chair', () => CHAIR, s.x, s.y, g);
      ctx.save(); ctx.translate(s.x * 2, s.y * 2 - (s.chief ? 6 : 0)); ctx.scale(2 * s.z, 2 * s.z);
      Characters.paint(ctx, s.c.look, s.chief ? 'working' : s.c.state, s.chief && !busy ? Math.floor(g / 6) * 4 : g, hello);
      ctx.restore();
      if (s.chief) chief(busy, s.x, s.y, g);
      if (s.desk) piece('desk', () => DESK, s.x, s.y, g);
    }
  }
  return { paint, room, solid, at, ART, STAND };
})();
