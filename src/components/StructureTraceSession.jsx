import { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useCharData } from '../hooks/useCharData.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { groupByKind, lessonCharacters, strokeParts } from '../lib/structureKinds.js';
import { TRACE_KINDS, strokeGroups, separatorLines, judgeLine, toCharCoords, toBoxCoords } from '../lib/structureTrace.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import { describeParts, cardLine } from './StructurePartsFigure.jsx';
import '../styles/structure.css';

const SIZE = 280;
const PADDING = 12;
const MAX_QUESTIONS = 6; // after the example
const MAX_MISTAKES = 3;

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const HINTS = {
  short: 'Trace un trait plus long, d’un bord à l’autre.',
  'direction-x': 'Le trait sépare la gauche et la droite : trace-le de haut en bas.',
  'direction-y': 'Le trait sépare le haut et le bas : trace-le de gauche à droite.',
  place: 'Pas à cet endroit : regarde où une partie s’arrête et où l’autre commence.',
};

/**
 * "Tracer les séparateurs" (module 14, step 3, structureTrace.js): a
 * side-by-side or top-bottom character of the lesson, drawn lightly in a
 * square; the child draws the line(s) between its parts, without being told
 * which way nor how many. The first character is an example, its lines
 * drawn for the child; then 6 to do. After 3 misses the lines are shown.
 * The parts then get their colours. Each character but the example goes to
 * the results journal (correct = no miss).
 */
