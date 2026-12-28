'use strict';
// The drawings, checked without a browser: a tiny canvas that notes each pixel.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const vm = require('vm');
const looks = require('../src/looks.js'), Designs = require('../src/designs.js'), Draw = require('../src/draw.js'), { Pen, Path2D } = require('../src/pen.js');

const PUBLIC = path.join(__dirname, '..', 'public'), read = (f) => fs.readFileSync(path.join(PUBLIC, f), 'utf8');
const page = vm.createContext({}); page.window = page;
for (const f of ['gear', 'echo', 'quill', 'dew', 'characters', 'rooms', 'office']) vm.runInContext(read(`${f}.js`), page);
const [Characters, Gear, Rooms] = ['Characters', 'Gear', 'Rooms'].map((n) => vm.runInContext(n, page));

function canvas() {
  const px = new Map();
  return { px, fillStyle: '', clearRect() { px.clear(); }, save() {}, restore() {}, fillRect(x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px.set(`${x + i},${y + j}`, this.fillStyle); } };
}
const draw = (look, state, frame, gesture) => { const c = canvas(); Characters.paint(c, look, state, frame, gesture); return c.px; };
const text = (px) => JSON.stringify([...px].sort());
const STATES = ['working', 'waiting', 'done', 'idle'], AIS = ['echo', 'quill', 'dew', 'robot'];
const all = [];
for (const c of AIS) {
  all.push(looks.base(c), looks.boss(c));
  for (let i = 0; i < 24; i++) all.push({ character: c, kind: 'project', color: looks.COLORS[i % 12], hat: looks.HATS[i % 8], tool: looks.TOOLS[(i * 3) % 8], room: looks.ROOMS[i % 9] });
}

test('the server and the page know the same names', () => {
  assert.deepEqual(Object.keys(Gear.COLORS).sort(), [...looks.COLORS].sort());
  assert.deepEqual([...Gear.HATS], looks.HATS);
  assert.deepEqual([...Gear.TOOLS], looks.TOOLS);
});

test('every character fits in its box, in every state', () => {
  let where = '', n = 0;
  const c = { fillStyle: '', clearRect() {}, save() {}, restore() {}, fillRect(x, y, w, h) {
    n++;
    if (!(Number.isInteger(x + y + w + h) && x >= 0 && y >= 0 && x + w <= 40 && y + h <= 40)) assert.fail(`${where}: ${x},${y} ${w}x${h}`);
  } };
  for (const look of all) for (const state of STATES) for (const gesture of [false, true]) for (let f = 0; f < 64; f++) {
    where = `${Characters.key(look)} ${state} ${f}`; n = 0;
    Characters.paint(c, look, state, f, gesture);
    assert.ok(n > 20, 'it is not empty');
  }
});

test('every color, hat and tool can be told apart', () => {
  const one = (o) => ({ character: 'quill', kind: 'project', color: 'blue', hat: 'cap', tool: 'laptop', room: 'web', ...o });
  for (const c of AIS) for (const [key, options] of [['color', looks.COLORS], ['hat', looks.HATS], ['tool', looks.TOOLS]])
    assert.equal(new Set(options.map((v) => text(draw(one({ character: c, [key]: v }), 'working', 2)))).size, options.length, `${c} ${key}`);
});

test('the BOSS never looks like anybody else', () => {
  for (const c of AIS) for (const s of STATES) {
    const boss = text(draw(looks.boss(c), s, 2));
    for (const l of all.filter((x) => x.character === c && x.kind !== 'boss')) assert.notEqual(text(draw(l, s, 2)), boss);
  }
});

test('they move, and unknown looks do not break the page', () => {
  for (const look of all) assert.ok(new Set([0, 2, 4, 6, 9, 12, 17, 23].map((f) => text(draw(look, 'working', f)))).size >= 3);
  for (const look of [null, {}, { character: 'x' }, { character: 'echo', kind: 'project', color: '?', hat: 7 }]) draw(look, 'working', 1);
  draw(looks.base('dew'), 'nothing', 1);
});

