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

test('exit guard: asks through the registered asker only while in progress', async () => {
  const { askToLeave, setLeaveAsker } = await import('./exitGuard.js');
  const asked = [];
  const unregister = setLeaveAsker((leave) => asked.push(leave));
  let left = 0;
  askToLeave(() => { left += 1; });
  assert.equal(left, 1, 'nothing in progress: leaves at once');
  const release = markExerciseInProgress();
  askToLeave(() => { left += 1; });
  assert.equal(left, 1);
  assert.equal(asked.length, 1, 'in progress: asked first');
  asked[0]();
  assert.equal(left, 2, 'confirmed: leaves');
  release();
  unregister();
});

test('exit guard: says which kind is in progress, the latest first', async () => {
  const { inProgressKind } = await import('./exitGuard.js');
  assert.equal(inProgressKind(), null);
  const exercise = markExerciseInProgress();
  const game = markExerciseInProgress('game');
  assert.equal(inProgressKind(), 'game');
  game();
  assert.equal(inProgressKind(), 'exercise');
  exercise();
  assert.equal(inProgressKind(), null);
});
