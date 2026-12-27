'use strict';
// Turns a piece made of pixels (a hat or a tool, also the ones designed for a project) into a drawing: washes with round edges and one pen line around.
const Trace = (() => {
  const N = 40, cache = new Map();
  function layer() {
    const m = new Map(), put = (c, x, y) => { m.set(Math.round(y) * N + Math.round(x), c); };
    const rect = (c, x, y, w = 1, h = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(c, x + i, y + j); };
    return { m, put, rect, row: (c, y, a, b) => rect(c, Math.min(a, b), y, Math.abs(b - a) + 1, 1) };
  }
  // The edge of a group of pixels, as closed loops of corners
  function loops(has) {
    const next = new Map(), add = (a, b) => { const k = a.join(); if (!next.has(k)) next.set(k, []); next.get(k).push(b); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!has(x, y)) continue;
      if (!has(x, y - 1)) add([x, y], [x + 1, y]);
      if (!has(x + 1, y)) add([x + 1, y], [x + 1, y + 1]);
      if (!has(x, y + 1)) add([x + 1, y + 1], [x, y + 1]);
      if (!has(x - 1, y)) add([x, y + 1], [x, y]);
    }
    const out = [];
    while (next.size) {
      const [k, list] = next.entries().next().value, start = k.split(',').map(Number), loop = [start];
      let p = list.pop(), from = k;
      if (!list.length) next.delete(from);
      while (p.join() !== start.join()) {
        loop.push(p); from = p.join();
        const l = next.get(from), a = loop[loop.length - 2];
        // at a corner shared by two pixels, turn right, so they stay apart
        const i = l.length > 1 ? l.findIndex((q) => (p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0]) > 0) : 0;
        p = l.splice(Math.max(0, i), 1)[0];
        if (!l.length) next.delete(from);
      }
      out.push(loop);
    }
    return out;
  }
  // Short steps become curves; long sides stay straight
  function path(loop, s, dx, dy) {
    const n = loop.length, c = loop.filter((p, i) => { const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
    const pts = [];
    c.forEach((p, i) => {
      const q = c[(i + 1) % c.length], L = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
      if (L <= 2) pts.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
      else { const t = 0.8 / L; pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [q[0] - (q[0] - p[0]) * t, q[1] - (q[1] - p[1]) * t]); }
    });
    const f = ([x, y]) => `${(x * s + dx).toFixed(1)} ${(y * s + dy).toFixed(1)}`, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = `M${f(mid(pts[pts.length - 1], pts[0]))}`;
    pts.forEach((p, i) => { d += `Q${f(p)} ${f(mid(p, pts[(i + 1) % pts.length]))}`; });
    return `${d}Z`;
  }
  // paint(layer): draws the pixels. Returns the parts for Ink.draw.
  function piece(key, paint, s, dx, dy) {
    const id = `${key}|${s}|${dx}|${dy}`;
    if (cache.has(id)) return cache.get(id);
    const l = layer();
    paint(l);
    const parts = [], colors = [...new Set(l.m.values())], at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? undefined : l.m.get(y * N + x));
    const whole = loops((x, y) => at(x, y) !== undefined).map((p) => path(p, s, dx, dy));
    // the most used colour goes under everything, so no hole shows between two washes
    const count = (c) => [...l.m.values()].filter((v) => v === c).length;
    colors.sort((a, b) => count(b) - count(a));
    if (!colors.length) return [];
    parts.push(['piece', whole.join(''), colors[0]]);
    for (const c of colors.slice(1)) parts.push(['piece', loops((x, y) => at(x, y) === c).map((p) => path(p, s, dx, dy)).join(''), c]);
    parts.push(['ln', whole.join('')]);
    if (cache.size > 400) cache.clear();
    cache.set(id, parts);
    return parts;
  }
  // From where to where a piece goes, in the rows between a and b, or in its first two rows if it is lower: [left, right, top]
  function span(key, paints, a, b) {
    const id = `${key}|span|${a}|${b}`;
    if (cache.has(id)) return cache.get(id);
    const l = layer();
    for (const paint of paints) paint(l);
    const all = [...l.m.keys()].map((k) => [k % N, Math.floor(k / N)]);
    if (!all.length) return null;
    const top = Math.min(...all.map(([, y]) => y)), from = Math.max(a, top), xs = all.filter(([, y]) => y >= from && y <= Math.max(b, from + 1)).map(([x]) => x), out = [Math.min(...xs), Math.max(...xs) + 1, top];
    cache.set(id, out);
    return out;
  }
  return { piece, span };
})();
