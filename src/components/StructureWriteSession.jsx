import { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useCharData } from '../hooks/useCharData.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { groupByKind, lessonCharacters } from '../lib/structureKinds.js';
import { TRACE_KINDS, strokeGroups, separatorLines, toBoxCoords } from '../lib/structureTrace.js';
import { PARTS_KINDS, zoneBoxes, zoneLabels, zoneWords, zoneOrder } from '../lib/structureParts.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import StructurePartsFigure, { describeParts, cardLine } from './StructurePartsFigure.jsx';
import '../styles/structure.css';
import { useTianzigeGrid } from '../hooks/useTianzigeGrid.js';
import TianzigeToggle from './TianzigeToggle.jsx';

const SIZE = 280;
const PADDING = 12;
const MAX_QUESTIONS = 6;
const MODEL_KEY = 'wisemama-structure-write-model';

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function readModel() {
  try {
    return window.localStorage.getItem(MODEL_KEY) !== 'off';
  } catch {
    return true;
  }
}

/**
 * "Écrire par zone" (module 14, step 5): a character of the lesson written
 * stroke by stroke (hanzi-writer quiz), with the zone of the current part
 * highlighted behind the writing and named ("Écris 女 à gauche"). When the
 * strokes do not follow the zones in reading order (这: 辶 last), a note
 * says so. With or without the model outline. Each character goes to the
 * results journal (correct = 2 misses at most, as for the other tracings).
 */
