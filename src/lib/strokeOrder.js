/**
 * Stroke order (module 10) and basic strokes (module 3): questions built
 * from the hanzi-writer stroke data, where strokes come in writing order.
 * Pure functions only (randomness from Math.random), tested with
 * `node --test`. The screens are StrokeOrderSession.jsx and BasicStrokesPage.jsx.
 *
 * charData: { strokes: [svgPath], medians: [[x, y]...] } (hanzi-writer)
 */

export const ORDER_MAX_STROKES = 6;
// "Which stroke comes next?" always offers at least this many strokes: with
// the last stroke left, the only option was the answer itself.
export const NEXT_MIN_OPTIONS = 3;

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/**
 * "Which stroke comes next?": the first `drawn` strokes are shown, the
 * options are 3 or 4 strokes not drawn yet, one of them the next (at least
 * NEXT_MIN_OPTIONS strokes are left to write). Null for a character of
 * fewer than NEXT_MIN_OPTIONS + 1 strokes.
 */
export function nextStrokeQuestion(hanzi, charData) {
  const count = charData?.strokes?.length || 0;
  if (count < NEXT_MIN_OPTIONS + 1) return null;
  const drawn = 1 + Math.floor(Math.random() * (count - NEXT_MIN_OPTIONS));
  const later = [];
  for (let index = drawn + 1; index < count; index += 1) later.push(index);
  const options = shuffle([drawn, ...shuffle(later).slice(0, 3)]);
  return { kind: 'next', hanzi, drawn, answer: drawn, options };
}

/**
 * "Put the strokes back in order", for characters of 2 to ORDER_MAX_STROKES
 * strokes: the stroke indices shuffled (never already in order).
 */
export function orderQuestion(hanzi, charData) {
  const count = charData?.strokes?.length || 0;
  if (count < 2 || count > ORDER_MAX_STROKES) return null;
  const indices = Array.from({ length: count }, (_, i) => i);
  let shuffled = shuffle(indices);
  for (let guard = 0; guard < 10 && shuffled.every((value, i) => value === i); guard += 1) shuffled = shuffle(indices);
  return { kind: 'order', hanzi, tiles: shuffled };
}

/**
 * A session over the characters whose data is loaded: an ordering question
 * for every other short character, "next stroke" otherwise (and the other
 * kind when the wanted one does not fit the character).
 */
export function buildStrokeOrderSession(chars, dataByChar, count = 10) {
  const questions = [];
  shuffle(chars).forEach((hanzi) => {
    if (questions.length >= count) return;
    const data = dataByChar[hanzi];
    const wantOrder = questions.length % 2 === 1;
    const question = wantOrder
      ? orderQuestion(hanzi, data) || nextStrokeQuestion(hanzi, data)
      : nextStrokeQuestion(hanzi, data) || orderQuestion(hanzi, data);
    if (question) questions.push(question);
  });
  return questions;
}

// Checks one tap of the ordering exercise: right when it is the next index.
export function isNextInOrder(placed, index) {
  return index === placed.length;
}

/**
 * "Which stroke is this?" (module 3): one question per basic stroke, shown
 * through one of its examples, with 4 names to choose from.
 *   strokes: [{ id, examples: [[char, index]] }]
 */
export function buildStrokeNameQuiz(strokes) {
  return shuffle(strokes)
    .filter((stroke) => stroke.examples?.length)
    .map((stroke) => {
      const [char, index] = shuffle(stroke.examples)[0];
      const others = shuffle(strokes.filter((other) => other.id !== stroke.id)).slice(0, 3);
      return { strokeId: stroke.id, char, index, options: shuffle([stroke.id, ...others.map((other) => other.id)]) };
    });
}
