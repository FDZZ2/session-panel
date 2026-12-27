'use strict';
// The part of a browser canvas that the pen of the paper style (public/ink.js) uses, for drawing without a browser:
// filled paths, and lines with round ends. `canvas` is where it paints: { w, h, blend(x, y, r, g, b, alpha) }.
const SUB = 4; // each row of dots is looked at in four heights

class Path2D { constructor(d = '') { this.d = d; } }

// A path (only M, L, C, Q and Z, with absolute numbers) as lists of points, already in their place on the canvas
function flat(d, [a, b, c, e, x0, y0]) {
  const out = [], put = (x, y) => [a * x + c * y + x0, b * x + e * y + y0];
  let p = null, at = [0, 0];
  for (const [, k, rest] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const v = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (k === 'Z') { if (p) { p.push(p[0]); at = p[0]; } continue; }
    if (k === 'M') { at = put(v[0], v[1]); p = [at]; out.push(p); }
    const m = { M: 2, L: 2, Q: 4, C: 6 }[k];
    for (let i = k === 'M' ? 2 : 0; i + m <= v.length; i += m) {
      const q = [at]; for (let j = 0; j < m; j += 2) q.push(put(v[i + j], v[i + j + 1]));
      const n = m === 2 ? 1 : Math.max(2, Math.min(16, Math.ceil(q.slice(1).reduce((s, o, j) => s + Math.hypot(o[0] - q[j][0], o[1] - q[j][1]), 0) / 3)));
      for (let j = 1; j < n; j++) {
        const t = j / n, u = 1 - t, w = m === 6 ? [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] : [u * u, 2 * u * t, t * t];
        p.push([0, 1].map((o) => w.reduce((s, z, h) => s + z * q[h][o], 0)));
      }
      p.push(at = q[q.length - 1]);
    }
  }
  return out;
}
// A thick line as many small shapes, all of them turning the same way, so that together they are one
function thick(lines, r) {
  const out = [], n = Math.max(6, Math.min(16, Math.ceil(r * 4)));
  for (const p of lines) p.forEach(([x, y], i) => {
    out.push(Array.from({ length: n + 1 }, (_, j) => [x + r * Math.cos((j / n) * 2 * Math.PI), y + r * Math.sin((j / n) * 2 * Math.PI)]));
    if (!i) return;
    const [ax, ay] = p[i - 1], l = Math.hypot(x - ax, y - ay);
    if (!l) return;
    const nx = ((y - ay) / l) * r, ny = (-(x - ax) / l) * r;
    out.push([[ax + nx, ay + ny], [x + nx, y + ny], [x - nx, y - ny], [ax - nx, ay - ny], [ax + nx, ay + ny]]);
  });
  return out;
}

class Pen {
  constructor(canvas) { Object.assign(this, { to: canvas, fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, globalAlpha: 1, m: [1, 0, 0, 1, 0, 0], saved: [], canvas: { dataset: {}, classList: { contains: () => false } } }); }
  save() { this.saved.push([this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.m]); }
  restore() { if (this.saved.length) [this.fillStyle, this.strokeStyle, this.lineWidth, this.globalAlpha, this.m] = this.saved.pop(); }
  turn(a, b, c, d, e, f) { const [A, B, C, D, E, F] = this.m; this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; }
  translate(x, y) { this.turn(1, 0, 0, 1, x, y); }
  scale(x, y) { this.turn(x, 0, 0, y, 0, 0); }
  rotate(t) { this.turn(Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0); }
  fill(path) { this.shapes(flat(path.d, this.m), this.fillStyle); }
  stroke(path) { const [a, b, c, d] = this.m; this.shapes(thick(flat(path.d, this.m), (this.lineWidth * Math.sqrt(Math.abs(a * d - b * c))) / 2), this.strokeStyle); }
  shapes(list, color) {
    const { w, h } = this.to, H = h * SUB, rows = new Map(), [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (const p of list) for (let i = 1; i <= p.length; i++) {
      const [x1, y1] = p[i - 1], [x2, y2] = p[i % p.length]; // a shape that is filled is always closed
      if (y1 === y2) continue;
      const way = y1 < y2 ? 1 : -1, from = Math.max(0, Math.ceil(Math.min(y1, y2) * SUB - 0.5)), end = Math.min(H, Math.ceil(Math.max(y1, y2) * SUB - 0.5));
      for (let s = from; s < end; s++) { if (!rows.has(s)) rows.set(s, []); rows.get(s).push([x1 + (((s + 0.5) / SUB - y1) / (y2 - y1)) * (x2 - x1), way]); }
    }
    const cover = new Map();
    for (const [s, cuts] of rows) {
      const y = Math.floor(s / SUB); let turns = 0, start = 0;
      if (!cover.has(y)) cover.set(y, new Float64Array(w));
      const line = cover.get(y);
      cuts.sort((m, n) => m[0] - n[0]);
      for (const [x, way] of cuts) {
        if (!turns) start = x;
        turns += way;
        if (turns) continue;
        const a = Math.max(0, start), z = Math.min(w, x);
        for (let i = Math.floor(a); i < z; i++) line[i] += (Math.min(z, i + 1) - Math.max(a, i)) / SUB;
      }
    }
    for (const [y, line] of cover) for (let x = 0; x < w; x++) if (line[x] > 0.002) this.to.blend(x, y, r, g, b, Math.min(1, line[x]) * this.globalAlpha);
  }
}
module.exports = { Pen, Path2D };
