// Tests of small pure helpers: decomposition, lesson export format,
// vocabulary order, quiz deck settings and avatar settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getTopLevelComponents, parseDecompositionTree } from './characterDecomposition.js';
import { buildLessonsSyncEnvelope, extractLessonsFromPayload, isSyncEnvelope } from './lessonSyncFormat.js';
import { sortVocabByTextAppearance } from './vocabularyOrder.js';
import { COLORS_DECK, HSK_DECK, clothingDeck, lessonDeck, radicalDeck } from './quizDecks.js';
import { QUESTION_KINDS } from './quizEngine.js';
import { avatarUrlFromConfig, getAvatarStyles, sanitizeAvatarConfig } from './avatarConfig.js';

test('decomposition: top-level components of a character', () => {
  assert.deepEqual(getTopLevelComponents('⿱宀豕').map((part) => part.label), ['宀', '豕']);
  assert.deepEqual(getTopLevelComponents('⿰亻⿱尔小').map((part) => part.label), ['亻', '尔小'], 'nested parts flattened');
  assert.deepEqual(getTopLevelComponents('木').map((part) => part.label), ['木']);
  assert.deepEqual(getTopLevelComponents(''), []);
  assert.equal(parseDecompositionTree('⿲彳？亍').children.length, 3);
});

test('lesson export format: envelope round trip and older shapes', () => {
  const lessons = [{ id: 'l1' }];
  const envelope = buildLessonsSyncEnvelope(lessons);
  assert.equal(isSyncEnvelope(envelope), true);
  assert.deepEqual(extractLessonsFromPayload(envelope), lessons);
  assert.deepEqual(extractLessonsFromPayload(lessons), lessons, 'a bare array');
  assert.deepEqual(extractLessonsFromPayload({ lessons }), lessons);
  assert.equal(extractLessonsFromPayload({ nope: 1 }), null);
  assert.equal(isSyncEnvelope({ data: { lessons } }), false);
});

test('vocabulary order: by first appearance in the text, unknown ones last', () => {
  const words = [{ hanzi: '好' }, { hanzi: '小鸭' }, { hanzi: '我' }, { hanzi: '狗' }];
  assert.deepEqual(sortVocabByTextAppearance(words, '我有猫。猫很好！').map((w) => w.hanzi), ['我', '好', '小鸭', '狗']);
});

test('quiz decks: every question type is known and labelled', () => {
  const decks = [
    lessonDeck({ lessonId: 'l1' }),
    HSK_DECK,
    COLORS_DECK,
    clothingDeck([]),
    clothingDeck([{ iconUrl: 'a.png' }]),
    radicalDeck([{ iconUrl: 'a.png' }]),
  ];
  decks.forEach((deck) => {
    assert.ok(deck.deckId && deck.classPrefix && deck.emptyMessage, `${deck.deckId} settings`);
    deck.types.forEach((type) => {
      assert.ok(QUESTION_KINDS[type], `${deck.deckId}: unknown type ${type}`);
      assert.ok(deck.prompts[type] && deck.shortLabels[type], `${deck.deckId}: ${type} has no label`);
    });
  });
  assert.deepEqual(clothingDeck([{ hanzi: '衣' }]).types, ['sound-to-char', 'meaning-to-char'], 'no image questions without images');
  assert.equal(clothingDeck([{ iconUrl: 'a.png' }]).types.length, 4);
});

test('avatar: unknown values fall back to the style defaults', () => {
  const config = sanitizeAvatarConfig({ style: 'toon-head', hair: 'bun', hairColor: 'zzzzzz', eyes: 'laser' });
  assert.equal(config.hair, 'bun');
  assert.equal(config.hairColor, '2c1b18');
  assert.equal(config.eyes, 'happy');
  assert.equal(sanitizeAvatarConfig({ style: 'nope' }).style, 'toon-head');
  assert.equal(sanitizeAvatarConfig({ style: 'avataaars' }).style, getAvatarStyles().includes('personas') ? 'personas' : 'toon-head');
  const url = avatarUrlFromConfig({ style: 'toon-head', hair: 'none', seed: 'kid-1' });
  assert.match(url, /^https:\/\/api\.dicebear\.com\/9\.x\/toon-head\/svg\?/);
  assert.match(url, /hairProbability=0/);
});
