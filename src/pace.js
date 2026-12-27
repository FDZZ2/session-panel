'use strict';
// At this pace, does a limit last until it resets? Everything comes from the real answers that usage.js gets.
// Pace: what was used since a day ago (an hour ago in a limit of a few hours), divided by that time. Without a reading that
// old, it counts from the beginning of the period, which the time of the reset tells and where nothing was used.
// The answers have gaps, because nobody asks while nobody looks: then it counts from the last one before the gap.
const HOUR = 3600e3, DAY = 24 * HOUR, OLD = HOUR, SAME = 10 * 60e3;
const SPENT = 99.5;

// "5 hours", "Week", "Week · Opus", "3 days", "90 min": the names that usage.js gives. Null: its length is not known.
function lengthOf(name) {
  if (/^Week( · .+)?$/.test(name)) return 7 * DAY;
  const m = /^(\d+) (days|hours|min)$/.exec(name);
  return m ? m[1] * { days: DAY, hours: HOUR, min: 60e3 }[m[2]] : null;
}
// back: how far it looks. least: with less time than this it is too soon to tell. For the long ones a whole day, so the night counts too.
const rule = (length) => (length >= 2 * DAY ? { back: DAY, least: DAY, apart: HOUR / 2 } : { back: length / 5, least: length / 15, apart: length / 75 });
const keyOf = (w) => [w.group, w.name].filter(Boolean).join(' / ');

// What is kept of each limit: { resetsAt, cut, points: [[time, used], ...] }, and only as far back as the pace needs.
function add(old, w, ts) {
  const length = lengthOf(w.name);
  if (!length || !w.resetsAt || w.resetsAt <= ts) return null;
  const now = [ts, w.used], same = !!old && Array.isArray(old.points) && old.points.length > 0 && Math.abs(old.resetsAt - w.resetsAt) < SAME && old.points.at(-1)[0] < ts;
  if (!same) return { resetsAt: w.resetsAt, points: [now] };
  // It went down before its time: somebody gave more room. What was used before does not count any more.
  if (w.used < old.points.at(-1)[1] - 1) return { resetsAt: w.resetsAt, cut: true, points: [now] };
  const { back, apart } = rule(length), points = old.points.slice();
  if (points.length > 1 && points.at(-1)[0] - points.at(-2)[0] < apart) points.pop();
  points.push(now);
  while (points.length > 1 && points[1][0] <= ts - back) points.shift(); // the first one is where the pace counts from
  return { resetsAt: w.resetsAt, ...(old.cut ? { cut: true } : {}), points };
}
const record = (old, windows, ts) => Object.fromEntries(windows.map((w) => [keyOf(w), add((old || {})[keyOf(w)], w, ts)]).filter(([, h]) => h));

// { lasts: true }, { out: time when it would run out }, { soon: true } when it is too soon to tell, or null: nothing to say.
function pace(h, w, now) {
  const length = lengthOf(w.name);
  if (!h || !length || h.resetsAt !== w.resetsAt || !(w.used > 0 && w.used < SPENT)) return null;
  const [ts, used] = h.points.at(-1), { back, least } = rule(length);
  if (now - ts > OLD) return null;
  const from = h.points[0][0] <= ts - back || h.cut ? h.points[0] : [h.resetsAt - length, 0];
  if (ts - from[0] < least) return { soon: true };
  const out = ts + (100 - used) * (ts - from[0]) / Math.max(0, used - from[1]);
  return out < h.resetsAt ? { out: Math.round(out) } : { lasts: true };
}
module.exports = { record, pace, keyOf, lengthOf, SPENT, OLD };
