// The results journal: one event per thing the child does, per profile +
// deck (a lesson id or a deck id such as 'hsk1-deck'):
//   - a quiz answer (QuizSession.jsx),
//   - a writing attempt, questionType 'writing-<mode>' (WritingPractice.jsx),
//   - a "Je connais" / "Pas sûr" tap on the flashcards, questionType
//     'flashcard-mark' (ModuleFrame.jsx, read back by studyMarks.js).
// Scores, competency breakdowns and per-character mastery are always
// recomputed from these events on read (never stored as a separate
// aggregate), so there's a single source of truth to keep in sync.

const QUIZ_LOG_KEY = 'wisemama-quiz-log-v1';
// Keeps the store bounded for a long-lived kid profile without needing a
// separate pruning/export step.
const MAX_EVENTS_PER_DECK = 1000;

// Which competency each question type exercises - a type can test more
// than one (e.g. reading a character also tests whether its meaning is
// known). Used to recompute a competency x deck x profile breakdown from
// the raw event log. Shared across decks - 'sound-to-char' means the same
// thing (hear a word, pick its written character) whether it's the Colors
// deck or HSK1, so both decks log the same key rather than duplicating it.
export const QUESTION_TYPE_COMPETENCIES = {
  // Colors deck
  'swatch-to-char': ['caractere', 'signification'],
  'char-to-swatch': ['caractere', 'signification'],
  'sound-to-char': ['ecoute', 'caractere'],
  'sound-to-swatch': ['ecoute', 'signification'],
  // HSK1 deck
  'char-to-translation': ['caractere', 'signification'],
  'translation-to-char': ['signification', 'caractere'],
  'sound-to-translation': ['ecoute', 'signification'],
  // Clothing deck
  'meaning-to-char': ['caractere', 'signification'],
  'icon-to-char': ['caractere', 'signification'],
  'char-to-icon': ['caractere', 'signification'],
  // Writing (WritingPractice: writing-<mode>; the colors writing test logs
  // 'dictee-writing'). A dictation also tests listening.
  'writing-facile': ['ecriture'],
  'writing-moyen': ['ecriture'],
  'writing-difficile': ['ecriture'],
  'writing-dictee': ['ecoute', 'ecriture'],
  'writing-structure': ['ecriture'],
  'dictee-writing': ['ecoute', 'ecriture'],
  // Association (MatchSession: match-<kind>)
  'match-pinyin-char': ['caractere'],
  'match-char-meaning': ['caractere', 'signification'],
  'match-sound-char': ['ecoute', 'caractere'],
  'match-color-char': ['caractere', 'signification'],
  'match-image-char': ['caractere', 'signification'],
  // Numbers (NumbersSession: writing a number, reading one, calculating)
  'number-to-chinese': ['caractere'],
  'chinese-to-number': ['caractere', 'signification'],
  'number-calc': ['signification'],
  // Sentences with a gap (ClozeSession: a character or a word left out)
  'cloze-char': ['caractere', 'signification'],
  'cloze-word': ['caractere', 'signification'],
  // Counting strokes (StrokeCountSession)
  'stroke-count': ['ecriture'],
  // The radical as a clue (RadicalClueSession: find the radical, then its meaning)
  'radical-find': ['caractere'],
  'radical-meaning': ['signification'],
  // Dictionary game (DictionarySession: one event per character looked up)
  'dictionary-search': ['caractere'],
  // Strokes and radical (StrokeRadicalSession: trace the radical)
  'radical-trace': ['ecriture'],
  // Stroke order and basic strokes (StrokeOrderSession, BasicStrokesPage)
  'stroke-next': ['ecriture'],
  'stroke-order': ['ecriture'],
  'stroke-name': ['ecriture'],
  'stroke-trace': ['ecriture'],
  // Character structure (StructureQuizSession: which structure?)
  'structure-kind': ['caractere'],
  'structure-trace': ['ecriture'],
  'structure-parts': ['caractere'],
  'structure-write': ['ecriture'],
  // Building the pinyin of a word (PinyinBuildSession: per syllable, the sound
  // - initial and final - and the tone are logged apart)
  'pinyin-sound': ['pinyin'],
  'pinyin-tone': ['pinyin'],
  // Sentences in tiles (SentenceTilesSession: one event per sentence)
  'sentence-tiles': ['caractere', 'signification'],
  // Questions and answers (QuestionAnswerSession: pick the answer, then build it)
  'qa-choice': ['signification'],
  'qa-tiles': ['caractere', 'signification'],
  // 'flashcard-mark' is the child's own say ("Je connais" / "Pas sûr"), not
  // a result: it counts in no competency.
};

