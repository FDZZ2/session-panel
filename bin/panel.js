#!/usr/bin/env node
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const readline = require('readline/promises');

const [major] = process.versions.node.split('.').map(Number);
if (major < 20) { console.error('Session Panel needs Node.js 20 or newer: https://nodejs.org'); process.exit(1); }

const { DATA, ROOT } = require('../src/paths.js');
const { alive, pause, readJson, writeJson } = require('../src/files.js');

const PORT = Number(process.env.PANEL_PORT) || 4747, URL = `http://localhost:${PORT}`;
const HELP = `Session Panel

  start [--no-open]    Start the panel in the background and open it
  app                  The same, in a window of its own (Edge or Chrome)
  stop                 Stop it
  status               Say if it is running and which AIs are connected
  update               Look for a new version, install it and restart
  serve                Run it in this window (Ctrl+C stops it)
  demo                 Show it with invented chats, without touching anything of yours

  install [ai ...]     Connect your AIs (claude, codex, antigravity, gemini) and put the panel on the desktop
  uninstall [ai ...]   Disconnect them
      --dry-run        Only show what would change
      --no-desktop     Without the icon on the desktop
      --yes            Do not ask (use it only after reading the preview)
  autostart on|off     Start the panel when you sign in
  desktop on|off       The icon on the desktop

  boss claim           Run inside a chat: that chat becomes the BOSS
  boss wait|check|reply|release

  design               List your projects and say how to design their characters
  design preview|save|reset

Address: ${URL}   Another port: set PANEL_PORT`;

const [command = 'help', ...rest] = process.argv.slice(2);
const flag = (f) => rest.includes(f), names = rest.filter((x) => !x.startsWith('-'));
const fail = (text) => { console.error(text); process.exitCode = 1; };

// Without an agent: a connection kept from a panel that was just stopped would look like another program.
const ping = (port = PORT) => new Promise((done) => {
  const req = http.get({ agent: false, host: '127.0.0.1', port, path: '/api/ping', headers: { Host: `localhost:${port}` }, timeout: 1500 }, (res) => {
    let s = ''; res.on('data', (c) => { s += c; if (s.length > 1000) req.destroy(); }).on('end', () => { try { const o = JSON.parse(s); done(o.app === 'session-panel' ? o : { other: true }); } catch { done({ other: true }); } });
  });
  req.on('timeout', () => req.destroy()).on('error', (e) => done(e.code === 'ECONNREFUSED' ? null : { other: true }));
});
const pidFile = path.join(DATA, `server-${PORT}.json`);

