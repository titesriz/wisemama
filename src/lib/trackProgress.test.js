import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluationCovered, nextEvaluationItems, reviewAfterFailure, stepScope, stepsDone, trackProgress, lessonRecap } from './trackProgress.js';
import { withVisit } from './trackVisits.js';

const ALL = ['lire', 'fiches', 'reconnaitre', 'ecriture', 'evaluation', 'relire'];
const text1 = { level: 1, newCharacters: ['一', '二'], newWords: [], toWrite: ['一', '二'], evaluation: ['一', '二'], steps: ALL };
const text2 = { level: 2, newCharacters: [], newWords: ['二十'], toWrite: [], evaluation: ['一', '二', '二十'], steps: ['lire', 'fiches', 'evaluation', 'relire'] };
const mark = (hanzi) => ({ questionType: 'flashcard-mark', hanzi, mark: 'unsure', correct: false });

test('nothing done: Continuer opens the first step of text 1', () => {
  const { texts, current, next } = trackProgress([text1, text2]);
  assert.equal(current, 0);
  assert.deepEqual(next, { level: 1, step: 'lire' });
  assert.equal(texts[0].complete, false);
});

test('fiches need a mark on every new item, « À revoir » included', () => {
  assert.equal(stepsDone(text1, { events: [mark('一')] }).fiches, false);
  assert.equal(stepsDone(text1, { events: [mark('一'), mark('二')] }).fiches, true);
});

test('Reconnaître needs its own marks (pass reconnaitre); they do not count for Flashcards', () => {
  const seen = (hanzi) => ({ ...mark(hanzi), pass: 'reconnaitre' });
  const flash = stepsDone(text1, { events: [mark('一'), mark('二')] });
  assert.equal(flash.reconnaitre, false);
  const both = stepsDone(text1, { events: [mark('一'), mark('二'), seen('一'), seen('二')] });
  assert.equal(both.reconnaitre, true);
  assert.equal(stepsDone(text1, { events: [seen('一'), seen('二')] }).fiches, false);
  const visits = withVisit({}, 'p', 'l', 1, 'lire', 5).p.l;
  assert.deepEqual(trackProgress([text1, text2], { visits, events: [mark('一'), mark('二')] }).next, { level: 1, step: 'reconnaitre' });
});

test('writing needs each character written once, passed', () => {
  const failed = { questionType: 'writing-facile', hanzi: '一', correct: false };
  const passed = (hanzi) => ({ questionType: 'writing-dictee', hanzi, correct: true });
  assert.equal(stepsDone(text1, { events: [failed, passed('二')] }).ecriture, false);
  assert.equal(stepsDone(text1, { events: [passed('一'), passed('二')] }).ecriture, true);
});

test('a visit marks Lire; Continuer goes to the next step not done', () => {
  const visits = withVisit({}, 'p', 'l', 1, 'lire', 5).p.l;
  const { next } = trackProgress([text1, text2], { visits });
  assert.deepEqual(next, { level: 1, step: 'fiches' });
});

// A series record: answers [hanzi, right].
const series = (level, answers) => ({ level, ok: answers.filter(([, right]) => right).length, n: answers.length, q: answers.map(([h, right]) => [h, 't', h, right ? 1 : 0, 0]) });

test('an Évaluation alone completes the text; a later one covers earlier texts', () => {
  const one = trackProgress([text1, text2], { seriesRecords: [series(1, [['一', 1], ['二', 1]])] });
  assert.equal(one.texts[0].complete, true);
  assert.deepEqual(one.next, { level: 2, step: 'lire' });
  const two = trackProgress([text1, text2], { seriesRecords: [series(2, [['一', 1], ['二', 1], ['二十', 1]])] });
  assert.equal(two.current, -1);
  assert.equal(two.next, null);
  assert.equal(trackProgress([text1], { seriesRecords: [{ ok: 2, n: 2, q: [['一', 't', '', 1], ['二', 't', '', 1]] }] }).texts[0].complete, false);
});

test('an Évaluation under 4/5 does not count; several may be needed to cover everything', () => {
  const big = { level: 1, evaluation: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] };
  const failed = series(1, [['a', 1], ['b', 1], ['c', 1], ['d', 0], ['e', 0]]);
  assert.deepEqual(evaluationCovered(big, [failed]), []);
  const first = series(1, [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 0]]);
  assert.deepEqual(evaluationCovered(big, [first]), ['a', 'b', 'c', 'd']);
  assert.deepEqual(nextEvaluationItems(big, [first]), ['e', 'f', 'g', 'a', 'b']);
  const second = series(1, [['e', 1], ['f', 1], ['g', 1], ['a', 1], ['b', 0]]);
  assert.equal(stepsDone(big, { seriesRecords: [first, second] }).evaluation, true);
});

test('relire is the text-reading of this level only', () => {
  const reading = { questionType: 'text-reading', level: 2, correct: true };
  assert.equal(stepsDone(text1, { events: [reading] }).relire, false);
  assert.equal(stepsDone(text2, { events: [reading] }).relire, true);
});

