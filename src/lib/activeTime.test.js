import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDLE_MS, SESSION_GAP_MS, KEEP_DAYS, formatMinutes, recordActivity, summarizeByDay } from './activeTime.js';

const MIN = 60 * 1000;
const T0 = Date.UTC(2026, 11, 8, 9, 0, 0);

test('touches close together count fully; a long pause counts only up to the idle limit', () => {
  let s = recordActivity([], T0);
  s = recordActivity(s, T0 + 20 * 1000);
  s = recordActivity(s, T0 + 40 * 1000);
  assert.equal(s.length, 1);
  assert.equal(s[0].a, 40 * 1000);
  s = recordActivity(s, T0 + 40 * 1000 + 5 * MIN);
  assert.equal(s[0].a, 40 * 1000 + IDLE_MS);
  assert.equal(s[0].l - s[0].s, 40 * 1000 + 5 * MIN);
});

test('time in the background does not count', () => {
  let s = recordActivity([], T0);
  s = recordActivity(s, T0 + 30 * 1000, { paused: true });
  assert.equal(s[0].a, 0);
});

test('more than 15 minutes without activity starts a new session', () => {
  assert.equal(SESSION_GAP_MS, 15 * MIN);
  let s = recordActivity([], T0);
  s = recordActivity(s, T0 + 14 * MIN);
  assert.equal(s.length, 1);
  s = recordActivity(s, T0 + 14 * MIN + 16 * MIN);
  assert.equal(s.length, 2);
  assert.equal(s[1].a, 0);
});

test('sessions older than 90 days are dropped', () => {
  const old = [{ s: T0 - (KEEP_DAYS + 1) * 24 * 60 * MIN, l: T0 - (KEEP_DAYS + 1) * 24 * 60 * MIN, a: 1000 }];
  assert.equal(recordActivity(old, T0).length, 1);
});

test('summary by day, most recent first, empty days kept', () => {
  const sessions = [
    { s: T0, l: T0 + 10 * MIN, a: 8 * MIN },
    { s: T0 + 2 * 60 * MIN, l: T0 + 2 * 60 * MIN + 5 * MIN, a: 4 * MIN },
    { s: T0 - 2 * 24 * 60 * MIN, l: T0 - 2 * 24 * 60 * MIN + MIN, a: MIN },
  ];
  const days = summarizeByDay(sessions, { now: T0 + 3 * 60 * MIN, days: 3, timeZone: 'Europe/Paris' });
  assert.deepEqual(days.map((d) => [d.key, d.activeMs / MIN, d.sessions.length]), [
    ['2026-12-08', 12, 2],
    ['2026-12-07', 0, 0],
    ['2026-12-06', 1, 1],
  ]);
  assert.equal(days[0].openMs, 15 * MIN);
});

test('minutes for the parent', () => {
  assert.equal(formatMinutes(0), '0 min');
  assert.equal(formatMinutes(20 * 1000), "moins d'1 min");
  assert.equal(formatMinutes(14 * MIN), '14 min');
  assert.equal(formatMinutes(65 * MIN), '1 h 05');
});
