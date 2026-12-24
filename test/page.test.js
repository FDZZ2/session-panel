'use strict';
// The drawings, checked without a browser: a tiny canvas that notes each pixel.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const looks = require('../src/looks.js');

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
  for (const i of JSON.parse(read('app.webmanifest')).icons) assert.ok(fs.existsSync(path.join(PUBLIC, i.src)));
});