function openBrowser(own) {
  const app = own && require('../src/setup/desktop.js').browser();
  if (app) try { return spawn(app.file, [...app.args, `--app=${URL}`], { detached: true, stdio: 'ignore' }).on('error', () => openBrowser()).unref(); } catch { /* the usual browser */ }
  const [file, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', URL]] : process.platform === 'darwin' ? ['open', [URL]] : ['xdg-open', [URL]];
  try { spawn(file, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); } catch { /* the address is printed anyway */ }
}
// quiet: after an update. The panel was just stopped, and a slow computer gets more time before the new version is undone.
async function start(own = false, quiet = false, old = 0) {
  const now = quiet ? null : await ping();
  if (now && now.other) return fail(`Another program is using port ${PORT}. Choose another one with PANEL_PORT.`);
  if (!now) {
    fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
    const file = path.join(DATA, 'panel.log');
    try { if (fs.statSync(file).size > 64e3) fs.truncateSync(file); } catch { /* there is none yet */ }
    const log = fs.openSync(file, 'a', 0o600);
    let over = false; // it closed at once: no need to wait
    spawn(process.execPath, [__filename, 'serve'], { cwd: ROOT, detached: true, windowsHide: true, stdio: ['ignore', log, log] }).on('exit', () => { over = true; }).unref();
    let up = null;
    for (let i = 0; i < (quiet ? 150 : 40) && !over && !(up && !up.other && up.pid !== old); i++) { pause(150); up = await ping(); }
    if (!up || up.other || up.pid === old) { fail(`It did not start. The reason may be in ${file}`); return false; }
  }
  console.log(`${now ? 'It was already running' : 'Running'}: ${URL}`);
  if (!quiet && !flag('--no-open')) openBrowser(own);
  return true;
}
async function stop() {
  const now = await ping(), saved = readJson(pidFile);
  if (!now || now.other) return console.log('It is not running.');
  // Only the process that answered as this panel and that this folder started.
  if (!saved || saved.pid !== now.pid) return fail('A panel is running, but it was started from another folder. Stop it from there.');
  end(now.pid);
  console.log('Stopped.');
}
function end(pid) {
  process.kill(pid);
  for (let i = 0; i < 50 && alive(pid); i++) pause(100);
  fs.rmSync(pidFile, { force: true });
}
// The panel to restart after an update. The one that started this process is known for sure: it may be too busy to answer,
// or its note may be missing. Any other one has to be the one this folder started, like in stop().
async function mine() {
  const parent = flag('--panel') ? Number(rest[rest.indexOf('--panel') + 1]) : 0;
  if (parent && parent === process.ppid && alive(parent)) return parent;
  let now = await ping();
  for (let i = 0; i < 5 && now && now.other; i++) { pause(500); now = await ping(); }
  const saved = readJson(pidFile);
  return now && !now.other && saved && saved.pid === now.pid ? now.pid : 0;
}
// Also run by the server, with --to, when the person presses the button. This process keeps the old code in memory, so
// it can go back if the new one does not start.
async function update() {
  const U = require('../src/update.js');
  let to = flag('--to') ? rest[rest.indexOf('--to') + 1] : null;
  if (!to) {
    const r = await U.look();
    if (r.state === 'current') return console.log('The panel is up to date.');
    if (r.state === 'offline') return fail('The new version could not be looked up. Check the connection.');
    if (r.state === 'none') return fail('This copy does not update by itself: it is not the main branch of the official repository, or it has commits of its own. Use Git.');
    if (r.blocked) return fail('There is a new version, but files of this copy were changed. Undo or save those changes first.');
    if (!(await ask(`There is a new version (${r.changes} ${r.changes === 1 ? 'change' : 'changes'}) in ${U.HOME}. Install it?`))) return console.log('Nothing was changed.');
    to = r.to;
  }
  const from = await U.apply(to);
  if (!from) return fail('The new version could not be installed. Nothing was changed.');
  const old = await mine();
  try { if (!old) throw new Error(); end(old); } catch { return console.log('Updated. It will be used the next time the panel starts.'); }
  console.log('Restarting with the new version.');
  if (await start(false, true, old)) { U.failed(null); return console.log('Updated.'); }
  if (readJson(pidFile)) await stop();
  U.failed(to);
  if (await U.back(from)) await start(false, true);
  return fail('The new version did not start, so the panel went back to the one before.');
}
async function status() {
  const now = await ping(), { connected = [] } = require('../src/config.js').load(), { get } = require('../src/adapters/index.js');
  console.log(now && !now.other ? `Running: ${URL}` : 'Not running.');
  console.log(`Connected: ${connected.map((id) => get(id).product).join(', ') || 'none yet (run: install)'}`);
  const { outdated, command: again } = require('../src/setup/pending.js');
  const old = connected.filter((id) => outdated(id).length);
  if (old.length) console.log(`One more step for ${old.map((id) => get(id).product).join(', ')}: ${again(old)}`);
  const b = require('../src/boss.js').current();
  console.log(`BOSS: ${b ? `a ${get(b.source).product} chat` : 'none yet'}`);
}
function serve() {
  const { server, listen } = require('../src/server.js');
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. If it is the panel, open ${URL}` : e.message); process.exit(1); });
  listen(PORT, () => { writeJson(pidFile, { pid: process.pid }); console.log(`Session Panel: ${URL}`); });
}
async function ask(question) {
  if (flag('--yes')) return true;
  if (!process.stdin.isTTY) { console.log(`${question}\nThis needs a yes from the person. Show them the preview above; if they agree, run it again with --yes.`); return false; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return /^y(es)?$/i.test((await rl.question(`${question} (y/N) `)).trim()); } finally { rl.close(); }
}
async function setup(remove) {
  const { run, IDS } = require('../src/setup/install.js');
  const bad = names.filter((n) => !IDS.includes(n));
  if (bad.length) return fail(`Unknown AI: ${bad.join(', ')}. Use: ${IDS.join(', ')}`);
  if (!(await run({ remove, wanted: names, dryRun: flag('--dry-run'), desktop: !flag('--no-desktop'), ask }))) process.exitCode = 1;
}
async function main() {
  switch (command) {
    case 'start': return start();
    case 'app': return start(true);
    case 'stop': return stop();
    case 'status': return status();
    case 'update': return update();
    case 'serve': return serve();
    case 'demo': return require('../src/demo.js').run();
    case 'install': return setup(false);
    case 'uninstall': return setup(true);
    case 'autostart': case 'desktop':
      if (!['on', 'off'].includes(names[0])) return fail(`Use: ${command} on, or ${command} off`);
      if (!(await require(`../src/setup/${command}.js`).run(names[0] === 'on', { ask, dryRun: flag('--dry-run') }))) process.exitCode = 1;
      return undefined;
    case 'boss': return require('../src/boss-command.js').run(rest);
    case 'design': return require('../src/design-command.js').run(rest);
    case 'phone': return require('../src/setup/phone.js').run(names[0], { ask });
    case 'help': case '--help': case '-h': return console.log(HELP);
    default: return fail(`Unknown command: ${command}\n\n${HELP}`);
  }
}
main().catch((e) => fail(e.message));
