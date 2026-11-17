import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePacks,
  addPack,
  editPack,
  removePack,
  movePack,
  lessonsOfPack,
  moveLessonInPack,
  orderAtEndOfPack,
} from './packWorkshop.js';

const ids = (items) => items.map((item) => item.id);

test('packs: storage is read tolerantly and cannot shadow a published pack', () => {
  const packs = normalizePacks(
    [{ id: 'p1', name: ' Animaux ' }, { id: 'core', name: 'Faux' }, { id: 'p1', name: 'Doublon' }, { id: 'p2' }, null],
    ['core'],
  );
  assert.deepEqual(packs, [{ id: 'p1', name: 'Animaux', description: '' }]);
  assert.deepEqual(normalizePacks('nope'), []);
});

test('packs: create needs a name, edit keeps one', () => {
  assert.equal(addPack([], { name: '  ' }, () => 'x'), null);
  const { packs, pack } = addPack([], { name: 'Animaux', description: ' La ferme ' }, () => 'p1');
  assert.deepEqual(pack, { id: 'p1', name: 'Animaux', description: 'La ferme' });
  const renamed = editPack(packs, 'p1', { name: '', description: '' });
  assert.deepEqual(renamed, [{ id: 'p1', name: 'Animaux', description: '' }]);
  assert.equal(editPack(packs, 'p1', { name: 'Zoo' })[0].description, 'La ferme');
});

test('packs: reorder and remove', () => {
  const packs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(ids(movePack(packs, 'c', 'up')), ['a', 'c', 'b']);
  assert.equal(movePack(packs, 'a', 'up'), packs);
  assert.equal(movePack(packs, 'zz', 'down'), packs);
  assert.deepEqual(ids(removePack(packs, 'b')), ['a', 'c']);
});

const lessons = [
  { id: 'l1', packId: 'p1', order: 3 },
  { id: 'l2', packId: 'p1', order: 1 },
  { id: 'l3', packId: '', order: 2 },
  { id: 'l4', packId: 'p1', order: 7 },
];

test('lessons: a pack lists its own lessons by order', () => {
  assert.deepEqual(ids(lessonsOfPack(lessons, 'p1')), ['l2', 'l1', 'l4']);
  assert.deepEqual(ids(lessonsOfPack(lessons, '')), ['l3']);
});

test('lessons: moving inside a pack only touches that pack and reuses its numbers', () => {
  assert.deepEqual(moveLessonInPack(lessons, 'l4', 'up'), [
    { id: 'l4', order: 3 },
    { id: 'l1', order: 7 },
  ]);
  assert.deepEqual(moveLessonInPack(lessons, 'l2', 'up'), []);
  assert.deepEqual(moveLessonInPack(lessons, 'l4', 'down'), []);
  assert.deepEqual(moveLessonInPack(lessons, 'nope', 'up'), []);
});

test('lessons: moving still works when two lessons share an order number', () => {
  const tied = [
    { id: 'a', packId: '', order: 5 },
    { id: 'b', packId: '', order: 5 },
    { id: 'c', packId: '', order: 5 },
  ];
  const changes = moveLessonInPack(tied, 'c', 'up');
  const after = tied.map((lesson) => ({ ...lesson, ...(changes.find((change) => change.id === lesson.id) || {}) }));
  assert.deepEqual(ids(lessonsOfPack(after, '')), ['a', 'c', 'b']);
});

test('lessons: a lesson arriving in a pack goes last', () => {
  assert.equal(orderAtEndOfPack(lessons, 'p1'), 8);
  assert.equal(orderAtEndOfPack(lessons, 'p1', 'l4'), 4);
  assert.equal(orderAtEndOfPack(lessons, 'empty'), 1);
});
