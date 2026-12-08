import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableLessonEvaluations } from './lessonEvaluations.js';

const keys = (groups) => groups.map((group) => `${group.key}:${group.items.map((item) => item.key).join(',')}`);

test('a full lesson offers every evaluation, grouped by skill', () => {
  const groups = availableLessonEvaluations({ words: 20, cloze: 5, tiles: 4, questions: 3, match: 3 });
  assert.deepEqual(keys(groups), [
    'recognize:quiz,series,quiz-listening,quiz-comprehension',
    'sentences:cloze,sentence-tiles,question-answer',
    'write:dictee',
    'match:match',
  ]);
});

test('exercises without content are left out, and empty groups too', () => {
  const groups = availableLessonEvaluations({ words: 8, cloze: 0, tiles: 2, questions: 0, match: 3 });
  assert.deepEqual(keys(groups), [
    'recognize:quiz,series,quiz-listening,quiz-comprehension',
    'sentences:sentence-tiles',
    'write:dictee',
    'match:match',
  ]);
  assert.deepEqual(availableLessonEvaluations({ words: 1 }), []);
});

test('onlyQuiz keeps the two quiz modes', () => {
  assert.deepEqual(keys(availableLessonEvaluations({ words: 8, tiles: 2 }, { onlyQuiz: true })), ['recognize:quiz,series']);
});