function readStore() {
  try {
    const raw = localStorage.getItem(QUIZ_LOG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(QUIZ_LOG_KEY, JSON.stringify(store));
  } catch {
    // Best-effort logging only - never break the quiz over a storage error.
  }
}

export function createSessionId() {
  return `s${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// hanzi, mistakes and mark are only set by the events that have them
// (writing attempts, flashcard marks); level and hanziList by « Je sais
// lire sans pinyin » on a text of a lesson's track ('text-reading').
export function logQuizEvent({
  profileId,
  deckId,
  sessionId,
  charId,
  questionType,
  correct,
  hintUsed = false,
  soundReplays = 0,
  hanzi,
  mistakes,
  mark,
  level,
  hanziList,
  pass,
  star,
}) {
  if (!profileId || !deckId) return;
  const store = readStore();
  const profileStore = store[profileId] || {};
  const events = profileStore[deckId] || [];
  const extra = {
    ...(hanzi !== undefined ? { hanzi } : {}),
    ...(mistakes !== undefined ? { mistakes } : {}),
    ...(mark !== undefined ? { mark } : {}),
    ...(level !== undefined ? { level } : {}),
    ...(hanziList !== undefined ? { hanziList } : {}),
    ...(pass !== undefined ? { pass } : {}),
    ...(star !== undefined ? { star } : {}),
  };
  events.push({ sessionId, charId, questionType, correct, hintUsed, soundReplays, ...extra, timestamp: Date.now() });
  if (events.length > MAX_EVENTS_PER_DECK) {
    events.splice(0, events.length - MAX_EVENTS_PER_DECK);
  }
  store[profileId] = { ...profileStore, [deckId]: events };
  writeStore(store);
}

export function getDeckEvents(profileId, deckId) {
  if (!profileId || !deckId) return [];
  const store = readStore();
  return store[profileId]?.[deckId] || [];
}

// Every event of a profile, all decks together, each with its deckId.
export function getProfileEvents(profileId) {
  if (!profileId) return [];
  const profileStore = readStore()[profileId] || {};
  return Object.entries(profileStore).flatMap(([deckId, events]) =>
    (Array.isArray(events) ? events : []).map((event) => ({ ...event, deckId })));
}

// Pure: the last flashcard mark of each hanzi ('known' | 'unsure').
export function lastFlashcardMarks(events = []) {
  const last = {};
  events.forEach((event) => {
    if (event?.questionType !== 'flashcard-mark' || !event.hanzi) return;
    const previous = last[event.hanzi];
    if (!previous || (event.timestamp || 0) >= previous.timestamp) {
      last[event.hanzi] = { mark: event.mark, timestamp: event.timestamp || 0 };
    }
  });
  return Object.fromEntries(Object.entries(last).map(([hanzi, entry]) => [hanzi, entry.mark]));
}

export function filterBySession(events, sessionId) {
  return events.filter((event) => event.sessionId === sessionId);
}

export function summarizeByType(events, types) {
  return types.reduce((acc, type) => {
    const typeEvents = events.filter((event) => event.questionType === type);
    acc[type] = {
      correct: typeEvents.filter((event) => event.correct).length,
      total: typeEvents.length,
    };
    return acc;
  }, {});
}

export function summarizeByCompetency(events) {
  const stats = {};
  events.forEach((event) => {
    const competencies = QUESTION_TYPE_COMPETENCIES[event.questionType] || [];
    competencies.forEach((competency) => {
      if (!stats[competency]) stats[competency] = { correct: 0, total: 0 };
      stats[competency].total += 1;
      if (event.correct) stats[competency].correct += 1;
    });
  });
  return stats;
}

export function summarizeByCharacter(events) {
  const stats = {};
  events.forEach((event) => {
    if (!stats[event.charId]) stats[event.charId] = { correct: 0, total: 0 };
    stats[event.charId].total += 1;
    if (event.correct) stats[event.charId].correct += 1;
  });
  return stats;
}
