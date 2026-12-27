'use strict';
// Where everything lives. PANEL_DATA lets tests use a throwaway folder.
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = process.env.PANEL_DATA ? path.resolve(process.env.PANEL_DATA) : path.join(ROOT, 'data');

module.exports = {
  ROOT,
  DATA,
  PUBLIC: path.join(ROOT, 'public'),
  HOOK: path.join(ROOT, 'hooks', 'event.js'),
  SESSIONS: path.join(DATA, 'sessions'),
  BOSS: path.join(DATA, 'boss'),
  PROJECTS: path.join(DATA, 'projects.json'),
  DESIGNS: path.join(DATA, 'designs.json'),
  CONFIG: path.join(DATA, 'config.json'),
  USAGE: path.join(DATA, 'usage.json'),
  HISTORY: path.join(DATA, 'usage-history.json'),
};