test('everybody has a place at the office, and nobody is on top of another', () => {
  const Office = vm.runInContext('Office', page), rooms = looks.ROOMS;
  const chat = (state, i, boss) => ({ id: `${state}${i}`, seed: i, state, boss, look: boss ? looks.boss('quill') : { character: 'quill', kind: 'project', color: 'blue', hat: 'cap', tool: 'laptop', room: rooms[i % rooms.length] } });
  const many = (state, n) => Array.from({ length: n }, (_, i) => chat(state, i));
  for (const [W, H, foot] of [[188, 320, 85], [188, 372, 85], [487, 351, 74], [510, 350, 74], [640, 400, 60]])
    for (const working of [0, 1, 6, 12]) for (const waiting of [0, 1, 2, 5]) for (const free of [0, 3]) {
      const chats = [chat('done', 99, true), ...many('working', working), ...many('waiting', waiting), ...many('idle', free)];
      const { out, rooms: offices } = Office.plan(chats, W, H, foot), where = `${W}x${H} ${working} working, ${waiting} waiting, ${free} free`;
      const box = (o) => [o.x + 10 * o.z, o.y + 14 * o.z, o.x + 30 * o.z, o.y + 33 * o.z];
      out.forEach((a, i) => { const p = box(a); assert.ok(p[0] >= 0 && p[2] <= W && p[3] <= H, where); for (const b of out.slice(i + 1)) { const q = box(b); assert.ok(p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1], `${where}: ${a.c.id} and ${b.c.id}`); } });
      assert.equal(out.filter((o) => o.c.state === 'waiting').length, Math.min(3, waiting), where);
      assert.equal(out.filter((o) => o.room).length, Math.min(offices.length, working), where);
      assert.equal(out.filter((o) => o.chief && o.c.boss && !o.room).length, 1, `${where}: the BOSS sits at its own desk`);
      if (working > offices.length && W > 260) assert.ok(out.some((o) => o.desk), `${where}: the ones without a room work at a desk`);
      assert.ok(out.every((o) => !o.desk || o.c.state === 'working'), where);
    }
});

test('every room is drawn', () => {
  for (const room of [...looks.ROOMS, 'clock', 'plain', 'space']) {
    const c = canvas(); Rooms.paint(c, room, 0, { width: Rooms.W, height: Rooms.H, mode: 'panel', dark: false });
    assert.ok(c.px.size > 100, room);
  }
});

