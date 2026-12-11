import { useEffect, useState } from 'react';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { answerOf, buildSessionRounds, promptOf } from '../lib/quizEngine.js';
import { promptFor } from '../lib/quizDecks.js';
import {
  createSessionId,
  filterBySession,
  getDeckEvents,
  logQuizEvent,
  summarizeByCompetency,
  summarizeByType,
} from '../lib/quizLog.js';

const COMPETENCY_LABELS = {
  ecoute: 'Ecoute',
  caractere: 'Caractere',
  signification: 'Signification',
  pinyin: 'Pinyin',
};

const NO_HINTS = { promptPinyin: [], promptHanzi: [], optionPinyin: [], tintSound: [] };

// deck.autoAdvance: how long the correction stays before the next question.
const AUTO_NEXT_MS = { right: 1000, wrong: 2000 };

/**
 * The quiz screen shared by every deck (see quizEngine.js): one question at
 * a time with 4 options, a hint (pinyin) and the word's sound, then a score
 * by question type and by competency. Each answer goes to the results
 * journal (quizLog.js) under deckId.
 *
 * deck: {
 *   deckId, types, prompts: { [type]: label }, shortLabels: { [type]: label },
 *   session: options of buildSessionRounds,
 *   classPrefix ('lesson-quiz' ...), ariaLabel, resultsAriaLabel,
 *   minWords, emptyMessage,
 *   convertScript   show characters in the chosen script (simplified/traditional)
 *   scoreInBody     show the score in the body under the app header
 *   resultsBanner   keep the quiz's own top bar on the results under the app header
 *   autoAdvance     no « Suivant » button: the next question comes by itself
 *                   once the correction has shown (AUTO_NEXT_MS)
 *   hints: { promptPinyin, promptHanzi, optionPinyin, tintSound } - question
 *          types for which the hint shows the pinyin under the prompt, the
 *          character under the prompt, the pinyin on each option, or tints
 *          the sound button with the word's color
 * }
 */
