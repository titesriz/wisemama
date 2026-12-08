import { useState } from 'react';
import QuizSession from './QuizSession.jsx';
import SeriesQuizSession from './SeriesQuizSession.jsx';
import { lessonDeck } from '../lib/quizDecks.js';
import { SERIES_LENGTH } from '../lib/seriesEval.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import '../styles/lesson-quiz.css';

// allowedTypes restricts which question types a session draws from - the
// "Comprehension" (char/translation only) and "Ecouter" (sound only) test
// modes both reuse this same quiz, just with a narrower type set; defaults
// to every type for the original combined quiz.
// Two modes: the quiz (corrected at each question) or the evaluation in
// series (all questions, corrected at the end).
export default function LessonQuizPage({ lessonId, lessonTitle, allowedTypes, ...props }) {
  const sounds = useUiSounds();
  const [mode, setMode] = useState(null);
  const deck = lessonDeck({ lessonId, lessonTitle, allowedTypes });

  if (mode === 'quiz') return <QuizSession deck={deck} {...props} />;
  if (mode === 'series') return <SeriesQuizSession deck={deck} {...props} />;

  const pick = (next) => {
    sounds.playTap();
    setMode(next);
  };

  return (
    <section className="writing-screen module-screen lesson-quiz-screen" aria-label="Choisir le type d'évaluation">
      <div className="lesson-quiz-modes">
        <button type="button" className="lesson-quiz-mode ui-pressable" onClick={() => pick('quiz')}>
          <strong>Quiz</strong>
          <span>Corrigé à chaque question, avec un indice.</span>
        </button>
        <button type="button" className="lesson-quiz-mode ui-pressable" onClick={() => pick('series')}>
          <strong>Évaluation</strong>
          <span>{SERIES_LENGTH} questions d'un coup, corrigées à la fin.</span>
        </button>
      </div>
    </section>
  );
}