// The paper style, with a pen that only checks its numbers.
function sheet() {
  const seen = [], ctx = { canvas: { dataset: {}, classList: { contains: () => false }, clientWidth: 126, clientHeight: 200, width: 0, height: 0, getContext: () => ctx } };
  for (const k of ['save', 'restore', 'translate', 'scale', 'rotate', 'setTransform', 'clearRect', 'fillRect', 'drawImage', 'beginPath', 'moveTo', 'lineTo'])
    ctx[k] = (...a) => { for (const x of a) assert.ok(typeof x !== 'number' || Number.isFinite(x), k); };
  ctx.fill = (p) => { assert.match(ctx.fillStyle, /^#[0-9a-f]{6}$/i); seen.push(`${ctx.fillStyle}${p.d}`); };
  ctx.stroke = (p) => { assert.match(ctx.strokeStyle, /^#[0-9a-f]{6}$/i); if (p) seen.push(`${ctx.strokeStyle}${p.d}`); };
  return { ctx, seen };
}
const night = { matches: false, addEventListener() {} };
const pen = vm.createContext({ devicePixelRatio: 2, matchMedia: () => night, Path2D: class { constructor(d) { assert.ok(!/NaN|undefined|Infinity/.test(d), d.slice(0, 80)); this.d = d; } }, Skin: { paper: () => true }, document: { createElement: () => sheet().ctx.canvas } }); pen.window = pen;
for (const f of ['ink', 'trace', 'cast', 'gear', 'echo', 'quill', 'dew', 'characters', 'rooms', 'office', 'paper-office', 'paper-game']) vm.runInContext(read(`${f}.js`), pen);
const inked = (look, state, frame, gesture) => { const s = sheet(); vm.runInContext('Characters', pen).paint(s.ctx, look, state, frame, gesture); return s.seen.join(); };

test('paper: every character is drawn in every state, and the BOSS and each design can be told apart', () => {
  for (const look of all) for (const state of STATES) assert.ok(inked(look, state, 3, false).length > 1000);
  for (const c of AIS) {
    for (const s of STATES) assert.notEqual(inked(looks.boss(c), s, 2), inked(looks.base(c), s, 2));
    const one = (o) => inked({ character: c, kind: 'project', color: 'blue', hat: 'cap', tool: 'laptop', room: 'web', ...o }, 'working', 2);
    for (const [key, options] of [['color', looks.COLORS], ['hat', looks.HATS], ['tool', looks.TOOLS]]) assert.equal(new Set(options.map((v) => one({ [key]: v }))).size, options.length, `${c} ${key}`);
    const own = Designs.check(design()); // a design made of pixels becomes a drawing, and it still moves
    assert.ok(one(own).includes('#c03030') || inked({ character: c, kind: 'project', ...own }, 'working', 10).includes('#c03030'), c);
  }
  for (const look of [null, {}, { character: 'x' }]) inked(look, 'nothing', 1);
});
test('paper: headphones go around the head of Dew in every state', () => {
  const wide = (hat, state) => { const s = sheet(); vm.runInContext('Characters', pen).paint(s.ctx, { character: 'dew', kind: 'project', color: 'blue', tool: 'book', hat }, state, 2); return s.seen; };
  for (const state of STATES) {
    const without = new Set(wide(null, state)), cups = wide('headphones', state).filter((d) => !without.has(d) && d.startsWith('#4a5468')).map((d) => d.slice(7).match(/-?\d+\.\d/g).map(Number)).map((n) => n.filter((_, i) => i % 2 === 0));
    assert.equal(cups.length, 2, state);
    assert.ok(Math.max(...cups[0]) > 48 && Math.max(...cups[0]) < 80 && Math.min(...cups[1]) > 120 && Math.min(...cups[1]) < 162, `${state}: one on each side, touching it`);
  }
});
test('paper: the hands reach a narrow or a low tool, and stay where they were with a wide one', () => {
  const box = (w, h) => ({ palette: { a: '#123456' }, rows: Array(h).fill('a'.repeat(w)) }), look = (character, tool) => ({ character, kind: 'project', color: 'blue', hat: null, tool });
  // the middle of each hand, from left to right: [x, y] of the round ones
  const hands = (c, tool) => inked(look(c, tool), 'working', 2).split(',').filter((d) => d.startsWith('#ffffff')).map((d) => { const n = d.slice(7).match(/-?\d+(\.\d+)?/g).map(Number), x = n.filter((_, i) => i % 2 === 0), y = n.filter((_, i) => i % 2); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; })
    .filter(([a, b, e, f]) => Math.abs(b - a - 17) < 0.5 && Math.abs(f - e - 17) < 0.5).map(([a, b, e, f]) => [(a + b) / 2, (e + f) / 2]).sort((a, b) => a[0] - b[0]);
  for (const c of ['echo', 'dew']) {
    const [wide, narrow, low] = [box(24, 11), box(12, 11), box(24, 6)].map((t) => hands(c, t));
    for (const h of [wide, narrow, low]) assert.equal(h.length, 2, c);
    assert.ok(Math.abs(narrow[0][0] - 70) < 10 && Math.abs(narrow[1][0] - 130) < 10, `${c}: at the sides of a narrow one, ${narrow}`);
    assert.ok(wide[0][0] < 60 && wide[1][0] > 140, `${c}: ${wide}`); assert.ok(low[0][1] > wide[0][1] && low[0][1] - wide[0][1] <= 12, `${c}: ${low}`);
  }
  for (const c of AIS) for (const hat of ['headphones']) for (const state of STATES) assert.ok(inked({ ...look(c, 'book'), hat }, state, 2).split('#4a5468').length === 3, `${c} ${state}: two ears`);
});
test('the drawing of the BOSS never covers its word, in both styles, on a computer and on a phone', () => {
  const css = (file, style) => { // [height, bottom margin] of the picture: on a computer and on a phone
    const at = style === 'paper' ? '\\[data-style="paper"\\] \\.boss-open canvas' : '\\.boss-open canvas';
    return [...read(file).matchAll(new RegExp(`${at} \\{([^}]*)\\}`, 'g'))].map((m) => { const h = /height: (\d+)px/.exec(m[1]), v = /margin: ([^;]+);/.exec(m[1])[1].split(' ').map(parseFloat); return [h ? Number(h[1]) : 80, v.length > 2 ? v[2] : v[0]]; });
  };
  for (const [style, file] of [['paper', 'paper.css'], ['pixel', 'boss.css']]) {
    const sizes = css(file, style); assert.equal(sizes.length, 2, style);
    for (const c of AIS) {
      const feet = Draw.feet(looks.boss(c), style); // the last line with something drawn, from 0 to 1
      for (const [h, margin] of sizes) assert.ok(h * (1 - feet) + margin >= 1.5, `${style} ${c} ${h}: ${h * (1 - feet) + margin}`);
    }
  }
});
test('the name of the BOSS goes under its drawing, however long, and in the office it stays on the desk', () => {
  const css = read('boss.css'), rule = /\.boss-open > span:not\(\.boss-dot\) \{([^}]*)\}/.exec(css)[1];
  for (const x of ['-webkit-line-clamp: 2', 'overflow: hidden', 'overflow-wrap: anywhere', 'max-width: 156px']) assert.ok(rule.includes(x), x); // two lines, also for a name without spaces
  assert.match(/\.boss-open \{([^}]*)\}/.exec(css)[1], /flex-direction: column/); assert.ok(!/margin-top: -|margin: -/.test(rule), 'it does not go up');
  const nameOf = (data, c) => vm.runInNewContext(`(${/const nameOf = (.*?); \/\//.exec(read('app.js'))[1]})`, { data })(c);
  assert.equal(nameOf({ boss: { name: 'Studio desk' } }, { boss: true, name: 'Studio desk' }), 'Studio desk');
  for (const boss of [null, { set: false }, { name: '' }]) assert.equal(nameOf({ boss }, { boss: true, name: 'office' }), 'BOSS');
  assert.equal(nameOf({ boss: { name: 'Studio desk' } }, { name: 'Recipe search' }), 'Recipe search');
  assert.match(read('app.js'), /s\.chief\) label\.style\.maxWidth = `\$\{Math\.min\(160, 62 \* S\)\}px`/);
});
test('paper: the office and every room are drawn, by day and by night', () => {
  const Office = vm.runInContext('Office', pen), Paper = vm.runInContext('PaperOffice', pen);
  for (const room of [...looks.ROOMS, 'clock', 'plain', 'space', 'unknown']) for (const dark of [false, true]) { const s = sheet(); Paper.room(s.ctx.canvas, room, 0, dark); assert.ok(s.seen.length, room); }
  const chats = ['done', 'working', 'working', 'waiting', 'idle', 'working', 'working'].map((state, i) => ({ id: `c${i}`, seed: i, state, boss: !i, look: i ? looks.base('echo') : looks.boss('quill') }));
  for (const [W, H] of [[188, 320], [360, 300], [487, 351], [640, 400]]) for (const list of [[], chats, chats.filter((c) => c.state !== 'waiting')]) for (const dark of [false, true]) {
    const s = sheet(); Paper.paint(s.ctx.canvas, W, H, 2, Office.plan(list, W, H, 74), 4, dark, 'c1'); assert.ok(s.seen.length > 3);
  }
});
test('paper: both hidden games are drawn whole, by day and by night', () => {
  const Game = vm.runInContext('PaperGame', pen), ITEMS = ['coffee', 'plan', 'idea'];
  const seen = (f) => { const s = sheet(); f(s.ctx); assert.ok(s.seen.length, 'something is drawn'); return s.seen.join(); };
  const each = (list, f) => assert.equal(new Set(list.map((v) => seen((ctx) => f(ctx, v)))).size, list.length, `${list} look different`);
  try {
    for (const dark of [false, true]) {
      night.matches = dark;
      each(ITEMS, (ctx, id) => Game.sign(ctx, id, 0, 0));
      each([true, false], (ctx, on) => Game.heart(ctx, 0, 0, on)); each([true, false], (ctx, on) => Game.speaker(ctx, on));
      each(Game.places, (ctx, id) => Game.place(ctx, id, 0, 0, 160, 140, { tick: 1, sill: 100 }));
      each([undefined, 'good', 'bad'], (ctx, mark) => Game.place(ctx, 'box', 0, 0, 160, 140, { mark, tick: 1, sill: 100 }));
      seen((ctx) => Game.walls(ctx, 320, 420, 2, 3));
      for (const [W, H] of [[320, 300], [640, 380]]) for (const n of [1, 4]) {
        let looks = 0;
        seen((ctx) => Game.errands(ctx, { W, H, tick: 2, deskY: H / 2, deskW: 70, look: () => { looks++; }, crew: Array.from({ length: n }, (_, i) => ({ x: 50 + i * 60, look: {}, happy: i === 1, failed: i === 2 })),
          bubbles: ITEMS.map((item, i) => ({ x: 9 + i * 40, y: 9, item, part: [1, 0.4, 0.1][i] })), boss: { x: 90, y: 200, look: {}, item: 'plan', bob: 0, wrong: n === 4, turned: n === 4 }, floats: [{ x: 9, y: 9, hot: true }, { x: 9, y: 9 }] }));
        assert.equal(looks, n + 1, 'the team and the BOSS');
      }
    }
  } finally { night.matches = false; }
});
test('the small drawings of the paper style are the ones that its tool makes', () => {
  for (const [, file] of read('paper.css').matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(PUBLIC, file)), file);
  for (const f of fs.readdirSync(PUBLIC).filter((x) => x.endsWith('.svg'))) assert.ok(!/<script|\son\w+=|href/.test(read(f)), f);
  for (const f of ['light', 'dark']) assert.match(read(`paper-frame-${f}.svg`), /viewBox="0 0 120 120" width="120" height="120"/, 'its size is fixed, or a big box cuts its lines');
});

