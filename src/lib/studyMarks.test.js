import test from 'node:test';
import assert from 'node:assert/strict';
import { unsureOf } from './studyMarks.js';
import { lastFlashcardMarks, summarizeByCompetency } from './quizLog.js';

const mark = (hanzi, value, timestamp, deckId = 'lesson-1') => ({ questionType: 'flashcard-mark', hanzi, mark: value, timestamp, deckId });

test('study marks: the last tap wins, whatever the deck', () => {
  const events = [
    mark('猫', 'unsure', 1),
    mark('狗', 'unsure', 2),
    mark('狗', 'known', 3, 'hsk1-deck'),
    mark('我', 'known', 4),
    mark('我', 'unsure', 5, 'hsk1-deck'),
    { questionType: 'sound-to-char', charId: 'c1', correct: false, timestamp: 6 },
  ];
  assert.deepEqual(lastFlashcardMarks(events), { 猫: 'unsure', 狗: 'known', 我: 'unsure' });
  assert.deepEqual(unsureOf(events, ['我', '狗', '猫', '家']), ['我', '猫']);
  assert.deepEqual(unsureOf([], ['猫']), []);
});

test('journal: writing counts in the writing competency, flashcard marks in none', () => {
  const stats = summarizeByCompetency([
    { questionType: 'writing-facile', correct: true },
    { questionType: 'writing-dictee', correct: false },
    { questionType: 'sound-to-char', correct: true },
    mark('猫', 'unsure', 1),
  ]);
  assert.deepEqual(stats, {
    ecriture: { correct: 1, total: 2 },
    ecoute: { correct: 1, total: 2 },
    caractere: { correct: 1, total: 1 },
  });
});
