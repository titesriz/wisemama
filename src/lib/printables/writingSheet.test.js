import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWritingSheetRows, writingSheetCells, WRITING_SHEET_SIZES } from './writingSheet.js';

const lesson = {
  cards: [
    { hanzi: '猫', pinyin: 'māo', french: 'chat', english: 'cat' },
    { hanzi: '狗', pinyin: 'gǒu', french: '', english: 'dog' },
    { hanzi: '鸟', pinyin: 'niǎo', french: 'oiseau' },
    { hanzi: '，' },
  ],
  vocabulary: [{ hanzi: '猫狗', pinyin: 'māo gǒu', french: 'chats et chiens' }],
};

test('writing sheet of the chosen characters: lesson order, a word split, unknown ones last', () => {
  assert.deepEqual(buildWritingSheetRows(lesson, ['鸟', '猫', '龙', '，']).map((row) => row.hanzi), ['猫', '鸟', '龙']);
  assert.deepEqual(buildWritingSheetRows(lesson, ['猫狗']).map((row) => row.hanzi), ['猫', '狗']);
  assert.deepEqual(buildWritingSheetRows(lesson, ['龙'])[0], { hanzi: '龙', pinyin: '', meaning: '' });
  assert.deepEqual(buildWritingSheetRows(lesson, []), []);
});

test('writing sheet: one row per character, words and punctuation left out', () => {
  assert.deepEqual(buildWritingSheetRows(lesson), [
    { hanzi: '猫', pinyin: 'māo', meaning: 'chat' },
    { hanzi: '狗', pinyin: 'gǒu', meaning: 'dog' },
    { hanzi: '鸟', pinyin: 'niǎo', meaning: 'oiseau' },
  ]);
});

test('writing sheet: follows the fiche order and leaves hidden characters out', () => {
  const rows = buildWritingSheetRows({ ...lesson, vocabularyOrder: ['鸟', '猫'], hiddenVocabulary: ['狗'] });
  assert.deepEqual(rows.map((row) => row.hanzi), ['鸟', '猫']);
  assert.deepEqual(buildWritingSheetRows(null), []);
});

test('writing sheet: a model box, boxes to trace, then empty boxes, fitting an A4 width', () => {
  assert.deepEqual(writingSheetCells('large'), ['model', 'trace', 'trace', 'trace', ...Array(6).fill('blank')]);
  assert.equal(writingSheetCells('small').length, 13);
  assert.deepEqual(writingSheetCells('unknown'), writingSheetCells('large'));
  Object.values(WRITING_SHEET_SIZES).forEach(({ boxMm, boxes }) => assert.ok(boxMm * boxes <= 186));
});
