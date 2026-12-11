/**
 * Notion lesson import: turns a lesson page of the Notion database
 * « Leçons — contenu à revoir » into a pack lesson (src/data/packs/<id>.json).
 * Anna writes the content in Notion; scripts/import-notion-lessons.mjs reads
 * the pages and calls these pure functions, tested with `node --test`.
 *
 * A page is a list of sections, each opened by a heading:
 *   « Texte 1 », « Texte 2 », « Texte 3 »  one paragraph = one line of text
 *   « Vocabulaire »                        bullets « 字 · pinyin · français »
 *   « Vocabulaire supplémentaire »         same, supplementary entries
 *   « Bonus »                              same, Bonus entries
 * Other sections (Récapitulatif, Notes pour Claude) are ignored. A line or a
 * vocabulary entry starting with ⭐ or 🗣️, and every entry of « Bonus »,
 * is Bonus: kept in the lesson (shown « ⭐ Bonus »), out of what the child
 * has to read, write or be evaluated on. (Anna marks them ⭐ since
 * 2026-12-11; 🗣️ still works.)
 *
 * Levels (Anna, 2026-12-11): a vocabulary entry starting with ✏️ is « à
 * écrire » (read, meaning, write), with 👁️ « à reconnaître » (meaning
 * only), with ⭐ Bonus; without a sign it is « à lire » (read, meaning).
 * A page with no ✏️ nor 👁️ keeps the earlier rule (characters to write,
 * words to read): the lesson then has no vocabularyLevels.
 *
 * Level sections (Anna's model of Leçon 1, 2026-12-11): a heading (or a
 * paragraph holding only the sign) « ✏️ », « 📖 », « 👁️ » or « ⭐ »
 * opens the list of that level, bullets « 字 · pinyin · français ». A sign
 * on a bullet still wins over its section's.
 */

export const ORAL_MARK = '🗣️';
const BONUS_MARKS = [ORAL_MARK, '⭐️', '⭐'];
const WRITE_MARKS = ['✏️', '✏'];
const RECOGNIZE_MARKS = ['👁️', '👁'];

// { level: 'ecrire' | 'reconnaitre' | null, text } for a vocabulary bullet.
function stripLevel(text) {
  const value = String(text || '').trim();
  for (const [level, marks] of [['ecrire', WRITE_MARKS], ['reconnaitre', RECOGNIZE_MARKS]]) {
    const mark = marks.find((candidate) => value.startsWith(candidate));
    if (mark) return { level, text: value.slice(mark.length).trim() };
  }
  return { level: null, text: value };
}
const HAN = /[㐀-鿿豈-﫿]/u;

const SECTION_MARKS = [['ecrire', WRITE_MARKS], ['lire', ['📖']], ['reconnaitre', RECOGNIZE_MARKS], ['bonus', BONUS_MARKS]];

// The level a section title opens (« ✏️ », « 📖 à lire », « ⭐ Bonus »...),
// null for any other. A paragraph opens one only when it is the sign alone
// (or with a few words, no Chinese).
function sectionLevel(text, isHeading) {
  const value = String(text || '').trim();
  for (const [level, marks] of SECTION_MARKS) {
    const mark = marks.find((candidate) => value.startsWith(candidate));
    if (!mark) continue;
    const rest = value.slice(mark.length).trim();
    if (isHeading || (!HAN.test(rest) && rest.length <= 20)) return level;
  }
  return null;
}

function hanChars(text) {
  return Array.from(String(text || '')).filter((char) => HAN.test(char));
}

function unique(list) {
  return [...new Set(list)];
}

function stripOral(text) {
  const value = String(text || '').trim();
  const mark = BONUS_MARKS.find((candidate) => value.startsWith(candidate));
  return mark
    ? { oral: true, text: value.slice(mark.length).trim() }
    : { oral: false, text: value };
}

/**
 * blocks: [{ type: 'heading' | 'paragraph' | 'bullet', text }] in page order.
 * Returns { texts: [t1, t2, t3], oralLines, entries }, entries being
 * [{ hanzi, pinyin, french, supplementary, oral, level, marked }] in Anna's
 * order (level 'ecrire' | 'lire' | 'reconnaitre' | 'bonus'; marked: ✏️ or
 * 👁️ was written).
 */
