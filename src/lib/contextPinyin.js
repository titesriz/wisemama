/**
 * The pinyin of characters in their context (a sentence or a word), with
 * pinyin-pro: it changes the tone of 不 and 一 by what follows (不客气 bú,
 * 一个 yí, 第一 yī). The pinyin of a word in the data is trusted as it is
 * (数一数 shǔ yi shǔ, where pinyin-pro says shù); only where no word gives it
 * does pinyin-pro pick the reading of a character that has several
 * (长头发 cháng, 看了 le). Every other character keeps the pinyin of the
 * lesson data - checked by hand, and it keeps neutral tones pinyin-pro
 * misses (客气 kèqi). Tested with `node --test`.
 */
import { pinyin } from 'pinyin-pro';
import { formatPinyinDisplay } from './pinyinDisplay.js';
import { parseWordPinyin, writtenForm } from './pinyinBuilder.js';

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/u;

/** The readings of a character, most common first: 长 -> ['cháng', 'zhǎng']. */
export function readingsOf(char) {
  if (!CJK.test(char || '')) return [];
  return pinyin(char, { multiple: true, type: 'array' });
}

function changesInContext(char) {
  return char === '不' || char === '一' || readingsOf(char).length > 1;
}

// The syllables of a word's data pinyin, written ('' when unreadable).
function wordSyllables(hanzi, dataPinyin) {
  const syllables = parseWordPinyin(dataPinyin, hanzi);
  return syllables ? syllables.map((syllable) => (syllable.erhua ? 'r' : writtenForm(syllable))) : [];
}

/**
 * One reading per character of text ('' for punctuation and others).
 * words: [{ hanzi, pinyin }] (the lesson's words): where one of them is in
 * the text (the longest first), its pinyin is used as it is, but for 不 and
 * 一 (pinyin-pro's, by what follows). Elsewhere: pinyin-pro's in context for
 * 不, 一 and characters with several readings, else dataReadings[i] (the
 * data's pinyin of that character, any format), else pinyin-pro's.
 */
export function contextReadings(text, dataReadings = [], { words = [] } = {}) {
  const chars = Array.from(String(text || ''));
  const inContext = pinyin(chars.join(''), { type: 'array' });
  const aligned = inContext.length === chars.length;
  // Positions covered by a word of the data, with that word's syllables.
  const fromWords = new Array(chars.length).fill('');
  const longestFirst = words
    .map((word) => ({ chars: Array.from(String(word?.hanzi || '')), syllables: wordSyllables(word?.hanzi, word?.pinyin) }))
    .filter((word) => word.chars.length > 1 && word.syllables.length === word.chars.length)
    .sort((a, b) => b.chars.length - a.chars.length);
  longestFirst.forEach((word) => {
    for (let at = 0; at + word.chars.length <= chars.length; at += 1) {
      const fits = word.chars.every((char, i) => chars[at + i] === char && !fromWords[at + i]);
      if (fits) word.chars.forEach((_, i) => { fromWords[at + i] = word.syllables[i]; });
    }
  });
  return chars.map((char, index) => {
    if (!CJK.test(char)) return '';
    const fromContext = aligned ? inContext[index] : '';
    const sandhi = char === '不' || char === '一';
    if (fromWords[index]) return sandhi && fromContext ? fromContext : fromWords[index];
    const fromData = formatPinyinDisplay(String(dataReadings[index] || '').replace(/u:/gi, 'ü'));
    if (fromContext && changesInContext(char)) return fromContext;
    return fromData || fromContext || readingsOf(char)[0] || '';
  });
}

/**
 * The pinyin of a word as said: its data pinyin ("bù kè qi", "bu4 ke4 qi5",
 * "bùkèqi"), corrected in context - 不客气 -> "bú kè qi". Syllables joined
 * with spaces.
 */
export function wordPinyinInContext(hanzi, dataPinyin = '') {
  // A character alone has no context: its data pinyin (了 le, not the rare liǎo).
  if (Array.from(String(hanzi || '')).length === 1 && dataPinyin) {
    return formatPinyinDisplay(String(dataPinyin).replace(/u:/gi, 'ü'));
  }
  // The word's own pinyin is trusted: only 不 and 一 change.
  return contextReadings(hanzi, [], { words: [{ hanzi, pinyin: dataPinyin }] }).filter(Boolean).join(' ');
}

/**
 * The readings of a character found in some words ([{ hanzi, pinyin }], the
 * app's vocabulary and cards), most used first: the ones a child meets,
 * not every reading of the dictionary (不 is not shown with fǒu).
 */
export function readingsIn(char, words = []) {
  const counts = new Map();
  words.forEach((word) => {
    const chars = Array.from(word?.hanzi || '');
    if (!chars.includes(char)) return;
    const syllables = parseWordPinyin(word.pinyin, word.hanzi);
    if (!syllables) return;
    chars.forEach((item, index) => {
      if (item !== char || syllables[index]?.erhua) return;
      const reading = writtenForm(syllables[index]);
      counts.set(reading, (counts.get(reading) || 0) + 1);
    });
  });
  // A neutral tone inside a word (妈妈 -> ma) is not another reading of
  // the character when the same syllable comes with its tone (mā).
  const plainOf = (reading) => reading.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
  const toned = new Set([...counts.keys()].filter((reading) => reading !== plainOf(reading)).map(plainOf));
  return [...counts.entries()]
    .filter(([reading]) => reading !== plainOf(reading) || !toned.has(reading))
    .sort((a, b) => b[1] - a[1])
    .map(([reading]) => reading);
}
