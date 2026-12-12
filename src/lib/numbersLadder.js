/**
 * « Serpents et échelles des chiffres » (Jeux, Anna 2026-12-12): a board
 * of 30 squares written in Chinese (一 … 三十). The die says its number
 * (四, sì); the child finds and taps the square she lands on; a ladder
 * climbs, a snake slides. Pure data and functions, tested with
 * `node --test`; the screen is NumbersLadderPage.jsx.
 */

export const BOARD_SIZE = 30;
export const COLUMNS = 6;

// bottom -> top: a ladder climbs, a snake slides down.
export const LADDERS = { 3: 11, 8: 16, 14: 22, 19: 27 };
export const SNAKES = { 17: 4, 24: 13, 29: 21 };

/**
 * The board's rows, top row first, as drawn: square 1 bottom left, the
 * numbers snake back and forth (1-6 left to right, 7-12 right to left...).
 */
export function boardRows(size = BOARD_SIZE, columns = COLUMNS) {
  const rows = [];
  for (let start = 1; start <= size; start += columns) {
    const row = [];
    for (let square = start; square < start + columns && square <= size; square += 1) row.push(square);
    rows.push(rows.length % 2 ? row.reverse() : row);
  }
  return rows.reverse();
}

/** Where a roll lands, before any ladder or snake: never past the last square. */
export function landing(position, roll, size = BOARD_SIZE) {
  return Math.min(position + roll, size);
}

/** After landing: the top of a ladder, the tail of a snake, or the same square. */
export function afterJump(square) {
  return LADDERS[square] || SNAKES[square] || square;
}

export function rollDie(random = Math.random) {
  return 1 + Math.floor(random() * 6);
}