export function parseLessonPage(blocks = []) {
  const lines = [[], [], []];
  const oralLines = [];
  const entries = [];
  let section = '';
  let sectionLevelOf = null;
  for (const block of blocks) {
    const raw = String(block?.text || '').trim();
    if (block?.type === 'heading') {
      section = raw;
      sectionLevelOf = sectionLevel(raw, true);
      continue;
    }
    if (!raw) continue;
    const inVocabulary = Boolean(sectionLevelOf) || section.startsWith('Vocabulaire') || section === 'Bonus';
    if (block.type === 'paragraph' && inVocabulary && sectionLevel(raw, false)) {
      sectionLevelOf = sectionLevel(raw, false);
      section = raw;
      continue;
    }
    const level = /^Texte ([123])$/.exec(section);
    if (level && block.type === 'paragraph') {
      const { oral, text } = stripOral(raw);
      if (!text) continue;
      lines[Number(level[1]) - 1].push(text);
      if (oral) oralLines.push(text);
      continue;
    }
    const bonusSection = section === 'Bonus' || sectionLevelOf === 'bonus';
    if (inVocabulary && block.type === 'bullet') {
      const own = stripLevel(raw);
      const marked = own.level || !sectionLevelOf || sectionLevelOf === 'bonus' ? own : { ...own, level: sectionLevelOf };
      const stripped = stripOral(marked.text);
      const text = stripped.text;
      const oral = stripped.oral || (bonusSection && !own.level);
      const [hanzi = '', pinyin = '', ...rest] = text.split('·').map((part) => part.trim());
      if (!hanChars(hanzi).length) continue;
      if (entries.some((entry) => entry.hanzi === hanzi)) continue;
      entries.push({
        hanzi,
        pinyin,
        french: rest.join(' · ').trim(),
        supplementary: section.startsWith('Vocabulaire supplémentaire') || bonusSection,
        oral,
        level: oral ? 'bonus' : marked.level || 'lire',
        marked: Boolean(marked.level),
      });
    }
  }
  return { texts: lines.map((level) => level.join('\n')), oralLines, entries };
}

// Text level (1 to 3) where some hanzi first shows up; 1 when in none.
function firstLevel(hanzi, texts) {
  const index = texts.findIndex((text) => text.includes(hanzi));
  return index >= 0 ? index + 1 : 1;
}

// A stable card id per character, independent of its position in the list.
function cardId(lessonId, char) {
  return `card-${lessonId}-u${char.codePointAt(0).toString(16)}`;
}

/**
 * The pack lesson for a parsed page. meta: { id, globalLessonId, order,
 * title, packId, now }.
 *   characterRefs   the single-character entries (Anna's order), then the
 *                   other characters of the words and texts (seen before)
 *   hiddenVocabulary those other characters: in the texts and the cards,
 *                   out of the lists, fiches, writing and dictation
 *   vocabularyRefs  the words (2+ characters), with their text level
 *   oralLines / oralVocabulary  the 🗣️ lines and entries
 *   vocabularyLevels { ecrire, reconnaitre }: the ✏️ and 👁️ entries, only
 *                   when the page has some (the others are « à lire »)
 */
export function buildLesson(parsed, meta) {
  const { texts, oralLines, entries } = parsed;
  const vocabChars = unique(entries.filter((entry) => hanChars(entry.hanzi).length === 1).map((entry) => entry.hanzi));
  const allChars = unique([...entries.flatMap((entry) => hanChars(entry.hanzi)), ...texts.flatMap(hanChars)]);
  const others = allChars.filter((char) => !vocabChars.includes(char));
  const characterRefs = [...vocabChars, ...others];
  const words = entries.filter((entry) => hanChars(entry.hanzi).length > 1);
  return {
    id: meta.id,
    globalLessonId: meta.globalLessonId,
    order: meta.order,
    title: meta.title,
    description: '',
    sourceText: texts[0] || '',
    extraLevels: texts.slice(1).map((sourceText) => ({ sourceText })).filter((_, i, all) => all.slice(i).some((level) => level.sourceText.trim())),
    characterRefs,
    vocabularyRefs: words.map((entry) => ({
      hanzi: entry.hanzi,
      supplementary: entry.supplementary,
      level: firstLevel(entry.hanzi, texts),
    })),
    vocabularyOrder: entries.map((entry) => entry.hanzi),
    hiddenVocabulary: others,
    oralLines,
    oralVocabulary: entries.filter((entry) => entry.oral).map((entry) => entry.hanzi),
    ...(entries.some((entry) => entry.marked && !entry.oral) ? {
      vocabularyLevels: {
        ecrire: entries.filter((entry) => entry.level === 'ecrire').map((entry) => entry.hanzi),
        reconnaitre: entries.filter((entry) => entry.level === 'reconnaitre').map((entry) => entry.hanzi),
      },
    } : {}),
    notes: '',
    sentenceAudios: [],
    cardMap: Object.fromEntries(characterRefs.map((char) => [char, cardId(meta.id, char)])),
    packId: meta.packId,
    createdDate: meta.now,
    lastUpdated: meta.now,
  };
}

/**
 * What the shared dictionaries are missing for these entries, and where
 * Anna's meaning differs from theirs. characters: { hanzi: { french } },
 * words: Map(hanzi -> { french }). Single characters are looked up in
 * characters, words in words.
 */
export function dictionaryGaps(entries, characters, words) {
  const missingCharacters = [];
  const missingWords = [];
  const differentMeanings = [];
  for (const entry of entries) {
    const single = hanChars(entry.hanzi).length === 1;
    const known = single ? characters[entry.hanzi] : words.get(entry.hanzi);
    if (!known) {
      (single ? missingCharacters : missingWords).push(entry);
    } else if (entry.french && String(known.french || '').trim() !== entry.french) {
      differentMeanings.push({ hanzi: entry.hanzi, dictionary: known.french || '', notion: entry.french });
    }
  }
  return { missingCharacters, missingWords, differentMeanings };
}
