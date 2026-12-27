'use strict';
// The chats that a spent limit left half done: can they go on already? Only with an answer that says so.
const { SPENT, OLD } = require('./pace.js');

// The limits that stop this chat. Antigravity has other ones for its Claude and GPT models, and a week can be of one model.
function limitsOf(card, source, usage) {
  const provider = { claude: 'Claude', codex: 'ChatGPT', antigravity: 'Gemini' }[source], model = card.model || '';
  if (!provider || (source === 'antigravity' && !model)) return null;
  const other = source === 'antigravity' && !model.startsWith('Gemini');
  const plan = usage.find((p) => p.provider === provider && !!p.group === other && p.state === 'ok');
  if (plan && !model && plan.windows.some((w) => w.name.includes(' · ') && w.used >= SPENT)) return null; // it could be that one
  return plan && { ts: plan.ts, windows: plan.windows.filter((w) => !w.name.includes(' · ') || model.includes(w.name.split(' · ')[1])) };
}
// { back: true }: there is room again. { until: time }: when it returns. {}: it is not known.
function when(card, source, usage, now) {
  const plan = limitsOf(card, source, usage);
  if (!plan) return {};
  const spent = plan.windows.filter((w) => w.used >= SPENT);
  if (spent.length) return spent.every((w) => w.resetsAt > now) ? { until: Math.max(...spent.map((w) => w.resetsAt)) } : {};
  // An answer from before the chat stopped says nothing about it, and an old one may not be true any more.
  return plan.ts > card.ts && now - plan.ts <= OLD && plan.windows.some((w) => typeof w.used === 'number') ? { back: true } : {};
}
const mark = (cards, usage, now) => { for (const c of cards) if (c.half) c.half = when(c, c._key.source, usage, now); };
module.exports = { mark, when };
