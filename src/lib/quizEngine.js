/**
 * Quiz engine: builds a multiple-choice quiz session from a list of words.
 * One engine for every deck (lesson, HSK1, colors, clothing, radicals): a
 * deck only says which question types it asks and how it draws its words.
 * Pure functions only (randomness from Math.random), tested with
 * `node --test`. The screen is QuizSession.jsx.
 *
 * A question type is "<prompt>-to-<answer>": what the child is shown, and
 * what the options are. Type ids are the ones stored in the results journal
 * (quizLog.js), so they must not change.
 */

export const QUESTION_KINDS = {
  'sound-to-char': { prompt: 'sound', answer: 'char' },
  'char-to-translation': { prompt: 'char', answer: 'translation' },
  'translation-to-char': { prompt: 'translation', answer: 'char' },
  'sound-to-translation': { prompt: 'sound', answer: 'translation' },
  'swatch-to-char': { prompt: 'swatch', answer: 'char' },
  'char-to-swatch': { prompt: 'char', answer: 'swatch' },
  'sound-to-swatch': { prompt: 'sound', answer: 'swatch' },
  // Same as translation-to-char, shown with the big prompt style.
  'meaning-to-char': { prompt: 'meaning', answer: 'char' },
  'icon-to-char': { prompt: 'icon', answer: 'char' },
  'char-to-icon': { prompt: 'char', answer: 'icon' },
};

export function promptOf(questionType) {
  return QUESTION_KINDS[questionType]?.prompt || 'char';
}

export function answerOf(questionType) {
  return QUESTION_KINDS[questionType]?.answer || 'char';
}

export function shuffle(list) {
  return [...list].sort(() => Math.random() - 0.5);
}

// What an option shows for a question type - two different words can still
// render as the same visible answer (爸 and 爸爸 both "papa"), so distinct
// options are compared on this, not on the id. Meanings compare without
// case, punctuation or apostrophe style: for a child « regarder, voir » (视)
// and « regarder; voir » (看) are the same answer.
export function optionDisplayKey(word, questionType) {
  if (answerOf(questionType) === 'char') return word.hanzi;
  return String(word.french || '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[.;,:!?()\s]+/g, ' ')
    .trim();
}

// The correct word and 3 distractors, shuffled. distinctOptions (on by
// default, for every deck) keeps two
// options from showing the same thing.
export function buildRound(word, questionType, words, { distinctOptions = true } = {}) {
  let distractors;
  if (distinctOptions) {
    const correctKey = optionDisplayKey(word, questionType);
    const pool = shuffle(words.filter((w) => w.id !== word.id));
    const seenKeys = new Set([correctKey]);
    distractors = [];
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      const key = optionDisplayKey(candidate, questionType);
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      distractors.push(candidate);
    }
  } else {
    distractors = shuffle(words.filter((w) => w.id !== word.id)).slice(0, 3);
  }
  const options = shuffle([...distractors, word]);
  return { correctWord: word, questionType, options };
}

/**
 * The words asked, in order.
 *   'distinct': each word at most once (all of them when there are fewer
 *               words than rounds, then random extra ones);
 *   'random':   drawn at random, repeats allowed (large decks).
 */
export function buildWordSequence(words, totalRounds, sampling = 'distinct') {
  if (sampling === 'random') {
    return Array.from({ length: totalRounds }, () => words[Math.floor(Math.random() * words.length)]);
  }
  if (totalRounds <= words.length) {
    return shuffle(words).slice(0, totalRounds);
  }
  const guaranteed = shuffle(words);
  const extraCount = totalRounds - guaranteed.length;
  const extras = Array.from({ length: extraCount }, () => words[Math.floor(Math.random() * words.length)]);
  return shuffle([...guaranteed, ...extras]);
}

/**
 * The question type of each round, spread as evenly as possible.
 *   'cycle':  types in turn, the extra rounds going to random types;
 *   'blocks': the same number of each type (rounds divisible by types).
 */
export function buildTypeSequence(totalRounds, types, split = 'cycle') {
  if (split === 'blocks') {
    const perType = totalRounds / types.length;
    return shuffle(types.flatMap((type) => Array.from({ length: perType }, () => type)));
  }
  const typeOrder = shuffle(types);
  const sequence = Array.from({ length: totalRounds }, (_, i) => typeOrder[i % typeOrder.length]);
  return shuffle(sequence);
}

// Orders items so no two adjacent items share the same key (the same word
// never comes twice in a row). Most frequent keys fill the even slots first,
// then the odd ones; works while no key makes up more than half the items.
export function arrangeNoAdjacentRepeats(items, keyFn) {
  const groups = new Map();
  items.forEach((item) => {
    const key = keyFn(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  groups.forEach((group) => shuffle(group));
  const groupList = shuffle([...groups.values()]).sort((a, b) => b.length - a.length);

  const result = new Array(items.length);
  let index = 0;
  groupList.forEach((group) => {
    group.forEach((item) => {
      if (index >= items.length) index = 1;
      result[index] = item;
      index += 2;
    });
  });
  return result;
}

/**
 * Rounds of one session. options:
 *   rounds            number of questions; null = one per word
 *   sampling          see buildWordSequence
 *   typeSplit         see buildTypeSequence
 *   distinctOptions   see buildRound
 *   noAdjacentRepeats never the same word twice in a row
 *   typesFor          { hanzi: [types] }: the only question types for
 *                     those words (« à reconnaître »: meaning only); a
 *                     round drawn with another type takes one of these
 */
export function buildSessionRounds(words, types, {
  rounds = null,
  sampling = 'distinct',
  typeSplit = 'cycle',
  distinctOptions = true,
  noAdjacentRepeats = false,
  // The wrong answers' pool when it is wider than the words asked (an
  // Évaluation of a few items draws them from the whole lesson).
  pool = null,
  typesFor = null,
} = {}) {
  if (!words.length || !types.length) return [];
  const options = pool?.length ? pool : words;
  const totalRounds = rounds === null ? words.length : sampling === 'random' ? rounds : Math.min(rounds, words.length);
  const wordSequence = buildWordSequence(words, totalRounds, sampling);
  const typeSequence = buildTypeSequence(totalRounds, types, typeSplit);
  const typeOf = (word, i) => {
    const allowed = typesFor?.[word?.hanzi];
    if (!allowed?.length || allowed.includes(typeSequence[i])) return typeSequence[i];
    return allowed[i % allowed.length];
  };
  const built = wordSequence.map((word, i) => buildRound(word, typeOf(word, i), options, { distinctOptions }));
  return noAdjacentRepeats ? arrangeNoAdjacentRepeats(built, (round) => round.correctWord.id) : built;
}
