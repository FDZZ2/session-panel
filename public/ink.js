'use strict';
// The pen of the paper style. Every line is drawn three times with a slightly shaky hand, and the three take turns.
// A drawing is a list of groups: { m: movement, o: [x, y] it turns around, p: [[kind, path, color]] }.
const Ink = (() => {
  const PAPER = { paper: '#ffffff', ink: '#2b2a28', soft: '#8b8780', pencil: '#2b5fa6', wash: '#dbe7f6', butter: '#fbe7ae', table: '#f4f2ee', suit: '#3d5273', tie: '#e0705c', lens: '#eef5fd', board: '#d9b48c', mouth: '#c9584a', beak: '#f2c14e', pin: '#f2c14e',
    yellow: '#f9dc83', red: '#f2a196', green: '#9fd5ae', blue: '#a9c8f5', teal: '#a5dcd3', violet: '#cfc4f7', orange: '#f8c99a', wood: '#ecd3b4', leaf: '#b9dcb4' };
  const DARK = { ...PAPER, paper: '#1f1e1d', ink: '#d9d6cf', soft: '#8d8981', pencil: '#93b8ec', wash: '#2b3a4f', butter: '#5a4c25', table: '#2a2927',
    yellow: '#6b5a26', red: '#6e3d36', green: '#33553d', blue: '#31496d', teal: '#2b514b', violet: '#453d68', orange: '#6b4a2b', wood: '#4d3d2b', leaf: '#38553a' };
  const EDGE = '#fdfbf6';
  // Lines: [color, width, alpha]
  const LINES = { ln: ['ink', 3.2], thin: ['ink', 2.2], bold: ['ink', 4.4], pencil: ['pencil', 3.2], fine: ['pencil', 2.2, 0.55], halo: [null, 7.5], line: ['ink', 1.9], hair: ['ink', 1.2], grey: ['soft', 1.3], mark: ['pencil', 1.9], hatch: ['pencil', 1.2] };
  const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

  function smooth(p) {
    let o = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
    for (let i = 1; i < p.length - 1; i++) { const [x, y] = p[i], [a, b] = p[i + 1]; o += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + a) / 2).toFixed(1)} ${((y + b) / 2).toFixed(1)}`; }
    const u = p[p.length - 1];
    return `${o}L${u[0].toFixed(1)} ${u[1].toFixed(1)}`;
  }
  // The points of one curve, each one with the length up to there.
  function points(d) {
    const out = [];
    let x = 0, y = 0, x0 = 0, y0 = 0, l = 0;
    const to = (a, b) => { if (out.length) l += Math.hypot(a - x, b - y); x = a; y = b; out.push([a, b, l]); };
    for (const [, k, rest] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
      const v = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
      if (k === 'M') { to(v[0], v[1]); [x0, y0] = v; v.splice(0, 2); }
      if (k === 'Z') to(x0, y0);
      else if (k === 'L' || k === 'M') for (let i = 0; i < v.length; i += 2) to(v[i], v[i + 1]);
      else for (let i = 0, m = k === 'C' ? 6 : 4; i < v.length; i += m) {
        const p = [x, y, ...v.slice(i, i + m)];
        for (let j = 1; j <= 10; j++) {
          const t = j / 10, u = 1 - t, w = m === 6 ? [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] : [u * u, 2 * u * t, t * t];
          to(w.reduce((a, q, n) => a + q * p[n * 2], 0), w.reduce((a, q, n) => a + q * p[n * 2 + 1], 0));
        }
      }
    }
    return out;
  }
  // The same line, drawn by hand. Straight ones go a little past the corner, as in a sketch.
  function hand(d, seed, force = 0.8) {
    const r = dice(seed), f1 = r() * 6.3, f2 = r() * 6.3, f3 = r() * 6.3;
    const shake = (s) => force * (Math.sin(s / 17 + f1) * 0.7 + Math.sin(s / 7.3 + f2) * 0.4 + Math.sin(s / 41 + f3) * 0.8);
    return d.split(/(?=M)/).filter(Boolean).map((sub, n) => {
      if (!/[CQ]/.test(sub)) {
        const v = sub.replace(/[MLZ]/g, ' ').trim().split(/[\s,]+/).map(Number), p = [];
        for (let i = 0; i < v.length; i += 2) p.push([v[i], v[i + 1]]);
        if (sub.includes('Z')) p.push(p[0]);
        return p.slice(1).map((b, i) => {
          const a = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, k = Math.min(1.6, L / 14), pts = [], N = Math.max(2, Math.round(L / 9));
          for (let j = 0; j <= N; j++) { const s = -k + (L + 2 * k) * j / N, w = shake(s + i * 53 + n * 91) * Math.min(1, L / 40); pts.push([a[0] + ux * s - uy * w, a[1] + uy * s + ux * w]); }
          return smooth(pts);
        }).join('');
      }
      const c = points(sub), L = c[c.length - 1][2], N = Math.max(4, Math.round(L / 5)), pts = [];
      for (let j = 0, k = 1; j <= N; j++) {
        const s = L * j / N, w = Math.min(1, L / 40);
        while (k < c.length - 1 && c[k][2] < s) k++;
        const [a, b] = [c[k - 1], c[k]], u = (s - a[2]) / (b[2] - a[2] || 1);
        pts.push([a[0] + (b[0] - a[0]) * u + shake(s + n * 91) * w * 0.8, a[1] + (b[1] - a[1]) * u + shake(s + 200 + n * 91) * w * 0.8]);
      }
      return smooth(pts);
    }).join('');
  }

  // Moves a path (only M, L, C, Q and Z, with absolute numbers); s can turn it around or change its size.
  const put = (d, x, y, sx = 1, sy = Math.abs(sx)) => { let i = 0; return d.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 ? Number(n) * sy + y : Number(n) * sx + x).toFixed(1)); };
  const ring = (x, y, r, ry = r) => { const k = r * 0.552, j = ry * 0.552; return `M${x} ${y - ry}C${x + k} ${y - ry} ${x + r} ${y - j} ${x + r} ${y}C${x + r} ${y + j} ${x + k} ${y + ry} ${x} ${y + ry}C${x - k} ${y + ry} ${x - r} ${y + j} ${x - r} ${y}C${x - r} ${y - j} ${x - k} ${y - ry} ${x} ${y - ry}Z`; };
  const rect = (x, y, w, h) => `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;

  // Prepares a drawing once; then it is only painted.
  function make(groups, seed = 7) {
    let k = seed;
    return groups.filter(Boolean).map((g) => {
      const turns = [[], [], []], edge = [];
      for (const [kind, d, color] of g.p.filter(Boolean)) {
        const line = LINES[kind];
        k++;
        if (!line) { const f = { path: new Path2D(d), fill: kind, color, off: kind === 'main' }; for (const t of turns) t.push(f); continue; }
        turns.forEach((t, i) => t.push({ path: new Path2D(hand(d, k * 131 + i * 977)), line, color }));
        if (line[1] > 3) edge.push(d);
      }
      return { m: g.m, o: g.o || [0, 0], turns, edge: new Path2D(edge.join('')) };
    });
  }
  // Where a movement is at this moment. The hand draws few frames, so it goes in steps.
  function move(ctx, m, [x, y], t) {
    const [kind, late] = m.split(' '), f = t + (late ? 5 : 0), wave = (n) => Math.sin((f / n) * Math.PI * 2);
    if (kind === 'breathe') { ctx.translate(0, y); ctx.scale(1, 1 + 0.013 * wave(14)); ctx.translate(0, -y); }
    else if (kind === 'wave') { ctx.translate(x, y); ctx.rotate(0.17 * wave(9)); ctx.translate(-x, -y); }
    else if (kind === 'sway') { ctx.translate(x, y); ctx.rotate(0.03 * wave(46)); ctx.translate(-x, -y); }
    else if (kind === 'tap') ctx.translate(0, f % 4 < 2 ? 0 : 3);
    else if (kind === 'hop') ctx.translate(0, [0, -3, -5, -3, 0, 0, 0, 0, 0, 0][f % 10]);
    else if (kind === 'lift') ctx.translate(0, -5 + 5 * wave(12));
    else if (kind === 'spark') ctx.globalAlpha *= f % 6 < 4 ? 1 : 0.15;
    else if (kind === 'drift') ctx.translate(14 * wave(420), 0);
    else if (kind === 'rise') { const p = (f % 26) / 26; ctx.translate(0, 7 - 15 * p); ctx.globalAlpha *= Math.sin(Math.PI * p); }
  }
  // tick: goes up by one in every frame. still: nothing moves.
  function paint(ctx, drawing, { colors = PAPER, tick = 0, edge = false, still = false } = {}) {
    const turn = Math.floor(tick / 3) % 3;
    ctx.lineCap = ctx.lineJoin = 'round';
    const each = (f) => { for (const g of drawing) { ctx.save(); if (g.m && !still) move(ctx, g.m, g.o, tick); f(g); ctx.restore(); } };
    if (edge) { // a light border under everything, for dark backgrounds
      ctx.fillStyle = ctx.strokeStyle = EDGE; ctx.lineWidth = 11;
      each((g) => { ctx.fill(g.edge); ctx.stroke(g.edge); });
    }
    each((g) => {
      for (const o of g.turns[turn]) {
        if (o.fill) {
          ctx.fillStyle = o.color || colors[o.fill];
          if (o.off) { ctx.save(); ctx.translate(4, 3); ctx.fill(o.path); ctx.restore(); } else ctx.fill(o.path);
        } else {
          const [color, width, alpha] = o.line;
          ctx.strokeStyle = o.color || colors[color]; ctx.lineWidth = width;
          if (alpha) { ctx.save(); ctx.globalAlpha *= alpha; ctx.stroke(o.path); ctx.restore(); } else ctx.stroke(o.path);
        }
      }
    });
  }
  // Gives a canvas the pixels of its size on the screen, and units to draw in. False when it cannot be seen.
  function fit(ctx, width, height, units) {
    const v = ctx.canvas, scale = Math.min(3, window.devicePixelRatio || 1), w = Math.round(width * scale), h = Math.round(height * scale);
    if (!w || !h) return false;
    if (v.width !== w || v.height !== h) { v.width = w; v.height = h; }
    v.dataset.ink = '1';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(w / units, 0, 0, w / units, 0, 0);
    return true;
  }
  const dusk = window.matchMedia('(prefers-color-scheme: dark)'), night = () => dusk.matches;
  const colors = (dark) => (dark ? DARK : PAPER);
  const mix = (hex, part, other = '#ffffff') => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * part + parseInt(other.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, '0')).join('')}`;
  return { hand, put, ring, rect, make, paint, fit, colors, night, mix, dice };
})();
