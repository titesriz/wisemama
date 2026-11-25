/**
 * "Écrire le pinyin" (module 35): a word of the lesson, built syllable by
 * syllable from tiles (initial + final + tone). Pure functions only
 * (randomness from Math.random), tested with `node --test`. The screen is
 * PinyinBuildSession.jsx.
 *
 * Finals are shown as they sound: ü always keeps its dots on its tile
 * (j + ü = ju, y + üe = yue), the written form comes at the end.
 */

// y and w are taught as initials to children.
export const INITIALS = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w', ''];

export const FINALS = [
  'a', 'o', 'e', 'i', 'u', 'ü', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er',
  'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong',
  'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng',
  'üe', 'üan', 'ün',
];

const TONE_OF_MARK = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4],
  ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4],
  ǖ: ['ü', 1], ǘ: ['ü', 2], ǚ: ['ü', 3], ǜ: ['ü', 4],
};

const SOUNDS_U_AS_U_UMLAUT = ['j', 'q', 'x', 'y'];

/**
 * One syllable ("lǐ", "li3", "lü4", "lv4", "ma", "ma5") -> { initial,
 * final, tone } with tone 1-4, or 5 for the neutral tone; null when it is
 * not a syllable this exercise knows.
 */
export function parseSyllable(raw) {
  let text = String(raw || '').trim().toLowerCase().replace(/u:/g, 'ü').replace(/v/g, 'ü');
  let tone = 5;
  const numbered = text.match(/^([a-zü]+)([0-5])$/);
  if (numbered) {
    text = numbered[1];
    tone = Number(numbered[2]) || 5;
  } else {
    // One tone mark at most (女儿 = nǚ + ér, never nǚé + r).
    if (Array.from(text).filter((char) => TONE_OF_MARK[char]).length > 1) return null;
    text = Array.from(text).map((char) => {
      const mark = TONE_OF_MARK[char];
      if (!mark) return char;
      [, tone] = mark;
      return mark[0];
    }).join('');
  }
  if (!/^[a-zü]+$/.test(text)) return null;
  const initial = ['zh', 'ch', 'sh'].find((two) => text.startsWith(two))
    || (INITIALS.includes(text[0]) && text.length > 1 ? text[0] : '');
  let final = text.slice(initial.length);
  // Written u after j, q, x, y is the sound ü.
  if (SOUNDS_U_AS_U_UMLAUT.includes(initial) && final.startsWith('u')) final = `ü${final.slice(1)}`;
  // y and w are initials here: yi = y + i, wo = w + o, yue = y + üe.
  return FINALS.includes(final) ? { initial, final, tone } : null;
}

/**
 * The syllables of a word's pinyin ("lǐ mào", "dui4 bu5 qi3"), or null.
 * The r of a final 儿 (哪儿 = nǎ r) is not built from tiles: it comes as
 * { erhua: true }, given, written with the syllable before (nǎr).
 */
