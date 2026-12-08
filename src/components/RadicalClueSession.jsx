import { useEffect, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { buildRadicalClueSession, explainRadical } from '../lib/radicalClue.js';
import { getRadicalMeanings, getRadicalMeaning, getRadicalMeaningIn } from '../utils/database/publishedContent.js';
import { getCharacter } from '../utils/database/characterDB.js';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/radical-clue.css';

/**
 * The radical as a clue to the meaning (module 25, radicalClue.js): for each
 * character of the lesson, find its radical, then the radical's meaning,
 * then read how the character is built (from the etymology data, labelled
 * as such). Both answers go to the results journal.
 */
export default function RadicalClueSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [findAnswer, setFindAnswer] = useState(null);
  const [meaningAnswer, setMeaningAnswer] = useState(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const newSession = () => ({
    id: createSessionId(),
    questions: buildRadicalClueSession({
      cards: lesson?.cards || [],
      structureOf: findCharacterStructure,
      meaningOf: (radical, structure) => (structure ? getRadicalMeaningIn(radical, structure) : getRadicalMeaning(radical)),
      allMeanings: getRadicalMeanings(),
    }),
  });

  useEffect(() => {
    if (structureReady && !session) setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureReady]);

  if (!session) return <p className="empty">Chargement des radicaux…</p>;

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setFindAnswer(null);
    setMeaningAnswer(null);
    setScore({ right: 0, total: 0 });
  };

  if (!session.questions.length) {
    return <p className="empty">Pas de caractère de cette leçon avec un radical à trouver.</p>;
  }

  const question = session.questions[index];

  if (!question) {
    return (
      <section className="radical-clue" aria-label="Résultat">
        <h2 className="radical-clue-title">Bravo !</h2>
        <p className="radical-clue-score">{score.right}/{score.total}</p>
        <p className="radical-clue-label">réponses justes</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const card = (lesson?.cards || []).find((item) => item.hanzi === question.hanzi);
  const charMeaning = card?.french || card?.translation?.fr || '';
  const needsFind = Boolean(question.findOptions);
  const findDone = !needsFind || findAnswer !== null;
  const done = findDone && meaningAnswer !== null;

  const record = (type, correct) => {
    if (correct) sounds.playSuccess();
    else sounds.playError();
    setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: question.hanzi,
      hanzi: question.hanzi,
      questionType: type,
      correct,
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setFindAnswer(null);
    setMeaningAnswer(null);
  };

  const optionState = (option, answer, right) => {
    if (answer === null) return '';
    if (option === right) return 'correct';
    return option === answer ? 'wrong' : '';
  };

  return (
    <section className="radical-clue" aria-label={`Radicaux ${lesson?.title || ''}`}>
      <div className="radical-clue-progress">
        <span>Caractère {index + 1}/{session.questions.length}</span>
        <span>{score.right} juste{score.right > 1 ? 's' : ''}</span>
      </div>
      <button
        type="button"
        className="radical-clue-char ui-pressable"
        onClick={() => speakHanzi(question.hanzi)}
        aria-label={`${question.hanzi}, écouter`}
      >
        {question.hanzi}
      </button>
      {done && charMeaning ? <p className="radical-clue-label">{formatPinyinDisplay(card?.pinyin || '')} · {charMeaning}</p> : null}

      {needsFind ? (
        <div className="radical-clue-step">
          <p className="radical-clue-question">① Quel est le radical ?</p>
          <div className="radical-clue-options">
            {question.findOptions.map((option) => (
              <button
                key={option}
                type="button"
                className={`radical-clue-option radical-clue-option-hanzi ui-pressable ${optionState(option, findAnswer, question.radical)}`}
                disabled={findAnswer !== null}
                onClick={() => {
                  setFindAnswer(option);
                  record('radical-find', option === question.radical);
                }}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="radical-clue-label">{question.hanzi} est lui-même un radical.</p>
      )}

      {findDone ? (
        <div className="radical-clue-step">
          <p className="radical-clue-question">② Que veut dire {question.radical} ?</p>
          <div className="radical-clue-options">
            {question.meaningOptions.map((option) => (
              <button
                key={option}
                type="button"
                className={`radical-clue-option ui-pressable ${optionState(option, meaningAnswer, question.meaning)}`}
                disabled={meaningAnswer !== null}
                onClick={() => {
                  setMeaningAnswer(option);
                  record('radical-meaning', option === question.meaning);
                }}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {done ? (
        <div className="radical-clue-explain">
          <span className="radical-clue-tag">Étymologie</span>
          <p>
            {explainRadical(question, {
              charMeaning,
              // The sound part is often not a lesson character: pinyin-pro then.
              pinyinOf: (hanzi) => formatPinyinDisplay(getCharacter(hanzi)?.pinyin || pinyinFromText(hanzi) || ''),
            })}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