test('scope: the new items, plus the earlier ones marked « À revoir »', () => {
  const t1 = { ...text1, evaluation: ['一', '二'] };
  const t2 = { ...text2, evaluation: ['一', '二', '二十'] };
  const scope = stepScope([t1, t2], 2, { '一': 'known', '二': 'unsure' });
  assert.deepEqual(scope.fiches, ['二十', '二']);
  assert.deepEqual(scope.ecriture, ['二']);
  assert.deepEqual(scope.evaluation, ['一', '二', '二十']);
  assert.deepEqual(stepScope([t1, t2], 1, { '二': 'unsure' }).fiches, ['一', '二']);
});

test('the next Évaluation may shuffle the uncovered items, still asked first', () => {
  const big = { level: 1, evaluation: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] };
  const first = series(1, [['a', 1], ['b', 1], ['c', 1], ['d', 1], ['e', 0]]);
  assert.deepEqual(nextEvaluationItems(big, [first], 5, (list) => [...list].reverse()), ['g', 'f', 'e', 'a', 'b']);
});

test('after a failed Évaluation, the Flashcards come back on the missed items', () => {
  const t1 = { ...text1, evaluation: ['一', '二'] };
  const t2 = { ...text2, evaluation: ['一', '二', '二十'], steps: text2.steps.filter((step) => step !== 'fiches') };
  const mark = (hanzi, at, value = 'known') => ({ questionType: 'flashcard-mark', hanzi, mark: value, timestamp: at });
  const failed = { ...series(2, [['一', 1], ['二', 0], ['二十', 0]]), at: 100 };
  // the missed items, words whole
  assert.deepEqual(reviewAfterFailure([t1, t2], 2, [failed], []), ['二', '二十']);
  // a « Je le connais » before the Évaluation does not count, one after does; « À revoir » does not
  assert.deepEqual(reviewAfterFailure([t1, t2], 2, [failed], [mark('二', 50), mark('二十', 150, 'unsure')]), ['二', '二十']);
  assert.deepEqual(reviewAfterFailure([t1, t2], 2, [failed], [mark('二', 150)]), ['二十']);
  // a text without Flashcards gets them back, and Continuer goes there
  const events = [mark('一', 10), mark('二', 10)];
  const { texts, next } = trackProgress([t1, t2], { seriesRecords: [series(1, [['一', 1], ['二', 1]]), failed], events, visits: { 2: { lire: 1 } } });
  assert.ok(texts[1].steps.includes('fiches'));
  assert.deepEqual(texts[1].review, ['二', '二十']);
  assert.equal(texts[1].done.fiches, false);
  assert.deepEqual(next, { level: 2, step: 'fiches' });
  // a passed Évaluation after it: nothing to review
  const passedAfter = { ...series(2, [['一', 1], ['二', 1], ['二十', 1]]), at: 200 };
  assert.deepEqual(reviewAfterFailure([t1, t2], 2, [failed, passedAfter], []), []);
});

test('a short Évaluation is topped up with review, never with its own items twice', () => {
  const short = { level: 1, evaluation: ['a', 'b', 'c'] };
  assert.deepEqual(nextEvaluationItems(short, [], 5, (list) => list, ['x', 'a', 'y', 'z']), ['a', 'b', 'c', 'x', 'y']);
  // Enough items of its own: no review.
  const big = { level: 1, evaluation: ['a', 'b', 'c', 'd', 'e', 'f'] };
  assert.deepEqual(nextEvaluationItems(big, [], 5, (list) => list, ['x']), ['a', 'b', 'c', 'd', 'e']);
  // The review does not count for coverage.
  const record = { level: 1, ok: 5, n: 5, q: ['a', 'b', 'c', 'x', 'y'].map((h) => [h, 't', h, 1, 0]) };
  assert.deepEqual(evaluationCovered(short, [record]), ['a', 'b', 'c']);
});

test('writingModeFor: facile first, then the level of the first empty star', async () => {
  const { writingModeFor } = await import('./trackProgress.js');
  const w = (hanzi, mode, correct = true, mistakes = 0) => ({ questionType: `writing-${mode}`, hanzi, correct, mistakes });
  assert.equal(writingModeFor('一', []), 'facile');
  assert.equal(writingModeFor('一', [w('一', 'facile', false)]), 'facile');
  assert.equal(writingModeFor('一', [w('一', 'facile', true, 1)]), 'facile');
  assert.equal(writingModeFor('一', [w('一', 'facile')]), 'moyen');
  assert.equal(writingModeFor('一', [w('一', 'facile'), w('一', 'moyen')]), 'difficile');
  assert.equal(writingModeFor('一', [w('一', 'difficile')]), 'difficile');
  assert.equal(writingModeFor('一', [w('二', 'moyen'), w('一', 'dictee')]), 'difficile');
});

