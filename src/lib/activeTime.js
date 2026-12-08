// Active session time (decisions of 2026-12-08): the time the child really
// uses the app. A touch or a key keeps the clock running; after IDLE_MS
// without any, it stops (that pause does not count) and restarts at the
// next touch. The app going to the background stops it at once. More than
// SESSION_GAP_MS without activity starts a new session. Pure helpers; the
// listening is in hooks/useActiveTime.js.
//
// A session is { s: start, l: last activity, a: active ms }; its time open
// is l - s. Kept KEEP_DAYS days.

export const IDLE_MS = 60 * 1000;
export const SESSION_GAP_MS = 15 * 60 * 1000;
export const KEEP_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

// One touch, key... at `now`. `paused`: the app was in the background since
// the last activity, so the time in between does not count.
export function recordActivity(sessions = [], now, { paused = false } = {}) {
  const last = sessions[sessions.length - 1];
  if (!last || now - last.l > SESSION_GAP_MS) {
    return [...trimSessions(sessions, now), { s: now, l: now, a: 0 }];
  }
  if (now <= last.l) return sessions;
  const gain = paused ? 0 : Math.min(now - last.l, IDLE_MS);
  return [...sessions.slice(0, -1), { ...last, l: now, a: last.a + gain }];
}

export function trimSessions(sessions = [], now) {
  const oldest = now - KEEP_DAYS * DAY_MS;
  return sessions.filter((session) => session.s >= oldest);
}

function dayKey(time, timeZone) {
  // en-CA formats as YYYY-MM-DD.
  return new Date(time).toLocaleDateString('en-CA', { timeZone });
}

/**
 * The last `days` days, most recent first, each with its sessions (by start
 * time): [{ key, date, activeMs, openMs, sessions }]. Days without a session
 * are kept, with 0.
 */
export function summarizeByDay(sessions = [], { now, days = 7, timeZone } = {}) {
  const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = now - i * DAY_MS;
    out.push({ key: dayKey(date, timeZone), date, activeMs: 0, openMs: 0, sessions: [] });
  }
  const byKey = new Map(out.map((day) => [day.key, day]));
  sessions.forEach((session) => {
    const day = byKey.get(dayKey(session.s, timeZone));
    if (!day) return;
    day.activeMs += session.a;
    day.openMs += session.l - session.s;
    day.sessions.push(session);
  });
  out.forEach((day) => day.sessions.sort((x, y) => x.s - y.s));
  return out;
}

// « 14 min », « 1 h 05 », « moins d'1 min ».
export function formatMinutes(ms) {
  const minutes = Math.round(ms / 60000);
  if (ms > 0 && minutes === 0) return "moins d'1 min";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}
