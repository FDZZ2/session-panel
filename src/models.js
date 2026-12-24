'use strict';
// Friendly model names: "Opus 5.6 · medium". Unknown ids show nothing instead of a guess.
const EFFORT = new Set(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function claude(id) {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?=$|[-[@])/.exec(id);
  return m ? `${cap(m[1])} ${m[2]}${m[3] ? '.' + m[3] : ''}` : null;
}
function openai(id) {
  const m = /^gpt-(\d+(?:\.\d+)?[a-z]?)((?:-[a-z]+){0,3})$/.exec(id);
  if (m) return `GPT-${m[1]}${m[2].split('-').filter(Boolean).map((x) => ' ' + cap(x)).join('')}`;
  return /^o\d(-[a-z]+)?$/.test(id) ? id : null;
}
function google(id) {
  const m = /^gemini-(\d+(?:\.\d+)?)((?:-[a-z]+){0,4})$/.exec(id);
  if (!m) return /^gemini-[a-z]+(-[a-z]+){0,3}$/.test(id) ? id.split('-').map(cap).join(' ') : null;
  const words = m[2].split('-').filter(Boolean), effort = EFFORT.has(words.at(-1)) ? words.pop() : null;
  return `Gemini ${m[1]}${words.map((x) => ' ' + cap(x)).join('')}${effort ? ` · ${effort}` : ''}`;
}
// Some tools already send a display name ("Gemini 4 Neon (High)"). Accept it only if it is plainly a model name.
const plain = (id) => (/^(Claude|Gemini|GPT)[ -][\w.() -]{1,40}$/.test(id) ? id : null);

function modelName(id) {
  const s = String(id || '');
  return claude(s) || openai(s.toLowerCase()) || google(s.toLowerCase()) || plain(s);
}

// events: the saved events of one session. The newest one wins: the model can change mid-session.
function modelOf(events) {
  const order = Object.values(events).sort((a, b) => b.ts - a.ts);
  const last = order.find((e) => e.model);
  const name = last && modelName(last.model);
  if (!name) return null;
  const withEffort = order.find((e) => e.effort && e.model === last.model);
  return withEffort && EFFORT.has(withEffort.effort) && !name.includes('·') ? `${name} · ${withEffort.effort}` : name;
}
module.exports = { modelName, modelOf, EFFORT };
