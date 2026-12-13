/**
 * How a lesson text was read (Anna, 2026-12-13): with or without pinyin
 * (the time in each mode, not only the changes), the time spent, whether
 * the end of the text was reached and whether the child validated
 * (« J'ai lu la leçon », « Je sais lire sans pinyin »). One record per
 * opening of a text, per profile and lesson. Pure helpers, then the store.
 *
 * Record: { at, end, level, step, durationMs, activeMs, pinyinStart,
 * pinyinMs: { all, new, tone, none }, pinyinChanges: [{ t, mode }],
 * charTaps, wordTaps, tapped, reachedEnd, reachedEndMs, validated }.
 * tapped: the lesson's words and characters the child tapped (hanzi).
 * t and reachedEndMs are counted from `at`.
 */

import { IDLE_MS } from './activeTime.js';

export const READING_LOG_KEY = 'wisemama-reading-log-v1';
export const KEEP_PER_LESSON = 200;

// A new reading, opened at `at` with the pinyin `mode`.
export function startReading({ at, level = 1, step = null, mode = 'all' }) {
  return {
    at,
    level,
    step,
    pinyinStart: mode,
    mode,
    modeSince: at,
    pinyinMs: {},
    pinyinChanges: [],
    lastActivity: at,
    activeMs: 0,
    charTaps: 0,
    wordTaps: 0,
    reachedEndMs: null,
  };
}

// A touch, a scroll... at `now`: counts as active time up to IDLE_MS since
// the last one (same rule as the session time, activeTime.js).
export function withActivity(reading, now) {
  if (now <= reading.lastActivity) return reading;
  return {
    ...reading,
    lastActivity: now,
    activeMs: reading.activeMs + Math.min(now - reading.lastActivity, IDLE_MS),
  };
}

function closeMode(reading, now) {
  const spent = Math.max(0, now - reading.modeSince);
  return { ...reading.pinyinMs, [reading.mode]: (reading.pinyinMs[reading.mode] || 0) + spent };
}

// The page setting its own mode right at the opening (the track's mode for
// this text) is the start mode, not a change by the child.
export const OPENING_MS = 500;

export function withPinyinMode(reading, mode, now) {
  if (mode === reading.mode) return reading;
  if (!reading.pinyinChanges.length && now - reading.at < OPENING_MS) {
    return { ...reading, pinyinStart: mode, mode, modeSince: reading.at };
  }
  return {
    ...withActivity(reading, now),
    pinyinMs: closeMode(reading, now),
    mode,
    modeSince: now,
    pinyinChanges: [...reading.pinyinChanges, { t: now - reading.at, mode }],
  };
}

export function withTap(reading, kind, now) {
  const next = withActivity(reading, now);
  return kind === 'word' ? { ...next, wordTaps: next.wordTaps + 1 } : { ...next, charTaps: next.charTaps + 1 };
}

export function withEndReached(reading, now) {
  if (reading.reachedEndMs !== null) return reading;
  return { ...reading, reachedEndMs: now - reading.at };
}

// The record kept for a reading closed at `now`.
export function finishReading(reading, now, { validated = false, tapped = [] } = {}) {
  const active = withActivity(reading, now);
  return {
    at: reading.at,
    end: now,
    level: reading.level,
    step: reading.step,
    durationMs: Math.max(0, now - reading.at),
    activeMs: active.activeMs,
    pinyinStart: reading.pinyinStart,
    pinyinMs: closeMode(reading, now),
    pinyinChanges: reading.pinyinChanges,
    charTaps: reading.charTaps,
    wordTaps: reading.wordTaps,
    tapped,
    reachedEnd: reading.reachedEndMs !== null,
    reachedEndMs: reading.reachedEndMs,
    validated,
  };
}

// A record worth keeping: validated, or open a second at least, or touched.
export function worthKeeping(record) {
  return Boolean(record) && (record.validated || record.durationMs >= 1000 || record.charTaps + record.wordTaps > 0);
}

// Pure: the store with the record added (the oldest dropped past the cap).
export function withReading(store, profileId, lessonId, record) {
  const profileStore = store?.[profileId] || {};
  const list = [...(profileStore[lessonId] || []), record].slice(-KEEP_PER_LESSON);
  return { ...store, [profileId]: { ...profileStore, [lessonId]: list } };
}

function readStore() {
  try {
    const raw = localStorage.getItem(READING_LOG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveReading(profileId, lessonId, record) {
  if (!profileId || !lessonId || !worthKeeping(record)) return;
  try {
    localStorage.setItem(READING_LOG_KEY, JSON.stringify(withReading(readStore(), profileId, lessonId, record)));
  } catch {
    // Best-effort only - never break the lesson over storage.
  }
}

export function getReadings(profileId, lessonId) {
  if (!profileId || !lessonId) return [];
  return readStore()[profileId]?.[lessonId] || [];
}
