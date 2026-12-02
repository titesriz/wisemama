import test from 'node:test';
import assert from 'node:assert/strict';
import { sortVocabByLessonOrder, sortVocabByTextAppearance } from './vocabularyOrder.js';

const entries = ['数', '大家', '大', '家', '一'].map((hanzi) => ({ hanzi }));
const text = '一、二。大家都来数一数。';

test('vocabulary order: the text order by default', () => {
  assert.deepEqual(sortVocabByTextAppearance(entries, text).map((e) => e.hanzi), ['一', '大家', '大', '家', '数']);
  assert.deepEqual(sortVocabByLessonOrder(entries, [], text).map((e) => e.hanzi), ['一', '大家', '大', '家', '数']);
});

test('vocabulary order: the curated order wins, the others after by the text', () => {
  assert.deepEqual(sortVocabByLessonOrder(entries, ['大', '家', '大家'], text).map((e) => e.hanzi), ['大', '家', '大家', '一', '数']);
  assert.deepEqual(sortVocabByLessonOrder(entries, ['数', '无'], text).map((e) => e.hanzi), ['数', '一', '大家', '大', '家'], 'an unknown hanzi in the order is ignored');
});
