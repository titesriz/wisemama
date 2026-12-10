import test from 'node:test';
import assert from 'node:assert/strict';
import { earlierLessonItems, facetCount, isTrackPack, knownBefore, lessonAcquisition, trackOptions } from './acquisitionReport.js';

const lesson = {
  sourceText: '一二',
  extraLevels: [{ sourceText: '十二。大家' }],
  characterRefs: ['一', '二'],
  vocabularyRefs: [{ hanzi: '十二' }, { hanzi: '大家' }],
  oralVocabulary: ['大家'],
};
const proof = (hanzi, facet, exercise, correct = true) => ({ hanzi, facet, exercise, correct });

test('each taught item with its facets; 🗣️ listed but not counted', () => {
  const report = lessonAcquisition(lesson, []);
  assert.deepEqual(report.items.map((item) => [item.hanzi, item.level, item.status]), [['一', 1, 'nouveau'], ['二', 1, 'nouveau'], ['十二', 2, 'nouveau'], ['大家', 2, 'oral']]);
  assert.deepEqual(Object.keys(report.items[0].facets), ['lire', 'signification', 'ecrire']);
  assert.deepEqual(Object.keys(report.items[2].facets), ['lire', 'signification']);
  assert.equal(report.total, 3);
});

test('counts: distinct exercises, plain successes for writing, capped at 3', () => {
  const proofs = [proof('一', 'lire', 'fiche'), proof('一', 'lire', 'fiche'), proof('一', 'lire', 'quiz'), proof('一', 'lire', 'evaluation', false)];
  assert.equal(facetCount(proofs, '一', 'lire'), 2);
  const writing = [1, 2, 3, 4].map(() => proof('一', 'ecrire', 'ecriture'));
  assert.equal(facetCount(writing, '一', 'ecrire'), 3);
});

test('a word acquired counts in the lesson total', () => {
  const proofs = ['evaluation', 'fiche', 'lecture'].map((exercise) => proof('十二', 'lire', exercise))
    .concat(['evaluation', 'fiche', 'quiz'].map((exercise) => proof('十二', 'signification', exercise)));
  const report = lessonAcquisition(lesson, proofs);
  assert.equal(report.items.find((item) => item.hanzi === '十二').status, 'acquis');
  assert.equal(report.acquired, 1);
});

test('knownBefore: what the earlier lessons of the pack made readable', () => {
  const read = (hanzi) => ['evaluation', 'fiche', 'lecture'].map((exercise) => proof(hanzi, 'lire', exercise));
  const lesson1 = { ...lesson, id: 'l1', packId: 'eli', order: 1 };
  const lesson2 = { id: 'l2', packId: 'eli', order: 2, sourceText: '二十', characterRefs: ['十'] };
  const otherPack = { ...lesson, id: 'h1', packId: 'hsk', order: 0, characterRefs: ['三'], sourceText: '三' };
  const proofs = [...read('十二'), ...read('三'), proof('一', 'lire', 'fiche')];
  // 十二 read (a word: its characters count), 一 not yet, 三 in another pack.
  assert.deepEqual([...knownBefore(lesson2, [lesson1, lesson2, otherPack], proofs)].sort(), ['二', '十'].sort());
  assert.equal(knownBefore(lesson1, [lesson1, lesson2], proofs).size, 0);
});

test('pack rules: track flag, writing list makes the rest « à reconnaître »', () => {
  assert.equal(isTrackPack({ id: 'eli', track: true }), true);
  assert.equal(isTrackPack({ id: 'core' }), false);
  const hskLesson = { characterRefs: ['爱', '吧', { hanzi: '八' }] };
  // 爱 and 八 are 书写字 (hsk1-official), 吧 is not.
  assert.deepEqual(trackOptions(hskLesson, { writing: 'hsk1-official' }), { recognizeOnly: ['吧'] });
  assert.deepEqual(trackOptions(hskLesson, { id: 'eli', track: true }), {});
});

test('earlierLessonItems: earlier lessons of the pack, the previous one first, no Bonus', () => {
  const l1 = { ...lesson, id: 'l1', packId: 'eli', order: 1 };
  const l2 = { id: 'l2', packId: 'eli', order: 2, sourceText: '人', characterRefs: ['人'] };
  const l3 = { id: 'l3', packId: 'eli', order: 3, sourceText: '大', characterRefs: ['大'] };
  const items = earlierLessonItems(l3, [l1, l2, l3, { ...l2, id: 'other', packId: 'hsk' }]);
  assert.deepEqual(items.map((item) => item.hanzi), ['人', '一', '二', '十二']);
  assert.equal(items[0].lessonId, 'l2');
});
