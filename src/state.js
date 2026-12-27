'use strict';
// Turns the saved events (plus, for Claude Code, its local session record) into what a card shows.
// Pure functions: they are tested without a server.
const MIN = 60e3, HOUR = 60 * MIN;
const NO_SIGNAL = 30 * MIN;  // "working" without any news for longer than this is no longer believed
const RESTS = 2 * HOUR;      // finished longer ago than this: resting
const DEMOTE = 30 * MIN;     // an unanswered closing question loses the main spot
const RETRY = 2 * MIN;      // an error that the AI may try again by itself is believed after this long
const HELPER = 30 * MIN;     // a chat that another AI called leaves this long after it became free
const STALE = 12 * HOUR;     // not known to be open, and still waiting after this long: it rests with the others
const HIDE = 7 * 24 * HOUR;  // closed or silent for longer than this: not shown (its data is deleted too, sessions.js)

const SILENT = 'No news for a while';

const ts = (e) => (e ? e.ts : 0);

function fromEvents(ev, now) {
  if (ev.error && ts(ev.recovered) >= ev.error.ts) ev = { ...ev, error: undefined };
  else if (ev.error && ev.error.retries && now - ev.error.ts < RETRY && ts(ev.exit) < ev.error.ts) ev = { ...ev, error: undefined, batch: { ts: Math.max(ev.error.ts, ts(ev.batch)) } };
  const active = Math.max(ts(ev.turn), ts(ev.step), ts(ev.batch), ts(ev.plan), ts(ev.wrapup));
  const ends = [ev.end, ev.error, ev.interrupted, ev.exit].filter(Boolean).sort((a, b) => b.ts - a.ts);
  const lastEnd = ends[0], endTs = ts(lastEnd);

  // Is it stopped in the middle of a task, waiting for the person?
  const pending = (w) => {
    if (!w) return false;
    if (Math.max(ts(ev.turn), ts(ev.batch), ts(ev.plan), endTs) > w.ts) return false;
    if (w.agent && ev.agent && ev.agent.agent === w.agent && ev.agent.ts > w.ts) return false;
    return ts(ev.step) <= w.ts + 1500;
  };
  // The general notice arrives seconds later and only says "permission": use it when nothing is more precise.
  const wait = [ev.permission, ev.step && ev.step.waits ? ev.step : null]
    .filter(pending).sort((a, b) => b.ts - a.ts)[0] || (pending(ev.notice) ? ev.notice : null);
  if (wait) return { state: 'waiting', step: wait.step, ts: wait.ts, midTask: true };

  if (endTs && endTs >= active) {
    // Closing or interrupting does not erase a question that was left pending.
    const end = ev.end && ev.end.ts >= active ? ev.end : null;
    if (end && lastEnd === ev.end && end.helpers > 0) {
      const t = Math.max(endTs, ts(ev.agent));
      if (now - t < NO_SIGNAL) return { state: 'working', step: 'Background work still running', ts: t, helpers: true };
    }
    if (ev.error && ev.error.ts >= active && ev.error.ts >= ts(end)) {
      if (ts(ev.seen) >= ev.error.ts) return { state: 'idle', step: ev.error.limit ? 'Stopped at the usage limit' : 'Stopped by an error', ts: ev.error.ts, dismissed: true, ...(ev.error.limit && !(ev.seen.dropped) ? { half: true } : {}) };
      return { state: 'waiting', ...(ev.error.limit ? { limit: true, half: true } : { error: true }), step: ev.error.limit ? 'Reached the usage limit' : 'Stopped by an error', ts: ev.error.ts };
    }
    if (end) {
      const question = end.question || (ev.wrapup && ev.wrapup.question && ev.wrapup.ts >= ts(ev.turn));
      return question && ts(ev.seen) < end.ts
        ? { state: 'waiting', step: 'Left you a question', ts: end.ts, question: true }
        : { state: 'done', step: 'Ready for what is next', ts: end.ts };
    }
    return { state: 'idle', step: lastEnd === ev.interrupted ? 'You stopped it' : 'Session closed', ts: endTs };
  }
  if (active) {
    const step = ev.step && ev.step.ts >= ts(ev.turn) ? ev.step.step : 'Thinking';
    return { state: 'working', step, ts: Math.max(active, ts(ev.agent)) };
  }
  return { state: 'idle', step: 'Just opened', ts: ts(ev.start) };
}

