import { useRef, useState } from 'react';
import '../styles/lesson-track.css';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { answerOf, buildSessionRounds, promptOf } from '../lib/quizEngine.js';
import { promptFor } from '../lib/quizDecks.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import {
  SERIES_LENGTH,
  chooseSeriesAnswer,
  countAnswered,
  createSeriesAnswers,
  gradeSeries,
  seriesRecord,
} from '../lib/seriesEval.js';
import { logSeriesRecord } from '../lib/seriesLog.js';

/**
 * "Évaluation en série": the questions of a deck as one numbered list. The
 * child answers in any order, can change an answer, and taps « Valider »;
 * only then comes the correction, question by question. No hints: it is an
 * evaluation. Each answer goes to the quiz journal (quizLog.js) like in the
 * quiz, plus one short record of the whole evaluation (seriesLog.js).
 *
 * Same deck and props as QuizSession.jsx.
 */
export default function SeriesQuizSession({ deck, profile, words = [] }) {
  const sounds = useUiSounds();
  const { convert: convertScript } = useScriptMode();
  const convert = deck.convertScript ? convertScript : (text) => text;

  const newSeries = () => ({
    id: createSessionId(),
    startedAt: Date.now(),
    rounds: buildSessionRounds(words, deck.types, { ...deck.session, rounds: SERIES_LENGTH, pool: deck.distractorPool, typesFor: deck.typesFor }),
  });
  const [series, setSeries] = useState(newSeries);
  const [answers, setAnswers] = useState(createSeriesAnswers);
  const [grade, setGrade] = useState(null);
  const [confirmMissing, setConfirmMissing] = useState(false);
  // « As-tu relu ? » before the correction: Eli does well when she must
  // reread (Anna's test, 2026-12-09).
  const [askReread, setAskReread] = useState(false);
  const listRef = useRef(null);

  const total = series.rounds.length;
  const answered = countAnswered(answers, total);
  useExerciseInProgress(answered > 0 && !grade);
  const missing = total - answered;

  if (words.length < (deck.minWords || 1)) {
    return <p className="empty">{deck.emptyMessage}</p>;
  }

  const choose = (index, optionId) => {
    sounds.playTap();
    setAnswers((prev) => chooseSeriesAnswer(prev, index, optionId));
    setConfirmMissing(false);
    setAskReread(false);
  };

  const validate = () => {
    if (missing > 0 && !confirmMissing) {
      sounds.playTap();
      setConfirmMissing(true);
      return;
    }
    if (!askReread) {
      sounds.playTap();
      setAskReread(true);
      return;
    }
    const result = gradeSeries(series.rounds, answers);
    result.items.forEach((item) => {
      logQuizEvent({
        profileId: profile?.id,
        deckId: deck.deckId,
        sessionId: series.id,
        charId: item.round.correctWord.id,
        questionType: item.round.questionType,
        correct: item.correct,
      });
    });
    logSeriesRecord({
      profileId: profile?.id,
      deckId: deck.deckId,
      record: seriesRecord({ sessionId: series.id, grade: result, startedAt: series.startedAt, endedAt: Date.now(), level: deck.trackLevel }),
    });
    if (result.correct === result.total) sounds.playSuccess();
    else sounds.playTap();
    setGrade(result);
    window.scrollTo?.({ top: 0 });
  };

  const restart = () => {
    sounds.playTap();
    setSeries(newSeries());
    setAnswers(createSeriesAnswers());
    setGrade(null);
    setConfirmMissing(false);
    setAskReread(false);
    window.scrollTo?.({ top: 0 });
  };

  const optionLabel = (option, type) => (answerOf(type) === 'translation' ? option.french : convert(option.hanzi));

  const renderPrompt = (round) => {
    const word = round.correctWord;
    const prompt = promptOf(round.questionType);
    if (prompt === 'sound') {
      return (
        <button
          type="button"
          className="series-sound-btn ui-pressable"
          onClick={() => {
            sounds.playTap();
            speakHanzi(word.hanzi);
          }}
          aria-label="Ecouter le mot"
        >
          🔊
        </button>
      );
    }
    if (prompt === 'translation' || prompt === 'meaning') {
      return <span className="series-prompt-text">{word.french}</span>;
    }
    return <span className="series-prompt-hanzi">{convert(word.hanzi)}</span>;
  };

  if (grade) {
    return (
      <section className="writing-screen module-screen lesson-quiz-screen series-screen" aria-label="Correction de l'évaluation">
        <div className="series-body">
          <p className="series-title">Correction</p>
          <p className="lesson-quiz-results-score">{grade.correct}/{grade.total}</p>
          <ol className="series-list">
            {grade.items.map((item) => {
              const word = item.round.correctWord;
              const type = item.round.questionType;
              const chosen = item.round.options.find((option) => option.id === item.chosenId);
              return (
                <li key={item.index} className={`series-item series-item-${item.correct ? 'ok' : 'ko'}`}>
                  <p className="series-question">
                    <span className="series-number">{item.index + 1}.</span> {promptFor(deck, type, word)}
                  </p>
                  <div className="series-prompt">{renderPrompt(item.round)}</div>
                  <p className="series-verdict">
                    {item.correct ? '✓ ' : '✗ '}
                    Ta réponse : {chosen ? optionLabel(chosen, type) : 'pas de réponse'}
                  </p>
                  {item.correct ? null : (
                    <p className="series-solution">Bonne réponse : {optionLabel(word, type)}</p>
                  )}
                  <p className="series-detail">
                    {convert(word.hanzi)} · {formatPinyinDisplay(word.pinyin)} · {word.french}
                  </p>
                </li>
              );
            })}
          </ol>
          {/* From a lesson's track, a failed Évaluation (under 4/5) sends
              the child to write again what she missed (trackProgress.js). */}
          {deck.onRewrite && grade.correct / grade.total < 0.8 ? (
            <div className="series-rewrite">
              <p className="series-rewrite-text">Pas encore 4 sur 5 : réécris les caractères ratés, puis refais une évaluation.</p>
              <button type="button" className="button" onClick={() => { sounds.playTap(); deck.onRewrite(); }}>
                ✏️ Réécrire les caractères ratés
              </button>
            </div>
          ) : null}
          <button type="button" className={deck.onRewrite && grade.correct / grade.total < 0.8 ? 'button secondary' : 'button'} onClick={restart}>
            Nouvelle évaluation
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="writing-screen module-screen lesson-quiz-screen series-screen" aria-label={deck.ariaLabel}>
      <div className="series-body">
        <p className="series-title">Évaluation · {answered}/{total} répondues</p>
        <p className="series-intro">Réponds à toutes les questions. Tu peux changer d'avis avant de valider.</p>
        <ol ref={listRef} className="series-list">
          {series.rounds.map((round, index) => {
            const type = round.questionType;
            const isText = answerOf(type) === 'translation';
            return (
              <li key={index} className={`series-item ${answers.chosen[index] !== undefined ? 'series-item-done' : ''}`}>
                <p className="series-question">
                  <span className="series-number">{index + 1}.</span> {promptFor(deck, type, round.correctWord)}
                </p>
                <div className="series-prompt">{renderPrompt(round)}</div>
                <div className="series-options" role="radiogroup" aria-label={`Question ${index + 1}`}>
                  {round.options.map((option) => {
                    const selected = answers.chosen[index] === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`series-option ${isText ? 'series-option-text' : 'series-option-hanzi'} ui-pressable ${selected ? 'selected' : ''}`}
                        onClick={() => choose(index, option.id)}
                      >
                        {optionLabel(option, type)}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
        {confirmMissing ? (
          <p className="series-missing">
            {missing === 1 ? 'Il reste 1 question sans réponse.' : `Il reste ${missing} questions sans réponse.`}
          </p>
        ) : null}
        {askReread ? (
          <div className="series-reread" role="group" aria-labelledby="series-reread-title">
            <p id="series-reread-title" className="series-reread-title">As-tu relu tes réponses ?</p>
            <div className="series-reread-actions">
              <button type="button" className="button series-validate" onClick={validate}>
                Oui, corrige-moi
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  sounds.playTap();
                  setAskReread(false);
                  listRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
                }}
              >
                Non, je relis
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="button series-validate" onClick={validate}>
            {confirmMissing ? 'Valider quand même' : 'Valider'}
          </button>
        )}
      </div>
    </section>
  );
}
