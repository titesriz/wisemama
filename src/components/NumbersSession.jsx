import { useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import {
  EXERCISE_KINDS,
  LEVELS,
  acceptedForms,
  buildNumbersSession,
  isRightAnswer,
  numberPinyin,
  tilesFor,
  toChinese,
} from '../lib/chineseNumbers.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/numbers.css';

const DECK_ID = 'numbers';
const MIX = 'mix';
const PROMPT_LABELS = {
  'number-to-chinese': 'Écris ce nombre en chinois',
  'chinese-to-number': 'Quel est ce nombre ?',
  'number-calc': 'Combien ça fait ?',
};
const DIGIT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

/**
 * Numbers (modules 11 and 21, chineseNumbers.js): writing a number in
 * Chinese, reading one, and small calculations, by level. The child answers
 * by choosing among 4 (typical mistakes as wrong answers) or by composing
 * the answer with tiles. Every answer goes to the results journal.
 */
export default function NumbersSession({ profile }) {
  const sounds = useUiSounds();
  const [levelId, setLevelId] = useState(1);
  const [kind, setKind] = useState('number-to-chinese');
  const [mode, setMode] = useState('choose');
  const [questions, setQuestions] = useState(null);
  const [index, setIndex] = useState(0);
  const [composed, setComposed] = useState('');
  const [answered, setAnswered] = useState(null); // { answer, correct }
  const [score, setScore] = useState(0);
  const [sessionId, setSessionId] = useState('');

  const start = () => {
    sounds.playTap();
    const kinds = kind === MIX ? Object.keys(EXERCISE_KINDS) : [kind];
    setQuestions(buildNumbersSession(kinds, levelId, { withOptions: mode === 'choose' }));
    setSessionId(createSessionId());
    setIndex(0);
    setComposed('');
    setAnswered(null);
    setScore(0);
  };

  const chip = (active, label, onClick, key) => (
    <button
      key={key}
      type="button"
      className={`numbers-chip ui-pressable ${active ? 'active' : ''}`}
      aria-pressed={active}
      onClick={() => {
        sounds.playTap();
        onClick();
      }}
    >
      {label}
    </button>
  );

  if (!questions) {
    return (
      <section className="numbers-screen" aria-label="Nombres">
        <h2 className="numbers-title">Les nombres</h2>
        <div className="numbers-setting">
          <p>Palier</p>
          <div className="numbers-chips">
            {LEVELS.map((level) => chip(levelId === level.id, level.label, () => setLevelId(level.id), level.id))}
          </div>
        </div>
        <div className="numbers-setting">
          <p>Exercice</p>
          <div className="numbers-chips">
            {Object.entries(EXERCISE_KINDS).map(([id, label]) => chip(kind === id, label, () => setKind(id), id))}
            {chip(kind === MIX, 'Mélange', () => setKind(MIX), MIX)}
          </div>
        </div>
        <div className="numbers-setting">
          <p>Réponse</p>
          <div className="numbers-chips">
            {chip(mode === 'choose', 'Choisir', () => setMode('choose'), 'choose')}
            {chip(mode === 'compose', 'Composer', () => setMode('compose'), 'compose')}
          </div>
        </div>
        <button type="button" className="button ui-pressable numbers-start" onClick={start}>
          Commencer
        </button>
      </section>
    );
  }

  const question = questions[index];

  if (!question) {
    return (
      <section className="numbers-screen" aria-label="Résultat">
        <h2 className="numbers-title">Bravo !</h2>
        <p className="numbers-score">{score}/{questions.length}</p>
        <div className="numbers-chips">
          <button type="button" className="button ui-pressable" onClick={start}>Recommencer</button>
          <button type="button" className="button secondary ui-pressable" onClick={() => setQuestions(null)}>
            Changer les réglages
          </button>
        </div>
      </section>
    );
  }

  const answerChinese = toChinese(question.n);
  const forms = acceptedForms(question.n);

  const submit = (answer) => {
    if (answered) return;
    const correct = isRightAnswer(question, answer);
    if (correct) sounds.playSuccess();
    else sounds.playError();
    speakHanzi(answerChinese);
    setAnswered({ answer: String(answer), correct });
    if (correct) setScore((prev) => prev + 1);
    logQuizEvent({
      profileId: profile?.id,
      deckId: DECK_ID,
      sessionId,
      charId: String(question.n),
      hanzi: answerChinese,
      questionType: question.kind,
      correct,
      mistakes: correct ? 0 : 1,
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setComposed('');
    setAnswered(null);
  };

  const promptIsChinese = question.kind !== 'number-to-chinese';
  const promptText = question.kind === 'number-calc' ? `${question.prompt} = ?` : question.prompt;
  const liangNote = forms.length > 1
    ? `On dit plutôt ${forms[0]}, mais ${forms[1]} est juste aussi.`
    : '';

  return (
    <section className="numbers-screen" aria-label="Nombres">
      <div className="numbers-progress">
        <span>Question {index + 1}/{questions.length}</span>
        <span>{score} juste{score > 1 ? 's' : ''}</span>
      </div>
      <p className="numbers-prompt-label">{PROMPT_LABELS[question.kind]}</p>
      <div className={`numbers-prompt ${promptIsChinese ? 'numbers-prompt-chinese' : ''}`}>{promptText}</div>
      {promptIsChinese ? (
        <button
          type="button"
          className="numbers-sound ui-pressable"
          aria-label="Écouter"
          onClick={() => speakHanzi(question.kind === 'number-calc' ? question.prompt.replace('+', '加').replace('−', '减') : question.prompt)}
        >
          🔊
        </button>
      ) : null}

      {question.options ? (
        <div className="numbers-options">
          {question.options.map((option) => {
            const isAnswer = option.value === question.n;
            const state = answered ? (isAnswer ? 'correct' : answered.answer === option.label ? 'wrong' : '') : '';
            return (
              <button
                key={option.label}
                type="button"
                className={`numbers-option ui-pressable ${question.answerSide === 'chinese' ? 'numbers-option-chinese' : ''} ${state}`}
                disabled={Boolean(answered)}
                onClick={() => submit(option.label)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="numbers-compose">
          <div className={`numbers-composed ${question.answerSide === 'chinese' ? 'numbers-option-chinese' : ''}`} aria-live="polite">
            {composed || ' '}
          </div>
          <div className="numbers-tiles">
            {(question.answerSide === 'chinese' ? tilesFor(levelId) : DIGIT_KEYS).map((tile) => (
              <button
                key={tile}
                type="button"
                className={`numbers-tile ui-pressable ${question.answerSide === 'chinese' ? 'numbers-option-chinese' : ''}`}
                disabled={Boolean(answered)}
                onClick={() => {
                  sounds.playTap();
                  setComposed((prev) => prev + tile);
                }}
              >
                {tile}
              </button>
            ))}
          </div>
          <div className="numbers-chips">
            <button
              type="button"
              className="button secondary ui-pressable"
              disabled={Boolean(answered) || !composed}
              onClick={() => setComposed((prev) => Array.from(prev).slice(0, -1).join(''))}
            >
              ⌫ Effacer
            </button>
            <button type="button" className="button ui-pressable" disabled={Boolean(answered) || !composed} onClick={() => submit(composed)}>
              Valider
            </button>
          </div>
        </div>
      )}

      {answered ? (
        <div className="numbers-feedback">
          <p className={answered.correct ? 'numbers-ok' : 'numbers-ko'}>{answered.correct ? 'Bravo !' : 'Pas tout à fait.'}</p>
          <p className="numbers-answer">
            <span className="numbers-answer-chinese">{answerChinese}</span> · {numberPinyin(answerChinese)} · {question.n}
          </p>
          {liangNote ? <p className="numbers-note">{liangNote}</p> : null}
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
