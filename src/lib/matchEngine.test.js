import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATCH_QUESTION_TYPES,
  PAIR_KINDS,
  availableKinds,
  buildMatchSession,
  canPair,
  gradeScreen,
  isRightPair,
  sideKey,
  splitIntoScreens,
} from './matchEngine.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const w = (id, hanzi, pinyin, french, extra = {}) => ({ id, hanzi, pinyin, french, ...extra });
// Distinct pinyin made of letters only (digits would be read as tones).
const letters = (i) => String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
const words = (n) => Array.from({ length: n }, (_, i) => w(`w${i}`, String.fromCodePoint(0x4e00 + i * 3), `p${letters(i)}`, `sens ${i}`));
const sizes = (screens) => screens.map((screen) => (screen.pairs || screen).length);

test('match: every kind is in the results journal', () => {
  MATCH_QUESTION_TYPES.forEach((type) => assert.ok(QUESTION_TYPE_COMPETENCIES[type], type));
  assert.equal(Object.keys(PAIR_KINDS).length, MATCH_QUESTION_TYPES.length);
});

test('match: what each side shows, and which words can be used', () => {
  const word = w('a', '妈', 'ma1', 'Maman ');
  assert.equal(sideKey(word, 'pinyin'), 'mā');
  assert.equal(sideKey(word, 'meaning'), 'maman');
  assert.equal(canPair(word, 'char-meaning'), true);
  assert.equal(canPair(word, 'color-char'), false, 'no color');
  assert.equal(canPair({ ...word, french: '' }, 'char-meaning'), false);
  const list = [word, w('b', '我', 'wo3', ''), w('c', '你', 'ni3', 'tu')];
  assert.deepEqual(availableKinds(list), ['pinyin-char', 'char-meaning', 'sound-char']);
  assert.deepEqual(availableKinds([word]), [], 'a pair needs at least 2 words');
});

test('match: screens are as even as possible and never larger than asked', () => {
  assert.deepEqual(sizes(splitIntoScreens(words(16), 'pinyin-char', 5)), [4, 4, 4, 4]);
  assert.deepEqual(sizes(splitIntoScreens(words(5), 'pinyin-char', 5)), [5]);
  assert.deepEqual(sizes(splitIntoScreens(words(6), 'pinyin-char', 5)), [3, 3]);
  assert.deepEqual(splitIntoScreens([], 'pinyin-char'), []);
});

test('match: two words that look the same never share a screen', () => {
  const list = [
    w('ta1', '他', 'tā', 'il'),
    w('ta2', '她', 'tā', 'elle'),
    w('ba', '爸', 'ba4', 'papa'),
    w('baba', '爸爸', 'ba4 ba5', 'papa'),
    w('wo', '我', 'wo3', 'je'),
    w('ni', '你', 'ni3', 'tu'),
  ];
  const together = (screens, a, b) => screens.some((screen) => screen.some((word) => word.id === a) && screen.some((word) => word.id === b));
  const byPinyin = splitIntoScreens(list, 'pinyin-char', 5);
  assert.equal(together(byPinyin, 'ta1', 'ta2'), false);
  const byMeaning = splitIntoScreens(list, 'char-meaning', 5);
  assert.equal(together(byMeaning, 'ba', 'baba'), false);
  const mixed = splitIntoScreens(list, ['pinyin-char', 'char-meaning'], 5);
  assert.equal(together(mixed, 'ta1', 'ta2') || together(mixed, 'ba', 'baba'), false);
});

test('match: a session covers every usable word once, columns shuffled', () => {
  const list = words(12);
  const session = buildMatchSession(list, 'char-meaning');
  const ids = session.flatMap((screen) => screen.pairs.map((word) => word.id)).sort();
  assert.deepEqual(ids, list.map((word) => word.id).sort());
  session.forEach((screen) => {
    assert.equal(screen.kind, 'char-meaning');
    assert.deepEqual([...screen.left].sort(), screen.pairs.map((word) => word.id).sort());
    assert.deepEqual([...screen.right].sort(), screen.pairs.map((word) => word.id).sort());
  });
});

test('match: a mix takes the kinds in turn; a large deck is capped', () => {
  const session = buildMatchSession(words(15), ['pinyin-char', 'char-meaning', 'sound-char']);
  assert.deepEqual(session.map((screen) => screen.kind), ['pinyin-char', 'char-meaning', 'sound-char']);
  const capped = buildMatchSession(words(100), 'pinyin-char', { maxPairs: 20 });
  assert.equal(capped.reduce((sum, screen) => sum + screen.pairs.length, 0), 20);
  assert.deepEqual(buildMatchSession(words(5), 'nope'), []);
});

test('match: checking a pair', () => {
  const screen = { kind: 'pinyin-char', pairs: [w('a', '妈', 'ma1', 'maman'), w('b', '我', 'wo3', 'je')] };
  assert.equal(isRightPair(screen, 'a', 'a'), true);
  assert.equal(isRightPair(screen, 'a', 'b'), false);
});

test('match: « Valider » grades every pair of a screen, unlinked ones as wrong', () => {
  const pairs = words(3);
  const screen = { kind: 'char-meaning', pairs, left: ['w2', 'w0', 'w1'], right: ['w0', 'w1', 'w2'] };
  assert.deepEqual(gradeScreen(screen, { w0: 'w0', w1: 'w2' }), [
    { id: 'w2', chosen: '', right: false },
    { id: 'w0', chosen: 'w0', right: true },
    { id: 'w1', chosen: 'w2', right: false },
  ]);
  assert.equal(gradeScreen(screen, { w0: 'w0', w1: 'w1', w2: 'w2' }).every((pair) => pair.right), true);
});
