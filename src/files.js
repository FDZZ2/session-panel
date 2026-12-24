'use strict';
// Small file helpers shared by the server, the hook and the commands.
const fs = require('fs');
const path = require('path');

const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const list = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// Write to a temporary file and rename it, so a reader never sees half a file.
// Windows refuses the rename while another program has the file open: retry for a moment.
function writeJson(file, value, tries = 10, wait = 50) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value), { mode: 0o600 });
  for (let i = 0; ; i++) {
    try { return fs.renameSync(tmp, file); } catch (e) {
      if (i >= tries || !/^(EPERM|EACCES|EBUSY)$/.test(e.code)) { fs.rmSync(tmp, { force: true }); throw e; }
      pause(wait);
    }
  }
}

module.exports = { readJson, writeJson, list, alive, pause };
