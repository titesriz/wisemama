import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS_DECK, lessonDeck, promptFor } from './quizDecks.js';

test('promptFor: « ce mot » for a word, « ce caractère » for a character', () => {
  const deck = lessonDeck({ lessonId: 'l', lessonTitle: 'L' });
  assert.equal(promptFor(deck, 'char-to-translation', { hanzi: '对不起' }), 'Quelle est la signification de ce mot ?');
  assert.equal(promptFor(deck, 'char-to-translation', { hanzi: '起' }), 'Quelle est la signification de ce caractère ?');
  assert.equal(promptFor(deck, 'sound-to-translation', { hanzi: '对不起' }), 'Quelle est la signification de ce son ?');
  // Other decks keep their own wording.
  assert.equal(promptFor(COLORS_DECK, 'sound-to-char', { hanzi: '红色' }), COLORS_DECK.prompts['sound-to-char']);
});
