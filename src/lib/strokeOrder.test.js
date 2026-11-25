import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ORDER_MAX_STROKES,
  buildStrokeNameQuiz,
  buildStrokeOrderSession,
  isNextInOrder,
  nextStrokeQuestion,
  orderQuestion,
  NEXT_MIN_OPTIONS,
} from './strokeOrder.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const data = (count) => ({ strokes: Array.from({ length: count }, (_, i) => `M${i}`), medians: [] });

test('stroke order: the next stroke is among the options, never a drawn one', () => {
  for (let i = 0; i < 100; i += 1) {
    const q = nextStrokeQuestion('家', data(10));
    assert.ok(q.drawn >= 1 && q.drawn <= 10 - NEXT_MIN_OPTIONS);
    assert.equal(q.answer, q.drawn);
    assert.ok(q.options.includes(q.answer));
    assert.ok(q.options.length >= NEXT_MIN_OPTIONS && q.options.length <= 4, 'never the answer alone');
    assert.ok(q.options.every((index) => index >= q.drawn && index < 10));
    assert.equal(new Set(q.options).size, q.options.length);
  }
  assert.equal(nextStrokeQuestion('一', data(1)), null);
  assert.equal(nextStrokeQuestion('大', data(3)), null, 'too few strokes to choose from');
  for (let i = 0; i < 30; i += 1) {
    const four = nextStrokeQuestion('木', data(4));
    assert.deepEqual([four.drawn, [...four.options].sort()], [1, [1, 2, 3]]);
  }
});

test('stroke order: putting the strokes back in order', () => {
  for (let i = 0; i < 50; i += 1) {
    const q = orderQuestion('大', data(3));
    assert.deepEqual([...q.tiles].sort(), [0, 1, 2]);
    assert.notDeepEqual(q.tiles, [0, 1, 2], 'never already in order');
  }
  assert.equal(orderQuestion('家', data(ORDER_MAX_STROKES + 1)), null);
  assert.equal(isNextInOrder([0, 1], 2), true);
  assert.equal(isNextInOrder([0, 1], 3), false);
});

test('stroke order: a session alternates ordering and next stroke', () => {
  const chars = ['一', '十', '大', '口', '家', '我'];
  const byChar = { 一: data(1), 十: data(2), 大: data(3), 口: data(3), 家: data(10), 我: data(7) };
  const session = buildStrokeOrderSession(chars, byChar);
  assert.ok(session.length >= 4);
  assert.ok(!session.some((q) => q.hanzi === '一'), 'one stroke: nothing to ask');
  session.filter((q) => q.kind === 'order').forEach((q) => assert.ok(byChar[q.hanzi].strokes.length <= ORDER_MAX_STROKES));
  ['stroke-next', 'stroke-order', 'stroke-name'].forEach((type) => assert.ok(QUESTION_TYPE_COMPETENCIES[type], type));
});

test('basic strokes: the content file and the name quiz', () => {
  const content = JSON.parse(readFileSync(new URL('../data/strokes-content.json', import.meta.url), 'utf8'));
  assert.equal(content.strokes.length, 8);
  content.strokes.forEach((stroke) => {
    assert.ok(stroke.id && stroke.hanzi && stroke.pinyin && stroke.name && stroke.description, stroke.id);
    assert.ok(stroke.examples.length >= 1);
  });
  assert.equal(content.rules.length, 7);
  const quiz = buildStrokeNameQuiz(content.strokes);
  assert.equal(quiz.length, 8);
  quiz.forEach((q) => {
    assert.equal(q.options.length, 4);
    assert.ok(q.options.includes(q.strokeId));
    assert.ok(content.strokes.find((s) => s.id === q.strokeId).examples.some(([c, i]) => c === q.char && i === q.index));
  });
});
