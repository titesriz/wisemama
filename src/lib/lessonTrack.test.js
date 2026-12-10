import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonTrack, TRACK_STEPS } from './lessonTrack.js';

// Leçon 1 of « Leçons de Eli », shortened.
const lesson = {
  sourceText: '一、二、三、十。',
  extraLevels: [
    { sourceText: '十二、二十。' },
    { sourceText: '一、二、三。\n大家都来数一数。' },
  ],
  characterRefs: ['一', '二', '三', '十', '大', '家'],
  hiddenVocabulary: [],
  vocabularyRefs: [{ hanzi: '十二' }, { hanzi: '二十' }, { hanzi: '大家' }],
  vocabularyOrder: ['一', '二', '三', '十', '十二', '二十', '大', '家', '大家'],
  oralVocabulary: ['大', '家', '大家'],
};

test('text 1 introduces the characters, in « Nouveaux » pinyin, with every step', () => {
  const [text1] = lessonTrack(lesson, { recognizeOnly: ['三'] });
  assert.equal(text1.pinyinMode, 'new');
  assert.deepEqual(text1.newCharacters, ['一', '二', '三', '十']);
  assert.deepEqual(text1.toWrite, ['一', '二', '十']);
  assert.deepEqual(text1.recognizeOnly, ['三']);
  assert.deepEqual(text1.steps, TRACK_STEPS);
});

test('text 2 brings only words: « Nouveaux » pinyin, nothing to write, evaluation on texts 1 and 2', () => {
  const [, text2] = lessonTrack(lesson);
  assert.equal(text2.pinyinMode, 'new');
  assert.deepEqual(text2.newCharacters, []);
  assert.deepEqual(text2.newWords, ['十二', '二十']);
  assert.deepEqual(text2.toWrite, []);
  assert.deepEqual(text2.steps, ['lire', 'vocabulaire', 'fiches', 'evaluation', 'relire']);
  assert.deepEqual(text2.evaluation, ['一', '二', '三', '十', '十二', '二十']);
});

test('a text with only oral novelties skips the learning steps and opens without pinyin', () => {
  const [, , text3] = lessonTrack(lesson);
  assert.deepEqual(text3.oral, ['大', '家', '大家']);
  assert.deepEqual(text3.newCharacters, []);
  assert.equal(text3.pinyinMode, 'none');
  assert.deepEqual(text3.steps, ['lire', 'evaluation', 'relire']);
  assert.equal(text3.evaluation.includes('大家'), false);
});

test('hidden characters (taught in an earlier lesson) are never new', () => {
  const track = lessonTrack({ sourceText: '你好', characterRefs: ['你', '好'], hiddenVocabulary: ['你'], vocabularyRefs: [] });
  assert.deepEqual(track[0].newCharacters, ['好']);
  assert.equal(track.length, 1);
});

test('a lesson as loaded by the app (cards, no characterRefs) has the same track', () => {
  const loaded = { sourceText: '一二', cards: [{ hanzi: '一' }, { hanzi: '二' }], vocabularyRefs: [] };
  assert.deepEqual(lessonTrack(loaded)[0].newCharacters, ['一', '二']);
});

test('a text whose new characters are all « à reconnaître » has no writing step', () => {
  const [text1] = lessonTrack(lesson, { recognizeOnly: ['一', '二', '三', '十'] });
  assert.deepEqual(text1.toWrite, []);
  assert.equal(text1.steps.includes('ecriture'), false);
  assert.equal(text1.steps.includes('fiches'), true);
});
