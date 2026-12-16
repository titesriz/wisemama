import { useEffect, useMemo, useState } from 'react';
import QuizSession from './QuizSession.jsx';
import SeriesQuizSession from './SeriesQuizSession.jsx';
import { knownWords } from './SentenceTilesSession.jsx';
import { MEANING_TYPES, lessonDeck } from '../lib/quizDecks.js';
import { availableLessonEvaluations } from '../lib/lessonEvaluations.js';
import { levelTexts } from '../lib/lessonLevels.js';
import { segmentLessonText } from '../lib/lessonTextSegmentation.js';
import { buildQuestionSession, buildTilesSession, dialoguePairs } from '../lib/sentenceTiles.js';
import { clozeCandidates } from '../lib/clozeEngine.js';
import { availableKinds } from '../lib/matchEngine.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import '../styles/lesson-quiz.css';

const MATCH_KINDS = ['pinyin-char', 'char-meaning', 'sound-char'];

// How many usable items the lesson has for each exercise of the menu, with
// the same builders the exercises use (lessonEvaluations.js).
function lessonContent(lesson, lessons, words) {
  if (!lesson) return { words: words.length };
  const texts = levelTexts(lesson);
  const vocab = (lesson.vocabulary || []).map((word) => word.hanzi);
  const known = knownWords(lesson);
  const otherAnswers = lessons.flatMap((item) => dialoguePairs(levelTexts(item)).map((pair) => `${pair.answer.body}${pair.answer.end}`));
  return {
    words: words.length,
    cloze: clozeCandidates({
      sentences: texts.flatMap((text) => segmentLessonText(text)),
      words: vocab.filter((hanzi) => Array.from(hanzi || '').length > 1),
      characters: (lesson.cards || []).map((card) => card.hanzi).filter((hanzi) => Array.from(hanzi || '').length === 1),
    }).length,
    tiles: buildTilesSession({ texts, words: known, fineWords: vocab }).length,
    questions: buildQuestionSession({ texts, words: known, fineWords: vocab, otherAnswers }).length,
    match: availableKinds(words, MATCH_KINDS).length,
  };
}

// The lesson's « Évaluation »: a menu of the evaluations on this lesson,
// grouped by skill (lessonEvaluations.js). The quiz runs here in one of
// its two modes - corrected at each question (QuizSession) or in series,
// corrected at the end (SeriesQuizSession); the other exercises open
// through onOpenExercise(intent).
// allowedTypes restricts which question types the quiz draws from - the
// "Comprehension" (char/translation only) and "Ecouter" (sound only) test
// modes reuse this same quiz with a narrower type set; then only the two
// quiz modes are offered.
// trackLevel: opened on the « Évaluation » step of a lesson's track - the
// series starts at once and its record says which text it was for.
export default function LessonQuizPage({ lessonId, lessonTitle, allowedTypes, lesson, lessons = [], onOpenExercise, onModeChange, trackLevel = 0, onTrackRewrite = null, onTrackNewEvaluation = null, onTrackNext = null, onTrackDictation = null, trackCoverage = null, distractorWords = null, meaningOnly = null, ...props }) {
  const sounds = useUiSounds();
  const [mode, setMode] = useState(trackLevel ? 'series' : null);
  const deck = {
    ...lessonDeck({ lessonId, lessonTitle, allowedTypes }),
    ...(trackLevel ? { trackLevel, onRewrite: onTrackRewrite, onNewEvaluation: onTrackNewEvaluation, onNext: onTrackNext, onDictation: onTrackDictation, coverage: trackCoverage, distractorPool: distractorWords } : {}),
    // « À reconnaître » (👁️): meaning only, from the character or the sound.
    ...(meaningOnly?.length ? { typesFor: Object.fromEntries(meaningOnly.map((hanzi) => [hanzi, MEANING_TYPES])) } : {}),
  };
  const words = props.words || [];
  const groups = useMemo(
    () => availableLessonEvaluations(lessonContent(lesson, lessons, words), { onlyQuiz: Boolean(allowedTypes) || !onOpenExercise }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lesson, lessons, words, allowedTypes, onOpenExercise],
  );

  // Tells the app which mode is running, for the path at the top.
  useEffect(() => {
    onModeChange?.(mode);
    return () => onModeChange?.(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  if (mode === 'quiz') return <QuizSession deck={deck} {...props} />;
  if (mode === 'series') return <SeriesQuizSession deck={deck} {...props} />;

  if (!groups.length) return <p className="empty">{deck.emptyMessage}</p>;

  const open = (key) => {
    sounds.playTap();
    if (key === 'quiz' || key === 'series') setMode(key);
    else onOpenExercise?.(key);
  };

  return (
    <section className="writing-screen module-screen lesson-quiz-screen" aria-label="Choisir une évaluation">
      <div className="lesson-quiz-modes">
        {groups.map((group) => (
          <div key={group.key} className="lesson-quiz-group" role="group" aria-label={group.label}>
            {groups.length > 1 ? (
              <h2 className="lesson-quiz-group-title">{group.label}</h2>
            ) : null}
            {group.items.map((item) => (
              <button key={item.key} type="button" className="lesson-quiz-mode ui-pressable" onClick={() => open(item.key)}>
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
