/**
 * Sentences in tiles (module 17, stage 1): a sentence of the lesson texts,
 * cut into word tiles (小朋友 | 们 | 有 | 礼貌) to put back in order, like
 * fridge magnets. Pure functions only (randomness from Math.random), tested
 * with `node --test`. The screen is SentenceTilesSession.jsx.
 */

const CJK = /[㐀-鿿豈-﫿]/u;
const END = /[。！？!?]/u;
const INNER = /[，、；：,;:]/u;
// "老师：", "王天一: " - who speaks, not part of the sentence.
const SPEAKER = /^[㐀-鿿]{1,5}\s*[：:]\s*/u;

export const MIN_TILES = 3;
export const MAX_TILES = 8;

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

/**
 * Up to count sentences of the lesson, each { text, end, tiles: [{ id,
 * text }] (in order), pool: [id] (shuffled, never already in order when the
 * tiles allow another one) }. Sentences of MIN_TILES to MAX_TILES tiles,
 * once each. Cut with words (all the known words); when that gives too
 * few tiles (同学 | 你好), one word at a time goes into characters, a word
 * not in fineWords (the lesson's own) first: 同 | 学 | 你好.
 */
export function buildTilesSession({ texts = [], words = [], fineWords = [], count = 8 }) {
  const asSet = (list) => new Set(list.filter((word) => Array.from(word || '').length > 1));
  const all = asSet(words);
  const fine = asSet(fineWords);
  const seen = new Set();
  const usable = [];
  lessonSentences(texts).forEach(({ body, end }) => {
    if (seen.has(body)) return;
    seen.add(body);
    let tiles = cutIntoTiles(body, all);
    // Too few: one word at a time into its characters, a word the
    // lesson does not teach first, the longest first (老师 | 再见 ->
    // 老师 | 再 | 见).
    while (tiles && tiles.length < MIN_TILES) {
      const word = (tile) => tile.replace(new RegExp(INNER.source, 'gu'), '');
      const splittable = tiles
        .map((tile, index) => ({ index, length: Array.from(word(tile)).length, taught: fine.has(word(tile)) }))
        .filter((item) => item.length > 1)
        .sort((a, b) => Number(a.taught) - Number(b.taught) || b.length - a.length);
      if (!splittable.length) break;
      const { index } = splittable[0];
      const chars = Array.from(tiles[index]);
      const pieces = [];
      chars.forEach((char) => {
        if (INNER.test(char) && pieces.length) pieces[pieces.length - 1] += char;
        else pieces.push(char);
      });
      tiles = [...tiles.slice(0, index), ...pieces, ...tiles.slice(index + 1)];
    }
    if (!tiles || tiles.length < MIN_TILES || tiles.length > MAX_TILES) return;
    usable.push({ text: body, end, tiles: tiles.map((text, index) => ({ id: `t${index}`, text })) });
  });
  return shuffle(usable).slice(0, count).map((sentence) => {
    let pool = shuffle(sentence.tiles.map((tile) => tile.id));
    const inOrder = () => pool.map((id) => sentence.tiles.find((tile) => tile.id === id).text).join('') === sentence.text;
    const distinct = new Set(sentence.tiles.map((tile) => tile.text)).size > 1;
    for (let guard = 0; distinct && inOrder() && guard < 20; guard += 1) pool = shuffle(pool);
    return { ...sentence, pool };
  });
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
