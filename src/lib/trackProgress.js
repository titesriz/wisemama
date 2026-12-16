/**
 * Where the child is on a lesson's track (lessonTrack.js), recomputed from
 * what was recorded (Anna, 2026-12-10). A step is done:
 *
 *   lire                once opened from the track (visits, trackVisits.js)
 *   fiches              every new character and word of the text has had
 *                       « Je le connais » or « À revoir » (flashcard-mark)
 *   reconnaitre         the same, card face down (flashcard-mark with
 *                       pass 'reconnaitre')
 *   ecriture            every character to write has been written once
 *                       (any writing mode, a passed attempt)
 *   evaluation          every item learned so far was answered right in
 *                       an Évaluation passed (4/5 or better) of this text
 *                       or a later one - as many as it takes, each one
 *                       asking first what is not covered yet
 *                       After a failed Évaluation (under 4/5), the items
 *                       it missed go back to the Flashcards
 *                       (reviewAfterFailure): Flashcards is not done until
 *                       each is marked « Je le connais », even for a text
 *                       without that step.
 *   relire              « Je sais lire sans pinyin » for this text
 *                       ('text-reading' event with its level), not
 *                       followed by a « 🃏 À revoir » ('text-review'),
 *                       which also takes the tapped cards out of
 *                       Reconnaître until they are seen again there
 *
 * The steps are free: the child may go straight to the Évaluation when she
 * already knows the text. So a text counts as done once its Évaluation is
 * (once Relire is, for a text without Évaluation: nothing learned yet).
 *
 * Pure functions, tested with `node --test`.
 */

import { TRACK_STEPS as TRACK_STEP_ORDER } from './lessonTrack.js';

const isWriting = (type) => String(type || '').startsWith('writing-') || type === 'dictee-writing';

const WRITING_LEVELS = ['facile', 'moyen', 'difficile'];

/**
 * A character's writing stars, 0 to 3 (Anna, 2026-12-14): one per level -
 * facile, moyen, difficile - written without a single mistake; a harder
 * level fills the easier ones too. A dictée written right fills all three.
 * An attempt won within the tolerance (writingTolerance) is logged with
 * star: true and counts despite its mistakes.
 */
export function writingStars(hanzi, events = []) {
  return events.reduce((top, event) => {
    if (!event?.correct || event.hanzi !== hanzi) return top;
    const type = String(event.questionType || '');
    if (type === 'writing-dictee' || type === 'dictee-writing') return 3;
    if (Number(event.mistakes || 0) > 0 && event.star !== true) return top;
    return Math.max(top, WRITING_LEVELS.indexOf(type.replace('writing-', '')) + 1);
  }, 0);
}

/**
 * The writing mode of a character in a track's Écriture: the level of its
 * first empty star - facile first, then moyen, then difficile (and
 * difficile again once the three are won).
 */
export function writingModeFor(hanzi, events = []) {
  return WRITING_LEVELS[Math.min(WRITING_LEVELS.length - 1, writingStars(hanzi, events))];
}

export { WRITING_LEVELS };

// A track's Écriture gives at most 5 tries per level, then moves on.
export const WRITING_MAX_TRIES = 5;

/**
 * Mistakes allowed for a star at this level and try, 1-based (Anna,
 * 2026-12-15): facile none; moyen 1 from the 2nd try; difficile 1 from
 * the 2nd try and 2 from the 3rd, won « with a warning » (warn) when it
 * took mistakes.
 */
export function writingTolerance(level, attempt) {
  if (level === 'moyen') return attempt >= 2 ? 1 : 0;
  if (level === 'difficile') return attempt >= 3 ? 2 : attempt >= 2 ? 1 : 0;
  return 0;
}

// An Évaluation counts when 4 answers out of 5 (80 %) are right.
export const PASS_RATIO = 0.8;
export const passed = (record) => Number(record?.n) > 0 && Number(record.ok) / Number(record.n) >= PASS_RATIO;

/**
 * The items an Évaluation of this text (or of a later one) has covered:
 * answered right in a passed one. records: series records ({ level, ok,
 * n, q: [[hanzi, type, chosen, correct01, changes]] }).
 */
export function evaluationCovered(entry, records = []) {
  const level = entry?.level || 1;
  const covered = new Set();
  records
    .filter((record) => Number(record?.level) >= level && passed(record))
    .forEach((record) => (record.q || []).forEach((answer) => { if (answer?.[3]) covered.add(answer[0]); }));
  return (entry?.evaluation || []).filter((hanzi) => covered.has(hanzi));
}

