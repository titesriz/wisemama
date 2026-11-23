import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS,
  acceptedForms,
  buildNumbersSession,
  buildQuestion,
  distractorNumbers,
  isRightAnswer,
  numberPinyin,
  pickNumber,
  tilesFor,
  toChinese,
} from './chineseNumbers.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

test('numbers: 0 to 99', () => {
  const expected = {
    0: '零', 1: '一', 2: '二', 9: '九', 10: '十', 11: '十一', 15: '十五', 19: '十九',
    20: '二十', 23: '二十三', 30: '三十', 99: '九十九',
  };
  Object.entries(expected).forEach(([n, chinese]) => assert.equal(toChinese(Number(n)), chinese, n));
});

test('numbers: hundreds, with 一十, 零 and 两', () => {
  const expected = {
    100: '一百', 101: '一百零一', 105: '一百零五', 110: '一百一十', 115: '一百一十五', 120: '一百二十',
    150: '一百五十', 200: '两百', 220: '两百二十', 205: '两百零五', 999: '九百九十九',
  };
  Object.entries(expected).forEach(([n, chinese]) => assert.equal(toChinese(Number(n)), chinese, n));
});

test('numbers: thousands and ten thousands', () => {
  const expected = {
    1000: '一千', 1005: '一千零五', 1010: '一千零一十', 1050: '一千零五十', 1100: '一千一百',
    1200: '一千二百', 2000: '两千', 2200: '两千二百', 2005: '两千零五', 9999: '九千九百九十九',
    10000: '一万', 10005: '一万零五', 10010: '一万零一十', 10100: '一万零一百', 11000: '一万一千',
    20000: '两万', 22000: '两万二千', 99999: '九万九千九百九十九', 100000: '十万', 120000: '十二万',
    1000000: '一百万', 12345678: '一千二百三十四万五千六百七十八',
  };
  Object.entries(expected).forEach(([n, chinese]) => assert.equal(toChinese(Number(n)), chinese, n));
});

test('numbers: 二 is accepted where 两 is shown, never the other way round', () => {
  assert.deepEqual(acceptedForms(200), ['两百', '二百']);
  assert.deepEqual(acceptedForms(20000), ['两万', '二万']);
  assert.deepEqual(acceptedForms(1200), ['一千二百']);
  assert.deepEqual(acceptedForms(22), ['二十二']);
  const question = { answerSide: 'chinese', n: 200 };
  assert.equal(isRightAnswer(question, '二百'), true);
  assert.equal(isRightAnswer(question, '两百'), true);
  assert.equal(isRightAnswer({ answerSide: 'chinese', n: 20 }, '两十'), false);
  assert.equal(isRightAnswer({ answerSide: 'chinese', n: 105 }, '一百五'), false, '一百五 is 150');
  assert.equal(isRightAnswer({ answerSide: 'digits', n: 23 }, ' 23 '), true);
  assert.equal(isRightAnswer({ answerSide: 'digits', n: 0 }, ''), false);
});

test('numbers: pinyin of a number', () => {
  assert.equal(numberPinyin('二十三'), 'èr shí sān');
  assert.equal(numberPinyin('两百零五'), 'liǎng bǎi líng wǔ');
});

test('numbers: picked numbers stay in their level', () => {
  LEVELS.forEach((level) => {
    for (let i = 0; i < 300; i += 1) {
      const n = pickNumber(level.id);
      assert.ok(n >= level.min && n <= level.max, `level ${level.id}: ${n}`);
    }
  });
});

test('numbers: wrong answers are typical mistakes, distinct, never the answer', () => {
  assert.ok(distractorNumbers(23, 2).includes(32), 'swapped digits');
  assert.ok(distractorNumbers(13, 2).includes(30), '十三 / 三十');
  assert.ok(distractorNumbers(105, 3).includes(150), 'missing 零');
  for (let i = 0; i < 200; i += 1) {
    const level = LEVELS[i % LEVELS.length];
    const n = pickNumber(level.id);
    const wrong = distractorNumbers(n, level.id);
    assert.equal(wrong.length, 3);
    assert.equal(new Set(wrong).size, 3);
    assert.ok(!wrong.includes(n));
  }
});

test('numbers: questions and sessions', () => {
  for (let i = 0; i < 200; i += 1) {
    const level = LEVELS[i % LEVELS.length];
    const calc = buildQuestion('number-calc', level.id);
    assert.equal(calc.calc.op === '+' ? calc.calc.a + calc.calc.b : calc.calc.a - calc.calc.b, calc.n);
    assert.ok(calc.n >= 0 && calc.n <= level.max, `calc result ${calc.n} in level ${level.id}`);
    assert.equal(calc.options.length, 4);
    assert.equal(calc.options.filter((option) => option.value === calc.n).length, 1);
    assert.equal(new Set(calc.options.map((option) => option.label)).size, 4);
  }
  const toNumber = buildQuestion('chinese-to-number', 2);
  assert.equal(toNumber.prompt, toChinese(toNumber.n));
  assert.ok(toNumber.options.every((option) => /^\d+$/.test(option.label)));
  const session = buildNumbersSession(['number-to-chinese', 'chinese-to-number', 'number-calc'], 1);
  assert.equal(session.length, 10);
  assert.deepEqual(session.slice(0, 3).map((question) => question.kind), ['number-to-chinese', 'chinese-to-number', 'number-calc']);
  assert.equal(buildNumbersSession('number-to-chinese', 3, { withOptions: false })[0].options, undefined);
  ['number-to-chinese', 'chinese-to-number', 'number-calc'].forEach((type) => assert.ok(QUESTION_TYPE_COMPETENCIES[type], type));
});

test('numbers: tiles grow with the level', () => {
  assert.equal(tilesFor(1).includes('百'), false);
  assert.ok(tilesFor(3).includes('零') && tilesFor(3).includes('两'));
  assert.ok(tilesFor(4).includes('万'));
});
