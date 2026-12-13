import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDLE_MS } from './activeTime.js';
import { KEEP_PER_LESSON, OPENING_MS, finishReading, worthKeeping, startReading, withActivity, withEndReached, withPinyinMode, withReading, withTap } from './readingLog.js';

const T0 = Date.UTC(2026, 11, 13, 9, 0, 0);
const S = 1000;

test('the time in each pinyin mode is kept, not only the changes', () => {
  let reading = startReading({ at: T0, level: 2, step: 'lire', mode: 'all' });
  reading = withPinyinMode(reading, 'none', T0 + 30 * S);
  reading = withPinyinMode(reading, 'all', T0 + 50 * S);
  const record = finishReading(reading, T0 + 60 * S, { validated: true });
  assert.deepEqual(record.pinyinMs, { all: 40 * S, none: 20 * S });
  assert.equal(record.pinyinStart, 'all');
  assert.deepEqual(record.pinyinChanges, [{ t: 30 * S, mode: 'none' }, { t: 50 * S, mode: 'all' }]);
  assert.equal(record.durationMs, 60 * S);
  assert.equal(record.level, 2);
  assert.equal(record.step, 'lire');
  assert.equal(record.validated, true);
});

test('choosing the mode already on changes nothing', () => {
  const reading = startReading({ at: T0, mode: 'new' });
  assert.equal(withPinyinMode(reading, 'new', T0 + S), reading);
});

test('active time counts a long pause only up to the idle limit', () => {
  let reading = startReading({ at: T0 });
  reading = withActivity(reading, T0 + 10 * S);
  reading = withActivity(reading, T0 + 10 * S + 5 * IDLE_MS);
  const record = finishReading(reading, T0 + 10 * S + 5 * IDLE_MS + 2 * S);
  assert.equal(record.activeMs, 10 * S + IDLE_MS + 2 * S);
  assert.equal(record.validated, false);
});

test('taps and the end of the text are recorded once', () => {
  let reading = startReading({ at: T0 });
  reading = withTap(reading, 'char', T0 + S);
  reading = withTap(reading, 'char', T0 + 2 * S);
  reading = withTap(reading, 'word', T0 + 3 * S);
  reading = withEndReached(reading, T0 + 40 * S);
  reading = withEndReached(reading, T0 + 50 * S);
  const record = finishReading(reading, T0 + 60 * S);
  assert.equal(record.charTaps, 2);
  assert.equal(record.wordTaps, 1);
  assert.equal(record.reachedEnd, true);
  assert.equal(record.reachedEndMs, 40 * S);
});

test('a text closed before its end says so', () => {
  const record = finishReading(startReading({ at: T0 }), T0 + 5 * S);
  assert.equal(record.reachedEnd, false);
  assert.equal(record.reachedEndMs, null);
});

test('the store keeps the records per profile and lesson, the latest ones', () => {
  let store = withReading({}, 'p1', 'lesson-1', { at: 1 });
  store = withReading(store, 'p1', 'lesson-2', { at: 2 });
  store = withReading(store, 'p2', 'lesson-1', { at: 3 });
  assert.deepEqual(store.p1['lesson-1'], [{ at: 1 }]);
  assert.deepEqual(store.p1['lesson-2'], [{ at: 2 }]);
  for (let i = 0; i < KEEP_PER_LESSON + 5; i += 1) store = withReading(store, 'p1', 'lesson-1', { at: 100 + i });
  assert.equal(store.p1['lesson-1'].length, KEEP_PER_LESSON);
  assert.equal(store.p1['lesson-1'].at(-1).at, 100 + KEEP_PER_LESSON + 4);
});

test('the page setting its mode at the opening is the start mode, not a change', () => {
  let reading = startReading({ at: T0, mode: 'all' });
  reading = withPinyinMode(reading, 'new', T0 + OPENING_MS - 100);
  reading = withPinyinMode(reading, 'none', T0 + 10 * S);
  const record = finishReading(reading, T0 + 20 * S);
  assert.equal(record.pinyinStart, 'new');
  assert.deepEqual(record.pinyinMs, { new: 10 * S, none: 10 * S });
  assert.deepEqual(record.pinyinChanges, [{ t: 10 * S, mode: 'none' }]);
});

test('an opening of less than a second, untouched and not validated, is not kept', () => {
  assert.equal(worthKeeping(finishReading(startReading({ at: T0 }), T0 + 200)), false);
  assert.equal(worthKeeping(finishReading(startReading({ at: T0 }), T0 + 200, { validated: true })), true);
  assert.equal(worthKeeping(finishReading(withTap(startReading({ at: T0 }), 'char', T0 + 100), T0 + 200)), true);
  assert.equal(worthKeeping(finishReading(startReading({ at: T0 }), T0 + 5 * S)), true);
});
