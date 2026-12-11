/**
 * The quiz decks: what each quiz asks and how it draws its words, for the
 * shared engine (quizEngine.js) and screen (QuizSession.jsx). Adding a quiz
 * = adding a deck here; adding a kind of question = a type in QUESTION_KINDS.
 */

// Every quiz asks 5 questions (Anna, after testing with Eli on 2026-12-09).
export const QUIZ_ROUNDS = 5;
export const LESSON_QUIZ_ROUNDS = QUIZ_ROUNDS;

const CHARACTER_TYPES = ['sound-to-char', 'char-to-translation', 'translation-to-char', 'sound-to-translation'];

// The questions on meaning only, for what is « à reconnaître » (👁️): the
// character or the sound -> its meaning, the pinyin always shown.
export const MEANING_TYPES = ['char-to-translation', 'sound-to-translation'];

const CHARACTER_PROMPTS = {
  'sound-to-char': 'Quel caractère correspond à ce son ?',
  'char-to-translation': 'Quelle est la signification de ce caractère ?',
  'translation-to-char': 'Quel caractère correspond à cette traduction ?',
  'sound-to-translation': 'Quelle est la signification de ce son ?',
};

// The same questions when the item asked is a word (2+ characters).
const WORD_PROMPTS = {
  'sound-to-char': 'Quel mot correspond à ce son ?',
  'char-to-translation': 'Quelle est la signification de ce mot ?',
  'translation-to-char': 'Quel mot correspond à cette traduction ?',
};

const HAN = /[㐀-鿿豈-﫿]/u;

/** The question for one round: « ce mot » when the item asked is a word. */
export function promptFor(deck, type, word) {
  const isWord = Array.from(String(word?.hanzi || '')).filter((char) => HAN.test(char)).length > 1;
  if (isWord && deck?.prompts === CHARACTER_PROMPTS && WORD_PROMPTS[type]) return WORD_PROMPTS[type];
  return deck?.prompts?.[type] || '';
}

const CHARACTER_SHORT_LABELS = {
  'sound-to-char': 'Son → caractère',
  'char-to-translation': 'Caractère → traduction',
  'translation-to-char': 'Traduction → caractère',
  'sound-to-translation': 'Son → traduction',
};

// Pinyin under the prompt for every type; the character too when only the
// sound was given.
const CHARACTER_HINTS = { promptPinyin: CHARACTER_TYPES, promptHanzi: ['sound-to-translation'] };

// The lesson quiz: 5 words of the lesson (fewer if the lesson has fewer),
// each once; the next question comes by itself after the correction
// (Anna's review of 2026-12-08). allowedTypes narrows it for the
// "Comprehension" and "Ecouter" tests.
export function lessonDeck({ lessonId, lessonTitle, allowedTypes = CHARACTER_TYPES }) {
  return {
    deckId: lessonId,
    types: allowedTypes,
    prompts: CHARACTER_PROMPTS,
    shortLabels: CHARACTER_SHORT_LABELS,
    session: { rounds: LESSON_QUIZ_ROUNDS, distinctOptions: true },
    autoAdvance: true,
    classPrefix: 'lesson-quiz',
    ariaLabel: `Évaluation ${lessonTitle || 'lecon'}`,
    resultsAriaLabel: 'Resultat quiz lecon',
    minWords: 2,
    emptyMessage: 'Pas assez de cartes dans cette lecon pour un quiz.',
    convertScript: true,
    scoreInBody: true,
    resultsBanner: true,
    hints: CHARACTER_HINTS,
  };
}

// HSK1: ~500 words, so 5 words drawn at random (repeats near-impossible),
// the types in turn.
export const HSK_DECK = {
  deckId: 'hsk1-deck',
  types: CHARACTER_TYPES,
  prompts: CHARACTER_PROMPTS,
  shortLabels: CHARACTER_SHORT_LABELS,
  session: { rounds: QUIZ_ROUNDS, sampling: 'random', distinctOptions: true, noAdjacentRepeats: true },
  classPrefix: 'hsk-quiz',
  ariaLabel: 'Quiz HSK1',
  resultsAriaLabel: 'Resultat quiz HSK1',
  emptyMessage: 'Aucun mot disponible.',
  hints: CHARACTER_HINTS,
};