/**
 * The words of the next Évaluation: those not covered yet first, then
 * covered ones to make up size questions. Returns hanzi. shuffle (a list
 * -> list) varies which uncovered ones come first from one series to the
 * next; the default keeps the lesson order. review: items of the earlier
 * lessons (the previous one first), asked only when the text has fewer
 * than size items (Anna, 2026-12-10) - practice, not needed for coverage.
 */
export function nextEvaluationItems(entry, records = [], size = 5, shuffle = (list) => list, review = []) {
  const covered = new Set(evaluationCovered(entry, records));
  const all = entry?.evaluation || [];
  const missing = shuffle(all.filter((hanzi) => !covered.has(hanzi)));
  const own = [...missing.slice(0, size), ...all.filter((hanzi) => covered.has(hanzi))].slice(0, size);
  const extra = review.filter((hanzi, index) => !all.includes(hanzi) && review.indexOf(hanzi) === index);
  return [...own, ...extra].slice(0, size);
}

/**
 * The characters to write again after this text's last Évaluation, when it
 * failed: those of the missed items that the lesson has to write (toWrite
 * of this text and the earlier ones), not yet written right since.
 */
// The characters of what is « à écrire »: a word is written character by
// character.
export const charsOf = (list = []) => [...new Set(list.flatMap((hanzi) => Array.from(String(hanzi || '')).filter((char) => /[㐀-鿿豈-﫿]/u.test(char))))];

/**
 * After a failed Évaluation of this text, the items it missed, back to the
 * Flashcards (Anna, 2026-12-13: « retourne sur l'étape ratée : fiche, avec
 * les caractères sélectionnés »), until each is marked « Je le connais »
 * after it. [] when the text's last Évaluation passed.
 */
export function reviewAfterFailure(track = [], level = 1, records = [], events = []) {
  const mine = records.filter((record) => Number(record?.level) === level);
  const last = mine[mine.length - 1];
  if (!last || passed(last)) return [];
  const missed = [...new Set((last.q || []).filter((answer) => !answer?.[3]).map((answer) => String(answer?.[0] || '')).filter(Boolean))];
  const since = Number(last.at) || 0;
  const known = new Set(events
    .filter((event) => event?.questionType === 'flashcard-mark' && event.mark === 'known' && (Number(event.timestamp) || 0) > since)
    .map((event) => event.hanzi));
  return missed.filter((hanzi) => !known.has(hanzi));
}

/**
 * { [step]: boolean } for one text of the track.
 * data.events: the lesson's journal events; data.seriesRecords: its
 * Évaluation records ({ level } when started from the track);
 * data.visits: { lire, vocabulaire } timestamps of this text;
 * data.review: reviewAfterFailure() for this text.
 */
export function stepsDone(entry, data = {}) {
  const events = data.events || [];
  const visits = data.visits || {};
  const marks = events.filter((event) => event?.questionType === 'flashcard-mark');
  const level = entry?.level || 1;
  const marked = new Set(marks.filter((event) => event.pass !== 'reconnaitre').map((event) => event.hanzi));
  // « 🃏 À revoir » in Relire ('text-review' event, Anna 2026-12-16): what
  // the child tapped is to recognize again, and Relire to do again.
  // Events are in the order they happened.
  const readingEvents = events.filter((event) => /^text-(reading|review)$/.test(String(event?.questionType || '')) && Number(event.level) === level);
  const lastReview = events.lastIndexOf(readingEvents.filter((event) => event.questionType === 'text-review').pop());
  const reviewed = lastReview >= 0 ? (events[lastReview].hanziList || []) : [];
  const toRecognizeAgain = (hanzi) => reviewed.some((item) => item === hanzi || item.includes(hanzi) || hanzi.includes(item));
  const recognized = new Set(events
    .filter((event, index) => event?.questionType === 'flashcard-mark' && event.pass === 'reconnaitre'
      && (index > lastReview || !toRecognizeAgain(event.hanzi)))
    .map((event) => event.hanzi));
  const written = new Set(events.filter((event) => isWriting(event?.questionType) && event.correct).map((event) => event.hanzi));
  const cards = [...(entry?.newCharacters || []), ...(entry?.newWords || [])];
  return {
    lire: Boolean(visits.lire),
    fiches: (data.review || []).length === 0 && cards.length > 0 && cards.every((hanzi) => marked.has(hanzi)),
    reconnaitre: cards.length > 0 && cards.every((hanzi) => recognized.has(hanzi)),
    ecriture: charsOf(entry?.toWrite).every((hanzi) => written.has(hanzi))
      && ((entry?.toWrite || []).length > 0 || (entry?.steps || []).includes('ecriture')),
    evaluation: (entry?.evaluation || []).length > 0
      && evaluationCovered(entry, data.seriesRecords).length === entry.evaluation.length,
    // Every character « à écrire » written right in a dictée.
    dictee: charsOf(entry?.toWrite).length > 0 && charsOf(entry?.toWrite).every((hanzi) => events.some((event) => event?.correct && event.hanzi === hanzi && /^(writing-dictee|dictee-writing)$/.test(String(event.questionType || '')))),
    relire: Boolean(readingEvents.filter((event) => event.questionType === 'text-review' || event.correct).pop()?.questionType === 'text-reading'),
  };
}

