/**
 * The quiz decks: what each quiz asks and how it draws its words, for the
 * shared engine (quizEngine.js) and screen (QuizSession.jsx). Adding a quiz
 * = adding a deck here; adding a kind of question = a type in QUESTION_KINDS.
 */

// Every quiz asks 5 questions (Anna, after testing with Eli on 2026-12-09).
export const QUIZ_ROUNDS = 5;
export const LESSON_QUIZ_ROUNDS = QUIZ_ROUNDS;

const CHARACTER_TYPES = ['sound-to-char', 'char-to-translation', 'translation-to-char', 'sound-to-translation'];

const CHARACTER_PROMPTS = {
  'sound-to-char': 'Quel caractere correspond a ce son ?',
  'char-to-translation': 'Quelle est la signification de ce caractere ?',
  'translation-to-char': 'Quel caractere correspond a cette traduction ?',
  'sound-to-translation': 'Quelle est la signification de ce son ?',
};

const CHARACTER_SHORT_LABELS = {
  'sound-to-char': 'Son -> caractere',
  'char-to-translation': 'Caractere -> traduction',
  'translation-to-char': 'Traduction -> caractere',
  'sound-to-translation': 'Son -> traduction',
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
    'swatch-to-char': 'Quel caractere correspond a cette couleur ?',
    'char-to-swatch': 'Quelle couleur correspond a ce caractere ?',
    'sound-to-char': 'Quel caractere correspond a ce son ?',
    'sound-to-swatch': 'Quelle couleur correspond a ce son ?',
  },
  shortLabels: {
    'swatch-to-char': 'Couleur -> caractere',
    'char-to-swatch': 'Caractere -> couleur',
    'sound-to-char': 'Son -> caractere',
    'sound-to-swatch': 'Son -> couleur',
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
      'sound-to-char': 'Quel caractere correspond a ce son ?',
      'meaning-to-char': 'Quel caractere correspond a ce mot ?',
      'icon-to-char': 'Quel caractere correspond a cette image ?',
      'char-to-icon': 'Quelle image correspond a ce caractere ?',
    },
    shortLabels: {
      'sound-to-char': 'Son -> caractere',
      'meaning-to-char': 'Sens -> caractere',
      'icon-to-char': 'Image -> caractere',
      'char-to-icon': 'Caractere -> image',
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
      'sound-to-char': 'Quel radical correspond a ce son ?',
      'meaning-to-char': 'Quel radical correspond a ce mot ?',
      'icon-to-char': 'Quel radical correspond a cette image ?',
      'char-to-icon': 'Quelle image correspond a ce radical ?',
    },
    shortLabels: {
      'sound-to-char': 'Son -> radical',
      'meaning-to-char': 'Sens -> radical',
      'icon-to-char': 'Image -> radical',
      'char-to-icon': 'Radical -> image',
    },
    session: { rounds: QUIZ_ROUNDS, noAdjacentRepeats: true },
    classPrefix: 'colors-quiz',
    ariaLabel: 'Quiz radicaux',
    resultsAriaLabel: 'Resultat quiz radicaux',
    emptyMessage: 'Aucun radical disponible.',
    hints: ICON_DECK_HINTS,
  };
}
