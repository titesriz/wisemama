import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseSeriesAnswer,
  countAnswered,
  createSeriesAnswers,
  gradeSeries,
  seriesRecord,
  nextUnanswered,
  spreadSoundRounds,
} from './seriesEval.js';
import { appendSeriesRecord } from './seriesLog.js';

const word = (id) => ({ id, hanzi: `h${id}` });
const round = (id, questionType = 'char-to-translation') => ({
  correctWord: word(id), questionType, options: [word(id), word('w2'), word('w9')],
});

test('changing an answer counts one change; the same option again counts none', () => {
  let state = createSeriesAnswers();
  state = chooseSeriesAnswer(state, 0, 'a');
  assert.deepEqual(state.changes, {});
  state = chooseSeriesAnswer(state, 0, 'a');
  assert.deepEqual(state.changes, {});
  state = chooseSeriesAnswer(state, 0, 'b');
  state = chooseSeriesAnswer(state, 0, 'c');
  assert.equal(state.chosen[0], 'c');
  assert.equal(state.changes[0], 2);
  assert.equal(countAnswered(state, 3), 1);
});

test('grading: right, wrong and unanswered questions', () => {
  const rounds = [round('w1'), round('w2'), round('w3')];
  let state = createSeriesAnswers();
  state = chooseSeriesAnswer(state, 0, 'w1');
  state = chooseSeriesAnswer(state, 1, 'w9');
  const grade = gradeSeries(rounds, state);
  assert.equal(grade.correct, 1);
  assert.equal(grade.total, 3);
  assert.deepEqual(grade.items.map((item) => item.correct), [true, false, false]);
  assert.equal(grade.items[2].chosenId, null);
});

test('the record is one short line per question', () => {
  const rounds = [round('w1', 'sound-to-char'), round('w2')];
  let state = createSeriesAnswers();
  state = chooseSeriesAnswer(state, 0, 'w2');
  state = chooseSeriesAnswer(state, 0, 'w1');
  const record = seriesRecord({ sessionId: 's1', grade: gradeSeries(rounds, state), startedAt: 1000, endedAt: 61000 });
  assert.deepEqual(record, {
    sessionId: 's1',
    at: 61000,
    ms: 60000,
    ok: 1,
    n: 2,
    q: [['hw1', 'sound-to-char', 'hw1', 1, 1], ['hw2', 'char-to-translation', null, 0, 0]],
  });
});

test('the series journal keeps the last records only', () => {
  let store = {};
  for (let i = 0; i < 5; i += 1) store = appendSeriesRecord(store, 'p1', 'd1', { at: i }, 3);
  assert.deepEqual(store.p1.d1.map((r) => r.at), [2, 3, 4]);
  store = appendSeriesRecord(store, 'p1', 'd2', { at: 9 }, 3);
  assert.equal(store.p1.d1.length, 3);
  assert.equal(store.p1.d2.length, 1);
});

test('after an answer: the next question without one, then from the start; none when all are answered', () => {
  const state = { chosen: { 0: 'a', 2: 'c' }, changes: {} };
  assert.equal(nextUnanswered(state, 5, 0), 1);
  assert.equal(nextUnanswered(state, 5, 1), 3);
  assert.equal(nextUnanswered({ chosen: { 0: 'a', 1: 'b', 2: 'c', 4: 'e' }, changes: {} }, 5, 4), 3);
  assert.equal(nextUnanswered({ chosen: { 0: 'a', 1: 'b', 2: 'c', 3: 'd', 4: 'e' }, changes: {} }, 5, 2), null);
});

test('spreadSoundRounds: never two sound questions in a row when it can be helped', () => {
  const isSound = (round) => round.startsWith('S');
  const adjacent = (list) => list.some((round, index) => index > 0 && isSound(round) && isSound(list[index - 1]));
  assert.deepEqual(spreadSoundRounds(['O1', 'S1', 'S2', 'O2', 'O3'], isSound), ['O1', 'S1', 'O2', 'S2', 'O3']);
  assert.deepEqual(spreadSoundRounds(['O1', 'O2', 'S1', 'S2'], isSound), ['O1', 'S1', 'O2', 'S2']);
  assert.deepEqual(spreadSoundRounds(['S1', 'S2', 'S3', 'O1', 'O2'], isSound), ['S1', 'O1', 'S2', 'O2', 'S3']);
  assert.equal(adjacent(spreadSoundRounds(['S1', 'S2', 'O1', 'O2', 'O3'], isSound)), false);
  assert.deepEqual(spreadSoundRounds(['O1', 'O2', 'O3'], isSound), ['O1', 'O2', 'O3']);
  assert.equal(spreadSoundRounds(['S1', 'S2', 'S3', 'S4', 'O1'], isSound).length, 5);
});