function planOf(ev) {
  const p = ev.plan;
  if (!p || !Array.isArray(p.steps) || !p.steps.length || p.ts < ts(ev.turn)) return null;
  const first = (s) => (p.steps.find((x) => x.s === s) || {}).t || null;
  return { done: p.steps.filter((x) => x.s === 'completed').length, total: p.steps.length, current: first('in_progress'), next: first('pending') };
}

// ev: { turn:{ts}, step:{ts,step}, ... }   record: local session record or null
// open: true / false / null (unknown)
function compute(ev, record, open, now) {
  let r = Object.keys(ev).some((k) => k !== 'origin' && k !== 'seen' && k !== 'record') ? fromEvents(ev, now) : null;

  // Closed, and without events of its own: what its record said the last time (sessions.js).
  if (!record && ev.record && !ev.turn && !ev.end && !(ev.exit && ev.exit.cleared)) {
    r = { state: ev.record.state === 'idle' ? 'done' : 'idle', step: ev.record.state === 'idle' ? 'Ready for what is next' : 'Session closed', ts: ev.record.ts };
  }
  if (record && record.ts) {
    const busy = record.state === 'busy';
    if (!r || (r.state === 'idle' && !ev.turn && !ev.end)) {
      r = busy ? { state: 'working', step: 'Working', ts: record.ts, basic: true }
        : record.state === 'waiting' ? { state: 'waiting', step: 'Needs something from you', ts: record.ts }
        : record.used ? { state: 'done', step: 'Ready for what is next', ts: record.ts }
        : { state: 'idle', step: 'Open, no task yet', ts: record.ts };
    } else if (record.state === 'idle' && r.state === 'working' && !r.helpers && record.ts > r.ts + 5000) {
      r = { state: 'done', step: 'Ready for what is next', ts: record.ts }; // the end event was lost
    } else if (busy && (r.state === 'done' || r.state === 'idle') && record.ts > r.ts + 5000) {
      r = { state: 'working', step: 'Working', ts: record.ts, basic: true };
    }
  }
  if (!r) return null;

  if (open === false) {
    if (!ev.turn && !ev.end && !ev.record) return null; // opened and closed without being used
    if (now - r.ts > HIDE || (ev.exit && ev.exit.cleared)) return null;
    if (r.state === 'working' || r.midTask) r = { state: 'idle', step: 'Session closed', ts: r.ts };
  } else if (open === null && now - r.ts > HIDE) return null;
  if (!open && r.state === 'waiting' && now - r.ts > STALE) r = { state: 'idle', step: r.step, ts: r.ts, ...(r.half ? { half: true } : {}) };

  if (r.state === 'working' && now - r.ts > NO_SIGNAL && !(record && record.state === 'busy')) r = { state: 'idle', step: SILENT, ts: r.ts };
  if (r.state === 'done' && now - r.ts > RESTS) r = { state: 'idle', step: 'Resting', ts: r.ts };

  const out = { state: r.state, step: r.step, ts: r.ts, plan: null }, plan = planOf(ev);
  if (r.question) { out.question = true; if (now - r.ts > DEMOTE) out.demoted = true; }
  if (r.limit) out.limit = true;
  if (r.error) out.error = true;
  if (r.half) out.half = true; // a spent limit stopped it, and it has not gone on (halfdone.js says when it can)
  if (r.dismissed) out.dismissed = true; // the person pressed "Got it" on what stopped it
  if (r.basic) out.basic = true; // no recent events: it only knows since when it works
  if (plan && r.state !== 'idle') {
    out.plan = { done: plan.done, total: plan.total };
    if (r.state !== 'done' && plan.next) out.next = plan.next;
    if (r.state === 'working' && plan.current) { out.detail = r.step; out.step = plan.current; }
  }
  return out;
}
// s: what compute() returned for a chat that another AI called. "No news" only counts as free from when it stopped being believed.
function leaves(s, now) {
  if (s.state !== 'done' && s.state !== 'idle') return false;
  return now - (s.step === SILENT ? s.ts + NO_SIGNAL : s.ts) >= HELPER;
}
module.exports = { compute, leaves, HELPER, NO_SIGNAL, RESTS, DEMOTE, STALE, HIDE };