test('the page follows its own security policy', () => {
  for (const f of fs.readdirSync(PUBLIC).filter((x) => /\.(html|js|css)$/.test(x))) {
    const s = read(f);
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(s), f);
    assert.ok(!/https?:\/\/(?!claude\.ai\/|www\.w3\.org\/|localhost)/.test(s), `${f} loads nothing from outside`);
    if (f.endsWith('.html')) assert.ok(!/<script(?![^>]*\ssrc=)|\sstyle=|\son\w+=/.test(s), f);
  }
  for (const m of read('index.html').matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(fs.existsSync(path.join(PUBLIC, m[1])), m[1]);
});

test('the app keeps no data for later', () => {
  const sw = read('sw.js');
  assert.ok(!/cache\.put|c\.put/.test(sw));
  assert.ok(!/'\/'|index|\/api\//.test(sw.match(/const CACHE[^;]+;/)[0]));
  for (const f of ['app.webmanifest', 'app-paper.webmanifest']) for (const i of JSON.parse(read(f)).icons) assert.ok(fs.existsSync(path.join(PUBLIC, i.src)));
});
test('the icon follows the style, also in the page that says the panel is off', () => {
  const start = (kept) => {
    const links = Object.fromEntries([...read('index.html').matchAll(/<link rel="([^"]+)" href="([^"]+)"/g)].filter((m) => m[1] !== 'stylesheet').map((m) => [m[1], m[2]])), saved = { 'panel-style': kept };
    const document = { documentElement: { dataset: {} }, head: { append() {} }, createElement: () => ({}), querySelectorAll: () => [],
      querySelector: (q) => { const rel = /rel="([^"]+)"/.exec(q)[1]; return { getAttribute: () => links[rel], setAttribute: (_k, v) => { links[rel] = v; } }; } };
    const box = vm.createContext({ document, localStorage: { getItem: (k) => saved[k] || null, setItem: (k, v) => { saved[k] = v; } } });
    vm.runInContext(read('skin.js'), box);
    return { links, saved, skin: vm.runInContext('Skin', box), off: () => { const seen = { dataset: { style: 'paper' }, icon: '/icon-paper.svg' }; vm.runInNewContext(read('offline.js'), { localStorage: { getItem: (k) => saved[k] || null }, document: { documentElement: seen, querySelector: () => ({ setAttribute: (_k, v) => { seen.icon = v; } }) } }); return [seen.dataset.style, seen.icon]; } };
  };
  const PAPER = { icon: 'icon-paper.svg', 'apple-touch-icon': 'icon-paper-180.png', manifest: 'app-paper.webmanifest' }, PIXEL = { icon: 'icon.svg', 'apple-touch-icon': 'icon-180.png', manifest: 'app.webmanifest' };
  const p = start();
  assert.deepEqual(p.links, PAPER); assert.deepEqual(p.off(), ['paper', '/icon-paper.svg']);
  p.skin.set('pixel'); assert.deepEqual(p.links, PIXEL); assert.deepEqual(p.off(), ['pixel', '/icon.svg']);
  p.skin.set('paper'); assert.deepEqual(p.links, PAPER);
  assert.deepEqual(start('pixel').links, PIXEL);
  const [a, b] = ['app.webmanifest', 'app-paper.webmanifest'].map((f) => JSON.parse(read(f)));
  assert.equal(a.id, b.id, 'it is the same app'); assert.equal(a.icons.length, b.icons.length);
  for (const m of [a, b]) for (const i of m.icons.filter((x) => x.type === 'image/png')) assert.equal(`${fs.readFileSync(path.join(PUBLIC, i.src)).readUInt32BE(16)}x${fs.readFileSync(path.join(PUBLIC, i.src)).readUInt32BE(20)}`, i.sizes, i.src);
  const ico = fs.readFileSync(path.join(PUBLIC, 'icon.ico')), icns = fs.readFileSync(path.join(PUBLIC, 'icon.icns'));
  for (let i = 0; i < ico.readUInt16LE(4); i++) { const at = ico.readUInt32LE(18 + 16 * i); assert.equal(ico.toString('latin1', at + 1, at + 4), 'PNG'); assert.equal(ico.readUInt32BE(at + 16) % 256, ico[6 + 16 * i]); }
  assert.equal(icns.toString('latin1', 0, 4), 'icns'); assert.equal(icns.readUInt32BE(4), icns.length);
  for (const [, f] of read('sw.js').matchAll(/'\/([\w.-]+\.\w+)'/g)) assert.ok(fs.existsSync(path.join(PUBLIC, f)), f);
});

const block = (w, h, c = 'a') => Array(h).fill(c.repeat(w)), hex = { a: '#ffffff', b: '#c03030' };
const design = (more) => ({ color: '#2f8f6b', hat: { palette: hex, rows: block(8, 5) }, tool: { palette: hex, frames: [block(18, 10), block(18, 10, 'b')] }, room: 'house', ...more });
test('a designed character is drawn with its own pieces and still fits', () => {
  for (const c of AIS) for (const s of STATES) for (let f = 0; f < 16; f++) {
    const px = draw({ character: c, kind: 'project', ...Designs.check(design({ hat: { palette: hex, rows: block(16, 11), down: 3 }, tool: { palette: hex, rows: block(24, 11) } })) }, s, f);
    for (const at of px.keys()) { const [x, y] = at.split(',').map(Number); assert.ok(x >= 0 && x < 40 && y >= 0 && y < 40, `${c} ${s} ${f}: ${at}`); }
  }
  for (const c of AIS) {
    const look = { character: c, kind: 'project', ...Designs.check(design()) };
    assert.notEqual(text(draw(look, 'working', 2)), text(draw({ ...look, hat: 'cap' }, 'working', 2)));
    assert.notEqual(text(draw(look, 'working', 2)), text(draw({ ...look, color: '#8f2f6b' }, 'working', 2)));
    assert.ok([...draw(look, 'working', 2).values()].includes('#ffffff') && [...draw(look, 'working', 10).values()].includes('#c03030'), 'the tool moves');
    assert.notEqual(Characters.key(look), Characters.key({ ...look, hat: 'cap' }));
  }
});
test('a design is only checked data', () => {
  const bad = [{ color: '#000000' }, { color: '#ffffff' }, { color: 'red; x' }, { room: 'castle' }, { hat: 'crown' }, { hat: { palette: hex, rows: block(17, 5) } }, { hat: { palette: hex, rows: block(8, 9) } },
    { hat: { palette: hex, rows: ['aaaa', 'aaa'] } }, { hat: { palette: hex, rows: ['aaaaaax'] } }, { hat: { palette: { a: 'url(x)' }, rows: block(8, 5) } }, { tool: { palette: hex, rows: block(18, 12) } },
    { tool: { palette: hex, rows: block(4, 2) } }, { tool: { palette: hex, frames: [block(18, 9), block(18, 10)] } }, { tool: { palette: hex, rows: block(18, 10), script: 'x' } }, { hat: { palette: hex, rows: block(8, 5), down: 9 } }];
  for (const b of bad) assert.throws(() => Designs.check(design(b)), JSON.stringify(b));
  assert.deepEqual(Object.keys(Designs.check({ ...design(), project: 'garden', other: 1 })).sort(), ['color', 'hat', 'room', 'tool'], 'anything else is dropped');
});
test('the design rules: the example is valid and the base characters are the real ones', () => {
  const docs = path.join(__dirname, '..', 'docs'), guide = fs.readFileSync(path.join(docs, 'character-design.md'), 'utf8');
  Designs.check(JSON.parse(/```json\n([\s\S]*?)```/.exec(guide.replace(/\r/g, ''))[1]));
  for (const name of [...looks.HATS, ...looks.TOOLS, ...looks.ROOMS, ...looks.COLORS]) assert.ok(guide.includes(`\`${name}\``), name);
  for (const c of ['quill', 'echo', 'dew']) assert.equal(fs.readFileSync(path.join(docs, 'characters', `${c}.txt`), 'utf8').replace(/\r/g, ''), Draw.bare(c));
  assert.equal(Draw.sheet([looks.base('quill')]).subarray(1, 4).toString(), 'PNG');
});
test('the preview shows each design in both styles, at the same moments, on light and on dark', () => {
  const size = 40, open = (list) => { // the picture, back as pixels
    const b = Draw.both(list, 1), w = b.readUInt32BE(16), h = b.readUInt32BE(20), raw = zlib.inflateSync(b.subarray(41, 41 + b.readUInt32BE(33)));
    const at = (x, y) => [...raw.subarray(y * (w * 4 + 1) + 1 + x * 4, y * (w * 4 + 1) + 5 + x * 4)].join();
    return { w, h, cell: (style, i, j) => { const x0 = style * (size * 5 + 4) + i * size, c = []; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) c.push(at(x0 + x, j * size + y)); return c; } };
  };
  const look = (character, d) => ({ character, kind: 'project', ...Designs.check(d) }), list = AIS.map((c) => look(c, design())), a = open(list);
  assert.deepEqual([a.w, a.h], [404, size * list.length]);
  const back = [['233,228,218,255', '35,40,43,255'], ['255,255,255,255', '31,30,29,255']];
  for (const style of [0, 1]) list.forEach((_, j) => {
    const cells = [0, 1, 2, 3, 4].map((i) => a.cell(style, i, j));
    cells.forEach((c, i) => { const wall = back[style][i > 2 ? 1 : 0], drawn = c.filter((p) => p !== wall).length; assert.ok(c.includes(wall) && drawn > 200 && drawn < 1500, `${style} ${j} ${i}: ${drawn}`); });
    assert.notDeepEqual(cells[0], cells[1], 'a tool with frames moves');
    assert.equal(new Set(cells.map(String)).size, 5, 'each moment looks different');
  });
  // each piece can be seen in both: without it, or with another one, the picture changes
  for (const change of [{ hat: 'cap' }, { tool: 'book' }, { color: 'blue' }]) { const b = open([look('echo', design(change))]), j = AIS.indexOf('echo'); for (const style of [0, 1]) assert.notDeepEqual(b.cell(style, 0, 0), a.cell(style, 0, j), JSON.stringify(change)); }
});
test('the pen without a browser: fills, holes, thick lines, turns and transparency', () => {
  const W = 20, draw = (f) => { const px = new Map(), pen = new Pen({ w: W, h: W, blend: (x, y, r, g, b, a) => px.set(`${x},${y}`, [r, g, b, Math.round(a * 100) / 100]) }); f(pen); return px; }, sum = (px) => [...px.values()].reduce((n, p) => n + p[3], 0);
  const box = draw((p) => { p.fillStyle = '#102030'; p.fill(new Path2D('M2 2L10 2L10 10L2 10Z')); });
  assert.equal(box.size, 64); assert.deepEqual(box.get('2,2'), [16, 32, 48, 1]);
  assert.equal(draw((p) => p.fill(new Path2D('M2 2L10 2L10 10L2 10ZM4 4L4 8L8 8L8 4Z'))).size, 48, 'the other way around is a hole');
  assert.equal(draw((p) => p.fill(new Path2D('M2 2L10 2L10 10L2 10ZM4 4L8 4L8 8L4 8Z'))).size, 64, 'the same way is not');
  const line = draw((p) => { p.lineWidth = 2; p.stroke(new Path2D('M4 10L16 10')); });
  assert.ok(Math.abs(sum(line) - 27) < 1, 'its length by its width, and two round ends'); assert.ok(Math.max(...[...line.values()].map((p) => p[3])) <= 1);
  const disc = draw((p) => { p.translate(10, 10); p.rotate(1); p.scale(2, 2); p.globalAlpha = 0.5; p.fill(new Path2D('M0 -4C2.2 -4 4 -2.2 4 0C4 2.2 2.2 4 0 4C-2.2 4 -4 2.2 -4 0C-4 -2.2 -2.2 -4 0 -4Z')); });
  assert.ok(Math.abs(sum(disc) - Math.PI * 32) < 3); assert.equal(disc.get('10,10')[3], 0.5);
  draw((p) => { p.fill(new Path2D('M-50 -50L90 -50L90 90L-50 90Z')); p.save(); p.scale(3, 3); p.restore(); assert.deepEqual(p.m, [1, 0, 0, 1, 0, 0]); });
});
test('under the title of a loose chat there is only its AI', () => {
  const whoText = vm.runInNewContext(`(${/function whoText\(c\) \{[\s\S]*?\n  \}/.exec(read('app.js').replace(/\r/g, ''))[0]})`);
  const el = (tag, cls, text) => ({ tag, cls, text, in: [], append(...x) { this.in.push(...x); } });
  const callerLine = vm.runInNewContext(`(${/function callerLine\(c\) \{[\s\S]*?\n  \}/.exec(read('app.js').replace(/\r/g, ''))[0]})`, { el });
  const [line] = callerLine({ caller: { ai: 'Claude', name: 'Map of sightings' } });
  assert.deepEqual([line.text, line.in[0].tag, line.in[0].text], ['Called by ', 'b', 'Map of sightings']);
  assert.equal(callerLine({ caller: { ai: 'Claude' } })[0].in[0].text, 'Claude'); assert.equal(callerLine({}).length, 0);
  for (const ai of ['Claude', 'ChatGPT', 'Antigravity']) {
    assert.equal(whoText({ name: 'Quick question', project: '', ai }), ai);
    assert.equal(whoText({ name: 'Quick question', project: '', ai, caller: { ai: 'Claude' } }), ai, 'the caller has its own line');
    assert.equal(whoText({ name: 'Watering', project: 'garden', ai }), `garden · ${ai}`);
  }
});
test('with more free chats than places, the office shows the latest ones', () => {
  const Office = vm.runInContext('Office', page), many = Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, seed: i, state: 'done', ts: i, look: looks.base('quill') }));
  const shown = Office.plan(many, 487, 340, 0).out.map((o) => o.c.ts);
  assert.ok(shown.length > 3 && shown.length < 60, `${shown.length}`);
  for (let ts = 59; ts > 54; ts--) assert.ok(shown.includes(ts), `the chat ${ts} is there`);
  const few = many.slice(0, 4), places = (list) => Office.plan(list, 487, 340, 0).out.map((o) => `${o.c.id}:${o.x}`);
  assert.deepEqual(places(few), places(few.map((c) => ({ ...c, ts: 100 - c.ts }))), 'if they fit, nobody moves');
});

