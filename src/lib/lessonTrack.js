/**
 * The learning track of a lesson, text by text (Anna, 2026-12-09/10).
 * For each of the lesson's texts (levels 1 to 3), the child goes through:
 *
 *   lire          read the text (pinyin « Nouveaux » for text 1 - against
 *                 what earlier lessons made readable - and for a text that
 *                 brings something new; none otherwise)
 *   vocabulaire   look at and listen to the new vocabulary
 *   fiches        sound + meaning of each new character and word
 *   ecriture      write and dictate the new characters (words are not
 *                 written; « à reconnaître » characters of the pack are
 *                 optional to write)
 *   evaluation    on everything learned so far in the lesson
 *   relire        read the text again, then « Je sais lire sans pinyin »
 *
 * A text that brings nothing new skips vocabulaire, fiches and ecriture;
 * one that brings only words skips ecriture; with nothing learned yet in
 * the lesson (a text 1 of review only), there is no evaluation either.
 * Bonus entries (marked 🗣️ in Notion, lesson.oralVocabulary / oralLines)
 * are shown, never required:
 * out of fiches, writing and evaluation. Characters already taught in an
 * earlier lesson are not in the lesson's vocabulary (hiddenVocabulary).
 *
 * Pure functions, tested with `node --test`.
 */

import { levelTexts } from './lessonLevels.js';

export const TRACK_STEPS = ['lire', 'vocabulaire', 'fiches', 'ecriture', 'evaluation', 'relire'];
const LEARNING_STEPS = new Set(['vocabulaire', 'fiches', 'ecriture']);

const HAN = /[㐀-鿿豈-﫿]/u;
const charCount = (hanzi) => Array.from(String(hanzi || '')).filter((char) => HAN.test(char)).length;

// The lesson's vocabulary in Anna's order: its own characters (not the ones
// hidden as already taught) and its words, each once.
function lessonEntries(lesson) {
  const hidden = new Set(lesson?.hiddenVocabulary || []);
  // The stored lesson has characterRefs; once loaded (LessonsContext), cards.
  const refs = lesson?.characterRefs?.length ? lesson.characterRefs : (lesson?.cards || []).map((card) => card?.hanzi);
  const characters = refs.filter((char) => char && !hidden.has(char));
  const words = (lesson?.vocabularyRefs || []).map((ref) => (typeof ref === 'string' ? ref : ref?.hanzi)).filter(Boolean);
  const all = [...new Set([...characters, ...words])];
  const order = (lesson?.vocabularyOrder || []).filter((hanzi) => all.includes(hanzi));
  return [...new Set([...order, ...all])];
}

/**
 * The track of one lesson: [{ level, text, pinyinMode, newCharacters,
 * newWords, oral (the Bonus entries), toWrite, recognizeOnly, evaluation,
 * steps }], one per text.
 * options.recognizeOnly: the pack's characters « à reconnaître » (read and
 * understood, not required to write - e.g. HSK 认读字 outside 书写字).
 */
export function lessonTrack(lesson, options = {}) {
  const recognizeList = new Set(options.recognizeOnly || []);
  const oralSet = new Set(lesson?.oralVocabulary || []);
  const texts = levelTexts(lesson);
  const entries = lessonEntries(lesson);
  // Each entry belongs to the first text that has it (text 1 when none).
  const levelOf = (hanzi) => Math.max(0, texts.findIndex((text) => text.includes(hanzi)));
  const learned = [];
  const track = [];
  texts.forEach((text, index) => {
    if (index > 0 && !text.trim()) return;
    const here = entries.filter((hanzi) => levelOf(hanzi) === index);
    const oral = here.filter((hanzi) => oralSet.has(hanzi));
    const toLearn = here.filter((hanzi) => !oralSet.has(hanzi));
    const newCharacters = toLearn.filter((hanzi) => charCount(hanzi) === 1);
    const newWords = toLearn.filter((hanzi) => charCount(hanzi) > 1);
    learned.push(...toLearn);
    const somethingNew = toLearn.length > 0;
    const writing = newCharacters.some((char) => !recognizeList.has(char));
    track.push({
      level: index + 1,
      text,
      // Text 1: the pinyin of what earlier lessons did not make readable
      // (App passes knownBefore); lesson 1 shows them all.
      pinyinMode: index === 0 || somethingNew ? 'new' : 'none',
      newCharacters,
      newWords,
      oral,
      toWrite: newCharacters.filter((char) => !recognizeList.has(char)),
      recognizeOnly: newCharacters.filter((char) => recognizeList.has(char)),
      evaluation: [...learned],
      steps: TRACK_STEPS.filter((step) => {
        if (step === 'ecriture') return writing;
        if (step === 'evaluation') return learned.length > 0;
        return somethingNew || !LEARNING_STEPS.has(step);
      }),
    });
  });
  return track;
}