export default function QuizSession({ deck, profile, words = [], onBack, onGoHome, onSwitchModule, shellHeader = false }) {
  const sounds = useUiSounds();
  const { convert: convertScript } = useScriptMode();
  const convert = deck.convertScript ? convertScript : (text) => text;
  const hints = { ...NO_HINTS, ...deck.hints };
  const p = deck.classPrefix;

  const newSession = () => ({ id: createSessionId(), rounds: buildSessionRounds(words, deck.types, { ...deck.session, typesFor: deck.typesFor }) });
  const [session, setSession] = useState(newSession);
  const [roundIndex, setRoundIndex] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [hintActive, setHintActive] = useState(false);
  const [soundReplayCount, setSoundReplayCount] = useState(0);

  const totalRounds = session.rounds.length;
  const isSessionComplete = roundIndex >= totalRounds;
  useExerciseInProgress((score.total > 0 || selectedId != null) && !isSessionComplete);
  const round = session.rounds[roundIndex];

  const answered = selectedId !== null;
  const isCorrectSelection = round ? selectedId === round.correctWord.id : false;

  useEffect(() => {
    if (!round) return;
    speakHanzi(round.correctWord.hanzi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  const handleSelect = (optionId) => {
    if (answered || !round) return;
    setSelectedId(optionId);
    const isCorrect = optionId === round.correctWord.id;
    setScore((prev) => ({ correct: prev.correct + (isCorrect ? 1 : 0), total: prev.total + 1 }));
    if (isCorrect) sounds.playSuccess();
    else sounds.playError();
    logQuizEvent({
      profileId: profile?.id,
      deckId: deck.deckId,
      sessionId: session.id,
      charId: round.correctWord.id,
      questionType: round.questionType,
      correct: isCorrect,
      hintUsed: hintActive,
      soundReplays: soundReplayCount,
    });
  };

  const showHint = () => {
    sounds.playTap();
    setHintActive(true);
  };

  const playWordSound = () => {
    sounds.playTap();
    if (round) speakHanzi(round.correctWord.hanzi);
    setSoundReplayCount((prev) => prev + 1);
  };

  const nextRound = ({ silent = false } = {}) => {
    if (!silent) sounds.playTap();
    setRoundIndex((prev) => prev + 1);
    setSelectedId(null);
    setHintActive(false);
    setSoundReplayCount(0);
  };

  useEffect(() => {
    if (!deck.autoAdvance || !answered) return undefined;
    const timer = window.setTimeout(() => nextRound({ silent: true }), isCorrectSelection ? AUTO_NEXT_MS.right : AUTO_NEXT_MS.wrong);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered, roundIndex]);

  const restartSession = () => {
    sounds.playTap();
    setSession(newSession());
    setRoundIndex(0);
    setSelectedId(null);
    setScore({ correct: 0, total: 0 });
    setHintActive(false);
    setSoundReplayCount(0);
  };

  const topBanner = (label) => (
    <div className="writing-top-banner">
      <button
        type="button"
        className="writing-logo ui-pressable"
        onClick={() => {
          sounds.playTap();
          if (onGoHome) {
            onGoHome();
          } else {
            onBack?.();
          }
        }}
      >
        文
      </button>
      <div className={`${p}-score`}>{label}</div>
      <button
        type="button"
        className="writing-lesson-selector ui-pressable"
        onClick={() => {
          sounds.playTap();
          onSwitchModule?.('flashcards');
        }}
      >
        Lire
      </button>
    </div>
  );

  if (words.length < (deck.minWords || 1)) {
    return <p className="empty">{deck.emptyMessage}</p>;
  }

  if (isSessionComplete) {
    const sessionEvents = filterBySession(getDeckEvents(profile?.id, deck.deckId), session.id);
    const byType = summarizeByType(sessionEvents, deck.types);
    const byCompetency = summarizeByCompetency(sessionEvents);

    return (
      <section className={`writing-screen module-screen ${p}-screen`} aria-label={deck.resultsAriaLabel}>
        {shellHeader && !deck.resultsBanner ? null : topBanner('Resultat')}

        <div className={`${p}-results`}>
          <p className={`${p}-results-score`}>{score.correct}/{score.total}</p>

          <div className={`${p}-results-breakdown`}>
            {deck.types.map((type) => (
              <div key={type} className={`${p}-results-row`}>
                <span>{deck.shortLabels[type]}</span>
                <span>{byType[type]?.correct ?? 0}/{byType[type]?.total ?? 0}</span>
              </div>
            ))}
          </div>

          <div className={`${p}-results-breakdown`}>
            {Object.entries(COMPETENCY_LABELS).map(([key, label]) => (
              <div key={key} className={`${p}-results-row`}>
                <span>{label}</span>
                <span>{byCompetency[key]?.correct ?? 0}/{byCompetency[key]?.total ?? 0}</span>
              </div>
            ))}
          </div>

          <button type="button" className="button" onClick={restartSession}>
            Recommencer
          </button>
        </div>
      </section>
    );
  }

  const type = round.questionType;
  const prompt = promptOf(type);
  const answer = answerOf(type);
  const word = round.correctWord;
  const scoreLabel = `Q${roundIndex + 1}/${totalRounds} · ${score.correct}/${score.total}`;
  const tintSound = hints.tintSound.includes(type) && hintActive;

  const renderOption = (option) => {
    const isTheCorrectOne = option.id === word.id;
    const state = `${answered && isTheCorrectOne ? 'correct' : ''} ${answered && option.id === selectedId && !isTheCorrectOne ? 'wrong' : ''}`;
    const common = { type: 'button', onClick: () => handleSelect(option.id), disabled: answered };
    if (answer === 'translation') {
      return (
        <button key={option.id} {...common} className={`${p}-option ${p}-option-text ui-pressable ${state}`}>
          {option.french}
        </button>
      );
    }
    if (answer === 'swatch') {
      return (
        <button
          key={option.id}
          {...common}
          className={`${p}-option ${p}-option-swatch ui-pressable ${state}`}
          style={{ background: option.colorHex }}
          aria-label={option.french}
        />
      );
    }
    if (answer === 'icon') {
      return (
        <button key={option.id} {...common} className={`${p}-option ${p}-option-icon ui-pressable ${state}`} aria-label={option.french}>
          {option.iconUrl ? <img src={option.iconUrl} alt={option.french} /> : option.hanzi}
        </button>
      );
    }
    return (
      <button key={option.id} {...common} className={`${p}-option ${p}-option-hanzi ui-pressable ${state}`}>
        {convert(option.hanzi)}
        {hintActive && hints.optionPinyin.includes(type) ? (
          <small className={`${p}-option-pinyin`}>{formatPinyinDisplay(option.pinyin)}</small>
        ) : null}
      </button>
    );
  };

  return (
    <section className={`writing-screen module-screen ${p}-screen`} aria-label={deck.ariaLabel}>
      {shellHeader ? null : topBanner(scoreLabel)}

      <div className={`${p}-body`}>
        {shellHeader && deck.scoreInBody ? <div className={`${p}-score`}>{scoreLabel}</div> : null}
        <p className={`${p}-prompt-label`}>{promptFor(deck, type, word)}</p>

        {prompt === 'translation' ? <div className={`${p}-translation-prompt`}>{word.french}</div> : null}
        {prompt === 'meaning' ? <div className={`${p}-hanzi-prompt`}>{word.french}</div> : null}
        {prompt === 'char' ? <div className={`${p}-hanzi-prompt`}>{convert(word.hanzi)}</div> : null}
        {prompt === 'swatch' ? (
          <div className="color-swatch color-swatch-large" style={{ background: word.colorHex }} aria-hidden="true" />
        ) : null}
        {prompt === 'icon' && word.iconUrl ? (
          <div className="clothing-icon-wrap clothing-icon-wrap-large">
            <img src={word.iconUrl} alt="" />
          </div>
        ) : null}
        {prompt === 'sound' ? (
          <button
            type="button"
            className={`${p}-sound-prompt-btn ui-pressable ${tintSound ? `${p}-sound-prompt-btn-tinted` : ''}`}
            style={tintSound ? { background: word.colorHex } : undefined}
            onClick={playWordSound}
            aria-label="Ecouter le mot"
          >
            🔊
          </button>
        ) : null}

        {hintActive && hints.promptPinyin.includes(type) ? (
          <>
            {hints.promptHanzi.includes(type) ? <div className={`${p}-hint-hanzi`}>{convert(word.hanzi)}</div> : null}
            <p className={`${p}-option-pinyin ${p}-prompt-pinyin`}>{formatPinyinDisplay(word.pinyin)}</p>
          </>
        ) : null}

        <div className={`${p}-options`}>{round.options.map(renderOption)}</div>

        {!answered ? (
          <div className={`${p}-hint-row`}>
            <button type="button" className={`${p}-hint-btn ui-pressable`} onClick={showHint} disabled={hintActive}>
              💡 Indice
            </button>
            <button type="button" className={`${p}-sound-btn ui-pressable`} onClick={playWordSound} aria-label="Ecouter le mot">
              🔊
            </button>
          </div>
        ) : null}

        {answered ? (
          <div className={`${p}-feedback`}>
            <p className={isCorrectSelection ? `${p}-feedback-ok` : `${p}-feedback-ko`}>
              {isCorrectSelection ? 'Bravo !' : 'Pas tout a fait.'}
            </p>
            <p className={`${p}-feedback-detail`}>
              {convert(word.hanzi)} · {formatPinyinDisplay(word.pinyin)} · {word.french} / {word.english}
            </p>
            {deck.autoAdvance ? null : (
              <button type="button" className="button" onClick={() => nextRound()}>
                {roundIndex + 1 >= totalRounds ? 'Voir mon score' : 'Suivant ►'}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
