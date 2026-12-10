import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUESTION_KINDS,
  answerOf,
  arrangeNoAdjacentRepeats,
  buildRound,
  buildSessionRounds,
  buildTypeSequence,
  buildWordSequence,
  promptOf,
} from './quizEngine.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const words = (n) => Array.from({ length: n }, (_, i) => ({ id: `w${i}`, hanzi: String.fromCodePoint(0x4e00 + i), french: `mot ${i}` }));
const count = (list) => list.reduce((acc, item) => ({ ...acc, [item]: (acc[item] || 0) + 1 }), {});

test('quiz: every question type has a prompt, an answer and competencies in the journal', () => {
  Object.keys(QUESTION_KINDS).forEach((type) => {
    assert.ok(QUESTION_TYPE_COMPETENCIES[type], `${type} missing from quizLog`);
  });
  assert.equal(promptOf('sound-to-swatch'), 'sound');
  assert.equal(answerOf('sound-to-swatch'), 'swatch');
});

test('quiz: a round has the correct word and 3 other options', () => {
  const list = words(8);
  const round = buildRound(list[0], 'sound-to-char', list);
  assert.equal(round.options.length, 4);
  assert.equal(new Set(round.options.map((option) => option.id)).size, 4);
  assert.ok(round.options.includes(list[0]));
});

test('quiz: distinct options never show the same answer twice', () => {
  const list = [
    { id: 'a', hanzi: '爸', french: 'papa' },
    { id: 'b', hanzi: '爸爸', french: 'Papa ' },
    { id: 'c', hanzi: '妈', french: 'maman' },
    { id: 'd', hanzi: '我', french: 'je' },
    { id: 'e', hanzi: '你', french: 'tu' },
  ];
  for (let i = 0; i < 30; i += 1) {
    const round = buildRound(list[0], 'char-to-translation', list, { distinctOptions: true });
    const shown = round.options.map((option) => option.french.trim().toLowerCase());
    assert.equal(new Set(shown).size, shown.length);
    assert.ok(!round.options.some((option) => option.id === 'b'));
  }
});

test('quiz: meanings that only differ by punctuation count as the same answer', () => {
  const list = [
    { id: 'shi', hanzi: '视', french: 'regarder, voir' },
    { id: 'kan', hanzi: '看', french: 'regarder; voir' },
    { id: 'jin', hanzi: '今', french: 'aujourd’hui' },
    { id: 'jt', hanzi: '今天', french: "Aujourd'hui." },
    { id: 'a', hanzi: '我', french: 'je' },
    { id: 'b', hanzi: '你', french: 'tu' },
    { id: 'c', hanzi: '他', french: 'il' },
  ];
  for (let i = 0; i < 30; i += 1) {
    const ids = buildRound(list[0], 'char-to-translation', list).options.map((option) => option.id);
    assert.ok(!ids.includes('kan'));
    const both = ids.includes('jin') && ids.includes('jt');
    assert.ok(!both);
  }
});

test('quiz: every deck keeps options distinct by default (colors, clothing…)', () => {
  const list = [
    { id: 'red', hanzi: '红', french: 'rouge' },
    { id: 'red2', hanzi: '红色', french: 'rouge' },
    { id: 'blue', hanzi: '蓝', french: 'bleu' },
    { id: 'green', hanzi: '绿', french: 'vert' },
    { id: 'white', hanzi: '白', french: 'blanc' },
  ];
  for (let i = 0; i < 30; i += 1) {
    const round = buildRound(list[0], 'char-to-swatch', list);
    const shown = round.options.map((option) => option.french);
    assert.equal(new Set(shown).size, shown.length);
    assert.equal(round.options.length, 4);
  }
  const rounds = buildSessionRounds(list, ['char-to-translation'], { rounds: 5 });
  rounds.forEach((round) => {
    const shown = round.options.map((option) => option.french);
    assert.equal(new Set(shown).size, shown.length);
  });
});

test('quiz: word sequences', () => {
  const list = words(5);
  assert.deepEqual(buildWordSequence(list, 5).map((w) => w.id).sort(), list.map((w) => w.id).sort());
  assert.equal(new Set(buildWordSequence(list, 3).map((w) => w.id)).size, 3);
  const longer = buildWordSequence(list, 8);
  assert.equal(longer.length, 8);
  list.forEach((word) => assert.ok(longer.includes(word), 'every word at least once'));
  assert.equal(buildWordSequence(list, 20, 'random').length, 20);
});

test('quiz: question types are spread evenly', () => {
  const types = ['a', 'b', 'c', 'd'];
  const cycle = count(buildTypeSequence(10, types));
  assert.deepEqual(Object.values(cycle).sort(), [2, 2, 3, 3]);
  assert.deepEqual(count(buildTypeSequence(20, types, 'blocks')), { a: 5, b: 5, c: 5, d: 5 });
});

test('quiz: no word twice in a row', () => {
  const items = ['x', 'x', 'x', 'y', 'y', 'z'].map((key, i) => ({ key, i }));
  for (let n = 0; n < 20; n += 1) {
    const arranged = arrangeNoAdjacentRepeats(items, (item) => item.key);
    assert.equal(arranged.length, items.length);
    arranged.slice(1).forEach((item, i) => assert.notEqual(item.key, arranged[i].key));
  }
});

test('quiz: session lengths per deck setting', () => {
  const types = ['sound-to-char', 'char-to-translation'];
  assert.equal(buildSessionRounds(words(7), types).length, 7, 'one per word by default');
  assert.equal(buildSessionRounds(words(11), types, { rounds: 10 }).length, 10);
  assert.equal(buildSessionRounds(words(4), types, { rounds: 10 }).length, 4, 'capped by the words');
  assert.equal(buildSessionRounds(words(30), types, { rounds: 20, sampling: 'random' }).length, 20);
  assert.deepEqual(buildSessionRounds([], types, { rounds: 20, sampling: 'random' }), [], 'no words, no rounds');
  const rounds = buildSessionRounds(words(6), types);
  assert.deepEqual(rounds.map((round) => round.correctWord.id).sort(), words(6).map((w) => w.id).sort());
  rounds.forEach((round) => assert.ok(types.includes(round.questionType)));
});

test('a few items asked, the wrong answers drawn from a wider pool', () => {
  const asked = words(2);
  const pool = words(8);
  const rounds = buildSessionRounds(asked, ['char-to-translation'], { rounds: 5, pool });
  assert.equal(rounds.length, 2);
  rounds.forEach((round) => assert.equal(round.options.length, 4));
  // Without the pool: only the other item asked.
  buildSessionRounds(asked, ['char-to-translation'], { rounds: 5 }).forEach((round) => assert.equal(round.options.length, 2));
});
