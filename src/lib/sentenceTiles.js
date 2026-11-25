/**
 * Sentences in tiles (module 17): a sentence of the lesson texts, cut into
 * word tiles (小朋友 | 们 | 有 | 礼貌) to put back in order, like fridge
 * magnets (stage 1, SentenceTilesSession.jsx); then the answer to a
 * question of the lesson dialogues (stage 2, QuestionAnswerSession.jsx).
 * Pure functions only (randomness from Math.random), tested with
 * `node --test`.
 */

const CJK = /[㐀-鿿豈-﫿]/u;
const END = /[。！？!?]/u;
// Punctuation inside a body stays with the tile before it (对不起， | 没关系;
// an answer of two sentences keeps its inner 。: 有。 | 我 | 有 ...).
const INNER = /[，、；：,;:。！？!?]/u;
// "老师：", "王天一: " - who speaks, not part of the sentence.
const SPEAKER = /^[㐀-鿿]{1,5}\s*[：:]\s*/u;

export const MIN_TILES = 3;
export const MAX_TILES = 8;
export const MIN_ANSWER_TILES = 2;
// An answer can be a little longer (我 | 喜欢 | 红 | 色、 | 黄 | 色 | 和 | 蓝 | 色).
export const MAX_ANSWER_TILES = 10;

/**
 * The sentences of some lesson texts: each line cut after its final
 * punctuation (老师您早! 您早! -> 2), without who speaks, spaces removed.
 * [{ body, end }] with end the final punctuation ('' when none).
 */
export function lessonSentences(texts = []) {
  const sentences = [];
  texts.forEach((text) => {
    String(text || '').split(/\r?\n/).forEach((line) => {
      const clean = line.trim().replace(SPEAKER, '');
      (clean.match(/[^。！？!?]+[。！？!?]?/gu) || []).forEach((piece) => {
        const trimmed = piece.replace(/\s+/g, '');
        if (!trimmed) return;
        const end = END.test(trimmed.slice(-1)) ? trimmed.slice(-1) : '';
        const body = end ? trimmed.slice(0, -1) : trimmed;
        if (body) sentences.push({ body, end });
      });
    });
  });
  return sentences;
}

/**
 * A sentence body cut into tiles: the longest word of `words` (a Set) at
 * each place, else one character; inner punctuation stays with the tile
 * before it (对不起， | 没关系). Null when the body holds something else
 * than Chinese characters and punctuation.
 */
export function cutIntoTiles(body, words = new Set()) {
  const chars = Array.from(body);
  if (chars.some((char) => !CJK.test(char) && !INNER.test(char))) return null;
  const longest = Math.max(1, ...[...words].map((word) => Array.from(word).length));
  const tiles = [];
  let at = 0;
  while (at < chars.length) {
    if (INNER.test(chars[at])) {
      if (!tiles.length) return null;
      tiles[tiles.length - 1] += chars[at];
      at += 1;
      continue;
    }
    let length = Math.min(longest, chars.length - at);
    while (length > 1 && !words.has(chars.slice(at, at + length).join(''))) length -= 1;
    tiles.push(chars.slice(at, at + length).join(''));
    at += length;
  }
  return tiles;
}

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const asSet = (list) => new Set(list.filter((word) => Array.from(word || '').length > 1));
const bareWord = (tile) => tile.replace(new RegExp(INNER.source, 'gu'), '');

/**
 * The tiles of a body: cut with all (the known words); when that gives
 * fewer than min tiles (同学 | 你好), one word at a time goes into
 * characters, a word not in fine (the lesson's own) first, the longest
 * first: 同 | 学 | 你好, 老师 | 再 | 见. Null when the body cannot be cut or
 * has more than max tiles.
 */
function tilesFor(body, all, fine, min, max) {
  let tiles = cutIntoTiles(body, all);
  while (tiles && tiles.length < min) {
    const splittable = tiles
      .map((tile, index) => ({ index, length: Array.from(bareWord(tile)).length, taught: fine.has(bareWord(tile)) }))
      .filter((item) => item.length > 1)
      .sort((a, b) => Number(a.taught) - Number(b.taught) || b.length - a.length);
    if (!splittable.length) break;
    const { index } = splittable[0];
    const pieces = [];
    Array.from(tiles[index]).forEach((char) => {
      if (INNER.test(char) && pieces.length) pieces[pieces.length - 1] += char;
      else pieces.push(char);
    });
    tiles = [...tiles.slice(0, index), ...pieces, ...tiles.slice(index + 1)];
  }
  return tiles && tiles.length >= min && tiles.length <= max ? tiles : null;
}

const asTiles = (tiles) => tiles.map((text, index) => ({ id: `t${index}`, text }));

