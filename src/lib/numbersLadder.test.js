import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_SIZE, LADDERS, SNAKES, afterJump, boardRows, landing, rollDie } from './numbersLadder.js';

test('the board: 5 rows of 6, square 1 bottom left, 30 top right, back and forth', () => {
  const rows = boardRows();
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[4], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(rows[3], [12, 11, 10, 9, 8, 7]);
  assert.deepEqual(rows[0], [25, 26, 27, 28, 29, 30]);
  assert.equal(rows.flat().length, BOARD_SIZE);
});

test('ladders go up, snakes go down, never on the same square or the ends', () => {
  Object.entries(LADDERS).forEach(([from, to]) => assert.ok(to > Number(from)));
  Object.entries(SNAKES).forEach(([from, to]) => assert.ok(to < Number(from)));
  const starts = [...Object.keys(LADDERS), ...Object.keys(SNAKES)].map(Number);
  assert.equal(new Set(starts).size, starts.length);
  assert.ok(!starts.includes(1) && !starts.includes(BOARD_SIZE));
});

test('landing: past the last square, the token comes back; jumps follow ladders and snakes', () => {
  assert.equal(landing(0, 4), 4);
  assert.equal(landing(27, 3), 30);
  assert.equal(landing(27, 6), 27); // 28 29 30, then back 29 28 27
  assert.equal(landing(29, 5), 26);
  assert.equal(afterJump(3), 11);
  assert.equal(afterJump(29), 21);
  assert.equal(afterJump(5), 5);
});

test('the die gives 1 to 6', () => {
  assert.equal(rollDie(() => 0), 1);
  assert.equal(rollDie(() => 0.999), 6);
});

test('arrows: along each row, up at its end, none on the last square', async () => {
  const { nextArrow } = await import('./numbersLadder.js');
  assert.equal(nextArrow(1), 'right');
  assert.equal(nextArrow(6), 'up');
  assert.equal(nextArrow(7), 'left');
  assert.equal(nextArrow(12), 'up');
  assert.equal(nextArrow(13), 'right');
  assert.equal(nextArrow(30), null);
});