// The page itself, with the least of a browser that it needs.
test('the notice of a new version: what it says, its buttons, and the reload when the panel restarts', async () => {
  const nodes = new Map(), sent = [], timers = [];
  let reloads = 0, answer = null, down = false;
  const node = () => {
    const on = {}, n = { hidden: false, textContent: '', value: '', className: '', dataset: {}, style: { setProperty() {} }, childNodes: [], children: [], clientWidth: 800, clientHeight: 600,
      classList: { add() {}, remove() {}, toggle() {} }, addEventListener: (k, f) => { on[k] = f; }, fire: (k) => on[k]({}), setAttribute() {}, removeAttribute() {}, append() {}, replaceChildren() {}, focus() {}, contains: () => false,
      getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }), getContext: () => canvas(), querySelector: () => null, querySelectorAll: () => [] };
    return n;
  };
  const get = (id) => { if (!nodes.has(id)) { nodes.set(id, node()); nodes.get(id).parentNode = node(); } return nodes.get(id); };
  const quiet = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : quiet), apply: () => quiet });
  const document = { ...node(), hidden: false, body: node(), documentElement: node(), getElementById: get, createElement: node };
  const window = { matchMedia: () => ({ matches: true, addEventListener() {} }), document, location: { reload: () => { reloads++; } }, addEventListener() {}, ResizeObserver: class { observe() {} }, AbortSignal, innerHeight: 600, innerWidth: 800, console, URL,
    setTimeout: (f) => timers.push(f), clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame() {}, Office: quiet, Characters: quiet, Rooms: quiet, Boss: quiet, PaperOffice: quiet, Skin: { paper: () => false, onChange() {} },
    fetch: async (url, o) => {
      if (o.method === 'POST') { sent.push([url, JSON.parse(o.body)]); return { ok: true }; }
      if (down) throw new Error('down');
      return { ok: true, json: async () => ({ now: Date.now(), boot: 1, hooks: true, tools: [], sessions: [], usage: [], boss: null, update: null, ...answer }) };
    } };
  window.window = window;
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const next = async (a) => { answer = a; await timers.pop()(); await settle(); };
  vm.runInNewContext(read('app.js'), window); await settle();
  const box = get('update'), words = () => get('update-text').textContent, buttons = () => [!get('update-now').hidden, !get('update-later').hidden];
  assert.equal(box.hidden, true);
  await next({ update: { to: 'a', changes: 1 } });
  assert.equal(box.hidden, false); assert.match(words(), /new version of the panel \(1 change\)/); assert.deepEqual(buttons(), [true, true]);
  get('update-later').fire('click'); assert.equal(box.hidden, true);
  await next({ update: { to: 'a', changes: 1 } }); assert.equal(box.hidden, true, 'it does not insist');
  await next({ update: { to: 'b', changes: 2 } }); assert.equal(box.hidden, false); assert.match(words(), /2 changes/);
  await next({ update: { to: 'b', changes: 2, blocked: true } }); assert.match(words(), /cannot update by itself/); assert.deepEqual(buttons(), [false, true]);
  await next({ update: { to: 'b', failed: true } }); assert.match(words(), /did not work/); assert.deepEqual(buttons(), [false, true]);
  await next({ update: { to: 'c', changes: 2 } });
  answer = { update: { to: 'c', running: true } }; get('update-now').fire('click'); await settle();
  assert.deepEqual(sent, [['api/update', { to: 'c' }]]);
  assert.match(words(), /Updating/); assert.deepEqual(buttons(), [false, false]);
  down = true; await next(null);
  assert.ok(!get('notice-text').textContent.includes('Cannot reach'), 'while it restarts it is not an outage');
  down = false; assert.equal(reloads, 0);
  // Something to do in an AI, after an update.
  const todo = get('pending'), shown = () => ['pending-text', 'pending-command', 'pending-after'].map((id) => (get(id).hidden ? '' : get(id).textContent)).join(' ').trim(), step = { key: 'k1', names: ['Codex'], command: 'node "x" install codex', trust: true };
  await next({}); assert.equal(todo.hidden, true);
  await next({ pending: step }); assert.equal(todo.hidden, false); assert.match(shown(), /one more step for Codex\..*install codex Then open Codex, write \/hooks/); assert.equal(get('pending-copy').hidden, false);
  await next({ pending: { key: 'k2', names: ['Claude Code', 'Antigravity'], command: 'node "x" install claude antigravity', trust: false } }); assert.match(shown(), /for Claude Code and Antigravity\./); assert.doesNotMatch(shown(), /hooks/);
  await next({ pending: { key: 'k3', names: ['Codex'], command: null, trust: true } }); assert.match(shown(), /^Codex has something new.*\/hooks/); assert.equal(get('pending-copy').hidden, true);
  get('pending-seen').fire('click'); assert.equal(todo.hidden, true); await settle(); assert.deepEqual(sent.at(-1), ['api/pending', { key: 'k3' }], 'the panel keeps it');
  await next({ pending: { key: 'k3', names: ['Codex'], command: null, trust: true } }); assert.equal(todo.hidden, true, 'it does not insist');
  await next({ pending: step }); assert.equal(todo.hidden, false); await next({ pending: null }); assert.equal(todo.hidden, true);
  await next({ boot: 2 }); assert.equal(reloads, 1);
});