export function parseWordPinyin(pinyin, hanzi) {
  const parts = String(pinyin || '').trim().split(/\s+/).filter(Boolean);
  const chars = Array.from(hanzi || '');
  if (!parts.length || !chars.length) return null;
  const read = (part, index) => (
    index > 0 && chars[index] === '儿' && /^r[0-5]?$/i.test(part)
      ? { initial: '', final: 'r', tone: 5, erhua: true }
      : parseSyllable(part)
  );
  if (parts.length === chars.length) {
    const syllables = parts.map(read);
    return syllables.every(Boolean) ? syllables : null;
  }
  // Written joined (wǒmen, Zhōngguó, yīdiǎnr, nǚ'ér): cut into one
  // syllable per character, the longer syllables tried first. Inside a
  // joined word a syllable starting with a vowel needs an apostrophe
  // (xī'ān), so a cut there is refused (谢谢 = "xiè" is not xi + è).
  const pieces = String(pinyin).trim().split(/[\s']+/).filter(Boolean);
  const letters = Array.from(pieces.join(''));
  const boundaries = new Set();
  pieces.reduce((position, piece) => {
    boundaries.add(position);
    return position + Array.from(piece).length;
  }, 0);
  const cut = (start, index) => {
    if (index === chars.length) return start === letters.length ? [] : null;
    for (let length = Math.min(7, letters.length - start); length >= 1; length -= 1) {
      const syllable = read(letters.slice(start, start + length).join(''), index);
      if (!syllable) continue;
      // ér is the one often written without it (nǚér).
      if (!boundaries.has(start) && !syllable.initial && !syllable.erhua && syllable.final !== 'er') continue;
      const rest = cut(start + length, index + 1);
      if (rest) return [syllable, ...rest];
    }
    return null;
  };
  return cut(0, 0);
}

const TONE_MARKS = {
  a: ['ā', 'á', 'ǎ', 'à'], e: ['ē', 'é', 'ě', 'è'], i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'], u: ['ū', 'ú', 'ǔ', 'ù'], ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

function markTone(letters, tone) {
  if (tone < 1 || tone > 4) return letters;
  const chars = Array.from(letters);
  let index = chars.findIndex((char) => char === 'a' || char === 'e');
  if (index < 0) index = letters.indexOf('ou') >= 0 ? letters.indexOf('o') : -1;
  if (index < 0) {
    for (let i = chars.length - 1; i >= 0; i -= 1) {
      if (TONE_MARKS[chars[i]]) {
        index = i;
        break;
      }
    }
  }
  if (index < 0) return letters;
  chars[index] = TONE_MARKS[chars[index]][tone - 1];
  return chars.join('');
}

/** As built from the tiles, ü kept: "jǘ", "lǐ", "ma" ("r" for erhua). */
export function spokenForm({ initial, final, tone, erhua }) {
  if (erhua) return 'r';
  return markTone(`${initial}${final}`, tone);
}

/** As written in pinyin: "jú" (ü loses its dots after j, q, x, y). */
export function writtenForm({ initial, final, tone, erhua }) {
  if (erhua) return 'r';
  const written = SOUNDS_U_AS_U_UMLAUT.includes(initial) && final.startsWith('ü') ? `u${final.slice(1)}` : final;
  return markTone(`${initial}${written}`, tone);
}

// Sounds a child mixes up, tried first as wrong tiles.
const INITIAL_CONFUSIONS = {
  zh: ['z', 'ch', 'j'], ch: ['c', 'zh', 'q'], sh: ['s', 'x', 'zh'],
  z: ['zh', 'c', 'j'], c: ['ch', 'z', 'q'], s: ['sh', 'x', 'c'],
  j: ['q', 'x', 'zh'], q: ['j', 'x', 'ch'], x: ['sh', 's', 'q'],
  b: ['p', 'd', 'm'], p: ['b', 't', 'f'], d: ['t', 'b', 'n'], t: ['d', 'p', 'k'],
  g: ['k', 'h', 'd'], k: ['g', 'h', 't'], h: ['f', 'k', 'g'], f: ['h', 'p', 'b'],
  m: ['n', 'b', 'l'], n: ['l', 'm', 'r'], l: ['n', 'r', 'd'], r: ['l', 'sh', 'z'],
  y: ['w', 'j', ''], w: ['y', 'f', ''], '': ['y', 'w', 'h'],
};

function finalConfusions(final) {
  const list = [];
  if (final.endsWith('ng')) list.push(final.slice(0, -1));
  else if (final.endsWith('n')) list.push(`${final}g`);
  if (final.startsWith('ü')) list.push(`u${final.slice(1)}`, `i${final.slice(1)}`);
  else if (final.startsWith('u')) list.push(`ü${final.slice(1)}`);
  if (final.startsWith('i') && final.length > 1) list.push(final.slice(1));
  const vowels = { a: ['o', 'e'], o: ['ou', 'uo'], e: ['ei', 'a'], i: ['ü', 'ie'], u: ['ü', 'ou'], ai: ['ei', 'ao'], ei: ['ai', 'ui'], ao: ['ou', 'iao'], ou: ['ao', 'iu'], ie: ['üe', 'ei'], iu: ['ou', 'ui'], ui: ['ei', 'iu'], uo: ['ou', 'o'], er: ['e', 'en'] };
  list.push(...(vowels[final] || []));
  return list.filter((item) => item !== final && FINALS.includes(item));
}

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function pickOptions(answer, preferred, others, count) {
  const options = [answer];
  [...preferred, ...shuffle(others)].forEach((option) => {
    if (options.length < count && !options.includes(option)) options.push(option);
  });
  return shuffle(options);
}

/** 4 initials and 4 finals for one syllable, the confusable ones first. */
export function syllableOptions({ initial, final }) {
  return {
    initials: pickOptions(initial, shuffle(INITIAL_CONFUSIONS[initial] || []).slice(0, 2), INITIALS, 4),
    finals: pickOptions(final, shuffle(finalConfusions(final)).slice(0, 2), FINALS, 4),
  };
}

/** The whole word as written: "lǐmào", "nǎr" (syllables joined). */
export function writtenWord(syllables) {
  return syllables.map(writtenForm).join('');
}

/**
 * Up to count words of the lesson, words of several characters first, then
 * single characters not inside one of them: [{ hanzi, pinyin, french,
 * syllables: [{ initial, final, tone, initials, finals }] }]. Entries whose
 * pinyin cannot be read are left out.
 */
export function buildPinyinSession({ cards = [], vocabulary = [], count = 8 }) {
  const words = vocabulary.filter((word) => Array.from(word?.hanzi || '').length > 1);
  const inWords = new Set(words.flatMap((word) => Array.from(word.hanzi)));
  const singles = cards.filter((card) => Array.from(card?.hanzi || '').length === 1 && !inWords.has(card.hanzi));
  const picked = [];
  [...shuffle(words), ...shuffle(singles)].forEach((entry) => {
    if (picked.length >= count || picked.some((item) => item.hanzi === entry.hanzi)) return;
    const syllables = parseWordPinyin(entry.pinyin, entry.hanzi);
    if (!syllables) return;
    picked.push({
      hanzi: entry.hanzi,
      pinyin: entry.pinyin,
      french: entry.french || entry.translation?.fr || '',
      syllables: syllables.map((syllable) => (syllable.erhua ? syllable : { ...syllable, ...syllableOptions(syllable) })),
    });
  });
  return shuffle(picked);
}