// Colors: 5 of the 11 colors, never the same one twice.
export const COLORS_DECK = {
  deckId: 'colors-deck',
  types: ['swatch-to-char', 'char-to-swatch', 'sound-to-char', 'sound-to-swatch'],
  prompts: {
    'swatch-to-char': 'Quel caractère correspond à cette couleur ?',
    'char-to-swatch': 'Quelle couleur correspond à ce caractère ?',
    'sound-to-char': 'Quel caractère correspond à ce son ?',
    'sound-to-swatch': 'Quelle couleur correspond à ce son ?',
  },
  shortLabels: {
    'swatch-to-char': 'Couleur → caractère',
    'char-to-swatch': 'Caractère → couleur',
    'sound-to-char': 'Son → caractère',
    'sound-to-swatch': 'Son → couleur',
  },
  session: { rounds: QUIZ_ROUNDS, noAdjacentRepeats: true },
  classPrefix: 'colors-quiz',
  ariaLabel: 'Quiz couleurs',
  resultsAriaLabel: 'Resultat quiz couleurs',
  emptyMessage: 'Aucune couleur disponible.',
  hints: {
    promptPinyin: ['char-to-swatch', 'sound-to-char', 'sound-to-swatch'],
    promptHanzi: ['sound-to-swatch'],
    optionPinyin: ['swatch-to-char'],
    tintSound: ['sound-to-char'],
  },
};

// Image questions only once every word has an image (word.iconUrl); until
// then sound and meaning, which need no artwork.
function iconDeckTypes(words) {
  const base = ['sound-to-char', 'meaning-to-char'];
  return words.every((word) => word.iconUrl) ? [...base, 'icon-to-char', 'char-to-icon'] : base;
}

const ICON_DECK_HINTS = {
  promptPinyin: ['sound-to-char', 'meaning-to-char', 'icon-to-char', 'char-to-icon'],
  optionPinyin: ['sound-to-char', 'meaning-to-char', 'icon-to-char'],
};

export function clothingDeck(words) {
  return {
    deckId: 'clothing-deck',
    types: iconDeckTypes(words),
    prompts: {
      'sound-to-char': 'Quel caractère correspond à ce son ?',
      'meaning-to-char': 'Quel caractère correspond à ce mot ?',
      'icon-to-char': 'Quel caractère correspond à cette image ?',
      'char-to-icon': 'Quelle image correspond à ce caractère ?',
    },
    shortLabels: {
      'sound-to-char': 'Son → caractère',
      'meaning-to-char': 'Sens → caractère',
      'icon-to-char': 'Image → caractère',
      'char-to-icon': 'Caractère → image',
    },
    session: { rounds: QUIZ_ROUNDS, noAdjacentRepeats: true },
    classPrefix: 'colors-quiz',
    ariaLabel: 'Quiz vetements',
    resultsAriaLabel: 'Resultat quiz vetements',
    emptyMessage: 'Aucun vetement disponible.',
    hints: ICON_DECK_HINTS,
  };
}

export function radicalDeck(words) {
  return {
    deckId: 'radical-deck',
    types: iconDeckTypes(words),
    prompts: {
      'sound-to-char': 'Quel radical correspond à ce son ?',
      'meaning-to-char': 'Quel radical correspond à ce mot ?',
      'icon-to-char': 'Quel radical correspond à cette image ?',
      'char-to-icon': 'Quelle image correspond à ce radical ?',
    },
    shortLabels: {
      'sound-to-char': 'Son → radical',
      'meaning-to-char': 'Sens → radical',
      'icon-to-char': 'Image → radical',
      'char-to-icon': 'Radical → image',
    },
    session: { rounds: QUIZ_ROUNDS, noAdjacentRepeats: true },
    classPrefix: 'colors-quiz',
    ariaLabel: 'Quiz radicaux',
    resultsAriaLabel: 'Resultat quiz radicaux',
    emptyMessage: 'Aucun radical disponible.',
    hints: ICON_DECK_HINTS,
  };
}