// The shuffled pool of a sentence's tiles, never already in order when the
// tiles allow another one.
function withPool(sentence) {
  let pool = shuffle(sentence.tiles.map((tile) => tile.id));
  const inOrder = () => pool.map((id) => sentence.tiles.find((tile) => tile.id === id).text).join('') === sentence.text;
  const distinct = new Set(sentence.tiles.map((tile) => tile.text)).size > 1;
  for (let guard = 0; distinct && inOrder() && guard < 20; guard += 1) pool = shuffle(pool);
  return { ...sentence, pool };
}

/**
 * Up to count sentences of the lesson, each { text, end, tiles: [{ id,
 * text }] (in order), pool: [id] (shuffled) }. Sentences of MIN_TILES to
 * MAX_TILES tiles (see tilesFor), once each.
 */
export function buildTilesSession({ texts = [], words = [], fineWords = [], count = 8 }) {
  const all = asSet(words);
  const fine = asSet(fineWords);
  const seen = new Set();
  const usable = [];
  lessonSentences(texts).forEach(({ body, end }) => {
    if (seen.has(body)) return;
    seen.add(body);
    const tiles = tilesFor(body, all, fine, MIN_TILES, MAX_TILES);
    if (tiles) usable.push({ text: body, end, tiles: asTiles(tiles) });
  });
  return shuffle(usable).slice(0, count).map(withPool);
}

/**
 * The questions of the dialogues and their answers: a sentence ending with
 * ？ and the turn after it - the next speaker's sentences (老师：他几岁？ ->
 * 王和：八岁。, 王和：有。我有一个哥哥。 as one answer), or without speakers the
 * next sentence (你叫什么？我叫天一。). [{ speaker, question: { body, end },
 * answer: { speaker, body, end } }], once each; the answer's body keeps its
 * inner punctuation (有。我有一个哥哥).
 */
export function dialoguePairs(texts = []) {
  const sentences = [];
  texts.forEach((text) => {
    String(text || '').split(/\r?\n/).forEach((line) => {
      const match = line.trim().match(SPEAKER);
      const speaker = match ? match[0].replace(/\s*[：:]\s*$/u, '').trim() : '';
      lessonSentences([line]).forEach((sentence) => sentences.push({ ...sentence, speaker }));
    });
  });
  const pairs = [];
  const seen = new Set();
  sentences.forEach((sentence, index) => {
    if (!/[？?]/u.test(sentence.end)) return;
    const first = sentences[index + 1];
    if (!first || /[？?]/u.test(first.end)) return;
    if (sentence.speaker && first.speaker === sentence.speaker) return;
    const turn = [first];
    if (first.speaker) {
      for (let next = index + 2; sentences[next]?.speaker === first.speaker; next += 1) turn.push(sentences[next]);
    }
    const body = turn.map((item, at) => (at < turn.length - 1 ? `${item.body}${item.end}` : item.body)).join('');
    const key = `${sentence.body}|${body}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({
      speaker: sentence.speaker,
      question: { body: sentence.body, end: sentence.end },
      answer: { speaker: first.speaker, body, end: turn[turn.length - 1].end },
    });
  });
  return pairs;
}

/**
 * Up to count questions of the lesson dialogues, each { speaker,
 * answerSpeaker, question, text (the answer), end, tiles, pool, choices }:
 * the answer in tiles (MIN_ANSWER_TILES to MAX_ANSWER_TILES), and choices, the
 * answer among 3 to pick first (the 2 others from otherAnswers, e.g. the
 * pack's dialogues), null when there are not 2 others.
 */
export function buildQuestionSession({ texts = [], words = [], fineWords = [], otherAnswers = [], count = 8 }) {
  const all = asSet(words);
  const fine = asSet(fineWords);
  const usable = [];
  dialoguePairs(texts).forEach((pair) => {
    const tiles = tilesFor(pair.answer.body, all, fine, MIN_ANSWER_TILES, MAX_ANSWER_TILES);
    if (!tiles) return;
    const answer = `${pair.answer.body}${pair.answer.end}`;
    const others = shuffle([...new Set(otherAnswers.filter((other) => other && other !== answer))]).slice(0, 2);
    usable.push({
      speaker: pair.speaker,
      answerSpeaker: pair.answer.speaker,
      question: pair.question,
      text: pair.answer.body,
      end: pair.answer.end,
      tiles: asTiles(tiles),
      choices: others.length === 2 ? shuffle([answer, ...others]) : null,
    });
  });
  return shuffle(usable).slice(0, count).map(withPool);
}

/**
 * Checks the placed tiles (ids, in order): { correct, wrong: [positions] }.
 * Right when the text is the sentence's, whichever of two identical tiles
 * went where (您早 … 您早); otherwise the positions whose tile text differs.
 */
export function checkTiles(sentence, placed) {
  const textOf = (id) => sentence.tiles.find((tile) => tile.id === id)?.text || '';
  const texts = placed.map(textOf);
  if (texts.join('') === sentence.text && placed.length === sentence.tiles.length) return { correct: true, wrong: [] };
  const wrong = texts
    .map((text, position) => (text === sentence.tiles[position]?.text ? -1 : position))
    .filter((position) => position >= 0);
  return { correct: false, wrong };
}
