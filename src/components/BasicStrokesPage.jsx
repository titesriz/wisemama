import { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharData } from '../hooks/useCharData.js';
import StrokeFigure from './StrokeFigure.jsx';
import { buildStrokeNameQuiz } from '../lib/strokeOrder.js';
import { getStrokesContent } from '../utils/database/publishedContent.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/strokes.css';
import { useTianzigeGrid } from '../hooks/useTianzigeGrid.js';
import TianzigeToggle from './TianzigeToggle.jsx';

const BIG = 220;

// hanzi-writer data reduced to one stroke, to animate or trace it alone.
function oneStroke(data, index) {
  return { strokes: [data.strokes[index]], medians: [data.medians[index]], radStrokes: [] };
}

/**
 * The basic strokes (module 3): a card per stroke (the stroke alone, its
 * name, how to write it, examples), each with its animation and a tracing
 * practice, and a "which stroke is this?" quiz. Content from
 * strokes-content.json (drafts checked by Anna in the back office).
 */
export default function BasicStrokesPage({ profile }) {
  const [gridVisible, toggleGrid] = useTianzigeGrid();
  const sounds = useUiSounds();
  const { strokes } = getStrokesContent();
  const exampleChars = useMemo(() => [...new Set(strokes.flatMap((stroke) => stroke.examples.map(([char]) => char)))], [strokes]);
  const { data, done } = useCharData(exampleChars);
  const [selectedId, setSelectedId] = useState('');
  const [view, setView] = useState('list'); // list | stroke | trace | quiz
  const [quiz, setQuiz] = useState(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState(null);
  const [quizScore, setQuizScore] = useState(0);
  const [traceResult, setTraceResult] = useState(null);
  const [sessionId] = useState(createSessionId);
  const bigRef = useRef(null);

  const stroke = strokes.find((item) => item.id === selectedId);
  const [mainChar, mainIndex] = stroke?.examples[0] || [];

  // The stroke alone, animated (stroke view) or to trace (trace view).
  useEffect(() => {
    const element = bigRef.current;
    if (!element || !stroke || !data[mainChar] || (view !== 'stroke' && view !== 'trace')) return undefined;
    element.innerHTML = '';
    let alive = true;
    const single = oneStroke(data[mainChar], mainIndex);
    const writer = HanziWriter.create(element, mainChar, {
      width: BIG,
      height: BIG,
      padding: 12,
      showCharacter: false,
      showOutline: view === 'trace',
      strokeAnimationSpeed: 0.8,
      charDataLoader: (_char, onLoad) => onLoad(single),
    });
    if (view === 'stroke') {
      writer.loopCharacterAnimation();
    } else {
      writer.quiz({
        onComplete: ({ totalMistakes = 0 } = {}) => {
          if (!alive) return;
          const correct = totalMistakes <= 2;
          if (correct) sounds.playSuccess();
          else sounds.playError();
          setTraceResult(totalMistakes);
          logQuizEvent({
            profileId: profile?.id,
            deckId: 'basic-strokes',
            sessionId,
            charId: stroke.id,
            hanzi: stroke.hanzi,
            questionType: 'stroke-trace',
            correct,
            mistakes: totalMistakes,
          });
        },
      });
    }
    return () => {
      alive = false;
      element.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedId, done]);

  if (!done) return <p className="empty">Chargement des traits…</p>;

  const open = (id) => {
    sounds.playTap();
    setSelectedId(id);
    setView('stroke');
    setTraceResult(null);
  };

  const startQuiz = () => {
    sounds.playTap();
    setQuiz(buildStrokeNameQuiz(strokes.filter((item) => data[item.examples[0][0]])));
    setQuizIndex(0);
    setQuizAnswer(null);
    setQuizScore(0);
    setView('quiz');
  };

  if (view === 'quiz' && quiz) {
    const question = quiz[quizIndex];
    if (!question) {
      return (
        <section className="strokes-page" aria-label="Résultat">
          <h2 className="strokes-page-title">Bravo !</h2>
          <p className="strokes-page-score">{quizScore}/{quiz.length}</p>
          <div className="strokes-page-actions">
            <button type="button" className="button ui-pressable" onClick={startQuiz}>Recommencer</button>
            <button type="button" className="button secondary ui-pressable" onClick={() => setView('list')}>Les traits</button>
          </div>
        </section>
      );
    }
    const choose = (id) => {
      if (quizAnswer) return;
      const correct = id === question.strokeId;
      if (correct) sounds.playSuccess();
      else sounds.playError();
      setQuizAnswer(id);
      if (correct) setQuizScore((prev) => prev + 1);
      logQuizEvent({
        profileId: profile?.id,
        deckId: 'basic-strokes',
        sessionId,
        charId: question.strokeId,
        hanzi: question.char,
        questionType: 'stroke-name',
        correct,
      });
    };
    return (
      <section className="strokes-page" aria-label="Quel est ce trait ?">
        <div className="strokes-page-progress">
          <span>Trait {quizIndex + 1}/{quiz.length}</span>
          <span>{quizScore} juste{quizScore > 1 ? 's' : ''}</span>
        </div>
        <p className="strokes-page-question">Quel est le trait en couleur ?</p>
        <StrokeFigure data={data[question.char]} size={180} styleOf={(i) => (i === question.index ? 'hl' : 'faint')} />
        <div className="strokes-page-options">
          {question.options.map((id) => {
            const option = strokes.find((item) => item.id === id);
            const state = quizAnswer ? (id === question.strokeId ? 'correct' : id === quizAnswer ? 'wrong' : '') : '';
            return (
              <button key={id} type="button" className={`strokes-page-option ui-pressable ${state}`} disabled={Boolean(quizAnswer)} onClick={() => choose(id)}>
                <span className="strokes-page-option-hanzi">{option.hanzi}</span>
                <span>{option.pinyin} · {option.name}</span>
              </button>
            );
          })}
        </div>
        {quizAnswer ? (
          <button
            type="button"
            className="button ui-pressable"
            onClick={() => {
              sounds.playTap();
              setQuizIndex((prev) => prev + 1);
              setQuizAnswer(null);
            }}
          >
            {quizIndex + 1 >= quiz.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        ) : null}
      </section>
    );
  }

  if (stroke && (view === 'stroke' || view === 'trace')) {
    return (
      <section className="strokes-page" aria-label={`Le trait ${stroke.hanzi}`}>
        <button type="button" className="button secondary ui-pressable strokes-page-back" onClick={() => setView('list')}>
          ← Tous les traits
        </button>
        <h2 className="strokes-page-title">
          <span className="strokes-page-name-hanzi">{stroke.hanzi}</span> {stroke.pinyin} · {stroke.name}
        </h2>
        <p className="strokes-page-text">{stroke.description}</p>
        <div key={view} className={`strokes-page-big${gridVisible ? ' tianzige' : ''}`} ref={bigRef} aria-label={view === 'trace' ? 'Trace le trait ici' : 'Le trait en animation'} />
        <TianzigeToggle visible={gridVisible} onToggle={toggleGrid} />
        {view === 'stroke' ? (
          <button type="button" className="button ui-pressable" onClick={() => { sounds.playTap(); setTraceResult(null); setView('trace'); }}>
            ✍️ M’entraîner
          </button>
        ) : (
          <div className="strokes-page-actions">
            {traceResult !== null ? (
              <p className={traceResult <= 2 ? 'strokes-page-ok' : 'strokes-page-ko'}>
                {traceResult === 0 ? 'Bravo, trait réussi !' : `Trait fait avec ${traceResult} erreur${traceResult > 1 ? 's' : ''}.`}
              </p>
            ) : (
              <p className="strokes-page-text">Trace le trait en suivant le modèle gris.</p>
            )}
            <button type="button" className="button secondary ui-pressable" onClick={() => { setTraceResult(null); setView('stroke'); }}>
              Revoir l’animation
            </button>
          </div>
        )}
        <p className="strokes-page-label">On le trouve dans :</p>
        <div className="strokes-page-examples">
          {stroke.examples.map(([char, index]) => (
            <StrokeFigure key={char} data={data[char]} size={84} styleOf={(i) => (i === index ? 'hl' : 'on')} label={`${char}`} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="strokes-page" aria-label="Les traits de base">
      <h2 className="strokes-page-title">Les traits de base</h2>
      <p className="strokes-page-text">
        Tous les caractères sont faits de quelques traits de base. Le caractère 永 les contient presque tous.
      </p>
      <button type="button" className="button ui-pressable" onClick={startQuiz}>Quiz : quel est ce trait ?</button>
      <div className="strokes-page-grid">
        {strokes.map((item) => {
          const [char, index] = item.examples[0];
          return (
            <button key={item.id} type="button" className="strokes-page-card ui-pressable" onClick={() => open(item.id)}>
              <StrokeFigure data={data[char]} size={88} styleOf={(i) => (i === index ? 'hl' : 'faint')} />
              <span className="strokes-page-card-name">
                <span className="strokes-page-name-hanzi">{item.hanzi}</span> {item.pinyin}
              </span>
              <span className="strokes-page-card-fr">{item.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
