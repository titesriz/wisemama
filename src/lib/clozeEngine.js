/**
 * Sentences with a gap (module 15): a sentence of the lesson texts with one
 * character - or one vocabulary word of the lesson - left out, to pick back
 * among 4. Pure functions only (randomness from Math.random), tested with
 * `node --test`. The screen is ClozeSession.jsx.
 *
 * Wrong options are characters the child has already met: same radical
 * (早 / 草) or same syllable whatever the tone (他 / 她, 是 / 十) first, any
 * other one otherwise. Never offered, since it would be right too: an
 * option that turns the sentence - or just the piece of it around the gap,
 * up to the punctuation - into one found in the texts, or a variant of the
 * answer (same sound and same meaning, like 妳 for 你).
 */

import { formatPinyinDisplay } from './pinyinDisplay.js';

const CJK_RE = /[㐀-鿿豈-﫿]/u;
const PUNCTUATION_RE = /[，。！？、；：,.!?;:s]/u;

// A piece of sentence without its punctuation and spaces, for comparisons.
function bare(text) {
  return Array.from(String(text || '')).filter((char) => !PUNCTUATION_RE.test(char)).join('');
}

// The words of a French meaning ("tu; toi" -> tu, toi).
function meaningWords(meaning) {
  return new Set(String(meaning || '').toLowerCase().split(/[^a-zà-ÿœæ]+/u).filter(Boolean));
}

// Same sound and a word of meaning in common: a variant (妳 "tu (féminin)"
// for 你 "tu; toi"), not a mistake.
function isVariant(a, b) {
  if (!a.sound || a.sound !== b.sound) return false;
  return [...meaningWords(a.meaning)].some((word) => meaningWords(b.meaning).has(word));
}

// Every piece of sentence (between punctuation marks) of the texts, bare.
export function sentencePieces(sentences = []) {
  const pieces = new Set();
  sentences.forEach((sentence) => {
    String(sentence || '').split(new RegExp(PUNCTUATION_RE.source, 'u')).map(bare).filter(Boolean).forEach((piece) => pieces.add(piece));
  });
  return pieces;
}

export function cjkCount(text) {
  return Array.from(String(text || '')).filter((char) => CJK_RE.test(char)).length;
}

// Syllable without tone: "mā", "ma1" and "MA" are all "ma".
export function toneless(pinyin) {
  return formatPinyinDisplay(String(pinyin || ''))
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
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
 * Wrong options for a gap: entries of the pool with as many characters as
 * the answer, those of the sentence's own text first (context: options
 * from elsewhere are too easy to rule out), then the closest (same radical,
 * same syllable); never the answer, never one that makes another sentence
 * of the texts.
 *   pool: [{ hanzi, pinyin }], radicalOf(hanzi) -> radical or ''
 */
export function distractorsFor({
  answer,
  before,
  after,
  pool,
  radicalOf = () => '',
  existingSentences = new Set(),
  existingPieces = sentencePieces([...existingSentences]),
  context = '',
  count = 3,
}) {
  const length = Array.from(answer).length;
  const answerEntry = pool.find((entry) => entry.hanzi === answer);
  const answerSound = toneless(answerEntry?.pinyin);
  const answerMeaning = answerEntry?.french || '';
  const answerRadical = length === 1 ? radicalOf(answer) : '';
  const pieceBefore = String(before).split(new RegExp(PUNCTUATION_RE.source, 'u')).pop();
  const pieceAfter = String(after).split(new RegExp(PUNCTUATION_RE.source, 'u'))[0];
  const seen = new Set([answer]);
  const scored = [];
  shuffle(pool).forEach((entry) => {
    const hanzi = entry?.hanzi;
    if (!hanzi || seen.has(hanzi) || Array.from(hanzi).length !== length) return;
    if (existingSentences.has(`${before}${hanzi}${after}`)) return;
    if (existingPieces.has(bare(`${pieceBefore}${hanzi}${pieceAfter}`))) return;
    const sound = toneless(entry.pinyin);
    if (isVariant({ sound: answerSound, meaning: answerMeaning }, { sound, meaning: entry.french })) return;
    seen.add(hanzi);
    let score = 0;
    if (context && context.includes(hanzi)) score += 5;
    if (answerRadical && radicalOf(hanzi) === answerRadical) score += 2;
    if (answerSound && sound === answerSound) score += 2;
    scored.push({ hanzi, score });
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((entry) => entry.hanzi);
}

/**
 * Every possible question: [{ sentence, answer, before, after, isWord }]
 * - a vocabulary word of the lesson when the sentence has one, otherwise
 *   each character of the lesson it contains;
 * - the sentence keeps at least 2 other characters, so the gap has context;
 * - sentences listed in excluded (reported as ambiguous) are left out.
 */
export function clozeCandidates({ sentences, words = [], characters = [], excluded = [] }) {
  const out = [];
  const skip = new Set(excluded);
  [...new Set(sentences.map((sentence) => String(sentence || '').trim()))].forEach((sentence) => {
    if (!sentence || skip.has(sentence)) return;
    const total = cjkCount(sentence);
    const place = (answer, isWord) => {
      const at = sentence.indexOf(answer);
      if (at < 0 || total - Array.from(answer).length < 2) return;
      out.push({ sentence, answer, before: sentence.slice(0, at), after: sentence.slice(at + answer.length), isWord });
    };
    const inWords = words.filter((word) => Array.from(word).length > 1 && sentence.includes(word));
    if (inWords.length) {
      inWords.forEach((word) => place(word, true));
      return;
    }
    characters.filter((char) => sentence.includes(char)).forEach((char) => place(char, false));
  });
  return out;
}

/**
 * A session of up to count questions, a different sentence each time as
 * long as there are enough, each with 4 shuffled options. Candidates whose
 * gap cannot get 3 wrong options are dropped.
 */
export function buildClozeSession({ candidates, pool, radicalOf, existingSentences = new Set(), count = 10 }) {
  const existingPieces = sentencePieces([...existingSentences]);
  const bySentence = new Map();
  shuffle(candidates).forEach((candidate) => {
    if (!bySentence.has(candidate.sentence)) bySentence.set(candidate.sentence, []);
    bySentence.get(candidate.sentence).push(candidate);
  });
  // Round-robin over the sentences: one gap per sentence first.
  const ordered = [];
  const lists = shuffle([...bySentence.values()]);
  for (let round = 0; lists.some((list) => list.length > round); round += 1) {
    lists.forEach((list) => {
      if (list[round]) ordered.push(list[round]);
    });
  }
  const questions = [];
  for (const candidate of ordered) {
    if (questions.length >= count) break;
    const wrong = distractorsFor({ ...candidate, pool, radicalOf, existingSentences, existingPieces });
    if (wrong.length < 3) continue;
    questions.push({ ...candidate, options: shuffle([candidate.answer, ...wrong]) });
  }
  return questions;
}
