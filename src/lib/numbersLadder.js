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

/**
 * Where a roll lands, before any ladder or snake. Past the last square the
 * token goes back the steps left (Anna, 2026-12-12): 27 + 6 = 30, then 29, 28, 27.
 */
export function landing(position, roll, size = BOARD_SIZE) {
  const reached = position + roll;
  return reached <= size ? reached : size - (reached - size);
}

/** Whether a roll goes past the last square (and so comes back). */
export function bounces(position, roll, size = BOARD_SIZE) {
  return position + roll > size;
}

/** After landing: the top of a ladder, the tail of a snake, or the same square. */
export function afterJump(square) {
  return LADDERS[square] || SNAKES[square] || square;
}

export function rollDie(random = Math.random) {
  return 1 + Math.floor(random() * 6);
}

/**
 * Where the next square is, seen from `square` on the board (Anna,
 * 2026-12-12: arrows show the way): 'right', 'left' or 'up' (end of a
 * row); null on the last square.
 */
export function nextArrow(square, rows = boardRows()) {
  const find = (n) => {
    const row = rows.findIndex((cells) => cells.includes(n));
    return row < 0 ? null : { row, col: rows[row].indexOf(n) };
  };
  const here = find(square);
  const next = find(square + 1);
  if (!here || !next) return null;
  if (next.row !== here.row) return 'up';
  return next.col > here.col ? 'right' : 'left';
}
