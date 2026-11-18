import test from 'node:test';
import assert from 'node:assert/strict';
import { getAllSeenCharsBefore, getLessonsByOrder, getNextLesson, getPreviousLessons, normalizeLessonOrder } from './lessonOrder.js';

test('lesson order: a positive number, rounded down, else the fallback, else 0', () => {
  assert.equal(normalizeLessonOrder('3'), 3);
  assert.equal(normalizeLessonOrder(2.7), 2);
  assert.equal(normalizeLessonOrder(0, 5), 5);
  assert.equal(normalizeLessonOrder('x', -1), 0);
});

test('lesson order: sorted by order, ties and missing orders keep their place', () => {
  const lessons = [
    { id: 'c', order: 3 },
    { id: 'none' },
    { id: 'a', order: 1 },
    { id: 'b1', order: 2 },
    { id: 'b2', order: 2 },
  ];
  const sorted = getLessonsByOrder(lessons);
  assert.deepEqual(sorted.map((lesson) => lesson.id), ['a', 'b1', 'b2', 'c', 'none']);
  assert.equal(sorted[4].order, 5, 'a lesson without order gets its position');
  assert.deepEqual(getLessonsByOrder(null), []);
});

test('lesson order: previous and next lessons, characters seen before', () => {
  const lessons = [
    { id: 'l2', order: 2, cards: [{ hanzi: '猫' }, { hanzi: '小狗' }] },
    { id: 'l1', order: 1, cards: [{ hanzi: '我' }, { hanzi: '你a' }] },
    { id: 'l3', order: 3, cards: [{ hanzi: '家' }] },
  ];
  assert.deepEqual(getPreviousLessons('l3', lessons).map((lesson) => lesson.id), ['l1', 'l2']);
  assert.deepEqual(getPreviousLessons('l1', lessons), []);
  assert.equal(getNextLesson('l1', lessons).id, 'l2');
  assert.equal(getNextLesson('l3', lessons), null);
  assert.equal(getNextLesson('nope', lessons), null);
  assert.deepEqual(getAllSeenCharsBefore('l3', lessons).sort(), ['你', '小', '我', '狗', '猫'].sort());
});
