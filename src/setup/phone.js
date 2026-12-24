'use strict';
// See docs/phone.md. Allows one Tailscale account to open the panel. Only a fingerprint of it is stored,
// and nothing changes in Tailscale itself.
const { execFileSync } = require('child_process');
const { find } = require('../programs.js');
const { fingerprint } = require('../access.js');
const config = require('../config.js');

async function run(mode, { ask }) {
  if (mode === 'off') { config.save({ owner: undefined }); console.log('Only this computer can open the panel now. To stop publishing it, also run: tailscale serve reset'); return; }
  if (mode !== 'on') { console.error('Use: phone on, or phone off. Read docs/phone.md first.'); process.exitCode = 1; return; }
  const t = find('tailscale') || (process.platform === 'win32' ? { file: 'C:\\Program Files\\Tailscale\\tailscale.exe', args: [] } : { file: '/Applications/Tailscale.app/Contents/MacOS/Tailscale', args: [] });
  let user;
  try { const s = JSON.parse(execFileSync(t.file, ['status', '--json'], { encoding: 'utf8', maxBuffer: 1e8, windowsHide: true })); user = s.User[s.Self.UserID].LoginName; } catch { /* below */ }
  if (!user) { console.error('Tailscale did not say which account is signed in. Is it installed and connected?'); process.exitCode = 1; return; }
  if (!(await ask(`Allow the Tailscale account ${user} to open this panel?`))) { console.log('Nothing was changed.'); return; }
  config.save({ owner: fingerprint(user) });
  console.log('Done. Only that account can open it. The next step is in docs/phone.md.');
}
module.exports = { run };
