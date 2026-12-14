/**
 * The learning track of a lesson, text by text (Anna, 2026-12-09/10).
 * For each of the lesson's texts (levels 1 to 3), the child goes through:
 *
 *   lire          read the text (pinyin « Nouveaux » for text 1 - against
 *                 what earlier lessons made readable - and for a text that
 *                 brings something new; none otherwise)
 *   fiches        sound + meaning of each new character and word
 *   ecriture      write and dictate what is « à écrire » (entryLevel):
 *                 characters, and words when marked ✏️ (written character
 *                 by character)
 *   evaluation    on everything learned so far in the lesson
 *   dictee        the text's characters « à écrire », written from their
 *                 sound (Anna, 2026-12-14: its own step, not a mode of the
 *                 Évaluation, so the child's flow is not cut)
 *   relire        read the text again, then « Je sais lire sans pinyin »
 *
 * (No « vocabulaire » step since 2026-12-13: the text's page already shows
 * its vocabulary under it, and the fiches teach it, Anna.)
 *
 * A text that brings nothing new skips fiches and ecriture;
 * one with nothing « à écrire » skips ecriture; with nothing learned yet in
 * the lesson (a text 1 of review only), there is no evaluation either.
 * Bonus entries (marked 🗣️ in Notion, lesson.oralVocabulary / oralLines)
 * are shown, never required:
 * out of fiches, writing and evaluation. Characters already taught in an
 * earlier lesson are not in the lesson's vocabulary (hiddenVocabulary).
 *
 * Pure functions, tested with `node --test`.
 */

import { levelTexts } from './lessonLevels.js';

// fiches = « Flashcards » (face up), then reconnaitre = « Reconnaître »
// (face down) - Anna, 2026-12-13.
export const TRACK_STEPS = ['lire', 'fiches', 'reconnaitre', 'ecriture', 'evaluation', 'dictee', 'relire'];
const LEARNING_STEPS = new Set(['fiches', 'reconnaitre', 'ecriture']);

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
 * The level of one entry of a lesson (Anna, 2026-12-11):
 *   'ecrire'       read, meaning and write (✏️)
 *   'lire'         read and meaning
 *   'reconnaitre'  meaning only (👁️)
 *   'bonus'        shown, never asked (⭐)
 * With vocabularyLevels (a Notion page that uses ✏️ / 👁️), what is not
 * marked is « à lire ». Without (the earlier lessons): characters to
 * write, unless in options.recognizeOnly (the pack's writing list leaves
 * them out, e.g. HSK 认读字), words to read.
 */
export function entryLevel(lesson, hanzi, options = {}) {
  if ((lesson?.oralVocabulary || []).includes(hanzi)) return 'bonus';
  const levels = lesson?.vocabularyLevels;
  if (levels) {
    if ((levels.ecrire || []).includes(hanzi)) return 'ecrire';
    if ((levels.reconnaitre || []).includes(hanzi)) return 'reconnaitre';
    return 'lire';
  }
  if (charCount(hanzi) > 1) return 'lire';
  return (options.recognizeOnly || []).includes(hanzi) ? 'lire' : 'ecrire';
}

/**
 * The track of one lesson: [{ level, text, pinyinMode, newCharacters,
 * newWords, oral (the Bonus entries), toWrite (characters and words « à
 * écrire »), recognizeOnly (characters not to write), levels ({ hanzi:
 * entryLevel }), evaluation, steps }], one per text.
 * options.recognizeOnly: see entryLevel.
 */
export function lessonTrack(lesson, options = {}) {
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
    const levels = Object.fromEntries(here.map((hanzi) => [hanzi, entryLevel(lesson, hanzi, options)]));
    const toWrite = toLearn.filter((hanzi) => levels[hanzi] === 'ecrire');
    const writing = toWrite.length > 0;
    track.push({
      level: index + 1,
      text,
      // Text 1: the pinyin of what earlier lessons did not make readable
      // (App passes knownBefore); lesson 1 shows them all.
      pinyinMode: index === 0 || somethingNew ? 'new' : 'none',
      newCharacters,
      newWords,
      oral,
      toWrite,
      recognizeOnly: newCharacters.filter((char) => levels[char] !== 'ecrire'),
      levels,
      evaluation: [...learned],
      steps: TRACK_STEPS.filter((step) => {
        if (step === 'ecriture' || step === 'dictee') return writing;
        if (step === 'evaluation') return learned.length > 0;
        return somethingNew || !LEARNING_STEPS.has(step);
      }),
    });
  });
  return track;
}