test('writingStars: one per level written without a mistake; the dictée fills the three', async () => {
  const { writingStars } = await import('./trackProgress.js');
  const w = (hanzi, mode, mistakes = 0) => ({ questionType: `writing-${mode}`, hanzi, correct: mistakes <= 2, mistakes });
  assert.equal(writingStars('一', []), 0);
  assert.equal(writingStars('一', [w('一', 'facile', 1)]), 0);
  assert.equal(writingStars('一', [w('一', 'facile')]), 1);
  assert.equal(writingStars('一', [w('一', 'facile'), w('一', 'moyen', 2)]), 1);
  assert.equal(writingStars('一', [w('一', 'moyen')]), 2);
  assert.equal(writingStars('一', [w('一', 'difficile')]), 3);
  assert.equal(writingStars('一', [w('一', 'dictee', 2)]), 3);
  assert.equal(writingStars('一', [w('二', 'difficile')]), 0);
  // Won within the tolerance: the star counts despite the mistakes.
  assert.equal(writingStars('一', [{ ...w('一', 'difficile', 2), star: true }]), 3);
  assert.equal(writingStars('一', [{ ...w('一', 'moyen', 1), star: false }]), 0);
});

test('writingTolerance: facile none, moyen 1 from the 2nd try, difficile 2 from the 3rd', async () => {
  const { writingTolerance } = await import('./trackProgress.js');
  assert.deepEqual([1, 2, 3, 5].map((n) => writingTolerance('facile', n)), [0, 0, 0, 0]);
  assert.deepEqual([1, 2, 3, 5].map((n) => writingTolerance('moyen', n)), [0, 1, 1, 1]);
  assert.deepEqual([1, 2, 3, 5].map((n) => writingTolerance('difficile', n)), [0, 1, 2, 2]);
});

test('lessonRecap counts learned items, written characters and the best score per text', () => {
  const recap = lessonRecap({
    statuses: { 一: 'acquis', 二: 'acquis', 大家: 'a-revoir', 三: 'nouveau' },
    chars: ['一', '二', '三', '大', '家'],
    events: [
      { hanzi: '一', questionType: 'writing-facile', correct: true },
      { hanzi: '一', questionType: 'writing-moyen', correct: true },
      { hanzi: '二', questionType: 'writing-dictee', correct: true },
      { hanzi: '三', questionType: 'writing-facile', correct: false },
      { hanzi: '大', questionType: 'char-to-meaning', correct: true },
      { hanzi: '月', questionType: 'writing-facile', correct: true },
    ],
    seriesRecords: [
      { level: 1, ok: 3, n: 5 }, { level: 1, ok: 5, n: 5 }, { level: 2, ok: 4, n: 5 }, { level: 2, ok: 0, n: 0 },
    ],
  });
  assert.deepEqual(recap, { learned: 2, items: 4, written: 2, chars: 5, score: 9, scoreOf: 10 });
});

test('a text with a Dictée needs it too: every character « à écrire » dictated right', () => {
  const withDictee = { ...text1, steps: [...text1.steps.filter((step) => step !== 'relire'), 'dictee', 'relire'] };
  const evaluated = { seriesRecords: [series(1, [['一', 1], ['二', 1]])] };
  const dictated = (hanzi, correct = true) => ({ questionType: 'writing-dictee', hanzi, correct });
  const before = trackProgress([withDictee], evaluated);
  assert.equal(before.texts[0].complete, false);
  assert.deepEqual(before.next, { level: 1, step: 'lire' });
  assert.equal(stepsDone(withDictee, { events: [dictated('一'), dictated('二', false)] }).dictee, false);
  const after = trackProgress([withDictee], { ...evaluated, events: [dictated('一'), dictated('二')] });
  assert.equal(after.texts[0].done.dictee, true);
  assert.equal(after.texts[0].complete, true);
});

test('« 🃏 À revoir » in Relire: Relire and the tapped cards of Reconnaître to do again', () => {
  const seen = (hanzi) => ({ ...mark(hanzi), pass: 'reconnaitre' });
  const read = { questionType: 'text-reading', level: 1, correct: true };
  const review = (list) => ({ questionType: 'text-review', level: 1, correct: false, hanziList: list });
  const before = [seen('一'), seen('二'), read];
  assert.equal(stepsDone(text1, { events: before }).relire, true);
  const after = stepsDone(text1, { events: [...before, review(['二'])] });
  assert.equal(after.relire, false);
  assert.equal(after.reconnaitre, false);
  const again = stepsDone(text1, { events: [...before, review(['二']), seen('二')] });
  assert.equal(again.reconnaitre, true);
  assert.equal(again.relire, false);
  assert.equal(stepsDone(text1, { events: [...before, review(['二']), seen('二'), read] }).relire, true);
  // A review of another text changes nothing here.
  assert.equal(stepsDone(text1, { events: [...before, { ...review(['二']), level: 2 }] }).relire, true);
});
