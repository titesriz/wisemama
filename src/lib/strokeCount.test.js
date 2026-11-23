import test from 'node:test';
import assert from 'node:assert/strict';
import { strokeCountCharacters, strokeCountOptions } from './strokeCount.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

test('strokes: the single characters of a lesson, once each', () => {
  const cards = [{ hanzi: '我' }, { hanzi: '家' }, { hanzi: '我' }, { hanzi: '爸爸' }, { hanzi: '' }, { hanzi: 'a' }];
  assert.deepEqual(strokeCountCharacters(cards).sort(), ['家', '我'].sort());
  const many = Array.from({ length: 30 }, (_, i) => ({ hanzi: String.fromCodePoint(0x4e00 + i) }));
  assert.equal(strokeCountCharacters(many).length, 10);
});

test('strokes: 4 increasing options around the right count, never below 1', () => {
  for (let count = 1; count <= 20; count += 1) {
    for (let i = 0; i < 20; i += 1) {
      const options = strokeCountOptions(count);
      assert.equal(options.length, 4);
      assert.ok(options.includes(count));
      assert.equal(new Set(options).size, 4);
      assert.ok(options.every((value) => value >= 1 && Math.abs(value - count) <= 3));
      assert.deepEqual(options, [...options].sort((a, b) => a - b));
    }
  }
  assert.ok(QUESTION_TYPE_COMPETENCIES['stroke-count']);
});
