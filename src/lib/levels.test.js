// The four levels of a lesson's vocabulary (Anna, 2026-12-11): ✏️ à écrire,
// à lire (no sign), 👁️ à reconnaître, ⭐ Bonus - from the Notion page to the
// track, the acquisition and the Évaluation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLesson, parseLessonPage } from './notionLessonImport.js';
import { entryLevel, lessonTrack } from './lessonTrack.js';
import { entryStatus, facetStatus, requiredFacets } from './acquisition.js';
import { earlierLessonItems, facetCount, lessonAcquisition } from './acquisitionReport.js';
import { reviewAfterFailure, stepScope, stepsDone } from './trackProgress.js';
import { buildSessionRounds } from './quizEngine.js';
import { MEANING_TYPES } from './quizDecks.js';

const page = (lines, vocabulary) => [
  { type: 'heading', text: 'Texte 1' },
  ...lines.map((text) => ({ type: 'paragraph', text })),
  { type: 'heading', text: 'Vocabulaire' },
  ...vocabulary.map((text) => ({ type: 'bullet', text })),
];
const lessonOf = (blocks, order = 105) => buildLesson(parseLessonPage(blocks), { id: `l${order}`, globalLessonId: 'g', order, title: 'L', packId: 'eli', now: '' });
const marked = () => lessonOf(page(['你叫什么名字？我叫狮子。'], [
  '✏️ 叫 · jiào · s\'appeler',
  '✏️ 什么 · shén me · quoi',
  '名字 · míng zì · nom',
  '👁️ 狮子 · shī zi · lion',
  '⭐ 你 · nǐ · tu',
]));
const write = (hanzi, correct = true) => ({ hanzi, facet: 'ecrire', exercise: 'ecriture', correct });

test('levels: the import reads ✏️ / 👁️ / ⭐, no sign is « à lire »', () => {
  const parsed = parseLessonPage(page(['什么'], ['✏️ 什么 · shén me · quoi', '✏ 叫 · jiào · appeler', '👁 狮子 · shī zi · lion', '名字 · míng zì · nom', '⭐ 你 · nǐ · tu']));
  assert.deepEqual(parsed.entries.map((entry) => [entry.hanzi, entry.level, entry.pinyin]), [
    ['什么', 'ecrire', 'shén me'], ['叫', 'ecrire', 'jiào'], ['狮子', 'reconnaitre', 'shī zi'], ['名字', 'lire', 'míng zì'], ['你', 'bonus', 'nǐ'],
  ]);
  const lesson = marked();
  assert.deepEqual(lesson.vocabularyLevels, { ecrire: ['叫', '什么'], reconnaitre: ['狮子'] });
});

test('levels: a page without ✏️ nor 👁️ keeps the earlier rule (characters to write, words to read)', () => {
  const lesson = lessonOf(page(['名字'], ['名 · míng · nom', '名字 · míng zì · nom', '⭐ 字 · zì · caractère']));
  assert.equal(lesson.vocabularyLevels, undefined);
  assert.equal(entryLevel(lesson, '名'), 'ecrire');
  assert.equal(entryLevel(lesson, '名字'), 'lire');
  assert.equal(entryLevel(lesson, '字'), 'bonus');
  assert.equal(entryLevel(lesson, '名', { recognizeOnly: ['名'] }), 'lire');
  const [text] = lessonTrack(lesson);
  assert.deepEqual(text.toWrite, ['名']);
});

test('levels: the track writes ✏️ characters and words, never the others', () => {
  const [text] = lessonTrack(marked());
  assert.deepEqual(text.levels, { 叫: 'ecrire', 什么: 'ecrire', 名字: 'lire', 狮子: 'reconnaitre', 你: 'bonus' });
  assert.deepEqual(text.toWrite, ['叫', '什么']);
  assert.ok(text.steps.includes('ecriture'));
  assert.deepEqual(text.evaluation, ['叫', '什么', '名字', '狮子']);
  // A word to write is written character by character.
  assert.deepEqual(stepScope([text], 1).ecriture, ['叫', '什', '么']);
  assert.equal(stepsDone(text, { events: ['叫', '什'].map((hanzi) => ({ questionType: 'writing-moyen', hanzi, correct: true })) }).ecriture, false);
  assert.equal(stepsDone(text, { events: ['叫', '什', '么'].map((hanzi) => ({ questionType: 'writing-moyen', hanzi, correct: true })) }).ecriture, true);
});

test('levels: nothing « à écrire » -> no Écriture step', () => {
  const lesson = lessonOf(page(['名字'], ['👁️ 名字 · míng zì · nom', '名 · míng · nom']));
  const [text] = lessonTrack(lesson);
  assert.deepEqual(text.toWrite, []);
  assert.equal(text.steps.includes('ecriture'), false);
});

test('levels: each level requires its facets', () => {
  assert.deepEqual(requiredFacets({ level: 'ecrire' }), ['lire', 'signification', 'ecrire']);
  assert.deepEqual(requiredFacets({ level: 'lire' }), ['lire', 'signification']);
  assert.deepEqual(requiredFacets({ level: 'reconnaitre' }), ['signification']);
  assert.deepEqual(requiredFacets({ level: 'bonus' }), []);
  // Without a level, the earlier rule.
  assert.deepEqual(requiredFacets({ word: true }), ['lire', 'signification']);
  assert.equal(entryStatus([], '你', { level: 'bonus' }).status, 'oral');
});

