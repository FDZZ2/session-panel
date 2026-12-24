'use strict';
// Optional: start the panel when the person signs in. It is one file in the place each system reads for that.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT } = require('../paths.js');

const PANEL = path.join(ROOT, 'bin', 'panel.js');
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function entry(platform = process.platform, home = process.env.PANEL_HOME || os.homedir(), node = process.execPath, panel = PANEL) {
  if (/["\r\n]/.test(node + panel)) throw new Error('The folder of the panel has a character that cannot be used here');
  if (platform === 'win32') {
    const appdata = process.env.PANEL_HOME ? path.join(home, 'AppData', 'Roaming') : process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return {
      file: path.join(appdata, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'session-panel.vbs'),
      // UTF-16 so that a folder with accents works.
      text: `CreateObject("WScript.Shell").Run """${node}"" ""${panel}"" start --no-open", 0, False\r\n`, encoding: 'utf16le', bom: true,
    };
  }
  if (platform === 'darwin') {
    return {
      file: path.join(home, 'Library', 'LaunchAgents', 'local.session-panel.plist'),
      text: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n`
        + `  <key>Label</key><string>local.session-panel</string>\n  <key>ProgramArguments</key><array><string>${xml(node)}</string><string>${xml(panel)}</string><string>serve</string></array>\n`
        + `  <key>RunAtLoad</key><true/>\n</dict></plist>\n`, encoding: 'utf8',
    };
  }
  const arg = (s) => `"${s.replace(/[\\`$]/g, '\\$&').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`;
  return {
    file: path.join(process.env.PANEL_HOME ? path.join(home, '.config') : process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'autostart', 'session-panel.desktop'),
    text: `[Desktop Entry]\nType=Application\nName=Session Panel\nExec=${arg(node)} ${arg(panel)} start --no-open\nTerminal=false\n`, encoding: 'utf8',
  };
}
async function run(on, { ask, print = console.log, dryRun = false }) {
  const e = entry(), there = fs.existsSync(e.file);
  if (!on && !there) { print('The panel does not start by itself. Nothing to change.'); return true; }
  print(on ? `The panel would start when you sign in. This file would be ${there ? 'replaced' : 'created'}:\n${e.file}\n\n${e.text}` : `This file would be deleted, and the panel would no longer start by itself:\n${e.file}`);
  if (dryRun) { print('This was only a preview. Nothing was changed.'); return true; }
  if (!(await ask(on ? 'Create it?' : 'Delete it?'))) { print('Nothing was changed.'); return false; }
  if (on) { fs.mkdirSync(path.dirname(e.file), { recursive: true }); fs.writeFileSync(e.file, (e.bom ? '\uFEFF' : '') + e.text, e.encoding); } else fs.rmSync(e.file, { force: true });
  print(on ? 'Done. The panel will start the next time you sign in.' : 'Done.');
  return true;
}
module.exports = { run, entry };
