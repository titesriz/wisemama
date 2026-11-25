import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonTitlesByHanzi, lessonWordList } from './lessonIndex.js';

const lessons = [
  { title: 'Leçon 1', cards: [{ hanzi: '好', pinyin: 'hao3', french: 'bien' }], vocabulary: [{ hanzi: '你好', pinyin: 'nǐ hǎo', french: 'bonjour' }] },
  { title: 'Leçon 2', cards: [{ hanzi: '好', pinyin: 'hao3', translation: { fr: 'bon' } }, { hanzi: '妈' }] },
];

test('lesson index: the lessons of each word, in lesson order, once each', () => {
  const index = lessonTitlesByHanzi(lessons);
  assert.deepEqual(index.get('好'), ['Leçon 1', 'Leçon 2']);
  assert.deepEqual(index.get('你好'), ['Leçon 1']);
  assert.deepEqual(index.get('妈'), ['Leçon 2']);
  assert.equal(index.get('我'), undefined);
});

test('lesson index: the words of the lessons, the first meaning kept', () => {
  assert.deepEqual(lessonWordList(lessons), [
    { hanzi: '好', pinyin: 'hao3', french: 'bien', english: '' },
    { hanzi: '你好', pinyin: 'nǐ hǎo', french: 'bonjour', english: '' },
    { hanzi: '妈', pinyin: '', french: '', english: '' },
  ]);
});
