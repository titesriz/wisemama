/**
 * Counting strokes (module 9): a character, "how many strokes?", 4 numbers
 * to choose from. Pure functions only (randomness from Math.random), tested
 * with `node --test`. The stroke count comes from the hanzi-writer stroke
 * data, loaded by the screen (StrokeCountSession.jsx).
 */

const CJK_RE = /^[㐀-鿿豈-﫿]$/u;

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

// The single characters of a lesson, once each, in a random order.
export function strokeCountCharacters(cards = [], count = 10) {
  const chars = [...new Set(cards.map((card) => String(card?.hanzi || '')).filter((hanzi) => CJK_RE.test(hanzi)))];
  return shuffle(chars).slice(0, count);
}

// The right count and 3 close ones (one or two strokes off), never below 1,
// shown in increasing order like a number line.
export function strokeCountOptions(count) {
  const near = shuffle([count - 1, count + 1, count - 2, count + 2, count + 3].filter((value) => value >= 1));
  return [count, ...near.slice(0, 3)].sort((a, b) => a - b);
}
