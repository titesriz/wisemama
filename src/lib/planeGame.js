/**
 * « Le jeu de l'avion » (飞行棋, Jeux, Anna 2026-12-12), a child's version:
 * a ring of 28 coloured squares (红 黄 蓝 绿 in turn), two players with two
 * planes each. A 六 takes a plane off (and throws again); a plane that
 * lands on its own colour jumps to the next square of that colour; landing
 * on the other player's plane sends it back to its hangar; after a full
 * lap a plane is home. Both planes home wins. Pure, tested with
 * `node --test`; the screen is PlaneGamePage.jsx.
 */

export const TRACK = 28;
export const SIDE = 8; // the ring goes round an 8 x 8 board
export const HANGAR = -1;
export const HOME = TRACK;

export const COLORS = [
  { id: 'red', hanzi: '红', word: '红色', pinyin: 'hóng', french: 'rouge', hex: '#e63946' },
  { id: 'yellow', hanzi: '黄', word: '黄色', pinyin: 'huáng', french: 'jaune', hex: '#f4b400' },
  { id: 'blue', hanzi: '蓝', word: '蓝色', pinyin: 'lán', french: 'bleu', hex: '#1d6fd8' },
  { id: 'green', hanzi: '绿', word: '绿色', pinyin: 'lǜ', french: 'vert', hex: '#2a9d5c' },
];

// Players: red starts on square 0 (top left), blue on square 14 (bottom right).
export const PLAYER_START = { red: 0, blue: 14 };

export function colorOf(square) {
  return COLORS[((square % COLORS.length) + COLORS.length) % COLORS.length];
}

/** A ring square -> its cell on the 8 x 8 board, clockwise from the top left. */
export function cellOf(square, side = SIDE) {
  const top = side;
  const right = side - 1;
  const bottom = side - 1;
  if (square < top) return { row: 0, col: square };
  if (square < top + right) return { row: square - top + 1, col: side - 1 };
  if (square < top + right + bottom) return { row: side - 1, col: side - 2 - (square - top - right) };
  return { row: side - 2 - (square - top - right - bottom), col: 0 };
}

/** A plane's square on the ring, or null in its hangar or at home. */
export function squareOf(player, steps) {
  if (steps < 0 || steps >= HOME) return null;
  return (PLAYER_START[player] + steps) % TRACK;
}

/**
 * Where a plane goes with this roll: { steps, jumped, path } or null when
 * it cannot move (in its hangar without a 六, or already home). path: the
 * steps it passes through, for the animation.
 */
export function planMove(player, steps, roll) {
  if (steps >= HOME) return null;
  if (steps === HANGAR) return roll === 6 ? { steps: 0, jumped: false, path: [0] } : null;
  const path = [];
  for (let i = 1; i <= roll && steps + i <= HOME; i += 1) path.push(steps + i);
  const landed = Math.min(steps + roll, HOME);
  if (landed >= HOME) return { steps: HOME, jumped: false, path };
  // Its own colour: a jump to the next square of that colour.
  if (colorOf(squareOf(player, landed)).id === player && landed + COLORS.length < HOME) {
    return { steps: landed + COLORS.length, jumped: true, path: [...path, landed + COLORS.length] };
  }
  return { steps: landed, jumped: false, path };
}

/** The planes (indexes) that can move with this roll. */
export function movablePlanes(player, planes, roll) {
  return planes.map((steps, index) => (planMove(player, steps, roll) ? index : -1)).filter((index) => index >= 0);
}

/** The other player's planes on `square`, which go back to their hangar. */
export function capturedBy(square, otherPlayer, otherPlanes) {
  if (square === null) return [];
  return otherPlanes.map((steps, index) => (squareOf(otherPlayer, steps) === square ? index : -1)).filter((index) => index >= 0);
}

export function hasWon(planes) {
  return planes.every((steps) => steps >= HOME);
}

/** Panda's choice: a capture first, then a take-off, then the plane furthest behind. */
export function pandaChoice(player, planes, roll, otherPlayer, otherPlanes) {
  const options = movablePlanes(player, planes, roll);
  if (!options.length) return null;
  const capture = options.find((index) => capturedBy(squareOf(player, planMove(player, planes[index], roll).steps), otherPlayer, otherPlanes).length);
  if (capture !== undefined) return capture;
  const takeOff = options.find((index) => planes[index] === HANGAR);
  if (takeOff !== undefined) return takeOff;
  return options.reduce((best, index) => (planes[index] < planes[best] ? index : best), options[0]);
}
