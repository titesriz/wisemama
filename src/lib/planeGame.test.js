import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORS, HANGAR, HOME, PLAYER_START, SIDE, TRACK, capturedBy, cellOf, colorOf, hasWon, movablePlanes, pandaChoice, planMove, squareOf,
} from './planeGame.js';

test('the ring: 28 squares round an 8 x 8 board, each cell once, colours in turn', () => {
  const cells = new Set();
  for (let square = 0; square < TRACK; square += 1) {
    const { row, col } = cellOf(square);
    assert.ok(row === 0 || row === SIDE - 1 || col === 0 || col === SIDE - 1, `square ${square} on the edge`);
    cells.add(`${row},${col}`);
  }
  assert.equal(cells.size, TRACK);
  assert.deepEqual(cellOf(0), { row: 0, col: 0 });
  assert.deepEqual(cellOf(14), { row: 7, col: 7 });
  // Each start is its player's colour.
  assert.equal(colorOf(PLAYER_START.red).id, 'red');
  assert.equal(colorOf(PLAYER_START.blue).id, 'blue');
  assert.deepEqual(COLORS.map((color) => color.hanzi), ['红', '黄', '蓝', '绿']);
});

test('take-off needs a 六; moves, own-colour jumps, home', () => {
  assert.equal(planMove('red', HANGAR, 5), null);
  assert.deepEqual(planMove('red', HANGAR, 6), { steps: 0, jumped: false, path: [0] });
  // red from 0 with 3 -> square 3 (green): no jump.
  assert.equal(planMove('red', 0, 3).steps, 3);
  // red from 1 with 3 -> square 4 (red): jumps to 8.
  assert.deepEqual(planMove('red', 1, 3), { steps: 8, jumped: true, path: [2, 3, 4, 8] });
  // blue starts at 14: its steps 4 is square 18 (blue): jumps.
  assert.equal(planMove('blue', 2, 2).steps, 8);
  // Near the end: no jump past home; home is reached even with a big roll.
  assert.equal(planMove('red', 25, 5).steps, HOME);
  assert.equal(planMove('red', HOME, 2), null);
});

test('capture, choices, win', () => {
  // red's steps 14 is square 14 = blue's start (blue steps 0).
  assert.deepEqual(capturedBy(squareOf('red', 14), 'blue', [0, HANGAR]), [0]);
  assert.deepEqual(capturedBy(null, 'blue', [0]), []);
  assert.deepEqual(movablePlanes('red', [HANGAR, 3], 2), [1]);
  assert.deepEqual(movablePlanes('red', [HANGAR, HANGAR], 6), [0, 1]);
  assert.equal(hasWon([HOME, HOME]), true);
  assert.equal(hasWon([HOME, 3]), false);
  // Panda captures first: blue steps 12 + 2 = square 28 % 28 = 0, red is there.
  assert.equal(pandaChoice('blue', [HANGAR, 12], 2, 'red', [0, HANGAR]), 1);
  assert.equal(pandaChoice('blue', [HANGAR, 3], 6, 'red', [HANGAR, HANGAR]), 0); // take-off
  assert.equal(pandaChoice('blue', [HANGAR, HANGAR], 3, 'red', [0, 0]), null);
});
