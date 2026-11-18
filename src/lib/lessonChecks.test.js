import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLesson, hasBlockingIssue } from './lessonChecks.js';

const card = (hanzi, pinyin = 'x', french = 'x') => ({ id: `c-${hanzi}`, hanzi, pinyin, french });
const codes = (issues) => issues.map((issue) => issue.code);

const clean = {
  title: 'Ma famille',
  order: '3',
  sourceText: '我有家。',
  cards: [card('我'), card('有'), card('家')],
  lessonId: 'l1',
};

test('checks: a complete lesson raises nothing', () => {
  assert.deepEqual(checkLesson(clean), []);
});

test('checks: missing title, text or cards block saving', () => {
  const issues = checkLesson({ title: ' ', sourceText: '' });
  assert.deepEqual(codes(issues), ['missing-title', 'missing-text']);
  assert.equal(hasBlockingIssue(issues), true);
  assert.deepEqual(codes(checkLesson({ title: 'A', sourceText: '我' })), ['missing-cards']);
});

test('checks: an incomplete card is a warning that points at the card and field', () => {
  const issues = checkLesson({ ...clean, cards: [card('我'), card('有', ''), { id: 'c', hanzi: '家', pinyin: 'jia1', translation: { fr: '' } }] });
  assert.deepEqual(
    issues.map((issue) => [issue.code, issue.target.cardIndex, issue.target.field]),
    [['card-missing-pinyin', 1, 'pinyin'], ['card-missing-french', 2, 'french']],
  );
  assert.equal(hasBlockingIssue(issues), false);
});

test('checks: a French translation stored under translation.fr counts', () => {
  const cards = [card('我'), card('有'), { id: 'c', hanzi: '家', pinyin: 'jia1', translation: { fr: 'maison' } }];
  assert.deepEqual(checkLesson({ ...clean, cards }), []);
});

test('checks: characters of the text without a card are listed once', () => {
  const issues = checkLesson({ ...clean, sourceText: '我有家，爸爸。' });
  assert.deepEqual(codes(issues), ['text-char-without-card']);
  assert.match(issues[0].message, /sans fiche : 爸\./);
});

test('checks: a word may only use taught characters unless it is supplementary', () => {
  const word = { hanzi: '我们', pinyin: 'wo3 men5', french: 'nous' };
  assert.deepEqual(codes(checkLesson({ ...clean, vocabulary: [word] })), ['word-char-not-taught']);
  const withCard = { ...clean, cards: [...clean.cards, card('们')], vocabulary: [{ ...word, supplementary: true }] };
  assert.deepEqual(checkLesson(withCard), []);
});

test('checks: a card found neither in the text nor in the vocabulary is flagged', () => {
  const issues = checkLesson({ ...clean, cards: [...clean.cards, card('猫')] });
  assert.deepEqual(issues.map((issue) => [issue.code, issue.target.cardIndex]), [['card-not-in-text', 3]]);
});

test('checks: an incomplete vocabulary word is flagged', () => {
  const issues = checkLesson({ ...clean, vocabulary: [{ hanzi: '我家', pinyin: '', french: '' }] });
  assert.deepEqual(codes(issues), ['word-incomplete']);
  assert.match(issues[0].message, /pinyin et traduction française manquants/);
});

test('checks: the texts of every level count, and a level 3 needs a level 2', () => {
  const cards = [...clean.cards, card('猫')];
  assert.deepEqual(checkLesson({ ...clean, cards, extraTexts: ['我有猫。'] }), []);
  assert.deepEqual(codes(checkLesson({ ...clean, extraTexts: ['我有猫。'] })), ['text-char-without-card']);
  assert.deepEqual(codes(checkLesson({ ...clean, cards, extraTexts: ['', '我有猫。'] })), ['level-gap']);
});

test('checks: duplicate card, title and order number', () => {
  const otherLessons = [
    { id: 'l1', title: 'Ma famille', order: 3, packId: '' },
    { id: 'l2', title: 'ma famille ', order: 9, packId: '' },
    { id: 'l3', title: 'Autre', order: 3, packId: '' },
    { id: 'l4', title: 'Ailleurs', order: 3, packId: 'core' },
  ];
  const issues = checkLesson({ ...clean, cards: [...clean.cards, card('我')], otherLessons });
  assert.deepEqual(codes(issues), ['duplicate-card', 'duplicate-title', 'duplicate-order']);
  assert.equal(issues[0].target.cardIndex, 3);
  assert.match(issues[2].message, /« Autre »/);
});
