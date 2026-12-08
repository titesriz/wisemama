import { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { getCharacterStructureData } from '../lib/characterStructure.js';
import { strokeCountCharacters, strokeCountOptions } from '../lib/strokeCount.js';
import { getRadicalMeaningIn } from '../utils/database/publishedContent.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/stroke-count.css';
import { useTianzigeGrid } from '../hooks/useTianzigeGrid.js';
import TianzigeToggle from './TianzigeToggle.jsx';

const TRACE_SIZE = 220;

/**
 * Strokes and radical (module 30): for each character of the lesson, count
 * its strokes (from the structure data), then trace its radical (hanzi-writer,
 * outline shown), then a card joining the two. Both go to the results
 * journal (stroke-count, radical-trace: right with at most 2 mistakes).
 */
export default function StrokeRadicalSession({ profile, lesson }) {
  const [gridVisible, toggleGrid] = useTianzigeGrid();
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const structure = structureReady ? getCharacterStructureData() : null;
  const [sessionId] = useState(createSessionId);
  const traceRef = useRef(null);

  const chars = useMemo(() => {
    if (!structure) return [];
    return strokeCountCharacters(lesson?.cards || [], 50).filter((hanzi) => {
      const entry = structure[hanzi];
      return entry?.strokes && entry.radical && structure[entry.radical]?.strokes;
    }).slice(0, 10);
  }, [structure, lesson]);

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState('count'); // count -> trace -> card
  const [countAnswer, setCountAnswer] = useState(null);
  const [traceResult, setTraceResult] = useState(null); // { mistakes } or 'error'
  const [score, setScore] = useState({ right: 0, total: 0 });

  const hanzi = chars[index];
  const entry = structure && hanzi ? structure[hanzi] : null;
  const radical = entry?.radical || '';
  const radicalStrokes = radical ? structure[radical]?.strokes : 0;
  const options = useMemo(() => (entry ? strokeCountOptions(entry.strokes) : []), [entry]);

  // The radical to trace, once the count is answered.
  useEffect(() => {
    const element = traceRef.current;
    if (phase !== 'trace' || !element || !radical) return undefined;
    element.innerHTML = '';
    let alive = true;
    const writer = HanziWriter.create(element, radical, {
      width: TRACE_SIZE,
      height: TRACE_SIZE,
      padding: 12,
      showCharacter: false,
      showOutline: true,
      showHintAfterMisses: 2,
      highlightOnComplete: true,
      onLoadCharDataError: () => {
        if (alive) setTraceResult('error');
      },
    });
    writer.quiz({
      onComplete: ({ totalMistakes = 0 } = {}) => {
        if (!alive) return;
        const correct = totalMistakes <= 2;
        if (correct) sounds.playSuccess();
        else sounds.playError();
        setTraceResult({ mistakes: totalMistakes });
        setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
        logQuizEvent({
          profileId: profile?.id,
          deckId: lesson?.id,
          sessionId,
          charId: radical,
          hanzi: radical,
          questionType: 'radical-trace',
          correct,
          mistakes: totalMistakes,
        });
        window.setTimeout(() => {
          if (alive) setPhase('card');
        }, 600);
      },
    });
    return () => {
      alive = false;
      element.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, radical]);

  if (!structure) return <p className="empty">Chargement…</p>;
  if (!chars.length) return <p className="empty">Cette leçon n’a pas de caractère seul à étudier.</p>;

  if (!hanzi) {
    return (
      <section className="strokes-screen" aria-label="Résultat">
        <h2 className="strokes-title">Bravo !</h2>
        <p className="strokes-score">{score.right}/{score.total}</p>
      </section>
    );
  }

  const chooseCount = (value) => {
    if (countAnswer !== null) return;
    const correct = value === entry.strokes;
    if (correct) sounds.playSuccess();
    else sounds.playError();
    setCountAnswer(value);
    setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId,
      charId: hanzi,
      hanzi,
      questionType: 'stroke-count',
      correct,
      mistakes: Math.abs(value - entry.strokes),
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setPhase('count');
    setCountAnswer(null);
    setTraceResult(null);
  };

  const radicalMeaning = getRadicalMeaningIn(radical, entry);

  return (
    <section className="strokes-screen" aria-label={`Traits et radical ${lesson?.title || ''}`}>
      <div className="strokes-progress">
        <span>Caractère {index + 1}/{chars.length}</span>
        <span>{score.right} juste{score.right > 1 ? 's' : ''}</span>
      </div>

      {phase === 'count' ? (
        <>
          <p className="strokes-prompt">① Combien de traits ?</p>
          <div key="char" className="strokes-char">{hanzi}</div>
          <div className="strokes-options">
            {options.map((value) => {
              const state = countAnswer === null ? '' : value === entry.strokes ? 'correct' : value === countAnswer ? 'wrong' : '';
              return (
                <button
                  key={value}
                  type="button"
                  className={`strokes-option ui-pressable ${state}`}
                  disabled={countAnswer !== null}
                  onClick={() => chooseCount(value)}
                >
                  {value}
                </button>
              );
            })}
          </div>
          {countAnswer !== null ? (
            <div className="strokes-feedback">
              <p className={countAnswer === entry.strokes ? 'strokes-ok' : 'strokes-ko'}>
                <span className="strokes-feedback-char">{hanzi}</span> a {entry.strokes} traits.
              </p>
              <button type="button" className="button ui-pressable" onClick={() => setPhase('trace')}>
                ② Écrire son radical ►
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {phase === 'trace' ? (
        <>
          <p className="strokes-prompt">
            ② Écris le radical de <span className="strokes-feedback-char">{hanzi}</span>
            {radicalMeaning ? ` (${radicalMeaning})` : ''} en suivant le modèle.
          </p>
          <div key="trace" className={`strokes-trace${gridVisible ? ' tianzige' : ''}`} ref={traceRef} />
          <TianzigeToggle visible={gridVisible} onToggle={toggleGrid} />
          {traceResult === 'error' ? (
            <div className="strokes-feedback">
              <p>Le modèle de {radical} n’a pas pu être chargé (connexion ?).</p>
              <button type="button" className="button secondary ui-pressable" onClick={() => setPhase('card')}>Passer</button>
            </div>
          ) : null}
        </>
      ) : null}

      {phase === 'card' ? (
        <div className="strokes-feedback strokes-summary">
          <p className="strokes-summary-pair">
            <span className="strokes-feedback-char">{hanzi}</span> → <span className="strokes-feedback-char">{radical}</span>
          </p>
          <p>
            <span className="strokes-feedback-char">{hanzi}</span> a {entry.strokes} traits ; son radical{' '}
            <span className="strokes-feedback-char">{radical}</span>
            {radicalMeaning ? ` (${radicalMeaning})` : ''} en a {radicalStrokes}
            {hanzi === radical ? ' : c’est lui-même.' : `, il en reste ${entry.strokes - radicalStrokes}.`}
          </p>
          {traceResult && traceResult !== 'error' ? (
            <p className={traceResult.mistakes <= 2 ? 'strokes-ok' : 'strokes-ko'}>
              {traceResult.mistakes === 0 ? 'Radical écrit sans erreur !' : `Radical écrit avec ${traceResult.mistakes} erreur${traceResult.mistakes > 1 ? 's' : ''}.`}
            </p>
          ) : null}
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= chars.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