export default function StructureTraceSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [drawing, setDrawing] = useState(null);
  const [wrongLine, setWrongLine] = useState(null);
  const [hint, setHint] = useState('');
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [exampleSeen, setExampleSeen] = useState(false);
  const boxRef = useRef(null);

  const newSession = () => {
    const groups = groupByKind(lessonCharacters([{ cards: lesson?.cards || [] }]), findCharacterStructure);
    return {
      id: createSessionId(),
      questions: shuffle(TRACE_KINDS.flatMap((kind) => groups[kind])).slice(0, MAX_QUESTIONS + 1),
    };
  };

  useEffect(() => {
    if (structureReady && !session) setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureReady]);

  const question = session?.questions[index];
  const { data, failed } = useCharData(question ? [question.hanzi] : []);
  const charData = question ? data[question.hanzi] : null;
  const scaling = useMemo(() => HanziWriter.getScalingTransform(SIZE, SIZE, PADDING), []);

  const trace = useMemo(() => {
    if (!question || !charData) return null;
    const structure = findCharacterStructure(question.hanzi);
    const { groups, count } = strokeGroups(structure, question.structure, findCharacterStructure);
    return separatorLines(charData, groups, count, question.structure.kind);
  }, [question, charData]);

  // A character whose strokes do not give its parts is skipped.
  const unusable = Boolean(question) && (failed.includes(question.hanzi) || (charData && !trace));
  useEffect(() => {
    if (unusable) setIndex((prev) => prev + 1);
  }, [unusable]);

  useEffect(() => {
    if (!wrongLine) return undefined;
    const timer = setTimeout(() => setWrongLine(null), 700);
    return () => clearTimeout(timer);
  }, [wrongLine]);

  if (!session) return <p className="empty">Chargement des structures…</p>;
  if (!session.questions.length) {
    return <p className="empty">Pas de caractère côte à côte ou haut-bas dans cette leçon.</p>;
  }

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setPlaced([]);
    setMistakes(0);
    setHint('');
    setScore({ right: 0, total: 0 });
  };
  // The first usable character is the example (a skipped one passes it on).
  const isExample = !exampleSeen;
  const toDo = Math.max(1, session.questions.length - 1);

  if (!question) {
    return (
      <section className="structure-page" aria-label="Résultat">
        <h2 className="structure-title">Bravo !</h2>
        <p className="structure-score">{score.right}/{score.total}</p>
        <p className="structure-intro">caractères séparés du premier coup</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const lineCount = trace?.lines.length || 0;
  const solved = Boolean(trace) && placed.length === lineCount;
  const revealed = Boolean(trace) && !solved && mistakes >= MAX_MISTAKES;
  const done = isExample ? Boolean(trace) : solved || revealed;
  const card = (lesson?.cards || []).find((item) => item.hanzi === question.hanzi);
  const parts = done ? strokeParts(findCharacterStructure(question.hanzi)) : [];

  const finish = (correct, missCount) => {
    setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: question.hanzi,
      hanzi: question.hanzi,
      questionType: 'structure-trace',
      correct,
      mistakes: missCount,
    });
  };

  const pointOf = (event) => {
    const rect = boxRef.current.getBoundingClientRect();
    return [((event.clientX - rect.left) * SIZE) / rect.width, ((event.clientY - rect.top) * SIZE) / rect.height];
  };

  const onPointerDown = (event) => {
    if (done || !trace) return;
    event.preventDefault(); // no text selection or scrolling while drawing
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setHint('');
    setDrawing([pointOf(event)]);
  };

  const onPointerMove = (event) => {
    if (!drawing) return;
    const point = pointOf(event);
    setDrawing((prev) => (prev ? [...prev, point] : prev));
  };

  const onPointerUp = () => {
    if (!drawing) return;
    const points = drawing.map((point) => toCharCoords(point, scaling, SIZE));
    setDrawing(null);
    const verdict = judgeLine(points, trace, placed);
    if (verdict.ok) {
      const nextPlaced = [...placed, verdict.index];
      setPlaced(nextPlaced);
      if (nextPlaced.length === lineCount) {
        sounds.playSuccess();
        finish(mistakes === 0, mistakes);
      } else {
        sounds.playTap();
      }
      return;
    }
    if (verdict.reason === 'short' && drawing.length < 3) return; // a tap, not a try
    sounds.playError();
    setWrongLine(drawing);
    setHint(verdict.reason === 'direction' ? HINTS[`direction-${trace.axis}`] : HINTS[verdict.reason]);
    const nextMistakes = mistakes + 1;
    setMistakes(nextMistakes);
    if (nextMistakes >= MAX_MISTAKES) finish(false, nextMistakes);
  };

  const next = () => {
    sounds.playTap();
    if (isExample) setExampleSeen(true);
    setIndex((prev) => prev + 1);
    setPlaced([]);
    setMistakes(0);
    setHint('');
    setWrongLine(null);
  };

  const lineEnds = (line) => {
    const [ax, ay] = toBoxCoords(trace.axis === 'x' ? [line.at, 0] : [0, line.at], scaling, SIZE);
    return trace.axis === 'x' ? [ax, 0, ax, SIZE] : [0, ay, SIZE, ay];
  };
  const polyline = (points) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <section className="structure-page" aria-label={`Séparateurs ${lesson?.title || ''}`}>
      <div className="structure-progress">
        <span>{isExample ? 'Exemple' : `Caractère ${Math.min(score.total + 1, toDo)}/${toDo}`}</span>
        <span>{score.right} du premier coup</span>
      </div>
      <p className="structure-question">
        {isExample ? 'Regarde : on trace un trait entre les parties du caractère.' : 'Trace les traits qui séparent les parties.'}
      </p>
      <svg
        ref={boxRef}
        className={`structure-trace-box ${done ? 'done' : ''}`}
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`${question.hanzi} : trace les séparations`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrawing(null)}
      >
        <rect className="structure-trace-frame" x="1" y="1" width={SIZE - 2} height={SIZE - 2} rx="12" />
        {charData ? (
          <g transform={scaling.transform}>
            {charData.strokes.map((path, stroke) => (
              <path
                key={stroke}
                d={path}
                className={done && parts[stroke] >= 0 && parts[stroke] <= 2 ? `stroke-figure-part${parts[stroke]}` : 'structure-trace-char'}
              />
            ))}
          </g>
        ) : null}
        {trace?.lines.map((line, lineIndex) => {
          const shown = placed.includes(lineIndex);
          if (!shown && !revealed && !isExample) return null;
          const [x1, y1, x2, y2] = lineEnds(line);
          return (
            <line
              key={`${index}-${lineIndex}`}
              className={isExample ? 'structure-trace-line example' : shown ? 'structure-trace-line' : 'structure-trace-line revealed'}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
            />
          );
        })}
        {wrongLine ? <polyline className="structure-trace-wrong" points={polyline(wrongLine)} /> : null}
        {drawing ? <polyline className="structure-trace-pen" points={polyline(drawing)} /> : null}
      </svg>
      {hint && !done ? <p className="structure-ko">{hint}</p> : null}
      {done ? (
        <div className="structure-explain">
          <p className={solved ? 'structure-ok' : 'structure-ko'}>
            {isExample
              ? `Ici, ${lineCount} trait${lineCount > 1 ? 's séparent' : ' sépare'} les parties. À toi !`
              : solved ? (mistakes ? 'Trouvé !' : 'Bravo, du premier coup !') : 'Voici où passent les séparations.'}
          </p>
          <button type="button" className="structure-trace-say ui-pressable" onClick={() => speakHanzi(question.hanzi)}>
            {describeParts(question.hanzi, question.structure)}
            {cardLine(card)}
          </button>
          <button type="button" className="button ui-pressable" onClick={next}>
            {isExample ? 'À toi ►' : index + 1 >= session.questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
