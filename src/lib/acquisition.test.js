import test from 'node:test';
import assert from 'node:assert/strict';
import { entryStatus, facetStatus, proofsFromEvents, requiredFacets } from './acquisition.js';

const ev = (questionType, correct, extra = {}) => ({ questionType, correct, hanzi: '狗', sessionId: 's1', ...extra });

test('events become proofs, with the exercise they come from', () => {
  const proofs = proofsFromEvents([
    { questionType: 'char-to-translation', correct: true, charId: 'card-1', sessionId: 'quiz' },
    { questionType: 'char-to-translation', correct: false, charId: 'card-1', sessionId: 'eval' },
    ev('flashcard-mark', true),
    { questionType: 'text-reading', correct: true, hanziList: ['狗', '猫'] },
    ev('writing-facile', true),
  ], { idToHanzi: { 'card-1': '狗' }, evaluationSessionIds: ['eval'] });
  assert.deepEqual(proofs.slice(0, 4), [
    { hanzi: '狗', facet: 'lire', exercise: 'quiz', correct: true },
    { hanzi: '狗', facet: 'signification', exercise: 'quiz', correct: true },
    { hanzi: '狗', facet: 'lire', exercise: 'evaluation', correct: false },
    { hanzi: '狗', facet: 'signification', exercise: 'evaluation', correct: false },
  ]);
  assert.equal(proofs.filter((proof) => proof.exercise === 'lecture').length, 2);
  // Writing with a model proves nothing.
  assert.equal(proofs.some((proof) => proof.facet === 'ecrire'), false);
});

test('meaning: 3 different exercises, the Évaluation and the fiche among them', () => {
  const evaluation = ev('char-to-translation', true, { sessionId: 'eval' });
  const options = { evaluationSessionIds: ['eval'] };
  const three = proofsFromEvents([ev('char-to-translation', true), ev('match-char-meaning', true), ev('flashcard-mark', true)], options);
  assert.equal(facetStatus(three, '狗', 'signification'), 'a-revoir');
  const withEval = proofsFromEvents([evaluation, ev('match-char-meaning', true), ev('flashcard-mark', true)], options);
  assert.equal(facetStatus(withEval, '狗', 'signification'), 'acquis');
  const sameExercise = proofsFromEvents([evaluation, evaluation, ev('flashcard-mark', true)], options);
  assert.equal(facetStatus(sameExercise, '狗', 'signification'), 'a-revoir');
});

test('reading also needs the lesson text read without pinyin', () => {
  const options = { evaluationSessionIds: ['eval'] };
  const events = [ev('char-to-translation', true, { sessionId: 'eval' }), ev('flashcard-mark', true), ev('match-sound-char', true)];
  assert.equal(facetStatus(proofsFromEvents(events, options), '狗', 'lire'), 'a-revoir');
  events.push({ questionType: 'text-reading', correct: true, hanziList: ['狗'] });
  assert.equal(facetStatus(proofsFromEvents(events, options), '狗', 'lire'), 'acquis');
});

test('writing: 3 successes without a model, failures in between do not matter', () => {
  const proofs = proofsFromEvents([ev('writing-dictee', true), ev('writing-difficile', false), ev('writing-difficile', true)]);
  assert.equal(facetStatus(proofs, '狗', 'ecrire'), 'a-revoir');
  proofs.push(...proofsFromEvents([ev('writing-dictee', true)]));
  assert.equal(facetStatus(proofs, '狗', 'ecrire'), 'acquis');
  assert.equal(facetStatus([], '狗', 'ecrire'), 'nouveau');
});

test('what an entry needs, and its overall status', () => {
  assert.deepEqual(requiredFacets({}), ['lire', 'signification', 'ecrire']);
  assert.deepEqual(requiredFacets({ word: true }), ['lire', 'signification']);
  assert.deepEqual(requiredFacets({ recognizeOnly: true }), ['lire', 'signification']);
  assert.deepEqual(requiredFacets({ oral: true }), []);
  assert.equal(entryStatus([], '狗').status, 'nouveau');
  assert.equal(entryStatus([], '大家', { oral: true }).status, 'oral');
  const proofs = proofsFromEvents([ev('writing-dictee', false)]);
  assert.equal(entryStatus(proofs, '狗').status, 'a-revoir');
});