test('levels: « à reconnaître » is acquired on meaning alone, from the character or the sound', () => {
  const meaning = (exercise) => ({ hanzi: '狮子', facet: 'signification', exercise, correct: true });
  const proofs = [meaning('evaluation'), meaning('fiche'), meaning('quiz')];
  assert.equal(entryStatus(proofs, '狮子', { level: 'reconnaitre' }).status, 'acquis');
  assert.equal(entryStatus(proofs, '狮子', { level: 'lire' }).status, 'a-revoir');
});

test('levels: a word « à écrire » is written when each of its characters is', () => {
  assert.equal(facetStatus([], '什么', 'ecrire'), 'nouveau');
  const some = [write('什'), write('什'), write('什')];
  assert.equal(facetStatus(some, '什么', 'ecrire'), 'a-revoir');
  assert.equal(facetCount([...some, write('么')], '什么', 'ecrire'), 1);
  const all = [...some, write('么'), write('么'), write('么')];
  assert.equal(facetStatus(all, '什么', 'ecrire'), 'acquis');
  assert.equal(facetCount(all, '什么', 'ecrire'), 3);
});

test('levels: the parent view lists each item with its level', () => {
  const { items, total } = lessonAcquisition(marked(), []);
  assert.deepEqual(items.map((item) => [item.hanzi, item.kind.level, Object.keys(item.facets).join('+')]), [
    ['叫', 'ecrire', 'lire+signification+ecrire'],
    ['什么', 'ecrire', 'lire+signification+ecrire'],
    ['名字', 'lire', 'lire+signification'],
    ['狮子', 'reconnaitre', 'signification'],
    ['你', 'bonus', ''],
  ]);
  assert.equal(total, 4);
});

test('levels: a failed Évaluation brings every missed item back to the fiches', () => {
  const track = lessonTrack(marked());
  const records = [{ level: 1, at: 1, q: [['狮子', 'x', 'y', false], ['什么', 'x', 'y', false], ['名字', 'x', 'y', false]] }];
  assert.deepEqual(reviewAfterFailure(track, 1, records, []), ['狮子', '什么', '名字']);
});

test('levels: the review of earlier lessons carries their level', () => {
  const earlier = marked();
  const current = lessonOf(page(['好'], ['好 · hǎo · bien']), 106);
  const items = earlierLessonItems(current, [earlier, current]);
  assert.deepEqual(items.find((item) => item.hanzi === '狮子'), { lessonId: earlier.id, hanzi: '狮子', level: 'reconnaitre' });
});

test('levels: « à reconnaître » words get only meaning questions', () => {
  const list = ['狮子', '名字', '什么', '叫', '好'].map((hanzi, i) => ({ id: `w${i}`, hanzi, french: `sens ${i}`, pinyin: 'p' }));
  for (let run = 0; run < 20; run += 1) {
    const rounds = buildSessionRounds(list, ['sound-to-char', 'translation-to-char', 'char-to-translation'], { rounds: 5, typesFor: { 狮子: MEANING_TYPES } });
    const lion = rounds.find((round) => round.correctWord.hanzi === '狮子');
    assert.ok(MEANING_TYPES.includes(lion.questionType), lion.questionType);
  }
});

test('levels: sections ✏️ / 📖 / 👁️ / ⭐ (model of Leçon 1), a sign on a bullet still wins', () => {
  const parsed = parseLessonPage([
    { type: 'heading', text: 'Texte 1' },
    { type: 'paragraph', text: '一二十二大家' },
    { type: 'heading', text: ' ✏️ ' },
    { type: 'bullet', text: '一 · yī · un' },
    { type: 'heading', text: '📖' },
    { type: 'bullet', text: '十二 · shí èr · douze' },
    { type: 'bullet', text: '✏️ 二 · èr · deux' },
    { type: 'heading', text: '👁️ à reconnaître' },
    { type: 'bullet', text: '十 · shí · dix' },
    { type: 'paragraph', text: '⭐ ' },
    { type: 'bullet', text: '大家 · dà jiā · tout le monde' },
    { type: 'heading', text: 'Récapitulatif (calculé par Claude, pour information)' },
    { type: 'bullet', text: 'Texte 1 — caractères nouveaux (1) : 一' },
  ]);
  assert.deepEqual(parsed.entries.map((entry) => [entry.hanzi, entry.level]), [
    ['一', 'ecrire'], ['十二', 'lire'], ['二', 'ecrire'], ['十', 'reconnaitre'], ['大家', 'bonus'],
  ]);
  const lesson = buildLesson(parsed, { id: 'l1', globalLessonId: 'g', order: 101, title: 'L1', packId: 'eli', now: '' });
  assert.deepEqual(lesson.vocabularyLevels, { ecrire: ['一', '二'], reconnaitre: ['十'] });
  assert.deepEqual(lesson.oralVocabulary, ['大家']);
});

test('levels: a page with only 📖 and ⭐ sections writes nothing', () => {
  const parsed = parseLessonPage([
    { type: 'heading', text: 'Texte 1' }, { type: 'paragraph', text: '名字' },
    { type: 'heading', text: '📖' }, { type: 'bullet', text: '名 · míng · nom' }, { type: 'bullet', text: '名字 · míng zi · nom' },
  ]);
  const lesson = buildLesson(parsed, { id: 'l2', globalLessonId: 'g', order: 102, title: 'L2', packId: 'eli', now: '' });
  const [text] = lessonTrack(lesson);
  assert.deepEqual(text.toWrite, []);
  assert.equal(entryLevel(lesson, '名'), 'lire');
});
