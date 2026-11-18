import test from 'node:test';
import assert from 'node:assert/strict';
import { unsureOf, withStudyMark } from './studyMarks.js';

test('study marks: the last tap wins, per profile', () => {
  let store = {};
  store = withStudyMark(store, 'eli', '猫', 'unsure', 't1');
  store = withStudyMark(store, 'eli', '狗', 'unsure', 't2');
  store = withStudyMark(store, 'eli', '狗', 'known', 't3');
  store = withStudyMark(store, 'mia', '我', 'unsure', 't4');
  assert.deepEqual(unsureOf(store, 'eli', ['我', '狗', '猫']), ['猫']);
  assert.deepEqual(unsureOf(store, 'mia', ['我', '猫']), ['我']);
  assert.deepEqual(unsureOf(store, 'nobody', ['猫']), []);
});

test('study marks: bad input changes nothing', () => {
  const store = { eli: { 猫: { mark: 'unsure', at: 't1' } } };
  assert.equal(withStudyMark(store, '', '猫', 'known', 't2'), store);
  assert.equal(withStudyMark(store, 'eli', '', 'known', 't2'), store);
  assert.equal(withStudyMark(store, 'eli', '猫', 'maybe', 't2'), store);
});
