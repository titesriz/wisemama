import { useEffect, useMemo, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharData } from '../hooks/useCharData.js';
import StrokeFigure from './StrokeFigure.jsx';
import { buildStrokeOrderSession, isNextInOrder } from '../lib/strokeOrder.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/strokes.css';

const SHAKE_MS = 500;

/**
 * Stroke order (module 10, strokeOrder.js), by lesson: "which stroke comes
 * next?" (pick among the strokes not drawn yet) and, for characters of up
 * to 6 strokes, "put the strokes back in order" (tap them in order; a wrong
 * tap shakes and the child tries again). Answers go to the results journal.
 */
export default function StrokeOrderSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const chars = useMemo(
    () => [...new Set((lesson?.cards || []).map((card) => String(card?.hanzi || '')).filter((h) => Array.from(h).length === 1))],
    [lesson],
  );
  const { data, done } = useCharData(chars);
  const [questions, setQuestions] = useState(null);
  const [sessionId] = useState(createSessionId);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null); // next-stroke answer
  const [placed, setPlaced] = useState([]); // ordering: indices placed in order
  const [mistakes, setMistakes] = useState(0);
  const [shaking, setShaking] = useState(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  useEffect(() => {
    if (done && !questions) setQuestions(buildStrokeOrderSession(chars, data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (!questions) return <p className="empty">Chargement des traits…</p>;
  if (!questions.length) return <p className="empty">Pas de caractère de cette leçon à travailler (connexion ?).</p>;

  const question = questions[index];

  if (!question) {
    return (
      <section className="strokes-page" aria-label="Résultat">
        <h2 className="strokes-page-title">Bravo !</h2>
        <p className="strokes-page-score">{score.right}/{score.total}</p>
        <button
          type="button"
          className="button ui-pressable"
          onClick={() => {
            sounds.playTap();
            setQuestions(buildStrokeOrderSession(chars, data));
            setIndex(0);
            setScore({ right: 0, total: 0 });
          }}
        >
          Recommencer
        </button>
      </section>
    );
  }

  const charData = data[question.hanzi];
  const count = charData.strokes.length;

  const log = (type, correct, extra = {}) => {
    setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId,
      charId: question.hanzi,
      hanzi: question.hanzi,
      questionType: type,
      correct,
      ...extra,
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setPicked(null);
    setPlaced([]);
    setMistakes(0);
  };

  const finished = question.kind === 'next' ? picked !== null : placed.length === count;

  return (
    <section className="strokes-page" aria-label={`Ordre des traits ${lesson?.title || ''}`}>
      <div className="strokes-page-progress">
        <span>Question {index + 1}/{questions.length}</span>
        <span>{score.right} juste{score.right > 1 ? 's' : ''}</span>
      </div>

      {question.kind === 'next' ? (
        <>
          <p className="strokes-page-question">Quel trait vient ensuite ?</p>
          <StrokeFigure
            data={charData}
            size={170}
            // The whole character shows, the strokes still to write in light grey.
            styleOf={(i) => (i < question.drawn ? 'on' : picked !== null && i === question.answer ? 'hl' : 'faint')}
            label={`${question.hanzi}, ${question.drawn} traits déjà écrits`}
          />
          <div className="strokes-page-candidates">
            {question.options.map((option) => {
              const state = picked === null ? '' : option === question.answer ? 'correct' : option === picked ? 'wrong' : '';
              return (
                <button
                  key={option}
                  type="button"
                  className={`strokes-page-candidate ui-pressable ${state}`}
                  disabled={picked !== null}
                  onClick={() => {
                    const correct = option === question.answer;
                    if (correct) sounds.playSuccess();
                    else sounds.playError();
                    setPicked(option);
                    log('stroke-next', correct);
                  }}
                  aria-label={`Trait possible ${option + 1}`}
                >
                  <StrokeFigure data={charData} size={84} styleOf={(i) => (i === option ? 'hl' : i < question.drawn ? 'faint' : null)} />
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <p className="strokes-page-question">Touche les traits dans l’ordre.</p>
          <StrokeFigure
            data={charData}
            size={150}
            styleOf={(i) => (placed.includes(i) ? 'on' : 'faint')}
            label={`${question.hanzi}, ${placed.length} traits sur ${count}`}
          />
          <div className="strokes-page-candidates">
            {question.tiles.map((tile) => {
              const position = placed.indexOf(tile);
              return (
                <button
                  key={tile}
                  type="button"
                  className={`strokes-page-candidate ui-pressable ${position >= 0 ? 'placed' : ''} ${shaking === tile ? 'shake' : ''}`}
                  disabled={position >= 0}
                  onClick={() => {
                    if (isNextInOrder(placed, tile)) {
                      sounds.playTap();
                      const nextPlaced = [...placed, tile];
                      setPlaced(nextPlaced);
                      if (nextPlaced.length === count) {
                        sounds.playSuccess();
                        log('stroke-order', mistakes === 0, { mistakes });
                      }
                    } else {
                      sounds.playError();
                      setMistakes((prev) => prev + 1);
                      setShaking(tile);
                      window.setTimeout(() => setShaking(null), SHAKE_MS);
                    }
                  }}
                >
                  {position >= 0 ? <span className="strokes-page-rank">{position + 1}</span> : null}
                  <StrokeFigure data={charData} size={72} styleOf={(i) => (i === tile ? 'hl' : null)} />
                </button>
              );
            })}
          </div>
        </>
      )}

      {finished ? (
        <div className="strokes-page-actions">
          <p className={
            (question.kind === 'next' ? picked === question.answer : mistakes === 0) ? 'strokes-page-ok' : 'strokes-page-ko'
          }
          >
            {question.kind === 'next'
              ? (picked === question.answer ? 'Bravo !' : 'Pas tout à fait : le trait en couleur vient ensuite.')
              : (mistakes === 0 ? 'Bravo, tout dans l’ordre !' : `Fini, avec ${mistakes} erreur${mistakes > 1 ? 's' : ''}.`)}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
