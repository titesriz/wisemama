/**
 * Association exercise (module 22): link the items of two columns in pairs.
 * One engine for every kind of pair; a kind says what each side shows. Pure
 * functions only (randomness from Math.random), tested with `node --test`.
 * The screen is MatchSession.jsx.
 *
 * A session is a list of screens of a few pairs each. On one screen no two
 * items of a column look the same (他 and 她 are both "tā", 爸 and 爸爸 both
 * "papa"), so every pair has only one right answer.
 */

import { formatPinyinDisplay } from './pinyinDisplay.js';

// left / right: what each column shows - 'pinyin', 'hanzi', 'meaning',
// 'sound' (a button that says the word), 'swatch' (a color), 'image'.
export const PAIR_KINDS = {
  'pinyin-char': { left: 'pinyin', right: 'hanzi', label: 'Pinyin ↔ caractère' },
  'char-meaning': { left: 'hanzi', right: 'meaning', label: 'Caractère ↔ sens' },
  'sound-char': { left: 'sound', right: 'hanzi', label: 'Son ↔ caractère' },
  'color-char': { left: 'swatch', right: 'hanzi', label: 'Couleur ↔ caractère' },
  'image-char': { left: 'image', right: 'hanzi', label: 'Dessin ↔ caractère' },
};

export const MATCH_QUESTION_TYPES = Object.keys(PAIR_KINDS).map((kind) => `match-${kind}`);

// What a side of a word shows, as a comparable key ('' = the word cannot
// be used on that side).
export function sideKey(word, side) {
  switch (side) {
    case 'pinyin':
      return formatPinyinDisplay(String(word?.pinyin || '').trim()).toLowerCase();
    case 'hanzi':
      return String(word?.hanzi || '').trim();
    case 'meaning':
      return String(word?.french || '').trim().toLowerCase();
    case 'sound':
      return String(word?.hanzi || '').trim();
    case 'swatch':
      return String(word?.colorHex || '').trim().toLowerCase();
    case 'image':
      return String(word?.iconUrl || '').trim();
    default:
      return '';
  }
}

export function canPair(word, kind) {
  const sides = PAIR_KINDS[kind];
  return Boolean(sides && word?.id && sideKey(word, sides.left) && sideKey(word, sides.right));
}

// Kinds with at least 2 usable words in the list (a word missing, say, its
// French meaning is just left out of that kind).
export function availableKinds(words = [], candidates = Object.keys(PAIR_KINDS)) {
  return candidates.filter((kind) => words.filter((word) => canPair(word, kind)).length >= 2);
}

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/**
 * Splits words into screens of at most perScreen pairs, as even as possible
 * (16 words, 5 per screen -> 4,4,4,4), never putting together two words
 * that look the same on one side, for any of the kinds. Words in the given
 * order; a word that fits nowhere opens one more screen.
 */
export function splitIntoScreens(words, kinds, perScreen = 5) {
  const kindList = (Array.isArray(kinds) ? kinds : [kinds]).filter((kind) => PAIR_KINDS[kind]);
  const usable = words.filter((word) => kindList.length && kindList.every((kind) => canPair(word, kind)));
  if (!usable.length) return [];
  const count = Math.ceil(usable.length / perScreen);
  const size = Math.ceil(usable.length / count);
  const screens = Array.from({ length: count }, () => []);
  const clashes = (screen, word) => screen.some((other) => kindList.some((kind) => {
    const sides = PAIR_KINDS[kind];
    return sideKey(other, sides.left) === sideKey(word, sides.left) || sideKey(other, sides.right) === sideKey(word, sides.right);
  }));
  usable.forEach((word) => {
    let screen = screens.find((candidate) => candidate.length < size && !clashes(candidate, word));
    if (!screen) screen = screens.find((candidate) => candidate.length < perScreen && !clashes(candidate, word));
    if (!screen) {
      screen = [];
      screens.push(screen);
    }
    screen.push(word);
  });
  return screens.filter((screen) => screen.length);
}

/**
 * A session: screens [{ kind, pairs: word[], left: id[], right: id[] }]
 * where left and right are the word ids in the order each column shows
 * them. kinds: one kind, or several to mix (one kind per screen, in turn).
 * maxPairs caps a large deck (words drawn at random).
 */
export function buildMatchSession(words, kinds, { perScreen = 5, maxPairs = Infinity } = {}) {
  const kindList = (Array.isArray(kinds) ? kinds : [kinds]).filter((kind) => PAIR_KINDS[kind]);
  if (!kindList.length) return [];
  const usable = words.filter((word) => kindList.every((kind) => canPair(word, kind)));
  const picked = shuffle(usable).slice(0, maxPairs);
  return splitIntoScreens(picked, kindList, perScreen).map((pairs, index) => ({
    kind: kindList[index % kindList.length],
    pairs,
    left: shuffle(pairs.map((word) => word.id)),
    right: shuffle(pairs.map((word) => word.id)),
  }));
}

/**
 * Checks one attempt: the left item leftId with the right item rightId.
 * The pair is right when both are the same word, or when the right item
 * shows the same thing as the left word's own partner (never happens on a
 * clean screen, kept as a safety net).
 */
export function isRightPair(screen, leftId, rightId) {
  if (leftId === rightId) return true;
  const sides = PAIR_KINDS[screen.kind];
  const leftWord = screen.pairs.find((word) => word.id === leftId);
  const rightWord = screen.pairs.find((word) => word.id === rightId);
  if (!leftWord || !rightWord) return false;
  return sideKey(leftWord, sides.right) === sideKey(rightWord, sides.right);
}

/**
 * Grades a screen done with « Valider » (check at the end): proposed maps
 * each left id to the right id the child linked it to. One entry per pair
 * of the screen, in the left column's order: { id, chosen, right }
 * (chosen = '' when that item was left unlinked).
 */
export function gradeScreen(screen, proposed = {}) {
  return screen.left.map((id) => {
    const chosen = proposed[id] || '';
    return { id, chosen, right: Boolean(chosen) && isRightPair(screen, id, chosen) };
  });
}
