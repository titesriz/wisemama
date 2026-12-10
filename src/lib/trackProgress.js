/**
 * Where the child is on a lesson's track (lessonTrack.js), recomputed from
 * what was recorded (Anna, 2026-12-10). A step is done:
 *
 *   lire, vocabulaire   once opened from the track (visits, trackVisits.js)
 *   fiches              every new character and word of the text has had
 *                       « Je le savais » or « À revoir » (flashcard-mark)
 *   ecriture            every character to write has been written once
 *                       (any writing mode, a passed attempt)
 *   evaluation          an Évaluation of this text, or of a later one (it
 *                       covers everything learned so far), was finished
 *   relire              « Je sais lire sans pinyin » for this text
 *                       ('text-reading' event with its level)
 *
 * The steps are free: the child may go straight to the Évaluation when she
 * already knows the text. So a text counts as done once its Évaluation is.
 *
 * Pure functions, tested with `node --test`.
 */

const isWriting = (type) => String(type || '').startsWith('writing-') || type === 'dictee-writing';

/**
 * { [step]: boolean } for one text of the track.
 * data.events: the lesson's journal events; data.seriesRecords: its
 * Évaluation records ({ level } when started from the track);
 * data.visits: { lire, vocabulaire } timestamps of this text.
 */
export function stepsDone(entry, data = {}) {
  const events = data.events || [];
  const visits = data.visits || {};
  const marked = new Set(events.filter((event) => event?.questionType === 'flashcard-mark').map((event) => event.hanzi));
  const written = new Set(events.filter((event) => isWriting(event?.questionType) && event.correct).map((event) => event.hanzi));
  const cards = [...(entry?.newCharacters || []), ...(entry?.newWords || [])];
  const level = entry?.level || 1;
  return {
    lire: Boolean(visits.lire),
    vocabulaire: Boolean(visits.vocabulaire),
    fiches: cards.length > 0 && cards.every((hanzi) => marked.has(hanzi)),
    ecriture: (entry?.toWrite || []).length > 0 && entry.toWrite.every((hanzi) => written.has(hanzi)),
    evaluation: (data.seriesRecords || []).some((record) => Number(record?.level) >= level),
    relire: events.some((event) => event?.questionType === 'text-reading' && Number(event.level) === level && event.correct),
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
    const done = stepsDone(entry, { ...data, visits: data.visits?.[entry.level] });
    return { ...entry, done, complete: done.evaluation };
  });
  const current = texts.findIndex((text) => !text.complete);
  let next = null;
  if (current >= 0) {
    const text = texts[current];
    const step = text.steps.find((name) => !text.done[name]) || 'evaluation';
    next = { level: text.level, step };
  }
  return { texts, current, next };
}

/**
 * What each exercise of a text covers, opened from the track:
 *   fiches      the text's new characters and words, plus those of the
 *               earlier texts last marked « À revoir » (marks: hanzi ->
 *               'known' | 'unsure', quizLog.lastFlashcardMarks)
 *   ecriture    the text's characters to write, plus the earlier ones
 *               marked « À revoir »
 *   evaluation  everything learned so far in the lesson (never the 🗣️)
 */
export function stepScope(track = [], level = 1, marks = {}) {
  const text = track.find((entry) => entry.level === level);
  if (!text) return { fiches: [], ecriture: [], evaluation: [] };
  const earlier = track.filter((entry) => entry.level < level);
  const toReview = (list) => list.filter((hanzi) => marks[hanzi] === 'unsure');
  const unique = (list) => [...new Set(list)];
  return {
    fiches: unique([...text.newCharacters, ...text.newWords, ...toReview(earlier.flatMap((entry) => [...entry.newCharacters, ...entry.newWords]))]),
    ecriture: unique([...text.toWrite, ...toReview(earlier.flatMap((entry) => entry.toWrite))]),
    evaluation: [...text.evaluation],
  };
}
