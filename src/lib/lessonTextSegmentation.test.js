import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLessonText, segmentLessonText } from './lessonTextSegmentation.js';

test('lesson text: structured mode puts one sentence per line, ending with punctuation', () => {
  assert.equal(normalizeLessonText('老师您早! 您早!\r\n同学你好'), '老师您早!\n您早!\n同学你好。');
  assert.equal(normalizeLessonText('  \n '), '');
});

test('lesson text: free mode only trims lines and drops empty ones', () => {
  assert.equal(normalizeLessonText(' 我有猫。猫很好！ \n\n 你好 ', 'free'), '我有猫。猫很好！\n你好');
});

test('lesson text: sentences are the lines as written, or the punctuation splits of one line', () => {
  assert.deepEqual(segmentLessonText('我有猫\n猫很好！'), ['我有猫', '猫很好！'], 'no punctuation added');
  assert.deepEqual(segmentLessonText('我有猫。猫很好！你呢?'), ['我有猫。', '猫很好！', '你呢?']);
  assert.deepEqual(segmentLessonText(''), []);
});
