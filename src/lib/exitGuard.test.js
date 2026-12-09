import test from 'node:test';
import assert from 'node:assert/strict';
import { isExerciseInProgress, markExerciseInProgress } from './exitGuard.js';

test('exit guard: on while any exercise is in progress, released once each', () => {
  assert.equal(isExerciseInProgress(), false);
  const a = markExerciseInProgress();
  const b = markExerciseInProgress();
  a();
  a();
  assert.equal(isExerciseInProgress(), true, 'b still running; a released only once');
  b();
  assert.equal(isExerciseInProgress(), false);
});
