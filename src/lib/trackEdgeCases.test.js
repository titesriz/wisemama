// Edge cases of the track for the lessons to come (Eli 5+, HSK): a Notion
// page as the importer reads it -> pack lesson -> track -> progress.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLesson, parseLessonPage } from './notionLessonImport.js';
import { lessonTrack } from './lessonTrack.js';
import { trackProgress } from './trackProgress.js';

const page = (texts, vocabulary = [], extra = []) => [
  ...texts.flatMap((lines, index) => [{ type: 'heading', text: `Texte ${index + 1}` }, ...lines.map((text) => ({ type: 'paragraph', text }))]),
  { type: 'heading', text: 'Vocabulaire' },
  ...vocabulary.map((text) => ({ type: 'bullet', text })),
  { type: 'heading', text: 'Vocabulaire supplémentaire' },
  ...extra.map((text) => ({ type: 'bullet', text })),
];
const lessonOf = (blocks) => buildLesson(parseLessonPage(blocks), { id: 'l5', globalLessonId: 'g', order: 105, title: 'Leçon 5', packId: 'eli', now: '2026-12-10' });
const reading = (level) => ({ questionType: 'text-reading', level, correct: true, hanzi: '' });

test('a review text 1 (nothing new): no Évaluation, done once read again without pinyin', () => {
  // 你 and 好 were taught earlier: not in the vocabulary, so hidden.
  const lesson = lessonOf(page([['你好！'], ['你好，老师。']], ['老 · lǎo · vieux', '师 · shī · maître'], ['老师 · lǎo shī · professeur']));
  const [text1, text2] = lessonTrack(lesson);
  assert.deepEqual(text1.newCharacters, []);
  assert.deepEqual(text1.steps, ['lire', 'relire']);
  assert.equal(text1.pinyinMode, 'new');
  assert.ok(text2.steps.includes('evaluation'));
  let progress = trackProgress(lessonTrack(lesson), {});
  assert.equal(progress.next.level, 1);
  progress = trackProgress(lessonTrack(lesson), { events: [reading(1)] });
  assert.equal(progress.texts[0].complete, true);
  assert.equal(progress.next.level, 2);
});

test('a lesson with a single text: one entry on the track', () => {
  const track = lessonTrack(lessonOf(page([['一个人。']], ['人 · rén · personne'])));
  assert.equal(track.length, 1);
  assert.deepEqual(track[0].evaluation, ['人']);
});

test('text 3 empty, text 2 filled: two entries', () => {
  const track = lessonTrack(lessonOf(page([['大人。'], ['小人。'], []], ['大 · dà · grand', '小 · xiǎo · petit', '人 · rén · personne'])));
  assert.deepEqual(track.map((text) => text.level), [1, 2]);
});

test('a character listed again in a later lesson is taught again there', () => {
  const lesson = lessonOf(page([['我爱你。']], ['我 · wǒ · je', '爱 · ài · aimer']));
  assert.deepEqual(lessonTrack(lesson)[0].newCharacters, ['我', '爱']);
});

test('characters of a word that are not listed themselves are never written', () => {
  const [text1] = lessonTrack(lessonOf(page([['朋友。']], [], ['朋友 · péng you · ami'])));
  assert.deepEqual(text1.newWords, ['朋友']);
  assert.deepEqual(text1.newCharacters, []);
  assert.equal(text1.steps.includes('ecriture'), false);
  assert.ok(text1.steps.includes('evaluation'));
});

test('a vocabulary entry absent from every text belongs to text 1', () => {
  const [text1] = lessonTrack(lessonOf(page([['一。'], ['二。']], ['一 · yī · un', '二 · èr · deux', '三 · sān · trois'])));
  assert.deepEqual(text1.newCharacters, ['一', '三']);
});

test('a short Évaluation (3 items) needs them all: 4/5 is 80 %', () => {
  const track = lessonTrack(lessonOf(page([['一二三。']], ['一 · yī · un', '二 · èr · deux', '三 · sān · trois'])));
  const record = (ok) => ({ sessionId: 's', level: 1, at: 1, ok, n: 3, q: [['一', 't', '一', 1, 0], ['二', 't', '二', 1, 0], ['三', 't', '三', ok === 3 ? 1 : 0, 0]] });
  assert.equal(trackProgress(track, { seriesRecords: [record(2)] }).texts[0].done.evaluation, false);
  assert.equal(trackProgress(track, { seriesRecords: [record(3)] }).texts[0].done.evaluation, true);
});