export default function StructureWriteSession({ profile, lesson }) {
  const [gridVisible, toggleGrid] = useTianzigeGrid();
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [stroke, setStroke] = useState(0);
  const [result, setResult] = useState(null); // { mistakes } once written
  const [model, setModel] = useState(readModel);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const writerRef = useRef(null);

  const newSession = () => {
    const groups = groupByKind(lessonCharacters([{ cards: lesson?.cards || [] }]), findCharacterStructure);
    return {
      id: createSessionId(),
      questions: shuffle(PARTS_KINDS.flatMap((kind) => groups[kind]))
        .filter((item) => !zoneLabels(item.structure).some((label) => label.includes('？')))
        .slice(0, MAX_QUESTIONS),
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

  const layout = useMemo(() => {
    if (!question || !charData) return null;
    const labels = zoneLabels(question.structure);
    const { groups, count } = strokeGroups(findCharacterStructure(question.hanzi), question.structure, findCharacterStructure);
    if (count !== labels.length) return null;
    // Interlocked parts (我) have no zone of their own: skipped.
    if (TRACE_KINDS.includes(question.structure.kind) && !separatorLines(charData, groups, count, question.structure.kind)) return null;
    const boxes = zoneBoxes(charData, groups, count);
    if (!boxes) return null;
    return { labels, groups, boxes, words: zoneWords(question.structure.kind, boxes), order: zoneOrder(groups) };
  }, [question, charData]);

  const unusable = Boolean(question) && (failed.includes(question.hanzi) || (charData && !layout));
  useEffect(() => {
    if (unusable) setIndex((prev) => prev + 1);
  }, [unusable]);

  // The writing itself, again for each character or when the model changes.
  useEffect(() => {
    const element = writerRef.current;
    if (!element || !layout || !question) return undefined;
    element.innerHTML = '';
    setStroke(0);
    setResult(null);
    let alive = true;
    const writer = HanziWriter.create(element, question.hanzi, {
      width: SIZE,
      height: SIZE,
      padding: PADDING,
      showCharacter: false,
      showOutline: model,
      showHintAfterMisses: 3,
      highlightOnComplete: true,
    });
    writer.quiz({
      onCorrectStroke: ({ strokeNum }) => {
        if (alive) setStroke(strokeNum + 1);
      },
      onComplete: ({ totalMistakes = 0 } = {}) => {
        if (!alive) return;
        const correct = totalMistakes <= 2;
        if (correct) sounds.playSuccess();
        else sounds.playError();
        setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
        logQuizEvent({
          profileId: profile?.id,
          deckId: lesson?.id,
          sessionId: session.id,
          charId: question.hanzi,
          hanzi: question.hanzi,
          questionType: 'structure-write',
          correct,
          mistakes: totalMistakes,
        });
        window.setTimeout(() => {
          if (alive) setResult({ mistakes: totalMistakes });
        }, 500);
      },
    });
    return () => {
      alive = false;
      element.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, model]);

  if (!session) return <p className="empty">Chargement des structures…</p>;
  if (!session.questions.length) return <p className="empty">Pas de caractère en plusieurs parties dans cette leçon.</p>;

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setResult(null);
    setScore({ right: 0, total: 0 });
  };

  if (!question) {
    return (
      <section className="structure-page" aria-label="Résultat">
        <h2 className="structure-title">Bravo !</h2>
        <p className="structure-score">{score.right}/{score.total}</p>
        <p className="structure-intro">caractères bien écrits</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const card = (lesson?.cards || []).find((item) => item.hanzi === question.hanzi);
  const zone = layout && !result ? layout.groups[stroke] : -1;
  const inOrder = layout ? layout.order.every((group, position) => group === position) : true;

  const toggleModel = () => {
    sounds.playTap();
    setModel((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MODEL_KEY, next ? 'on' : 'off');
      } catch {
        // the choice is only kept for this visit
      }
      return next;
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setResult(null);
  };

  const rectOf = (box) => {
    const [x1, y1] = toBoxCoords([box.minX, box.maxY], scaling, SIZE);
    const [x2, y2] = toBoxCoords([box.maxX, box.minY], scaling, SIZE);
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  };

  return (
    <section className="structure-page" aria-label={`Écrire par zone ${lesson?.title || ''}`}>
      <div className="structure-progress">
        <span>Caractère {index + 1}/{session.questions.length}</span>
        <span>{score.right} bien écrit{score.right > 1 ? 's' : ''}</span>
      </div>
      <button
        type="button"
        className="structure-parts-target ui-pressable"
        onClick={() => speakHanzi(question.hanzi)}
        aria-label={`${question.hanzi}, écouter`}
      >
        {question.hanzi}
      </button>
      {layout && !result ? (
        <p className="structure-question" aria-live="polite">
          {zone >= 0 ? `Écris ${layout.labels[zone]} ${layout.words[zone]}` : 'Écris le caractère'}
        </p>
      ) : null}
      {layout && !inOrder && !result ? (
        <p className="structure-write-note">
          Attention, ici les traits suivent cet ordre : {layout.order.map((group) => layout.labels[group]).join(' puis ')}.
        </p>
      ) : null}
      {!result ? (
        <div className={`structure-write-box${gridVisible ? ' tianzige' : ''}`} style={{ width: SIZE, height: SIZE }}>
          <svg className="structure-write-zones" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
            <rect className="structure-trace-frame" x="1" y="1" width={SIZE - 2} height={SIZE - 2} rx="12" />
            {layout?.boxes.map((box, boxIndex) => (
              <rect
                key={boxIndex}
                className={`structure-parts-zone ${boxIndex === zone ? 'active' : ''}`}
                rx="8"
                {...rectOf(box)}
              />
            ))}
          </svg>
          <div ref={writerRef} className="structure-write-writer" />
        </div>
      ) : null}
      {!result ? (
        <TianzigeToggle visible={gridVisible} onToggle={toggleGrid} />
      ) : (
        <div className="structure-explain">
          <StructurePartsFigure hanzi={question.hanzi} data={charData} structure={question.structure} size={200} />
          <p className={result.mistakes <= 2 ? 'structure-ok' : 'structure-ko'}>
            {result.mistakes === 0 ? 'Parfait !' : result.mistakes <= 2 ? 'Bien écrit !' : `Écrit, avec ${result.mistakes} erreurs.`}
          </p>
          <p className="structure-intro">
            {describeParts(question.hanzi, question.structure)}
            {cardLine(card)}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      )}
      {!result ? (
        <button type="button" className="button secondary ui-pressable" onClick={toggleModel} aria-pressed={model}>
          {model ? 'Cacher le modèle' : 'Montrer le modèle'}
        </button>
      ) : null}
    </section>
  );
}