/**
 * The whole track with progress: [{ ...entry, done, complete }], plus
 * current (index of the first text not complete, -1 when all are) and
 * next ({ level, step } the « Continuer » button opens, null when done).
 * data.visits: { [level]: { lire, vocabulaire } }.
 */
export function trackProgress(track = [], data = {}) {
  const texts = track.map((entry) => {
    const review = reviewAfterFailure(track, entry.level, data.seriesRecords, data.events);
    // A failed Évaluation brings the Flashcards back, even on a text without them.
    const steps = review.length && !entry.steps.includes('fiches')
      ? TRACK_STEP_ORDER.filter((step) => step === 'fiches' || entry.steps.includes(step))
      : entry.steps;
    const withSteps = { ...entry, steps };
    const done = stepsDone(withSteps, { ...data, visits: data.visits?.[entry.level], review });
    const covered = evaluationCovered(entry, data.seriesRecords).length;
    // With a Dictée, the text needs it too (Anna, 2026-12-14).
    const complete = steps.includes('evaluation') ? done.evaluation && (!steps.includes('dictee') || done.dictee) : done.relire;
    return { ...withSteps, done, covered, review, complete };
  });
  const current = texts.findIndex((text) => !text.complete);
  let next = null;
  if (current >= 0) {
    const text = texts[current];
    // After a failed Évaluation, straight to the fiches of what it missed.
    const step = text.review.length ? 'fiches' : (text.steps.find((name) => !text.done[name]) || 'evaluation');
    next = { level: text.level, step };
  }
  return { texts, current, next };
}

/**
 * What each exercise of a text covers, opened from the track:
 *   fiches      the text's new characters and words, plus those of the
 *               earlier texts last marked « À revoir » (marks: hanzi ->
 *               'known' | 'unsure', quizLog.lastFlashcardMarks)
 *   ecriture    the characters of what the text has to write (words
 *               character by character), plus the earlier ones marked
 *               « À revoir »
 *   evaluation  everything learned so far in the lesson (never the 🗣️)
 */
export function stepScope(track = [], level = 1, marks = {}) {
  const text = track.find((entry) => entry.level === level);
  if (!text) return { fiches: [], reconnaitre: [], ecriture: [], evaluation: [] };
  const earlier = track.filter((entry) => entry.level < level);
  const toReview = (list) => list.filter((hanzi) => marks[hanzi] === 'unsure');
  const unique = (list) => [...new Set(list)];
  const fiches = unique([...text.newCharacters, ...text.newWords, ...toReview(earlier.flatMap((entry) => [...entry.newCharacters, ...entry.newWords]))]);
  return {
    fiches,
    reconnaitre: fiches,
    ecriture: charsOf([...text.toWrite, ...toReview(earlier.flatMap((entry) => entry.toWrite))]),
    // After a failed Évaluation, the Flashcards show only what it missed
    // (reviewAfterFailure, the text's review).
    evaluation: [...text.evaluation],
  };
}

/**
 * The end-of-lesson recap (Anna's iPad test, 2026-12-12): words learned
 * (items acquired, of all the track's new items), characters written (the
 * lesson's characters with at least one written success) and the score of
 * the Évaluations (each text's best record, added up).
 */
export function lessonRecap({ statuses = {}, chars = [], events = [], seriesRecords = [] } = {}) {
  const items = Object.keys(statuses);
  const charSet = new Set(chars);
  const written = new Set(events
    .filter((event) => event?.correct && charSet.has(event.hanzi) && /^writing-(facile|moyen|difficile|dictee)$/.test(String(event.questionType || '')))
    .map((event) => event.hanzi));
  const best = {};
  seriesRecords.forEach((record) => {
    const n = Number(record?.n);
    if (!(n > 0)) return;
    const key = record.level || 0;
    const ratio = Number(record.ok) / n;
    if (!best[key] || ratio > best[key].ok / best[key].n) best[key] = { ok: Number(record.ok), n };
  });
  const scores = Object.values(best);
  return {
    learned: items.filter((hanzi) => statuses[hanzi] === 'acquis').length,
    items: items.length,
    written: written.size,
    chars: charSet.size,
    score: scores.reduce((sum, entry) => sum + entry.ok, 0),
    scoreOf: scores.reduce((sum, entry) => sum + entry.n, 0),
  };
}
