'use strict';
// An icon on the desktop that starts the panel and opens it in its own window, like an installed web app.
// Only an icon made by this panel is replaced or deleted; any other file with that name is left alone.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT, DATA, PUBLIC } = require('../paths.js');
const { find } = require('../programs.js');

const PANEL = path.join(ROOT, 'bin', 'panel.js'), NODE = process.execPath, NAME = 'Session Panel', ID = 'local.session-panel.app';
const VBS = path.join(DATA, 'open-panel.vbs'); // runs Node without a black window
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const isDir = (f) => { try { return fs.statSync(f).isDirectory(); } catch { return false; } };
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sh = (s) => `'${s.replace(/'/g, `'\\''`)}'`;

const system = (...p) => path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', ...p);
function powershell(script, env = {}) {
  const r = spawnSync(system('WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; ${script}`],
    { encoding: 'utf8', windowsHide: true, timeout: 20000, env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error('Windows did not let the panel create the icon');
  return r.stdout.replace(/^\uFEFF/, '').trim();
}
// The desktop can be somewhere else (OneDrive, another language). null if there is none.
function folder() {
  const home = process.env.PANEL_HOME || os.homedir();
  let d = path.join(home, 'Desktop');
  if (!process.env.PANEL_HOME && process.platform === 'win32') try { d = powershell("[Environment]::GetFolderPath('Desktop')") || d; } catch { /* the usual one */ }
  if (process.platform === 'linux') try {
    const m = /^XDG_DESKTOP_DIR="(.+)"\s*$/m.exec(fs.readFileSync(path.join(home, '.config', 'user-dirs.dirs'), 'utf8'));
    if (m) d = m[1].replace('$HOME', home);
  } catch { /* the usual one */ }
  return path.isAbsolute(d) && isDir(d) ? d : null;
}
const fileIn = (dir) => path.join(dir, NAME + ({ win32: '.lnk', darwin: '.app' }[process.platform] || '.desktop'));

// What this panel would write. On Windows the icon itself is made by the system.
function parts(file) {
  if (/["\r\n]/.test(NODE + PANEL)) throw new Error('The folder of the panel has a character that cannot be used here');
  if (process.platform === 'win32') return [{ file: VBS, text: `\uFEFFCreateObject("WScript.Shell").Run """${NODE}"" ""${PANEL}"" app", 0, False\r\n`, encoding: 'utf16le' }];
  if (process.platform === 'darwin') {
    const inside = (...p) => path.join(file, 'Contents', ...p), pair = (k, v) => `<key>${k}</key><string>${xml(v)}</string>`;
    return [
      { file: inside('Info.plist'), text: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>${pair('CFBundleIdentifier', ID)}${pair('CFBundleName', NAME)}${pair('CFBundleExecutable', 'open')}${pair('CFBundleIconFile', 'icon')}${pair('CFBundlePackageType', 'APPL')}</dict></plist>\n` },
      { file: inside('MacOS', 'open'), text: `#!/bin/sh\nexec ${sh(NODE)} ${sh(PANEL)} app\n`, mode: 0o755 },
      { file: inside('Resources', 'icon.icns'), copy: path.join(PUBLIC, 'icon.icns') },
    ];
  }
  const arg = (s) => `"${s.replace(/[\\`$]/g, '\\$&').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`;
  return [{ file, text: `[Desktop Entry]\nType=Application\nName=${NAME}\nComment=${ID}\nExec=${arg(NODE)} ${arg(PANEL)} app\nIcon=${path.join(PUBLIC, 'icon-512.png')}\nTerminal=false\n`, mode: 0o755 }];
}
function mine(file) {
  try {
    if (process.platform === 'win32') return fs.readFileSync(file).includes(Buffer.from(path.basename(VBS), 'utf16le'));
    return fs.readFileSync(process.platform === 'darwin' ? path.join(file, 'Contents', 'Info.plist') : file, 'utf8').includes(ID);
  } catch { return false; }
}
function current(file) { // it already opens this same copy of the panel
  if (process.platform === 'win32' && !fs.readFileSync(file).includes(Buffer.from(VBS, 'utf16le'))) return false;
  return parts(file).every((p) => { try { return p.copy ? isFile(p.file) : fs.readFileSync(p.file, p.encoding || 'utf8') === p.text; } catch { return false; } });
}

// { file, state }: 'none' (no desktop), 'other' (somebody else's), 'same', 'old' or 'missing'.
function look() {
  const dir = folder();
  if (!dir) return { file: null, state: 'none' };
  const file = fileIn(dir);
  if (!fs.existsSync(file)) return { file, state: 'missing' };
  return { file, state: !mine(file) ? 'other' : current(file) ? 'same' : 'old' };
}
function create(file) {
  for (const p of parts(file)) {
    fs.mkdirSync(path.dirname(p.file), { recursive: true });
    if (p.copy) fs.copyFileSync(p.copy, p.file); else fs.writeFileSync(p.file, p.text, p.encoding || 'utf8');
    if (p.mode) fs.chmodSync(p.file, p.mode);
  }
  if (process.platform === 'win32') powershell('$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:SP_FILE); $s.TargetPath=$env:SP_RUN; $s.Arguments=$env:SP_ARGS; $s.WorkingDirectory=$env:SP_DIR; $s.IconLocation=$env:SP_ICON; $s.Description=$env:SP_NAME; $s.Save()',
    { SP_FILE: file, SP_RUN: system('wscript.exe'), SP_ARGS: `"${VBS}"`, SP_DIR: ROOT, SP_ICON: `${path.join(PUBLIC, 'icon.ico')},0`, SP_NAME: NAME });
}
function remove(file) {
  if (!mine(file)) return;
  fs.rmSync(file, { recursive: true, force: true });
  if (process.platform === 'win32') fs.rmSync(VBS, { force: true });
}

// panel desktop on | off
async function run(on, { ask, print = console.log, dryRun = false }) {
  const { file, state } = look();
  if (state === 'none') { print('This computer has no desktop folder.'); return !on; }
  if (state === 'other') { print(`There is already something else with that name, and it is left as it is:\n${file}`); return !on; }
  if (on ? state === 'same' : state === 'missing') { print(on ? 'The icon is already on the desktop.' : 'There is no icon on the desktop.'); return true; }
  print(on ? `This icon would be on the desktop. It starts the panel and opens it in its own window:\n${file}` : `This icon would be deleted:\n${file}`);
  if (dryRun) { print('This was only a preview. Nothing was changed.'); return true; }
  if (!(await ask(on ? 'Create it?' : 'Delete it?'))) { print('Nothing was changed.'); return false; }
  if (on) create(file); else remove(file);
  print('Done.');
  return true;
}

// The browsers that can show a page as an app, without tabs or address bar. null: the usual browser.
function browser(env = process.env) {
  if (process.platform === 'win32') {
    const dirs = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean);
    const f = ['Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe'].flatMap((p) => dirs.map((d) => path.join(d, p))).find(isFile);
    return f ? { file: f, args: [] } : null;
  }
  if (process.platform === 'darwin') {
    const name = ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].find((n) => ['/Applications', path.join(os.homedir(), 'Applications')].some((d) => isDir(path.join(d, `${n}.app`))));
    return name ? { file: 'open', args: ['-na', name, '--args'] } : null;
  }
  return ['google-chrome', 'google-chrome-stable', 'microsoft-edge', 'microsoft-edge-stable', 'chromium', 'chromium-browser', 'brave-browser'].map((n) => find(n)).find(Boolean) || null;
}
module.exports = { run, look, create, remove, browser };
