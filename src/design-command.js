'use strict';
// panel design: how the AI of the BOSS gives each project a look of its own.
const fs = require('fs');
const path = require('path');
const { ROOT, DATA } = require('./paths.js');
const D = require('./designs.js');
const looks = require('./looks.js');

const PANEL = `node "${path.join(ROOT, 'bin', 'panel.js')}" design`, GUIDE = path.join(ROOT, 'docs', 'character-design.md');
const PREVIEW = path.join(DATA, 'design-preview.png');
const fail = (text) => { console.error(text); process.exitCode = 1; };

// The projects of the main AI that have a chat on the panel. Older ones are not listed: the panel only keeps a fingerprint.
function projects() {
  looks.onlyRead();
  const found = new Map();
  for (const { root, name, character } of require('./sessions.js').projects()) {
    const key = D.keyOf(root);
    if (!found.has(key)) found.set(key, { key, id: key.slice(0, 8), name, root, character, designed: !!D.of(key) });
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
const missing = () => projects().filter((p) => !p.designed);

function which(list, wanted) {
  const same = list.filter((p) => p.id === wanted), named = same.length ? same : list.filter((p) => p.name === wanted);
  if (named.length === 1) return named[0];
  throw new Error(named.length ? `several projects are called "${wanted}": use the code of the list` : `"${String(wanted).slice(0, 60)}" is not in the list of projects`);
}
function input(file) {
  let raw = '';
  try { raw = file ? fs.readFileSync(file, 'utf8') : process.stdin.isTTY ? '' : fs.readFileSync(0, 'utf8'); } catch { throw new Error(file ? 'that file cannot be read' : 'nothing arrived'); }
  const text = raw.replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('say which JSON file has the designs');
  if (text.length > 200e3) throw new Error('that is too long');
  let o; try { o = JSON.parse(text); } catch (e) { throw new Error(`it is not valid JSON: ${e.message.slice(0, 120)}`); }
  const list = projects(), items = Array.isArray(o) ? o : [o];
  if (!items.length) throw new Error('there is no design');
  return items.map((d) => {
    const p = which(list, d && d.project);
    try { return { p, design: D.check(d) }; } catch (e) { throw new Error(`${p.name}: ${e.message}`); }
  });
}
function show() {
  const list = projects();
  if (!list.length) return console.log('There are no projects yet. Choose the BOSS first, and start a chat inside a project.');
  console.log(`Projects of the main AI:\n\n${list.map((p) => `  ${p.id}  ${p.designed ? 'designed ' : 'no design'}  ${p.name}   (${p.root})`).join('\n')}`);
  if (list.every((p) => p.designed)) return console.log(`\nAll have a design. To change one: ${PANEL} save designs.json --replace`);
  return console.log(`
To design the ones without a design:
1. Read ${GUIDE}
2. Think what each project is about, from its name and what you already know. Do not open private files for this. If you do not know, ask the person.
3. See them first, without saving:   ${PANEL} preview designs.json
4. Look at the image. It has each design in the two styles of the panel, pixels and drawn by hand. When it is clear in both, save:   ${PANEL} save designs.json`);
}
function run([order = 'list', ...rest]) {
  const file = rest.find((x) => !x.startsWith('--'));
  try {
    if (order === 'list') return show();
    if (order === 'preview') {
      const items = input(file);
      fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
      fs.writeFileSync(PREVIEW, require('./draw.js').both(items.map(({ p, design }) => ({ character: p.character, kind: 'project', ...design }))), { mode: 0o600 });
      return console.log(`Nothing is saved yet. Look at the image:\n${PREVIEW}\nRows: ${items.map(({ p }) => p.name).join(', ')}. The person chooses the style, so each one is there twice: made of pixels on the left, drawn by hand on the right.\nColumns, in each style: working, working, waiting, finished, asleep. The last two are on dark.\nBefore saving, check in both styles that the hat rests on the head and that the hat and the tool are understood. If one of them is only clear in pixels, make its shapes bigger and simpler.`);
    }
    if (order === 'save') {
      const items = input(file), done = items.filter(({ p }) => p.designed).map(({ p }) => p.name);
      if (done.length && !rest.includes('--replace')) return fail(`Nothing was saved. Already designed: ${done.join(', ')}. Leave them out, or add --replace if the person wants to change them.`);
      D.save(Object.fromEntries(items.map(({ p, design }) => [p.key, design])));
      return console.log(`Saved: ${items.map(({ p }) => p.name).join(', ')}. The panel shows it in a few seconds.`);
    }
    if (order === 'reset') {
      const p = which(projects(), rest[0]);
      D.save({ [p.key]: null });
      return console.log(`${p.name} is back to the automatic look.`);
    }
    return fail('Use: design | design preview <file> | design save <file> [--replace] | design reset <project>');
  } catch (e) { return fail(`Nothing was saved: ${e.message}`); }
}
module.exports = { run, missing, PANEL, GUIDE };
