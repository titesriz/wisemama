import { SERIES_LENGTH } from './seriesEval.js';
import { LESSON_QUIZ_ROUNDS } from './quizDecks.js';

// The evaluations offered from a lesson (its « Évaluation » tab), grouped
// by skill, always on that lesson's content. An exercise is listed only
// when the lesson has enough content for it (see availableLessonEvaluations).
// key: 'quiz' | 'series' open the lesson quiz in that mode; the other keys
// are the lesson picker intents (App.jsx pickLessonFor).

const MIN_QUIZ_WORDS = 2;

export const LESSON_EVALUATION_GROUPS = [
  {
    key: 'recognize',
    label: 'Reconnaître',
    items: [
      { key: 'quiz', label: 'Quiz', description: `${LESSON_QUIZ_ROUNDS} questions corrigées une à une, avec un indice.`, needs: 'words' },
      { key: 'series', label: 'Évaluation', description: `${SERIES_LENGTH} questions d'un coup, corrigées à la fin.`, needs: 'words' },
      { key: 'quiz-listening', label: 'Écouter', description: 'Entendre le mot et le retrouver.', needs: 'words' },
      { key: 'quiz-comprehension', label: 'Compréhension', description: 'Le caractère et son sens.', needs: 'words' },
    ],
  },
  {
    key: 'sentences',
    label: 'Phrases',
    items: [
      { key: 'cloze', label: 'Phrases à compléter', description: 'Retrouver le mot qui manque.', needs: 'cloze' },
      { key: 'sentence-tiles', label: 'Construire des phrases', description: 'Remettre les mots dans l’ordre.', needs: 'tiles' },
      { key: 'question-answer', label: 'Questions-réponses', description: 'Répondre aux questions du dialogue.', needs: 'questions' },
    ],
  },
  {
    key: 'write',
    label: 'Écrire',
    items: [{ key: 'dictee', label: 'Dictée', description: 'Écrire les caractères à partir du son et du sens.', needs: 'words' }],
  },
  {
    key: 'match',
    label: 'Associer',
    items: [{ key: 'match', label: 'Association', description: 'Relier les paires en glisser-déposer.', needs: 'match' }],
  },
];

function hasEnough(needs, content) {
  if (needs === 'words') return (content.words || 0) >= MIN_QUIZ_WORDS;
  return (content[needs] || 0) > 0;
}

/**
 * The groups with only the exercises the lesson can feed, empty groups
 * dropped. content: how many usable items the lesson has for each need -
 * { words, cloze, tiles, questions, match }. onlyQuiz: just the two quiz
 * modes (where the other exercises cannot be opened).
 */
export function availableLessonEvaluations(content = {}, { onlyQuiz = false } = {}) {
  return LESSON_EVALUATION_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => (!onlyQuiz || item.key === 'quiz' || item.key === 'series') && hasEnough(item.needs, content)),
    }))
    .filter((group) => group.items.length > 0);
}
