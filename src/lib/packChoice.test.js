import test from 'node:test';
import assert from 'node:assert/strict';
import { currentLessonOf, lessonSummary, neighbourStep, orderPacks, packDisplay, trackSequence } from './packChoice.js';

test('pack buttons: picture, difficulty, the pack needed first', () => {
  const packs = [{ id: 'eli', name: 'Leçons de Eli' }, { id: 'next', name: 'Suite', requires: 'eli' }, { id: 'x', emoji: '🚀', difficulty: 3 }];
  assert.deepEqual(packDisplay(packs[0], packs), { emoji: '🌸', difficulty: 1, requires: '' });
  assert.deepEqual(packDisplay(packs[1], packs), { emoji: '📦', difficulty: 2, requires: 'Leçons de Eli' });
  assert.deepEqual(packDisplay(packs[2], packs), { emoji: '🚀', difficulty: 3, requires: '' });
});

test('a pack opens on the lesson in progress, else its first', () => {
  const lessons = [{ id: 'a' }, { id: 'b' }];
  assert.equal(currentLessonOf(lessons, 'b'), 'b');
  assert.equal(currentLessonOf(lessons, 'elsewhere'), 'a');
  assert.equal(currentLessonOf([], 'b'), '');
});

const texts = [
  { level: 1, steps: ['lire', 'fiches', 'evaluation'], done: { lire: true }, complete: false },
  { level: 2, steps: ['lire', 'relire'], done: {}, complete: false },
];

test('the step bar: steps in order across texts, back and forth', () => {
  assert.equal(trackSequence(texts).length, 5);
  assert.deepEqual(neighbourStep(texts, { level: 1, step: 'evaluation' }, 1), { level: 2, step: 'lire' });
  assert.deepEqual(neighbourStep(texts, { level: 2, step: 'lire' }, -1), { level: 1, step: 'evaluation' });
  assert.equal(neighbourStep(texts, { level: 1, step: 'lire' }, -1), null);
  assert.equal(neighbourStep(texts, { level: 2, step: 'relire' }, 1), null);
  assert.equal(neighbourStep(texts, { level: 9, step: 'lire' }, 1), null);
});

test('a lesson line: not started, in progress, done', () => {
  assert.equal(lessonSummary({ texts: [{ ...texts[0], done: {} }], current: 0 }).label, 'Pas commencée');
  assert.equal(lessonSummary({ texts, current: 0 }).label, 'Texte 1 · 1 / 3 étapes');
  assert.deepEqual(lessonSummary({ texts: [{ ...texts[0], complete: true }], current: -1 }), { complete: true, label: '✓ Terminée' });
  assert.equal(lessonSummary(null).label, '');
});

test('orderPacks: the pack in progress, then the one recommended next, then the rest', () => {
  const packs = [
    { id: 'hsk1', difficulty: 2 },
    { id: 'core' },
    { id: 'eli' },
    { id: 'after-eli', requires: 'eli' },
  ];
  const { packs: ordered, nextId } = orderPacks(packs, 'eli');
  assert.deepEqual(ordered.map((pack) => pack.id), ['eli', 'after-eli', 'core', 'hsk1']);
  assert.equal(nextId, 'after-eli');
  // Nothing requires it: the next by difficulty.
  assert.deepEqual(orderPacks(packs, 'core').packs.map((pack) => pack.id).slice(0, 2), ['core', 'eli']);
  // No pack in progress: by difficulty, no recommendation.
  assert.equal(orderPacks(packs, '').nextId, '');
  assert.equal(orderPacks(packs, '').packs[0].difficulty, undefined);
});
