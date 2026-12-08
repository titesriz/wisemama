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

import { withoutHiddenVocab, charactersSeenBefore } from './vocabularyOrder.js';

test('hidden vocabulary: the hidden characters leave the list', () => {
  assert.deepEqual(withoutHiddenVocab(entries, ['大', '一']).map((e) => e.hanzi), ['数', '大家', '家']);
  assert.equal(withoutHiddenVocab(entries, []), entries);
  assert.equal(withoutHiddenVocab(entries, undefined), entries);
});

test('hidden vocabulary: the earlier lesson where a character was seen', () => {
  const l1 = { id: 'a', title: 'Leçon 1', cards: [{ hanzi: '一' }] };
  const l2 = { id: 'b', title: 'Leçon 2', cards: [{ hanzi: '你' }, { hanzi: '们' }] };
  const l3 = { id: 'c', title: 'Leçon 3', cards: [{ hanzi: '你' }, { hanzi: '们' }, { hanzi: '老' }] };
  const l4 = { id: 'd', title: 'Leçon 4', cards: [{ hanzi: '老' }] };
  assert.deepEqual([...charactersSeenBefore(l3, [l1, l2, l3, l4])], [['你', 'Leçon 2'], ['们', 'Leçon 2']]);
  assert.deepEqual([...charactersSeenBefore(l1, [l1, l2, l3, l4])], []);
});

test('lesson fiches: words woven after their last character, the curated order first', async () => {
  const { buildLessonWordSet } = await import('./vocabularyOrder.js');
  const lesson = {
    cards: ['大', '家', '都'].map((hanzi) => ({ hanzi })),
    vocabulary: [{ hanzi: '大家' }],
  };
  assert.deepEqual(buildLessonWordSet(lesson).map((e) => e.hanzi), ['大', '家', '大家', '都']);
  assert.deepEqual(
    buildLessonWordSet({ ...lesson, vocabularyOrder: ['都', '大家'] }).map((e) => e.hanzi),
    ['都', '大家', '大', '家'],
  );
  assert.deepEqual(
    buildLessonWordSet({ ...lesson, hiddenVocabulary: ['家'] }).map((e) => e.hanzi),
    ['大', '大家', '都'],
  );
});

test('lesson fiches: a one-character word added to a lesson gives one fiche, not two', async () => {
  const { buildLessonWordSet } = await import('./vocabularyOrder.js');
  // 鸟 is not in the text: the lesson lists it as a supplementary word, which
  // also brings its character card.
  const lesson = {
    cards: ['猫', '鱼', '鸟'].map((hanzi) => ({ hanzi })),
    vocabulary: [{ hanzi: '鸟', supplementary: true }],
  };
  assert.deepEqual(buildLessonWordSet(lesson).map((e) => e.hanzi), ['猫', '鱼', '鸟']);
  assert.deepEqual(buildLessonWordSet({ ...lesson, hiddenVocabulary: ['鸟'] }).map((e) => e.hanzi), ['猫', '鱼']);
});

test('lesson fiches: moving one fiche gives the whole new order', async () => {
  const { moveInLessonOrder } = await import('./vocabularyOrder.js');
  const lesson = { cards: ['一', '二', '三'].map((hanzi) => ({ hanzi })), vocabulary: [] };
  assert.deepEqual(moveInLessonOrder(lesson, '三', -1), ['一', '三', '二']);
  assert.deepEqual(moveInLessonOrder(lesson, '一', 1), ['二', '一', '三']);
  assert.deepEqual(moveInLessonOrder({ ...lesson, vocabularyOrder: ['三', '一', '二'] }, '二', -2), ['二', '三', '一']);
  assert.equal(moveInLessonOrder(lesson, '一', -1), null);
  assert.equal(moveInLessonOrder(lesson, '三', 1), null);
  assert.equal(moveInLessonOrder(lesson, '九', 1), null);
});
