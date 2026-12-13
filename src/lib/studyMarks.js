/**
 * What the child last said about a word on the flashcards: "Je connais"
 * (known) or "Pas sûr" (unsure), per profile. Kept in the results journal
 * (quizLog.js, questionType 'flashcard-mark') and read back by hanzi, so a
 * mark made in one deck counts everywhere the word appears. The last tap
 * wins.
 */

import { getProfileEvents, lastFlashcardMarks, logQuizEvent } from './quizLog.js';

export const STUDY_MARKS = ['known', 'unsure'];

// pass: 'reconnaitre' for a track's « Reconnaître » step (trackProgress.js).
export function recordStudyMark(profileId, deckId, word, mark, pass) {
  if (!profileId || !word?.hanzi || !STUDY_MARKS.includes(mark)) return;
  logQuizEvent({
    profileId,
    deckId: deckId || 'flashcards',
    charId: word.id || word.hanzi,
    hanzi: word.hanzi,
    questionType: 'flashcard-mark',
    correct: mark === 'known',
    mark,
    ...(pass ? { pass } : {}),
  });
}

// Pure: the words of the list last marked "Pas sûr" in these events.
export function unsureOf(events, hanziList = []) {
  const marks = lastFlashcardMarks(events);
  return hanziList.filter((hanzi) => marks[hanzi] === 'unsure');
}

export function getUnsureHanzi(profileId, hanziList) {
  return unsureOf(getProfileEvents(profileId), hanziList);
}
