import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLesson, dictionaryGaps, parseLessonPage } from './notionLessonImport.js';

const page = [
  { type: 'paragraph', text: 'Comment retoucher…' },
  { type: 'heading', text: 'Texte 1' },
  { type: 'paragraph', text: '一、二、三。' },
  { type: 'heading', text: 'Texte 2' },
  { type: 'paragraph', text: '十二、二十。' },
  { type: 'paragraph', text: '' },
  { type: 'heading', text: 'Texte 3' },
  { type: 'paragraph', text: '一、二、三。' },
  { type: 'paragraph', text: '🗣️ 大家都来数一数。' },
  { type: 'heading', text: 'Vocabulaire' },
  { type: 'bullet', text: '一 · yī · un' },
  { type: 'bullet', text: '二 · èr · deux' },
  { type: 'bullet', text: '三 · sān · trois' },
  { type: 'heading', text: 'Vocabulaire supplémentaire ' },
  { type: 'bullet', text: '十二 · shí èr · douze' },
  { type: 'bullet', text: '🗣️ 大家 · dà jiā · tout le monde' },
  { type: 'heading', text: 'Récapitulatif (calculé par Claude, pour information)' },
  { type: 'bullet', text: 'Texte 1 — caractères nouveaux (3) : 一 二 三' },
];

test('parseLessonPage reads the texts, the oral lines and the vocabulary', () => {
  const parsed = parseLessonPage(page);
  assert.deepEqual(parsed.texts, ['一、二、三。', '十二、二十。', '一、二、三。\n大家都来数一数。']);
  assert.deepEqual(parsed.oralLines, ['大家都来数一数。']);
  assert.deepEqual(parsed.entries.map((entry) => entry.hanzi), ['一', '二', '三', '十二', '大家']);
  assert.deepEqual(parsed.entries[3], { hanzi: '十二', pinyin: 'shí èr', french: 'douze', supplementary: true, oral: false, level: 'lire', marked: false });
  assert.equal(parsed.entries[4].oral, true);
});

test('buildLesson keeps the other text characters as hidden cards', () => {
  const lesson = buildLesson(parseLessonPage(page), { id: 'lesson-eli-1', globalLessonId: 'g', order: 101, title: 'Leçon 1', packId: 'eli', now: 'now' });
  assert.equal(lesson.sourceText, '一、二、三。');
  assert.equal(lesson.extraLevels.length, 2);
  assert.deepEqual(lesson.characterRefs, ['一', '二', '三', '十', '大', '家', '都', '来', '数']);
  assert.deepEqual(lesson.hiddenVocabulary, ['十', '大', '家', '都', '来', '数']);
  assert.deepEqual(lesson.vocabularyRefs, [
    { hanzi: '十二', supplementary: true, level: 2 },
    { hanzi: '大家', supplementary: true, level: 3 },
  ]);
  assert.deepEqual(lesson.oralVocabulary, ['大家']);
  assert.deepEqual(lesson.oralLines, ['大家都来数一数。']);
  assert.equal(lesson.cardMap['一'], 'card-lesson-eli-1-u4e00');
});

test('buildLesson drops trailing empty texts only', () => {
  const lesson = buildLesson({ texts: ['一', '', ''], oralLines: [], entries: [] }, { id: 'x', order: 1, title: 't', packId: 'p', now: '' });
  assert.deepEqual(lesson.extraLevels, []);
});

test('dictionaryGaps lists what is missing and where meanings differ', () => {
  const entries = parseLessonPage(page).entries;
  const gaps = dictionaryGaps(entries, { 一: { french: 'un' }, 二: { french: 'deux (2)' } }, new Map([['十二', { french: 'douze' }]]));
  assert.deepEqual(gaps.missingCharacters.map((entry) => entry.hanzi), ['三']);
  assert.deepEqual(gaps.missingWords.map((entry) => entry.hanzi), ['大家']);
  assert.deepEqual(gaps.differentMeanings, [{ hanzi: '二', dictionary: 'deux (2)', notion: 'deux' }]);
});

test('⭐ lines and the « Bonus » section are Bonus, like 🗣️', () => {
  const parsed = parseLessonPage([
    { type: 'heading', text: 'Texte 1' },
    { type: 'paragraph', text: '我家有四口人。' },
    { type: 'paragraph', text: '⭐妈妈的妈妈是外婆。' },
    { type: 'heading', text: 'Vocabulaire' },
    { type: 'bullet', text: '家 · jiā · famille' },
    { type: 'heading', text: 'Bonus ' },
    { type: 'bullet', text: '外婆 · wài pó · grand-mère' },
    { type: 'bullet', text: '⭐气球 · qì qiú · ballon' },
  ]);
  assert.deepEqual(parsed.texts[0].split(String.fromCharCode(10)), ['我家有四口人。', '妈妈的妈妈是外婆。']);
  assert.deepEqual(parsed.oralLines, ['妈妈的妈妈是外婆。']);
  assert.deepEqual(parsed.entries.map((entry) => [entry.hanzi, entry.oral]), [['家', false], ['外婆', true], ['气球', true]]);
});
