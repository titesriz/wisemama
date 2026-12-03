import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LAST_ACTIVITY_KEY,
  isValidReplay,
  loadLastActivity,
  parseLastActivity,
  saveLastActivity,
  serializeLastActivity,
} from './lastActivity.js';

const memoryStorage = () => {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
};

test('last activity: only replayable descriptions are valid', () => {
  assert.equal(isValidReplay({ kind: 'lesson-text', lessonId: 'l1' }), true);
  assert.equal(isValidReplay({ kind: 'pick', intent: 'cloze', lessonId: 'l1' }), true);
  assert.equal(isValidReplay({ kind: 'match', source: 'hsk' }), true);
  assert.equal(isValidReplay({ kind: 'fn', name: 'openHskDeckFromLanding' }), true);
  assert.equal(isValidReplay({ kind: 'pick', lessonId: 'l1' }), false);
  assert.equal(isValidReplay({ kind: 'lesson-text' }), false);
  assert.equal(isValidReplay({ kind: 'other' }), false);
  assert.equal(isValidReplay(null), false);
});

test('last activity: the resume function is not stored, the description is', () => {
  const activity = {
    contentLabel: 'Leçon 1',
    modeLabel: 'Fiche',
    resume: () => {},
    replay: { kind: 'pick', intent: 'vocab', lessonId: 'l1' },
  };
  assert.deepEqual(serializeLastActivity(activity), {
    contentLabel: 'Leçon 1',
    modeLabel: 'Fiche',
    replay: { kind: 'pick', intent: 'vocab', lessonId: 'l1' },
  });
  assert.equal(serializeLastActivity({ contentLabel: 'x', resume: () => {} }), null);
});

test('last activity: survives a save and a load', () => {
  const storage = memoryStorage();
  const activity = { contentLabel: 'HSK1', modeLabel: 'Fiche', replay: { kind: 'fn', name: 'openHskDeckFromLanding' } };
  assert.equal(saveLastActivity(activity, storage), true);
  assert.deepEqual(loadLastActivity({}, storage), activity);
});

test('last activity: a removed lesson or broken data gives nothing', () => {
  const stored = JSON.stringify({ contentLabel: 'Leçon 9', replay: { kind: 'lesson-text', lessonId: 'gone' } });
  assert.equal(parseLastActivity(stored, { lessonExists: () => false }), null);
  assert.equal(parseLastActivity('not json'), null);
  assert.equal(parseLastActivity(null), null);
  const storage = memoryStorage();
  storage.setItem(LAST_ACTIVITY_KEY, '{"replay":{"kind":"fn"}}');
  assert.equal(loadLastActivity({}, storage), null);
});

test('last activity: a storage that refuses writes does not throw', () => {
  const refusing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  assert.equal(saveLastActivity({ replay: { kind: 'match', source: 'hsk' } }, refusing), false);
  assert.equal(loadLastActivity({}, refusing), null);
});
