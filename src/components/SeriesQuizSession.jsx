import { useEffect, useRef, useState } from 'react';
import '../styles/lesson-track.css';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { isPlayableAudioUrl } from '../lib/audioUrl.js';
import CardStrokes from './CardStrokes.jsx';
import { prefetchCharData } from '../hooks/useCharData.js';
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
  nextUnanswered,
  seriesRecord,
  spreadSoundRounds,
} from '../lib/seriesEval.js';
import { logSeriesRecord } from '../lib/seriesLog.js';

/**
 * "Évaluation en série": the questions of a deck, one under the other, two
 * cards a screen, the one in the middle snapped to the centre (Anna,
 * 2026-12-14). The child scrolls (or taps the dots), answers in any order,
 * can change an answer, and taps « Valider » under the last one;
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
    rounds: spreadSoundRounds(
      buildSessionRounds(words, deck.types, { ...deck.session, rounds: SERIES_LENGTH, pool: deck.distractorPool, typesFor: deck.typesFor }),
      (round) => promptOf(round.questionType) === 'sound',
    ),
  });
  const [series, setSeries] = useState(newSeries);
  const [answers, setAnswers] = useState(createSeriesAnswers);
  const [grade, setGrade] = useState(null);
  const [confirmMissing, setConfirmMissing] = useState(false);
  // « As-tu relu ? » before the correction: Eli does well when she must
  // reread (Anna's test, 2026-12-09).
  const [askReread, setAskReread] = useState(false);
  // The question in the middle of the list (its dot is marked).
  const [current, setCurrent] = useState(0);
  const advanceRef = useRef(null);
  const scrollerRef = useRef(null);
  const itemRefs = useRef([]);
  const endRef = useRef(null);
  const scrollFrameRef = useRef(0);
  useEffect(() => () => {
    clearTimeout(advanceRef.current);
    cancelAnimationFrame(scrollFrameRef.current);
  }, []);

  const total = series.rounds.length;
  // The characters asked and answered are drawn: their strokes load at once.
  useEffect(() => {
    prefetchCharData(series.rounds.flatMap((item) => [item.correctWord, ...(item.options || [])].flatMap((word) => Array.from(word?.hanzi || ''))).filter((char) => /[㐀-鿿]/.test(char)));
  }, [series]);
  const answered = countAnswered(answers, total);
  useExerciseInProgress(answered > 0 && !grade);
  const missing = total - answered;
  // The card's recording when there is one, as on the fiches; else the
  // device's voice.
  const playWord = (word) => {
    if (!word) return;
    if (isPlayableAudioUrl(word.audioUrl)) {
      const audio = new Audio(word.audioUrl);
      audio.play().catch(() => speakHanzi(word.hanzi));
    } else {
      speakHanzi(word.hanzi);
    }
  };
  // A sound question that comes to the middle plays its sound (Anna,
  // 2026-12-14), once it stays there a moment (not while scrolling past),
  // unless already answered.
  useEffect(() => {
    if (grade) return undefined;
    const round = series.rounds[current];
    if (!round || promptOf(round.questionType) !== 'sound' || answers.chosen[current] !== undefined) return undefined;
    const timer = window.setTimeout(() => playWord(round.correctWord), 350);
    return () => window.clearTimeout(timer);
  }, [current, series, grade]); // eslint-disable-line react-hooks/exhaustive-deps

  const centre = (element) => element?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  const goTo = (index) => {
    clearTimeout(advanceRef.current);
    const target = Math.max(0, Math.min(total - 1, index));
    setCurrent(target);
    centre(itemRefs.current[target]);
  };
  // Which card is in the middle, as the list scrolls.
  const onScroll = () => {
    cancelAnimationFrame(scrollFrameRef.current);
    scrollFrameRef.current = requestAnimationFrame(() => {
      const box = scrollerRef.current?.getBoundingClientRect();
      if (!box) return;
      const middle = box.top + box.height / 2;
      let best = 0;
      let bestDistance = Infinity;
      itemRefs.current.forEach((element, index) => {
        if (!element) return;
        const rect = element.getBoundingClientRect();
        const distance = Math.abs(rect.top + rect.height / 2 - middle);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      setCurrent(best);
    });
  };

  if (words.length < (deck.minWords || 1)) {
    return <p className="empty">{deck.emptyMessage}</p>;
  }

  const choose = (index, optionId) => {
    sounds.playTap();
    const nextAnswers = chooseSeriesAnswer(answers, index, optionId);
    setAnswers(nextAnswers);
    setConfirmMissing(false);
    setAskReread(false);
    // Every answer moves on by itself to the next question without one
    // (Anna, 2026-12-13: no « Suivante » to tap); all answered: stay, Valider.
    clearTimeout(advanceRef.current);
    // All answered: down to « Valider ».
    const next = nextUnanswered(nextAnswers, total, index);
    advanceRef.current = setTimeout(() => (next !== null ? goTo(next) : centre(endRef.current)), 450);
  };

  const validate = () => {
    if (missing > 0 && !confirmMissing) {
      sounds.playTap();
      setConfirmMissing(true);
      const firstMissing = series.rounds.findIndex((_, index) => answers.chosen[index] === undefined);
      if (firstMissing >= 0) goTo(firstMissing);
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
    setCurrent(0);
    scrollerRef.current?.scrollTo?.({ top: 0 });
    window.scrollTo?.({ top: 0 });
  };

  // The text's words validated (Anna, 2026-12-14): « 9/14 » - each word
  // answered right in a passed Évaluation (trackProgress.evaluationCovered);
  // after the correction, with this one's.
  const coverage = deck.coverage?.total?.length ? deck.coverage : null;
  const coveredNow = (() => {
    if (!coverage) return 0;
    const covered = new Set(coverage.covered);
    if (grade && grade.total && grade.correct / grade.total >= 0.8) {
      grade.items.forEach((item) => { if (item.correct) covered.add(item.round.correctWord.hanzi); });
    }
    return coverage.total.filter((hanzi) => covered.has(hanzi)).length;
  })();
  const coverageBar = coverage ? (
    <div className="series-coverage" aria-label={`Mots validés : ${coveredNow} sur ${coverage.total.length}`}>
      <span className="series-coverage-label">Mots validés</span>
      <span className="series-coverage-track" aria-hidden="true">
        <span className="series-coverage-fill" style={{ width: `${(100 * coveredNow) / coverage.total.length}%` }} />
      </span>
      <strong className="series-coverage-count">{coveredNow}/{coverage.total.length}</strong>
    </div>
  ) : null;

  const optionLabel = (option, type) => (answerOf(type) === 'translation' ? option.french : convert(option.hanzi));

  // One size for every character of a question: the room of its longest
  // word (Anna, 2026-12-13), in the question and in the four answers (only
  // the question when the answers are meanings).
  const slotsOf = (round) => {
    const drawn = answerOf(round.questionType) === 'translation' ? [round.correctWord] : [round.correctWord, ...(round.options || [])];
    return Math.max(1, ...drawn.map((word) => Array.from(word?.hanzi || '').length));
  };

  const renderPrompt = (round) => {
    const word = round.correctWord;
    const prompt = promptOf(round.questionType);
    if (prompt === 'sound') {
      return (
        <button
          type="button"
          className="series-sound-btn ui-pressable"
          onClick={() => playWord(word)}
          aria-label="Écouter le mot"
        >
          🔊
        </button>
      );
    }
    // Every question: a square as big as an answer, above the four (Anna,
    // 2026-12-13); a character is drawn as on its fiche.
    if (prompt === 'translation' || prompt === 'meaning') {
      return <div className="series-prompt-card"><span className="series-prompt-text">{word.french}</span></div>;
    }
    return (
      <div className="series-prompt-card series-prompt-card-hanzi">
        <CardStrokes key={word.hanzi} hanzi={word.hanzi} mode="static" slots={slotsOf(round)} />
      </div>
    );
  };

  if (grade) {
    return (
      <section className="writing-screen module-screen lesson-quiz-screen series-screen" aria-label="Correction de l'évaluation">
        <div className="series-body">
          <p className="series-title">Correction</p>
          <p className="lesson-quiz-results-score">{grade.correct}/{grade.total}</p>
          {coverageBar}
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
              the child back to the fiches of what she missed
              (trackProgress.js, reviewAfterFailure). */}
          {deck.onRewrite && grade.correct / grade.total < 0.8 ? (
            <div className="series-rewrite">
              <p className="series-rewrite-text">Pas encore 4 sur 5 : revois les fiches ratées, puis refais une évaluation.</p>
              <button type="button" className="button" onClick={() => { sounds.playTap(); deck.onRewrite(); }}>
                🃏 Revoir les fiches ratées
              </button>
            </div>
          ) : null}
          {/* The text's words all validated: on to the next step. */}
          {deck.onNext && coverage && coveredNow === coverage.total.length ? (
            <button type="button" className="button" onClick={() => { sounds.playTap(); deck.onNext(); }}>
              Étape suivante →
            </button>
          ) : null}
          <button
            type="button"
            className={(deck.onRewrite && grade.correct / grade.total < 0.8) || (deck.onNext && coverage && coveredNow === coverage.total.length) ? 'button secondary' : 'button'}
            onClick={deck.onNewEvaluation ? () => { sounds.playTap(); deck.onNewEvaluation(); } : restart}
          >
            Nouvelle évaluation
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="writing-screen module-screen lesson-quiz-screen series-screen series-single series-stack" aria-label={deck.ariaLabel}>
      <div className="series-body">
        <p className="series-title">Question {current + 1}/{total}</p>
        {coverageBar}
        {/* The Évaluation's two modes; offered until the first answer. */}
        {deck.onDictation && answered === 0 ? (
          <div className="series-modes" role="group" aria-label="Mode d'évaluation">
            <button type="button" className="series-mode series-mode-active" aria-pressed="true">❓ Questions</button>
            <button type="button" className="series-mode ui-pressable" aria-pressed="false" onClick={() => { sounds.playTap(); deck.onDictation(); }}>🎧 Dictée</button>
          </div>
        ) : null}
        <div className="series-dots" role="group" aria-label="Questions">
          {series.rounds.map((_, index) => (
            <button
              key={index}
              type="button"
              className={`series-dot ui-pressable ${answers.chosen[index] !== undefined ? 'series-dot-done' : ''} ${index === current ? 'series-dot-current' : ''}`}
              onClick={() => { sounds.playTap(); goTo(index); }}
              aria-label={`Question ${index + 1}${answers.chosen[index] !== undefined ? ', répondue' : ''}`}
              aria-current={index === current ? 'step' : undefined}
            >
              {index + 1}
            </button>
          ))}
        </div>
        {/* The questions one under the other, half a screen each; the
            scroll stops with a card in the middle (Anna, 2026-12-14). */}
        <div className="series-scroller" ref={scrollerRef} onScroll={onScroll}>
        {series.rounds.map((round, index) => {
          const type = round.questionType;
          const isText = answerOf(type) === 'translation';
          return (
          <div
            key={index}
            ref={(element) => { itemRefs.current[index] = element; }}
            className={`series-item ${answers.chosen[index] !== undefined ? 'series-item-done' : ''} ${index === current ? 'series-item-current' : ''}`}
          >
            <p className="series-question"><span className="series-number">{index + 1}/{total}</span> {promptFor(deck, type, round.correctWord)}</p>
            {/* The question is a square as big as an answer, beside the
                four (lesson-quiz.css). */}
            <div className="series-options-box has-prompt">
            <div className="series-prompt-layout">
            {renderPrompt(round)}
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
                    style={isText ? undefined : { '--len': Array.from(optionLabel(option, type)).length }}
                    onClick={() => choose(index, option.id)}
                  >
                    {/* A character answer is drawn as on its fiche (Anna,
                        2026-12-13: the same glyph everywhere). */}
                    {isText ? optionLabel(option, type) : (
                      <span className="series-option-glyph" aria-label={option.hanzi}>
                        <CardStrokes key={option.hanzi} hanzi={convert(option.hanzi)} mode="static" slots={slotsOf(round)} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            </div>
            </div>
          </div>
          );
        })}
        <div className="series-end" ref={endRef}>
        {/* No « Précédente / Suivante » (Anna, 2026-12-13): an answer
            scrolls on by itself; « Valider » waits under the last one. */}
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
                  goTo(0);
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
        </div>
      </div>
    </section>
  );
}
