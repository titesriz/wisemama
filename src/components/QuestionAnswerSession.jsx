import { useEffect, useMemo, useState } from 'react';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { levelTexts } from '../lib/lessonLevels.js';
import { buildQuestionSession, dialoguePairs } from '../lib/sentenceTiles.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import TileBuilder from './TileBuilder.jsx';
import { knownWords, usePinyinOnTiles } from './SentenceTilesSession.jsx';
import '../styles/sentence-tiles.css';

/**
 * Questions and answers (module 17, stage 2, sentenceTiles.js): a question
 * of the lesson dialogues in a chat bubble; the child first picks the
 * answer among 3 (the others from the dialogues of all the lessons), then
 * builds it from word tiles in their own bubble (TileBuilder). Both steps go
 * to the results journal ('qa-choice', 'qa-tiles').
 */
export default function QuestionAnswerSession({ profile, lesson, lessons = [] }) {
  const sounds = useUiSounds();
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState(null);
  const [step, setStep] = useState('choose'); // choose -> build -> done
  const [firstTry, setFirstTry] = useState(true);
  const [showPinyin, togglePinyin] = usePinyinOnTiles();
  const [score, setScore] = useState({ right: 0, total: 0 });

  const otherAnswers = useMemo(
    () => lessons.flatMap((item) => dialoguePairs(levelTexts(item)).map((pair) => `${pair.answer.body}${pair.answer.end}`)),
    [lessons],
  );

  const newSession = () => ({
    id: createSessionId(),
    questions: buildQuestionSession({
      texts: levelTexts(lesson),
      words: knownWords(lesson),
      fineWords: (lesson?.vocabulary || []).map((word) => word.hanzi),
      otherAnswers,
    }),
  });

  useEffect(() => {
    setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useExerciseInProgress(Boolean(session) && (index > 0 || score.total > 0 || choice != null) && index < session.questions.length);

  if (!session) return null;
  if (!session.questions.length) {
    return <p className="empty">Pas de dialogue avec des questions dans cette leçon.</p>;
  }

  const item = session.questions[index];

  if (!item) {
    return (
      <section className="sentence-tiles" aria-label="Résultat">
        <h2 className="sentence-tiles-title">Bravo !</h2>
        <p className="sentence-tiles-score">{score.right}/{score.total}</p>
        <p className="sentence-tiles-label">réponses trouvées et construites du premier coup</p>
        <button
          type="button"
          className="button ui-pressable"
          onClick={() => {
            sounds.playTap();
            setSession(newSession());
            setIndex(0);
            setChoice(null);
            setStep('choose');
            setFirstTry(true);
            setScore({ right: 0, total: 0 });
          }}
        >
          Recommencer
        </button>
      </section>
    );
  }

  const answer = `${item.text}${item.end}`;
  const question = `${item.question.body}${item.question.end}`;
  const currentStep = item.choices ? step : step === 'choose' ? 'build' : step;

  const log = (questionType, correct, mistakes) => logQuizEvent({
    profileId: profile?.id,
    deckId: lesson?.id,
    sessionId: session.id,
    charId: question,
    hanzi: question,
    questionType,
    correct,
    ...(mistakes !== undefined ? { mistakes } : {}),
  });

  const choose = (option) => {
    if (choice !== null) return;
    const correct = option === answer;
    if (correct) sounds.playSuccess();
    else sounds.playError();
    setChoice(option);
    if (!correct) setFirstTry(false);
    log('qa-choice', correct);
  };

  const built = ({ correct, tries }) => {
    setStep('done');
    const perfect = firstTry && correct;
    setScore((prev) => ({ right: prev.right + (perfect ? 1 : 0), total: prev.total + 1 }));
    log('qa-tiles', correct, tries);
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setChoice(null);
    setStep('choose');
    setFirstTry(true);
  };

  const optionState = (option) => {
    if (choice === null) return '';
    if (option === answer) return 'correct';
    return option === choice ? 'wrong' : '';
  };

  return (
    <section className="sentence-tiles" aria-label={`Questions-réponses ${lesson?.title || ''}`}>
      <div className="sentence-tiles-progress">
        <span>Question {index + 1}/{session.questions.length}</span>
        <span>{score.right} du premier coup</span>
      </div>

      <div className="qa-chat">
        <div className="qa-bubble qa-bubble-question">
          {item.speaker ? <span className="qa-speaker">{item.speaker}</span> : null}
          {showPinyin ? <span className="sentence-tiles-pinyin">{pinyinFromText(item.question.body)}</span> : null}
          <span className="qa-text">{question}</span>
          <button type="button" className="qa-listen ui-pressable" onClick={() => speakHanzi(question)}>Écouter</button>
        </div>

        {currentStep === 'choose' ? (
          <div className="qa-choices" role="group" aria-label="Les réponses">
            <p className="sentence-tiles-question">Quelle est la bonne réponse ?</p>
            {item.choices.map((option) => (
              <button
                key={option}
                type="button"
                className={`qa-bubble qa-bubble-answer qa-choice ui-pressable ${optionState(option)}`}
                disabled={choice !== null}
                onClick={() => choose(option)}
              >
                {showPinyin ? <span className="sentence-tiles-pinyin">{pinyinFromText(option.replace(/[。！？!?，、]/gu, ' '))}</span> : null}
                <span className="qa-text">{option}</span>
              </button>
            ))}
            {choice !== null ? (
              <button
                type="button"
                className="button ui-pressable"
                onClick={() => {
                  sounds.playTap();
                  setStep('build');
                }}
              >
                Construire la réponse ►
              </button>
            ) : null}
          </div>
        ) : (
          <div className="qa-bubble qa-bubble-answer qa-build">
            {item.answerSpeaker ? <span className="qa-speaker">{item.answerSpeaker}</span> : null}
            <p className="sentence-tiles-question">Construis la réponse.</p>
            <TileBuilder key={`${session.id}-${index}`} sentence={item} showPinyin={showPinyin} onDone={built} label="Ta réponse" />
          </div>
        )}
      </div>

      <button
        type="button"
        className="button secondary ui-pressable"
        onClick={() => {
          sounds.playTap();
          togglePinyin();
        }}
        aria-pressed={showPinyin}
      >
        {showPinyin ? 'Cacher le pinyin' : 'Montrer le pinyin'}
      </button>
      {currentStep === 'done' ? (
        <button type="button" className="button ui-pressable" onClick={next}>
          {index + 1 >= session.questions.length ? 'Voir mon score' : 'Question suivante ►'}
        </button>
      ) : null}
    </section>
  );
}
