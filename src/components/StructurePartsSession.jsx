import { useEffect, useMemo, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useCharData } from '../hooks/useCharData.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { TRACE_KINDS, strokeGroups, separatorLines, toBoxCoords } from '../lib/structureTrace.js';
import { buildPartsQuiz, zoneBoxes } from '../lib/structureParts.js';
import { getRadicalMeanings } from '../utils/database/publishedContent.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import { describeParts, cardLine } from './StructurePartsFigure.jsx';
import '../styles/structure.css';

const SIZE = 240;
const PADDING = 10;

/**
 * "Les composants" (module 14, step 4, structureParts.js): a character of
 * the lesson above an empty square showing where its parts sit; for each
 * zone in turn the child picks the part out of 4, and the right part is
 * drawn in its zone. A wrong choice can be tried again; each character
 * goes to the results journal (correct = no miss).
 */
export default function StructurePartsSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [zone, setZone] = useState(0);
  const [wrong, setWrong] = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const newSession = () => ({
    id: createSessionId(),
    questions: buildPartsQuiz({
      cards: lesson?.cards || [],
      structureOf: findCharacterStructure,
      extraParts: Object.keys(getRadicalMeanings()),
    }),
  });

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
    const { groups, count } = strokeGroups(findCharacterStructure(question.hanzi), question.structure, findCharacterStructure);
    if (count !== question.labels.length) return null;
    // Parts that interlock (我) give zones on top of each other: skipped,
    // as when tracing the separators.
    if (TRACE_KINDS.includes(question.structure.kind) && !separatorLines(charData, groups, count, question.structure.kind)) return null;
    const boxes = zoneBoxes(charData, groups, count);
    return boxes ? { groups, boxes } : null;
  }, [question, charData]);

  // A character whose strokes do not give its parts is skipped.
  const unusable = Boolean(question) && (failed.includes(question.hanzi) || (charData && !layout));
  useEffect(() => {
    if (unusable) setIndex((prev) => prev + 1);
  }, [unusable]);

  if (!session) return <p className="empty">Chargement des structures…</p>;
  if (!session.questions.length) return <p className="empty">Pas de caractère en plusieurs parties dans cette leçon.</p>;

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setZone(0);
    setWrong([]);
    setMistakes(0);
    setScore({ right: 0, total: 0 });
  };

  if (!question) {
    return (
      <section className="structure-page" aria-label="Résultat">
        <h2 className="structure-title">Bravo !</h2>
        <p className="structure-score">{score.right}/{score.total}</p>
        <p className="structure-intro">caractères complétés sans erreur</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const zoneCount = question.labels.length;
  const done = zone >= zoneCount;
  const card = (lesson?.cards || []).find((item) => item.hanzi === question.hanzi);

  const choose = (option) => {
    if (done || wrong.includes(option)) return;
    if (option !== question.labels[zone]) {
      sounds.playError();
      setWrong((prev) => [...prev, option]);
      setMistakes((prev) => prev + 1);
      return;
    }
    const nextZone = zone + 1;
    setZone(nextZone);
    setWrong([]);
    if (nextZone < zoneCount) {
      sounds.playTap();
      return;
    }
    sounds.playSuccess();
    setScore((prev) => ({ right: prev.right + (mistakes === 0 ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: question.hanzi,
      hanzi: question.hanzi,
      questionType: 'structure-parts',
      correct: mistakes === 0,
      mistakes,
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setZone(0);
    setWrong([]);
    setMistakes(0);
  };

  const rectOf = (box) => {
    const [x1, y1] = toBoxCoords([box.minX, box.maxY], scaling, SIZE);
    const [x2, y2] = toBoxCoords([box.maxX, box.minY], scaling, SIZE);
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  };

  return (
    <section className="structure-page" aria-label={`Composants ${lesson?.title || ''}`}>
      <div className="structure-progress">
        <span>Caractère {index + 1}/{session.questions.length}</span>
        <span>{score.right} sans erreur</span>
      </div>
      <button
        type="button"
        className="structure-parts-target ui-pressable"
        onClick={() => speakHanzi(question.hanzi)}
        aria-label={`${question.hanzi}, écouter`}
      >
        {question.hanzi}
      </button>
      <svg
        className="structure-parts-box"
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={done ? describeParts(question.hanzi, question.structure) : `${question.hanzi} : ${zoneCount} parties à trouver`}
      >
        <rect className="structure-trace-frame" x="1" y="1" width={SIZE - 2} height={SIZE - 2} rx="12" />
        {layout?.boxes.map((box, boxIndex) => {
          if (boxIndex < zone) return null;
          const rect = rectOf(box);
          return (
            <g key={boxIndex}>
              <rect className={`structure-parts-zone ${boxIndex === zone ? 'active' : ''}`} rx="8" {...rect} />
              {boxIndex === zone ? (
                <text className="structure-parts-mark" x={rect.x + rect.width / 2} y={rect.y + rect.height / 2}>?</text>
              ) : null}
            </g>
          );
        })}
        {layout && charData ? (
          <g transform={scaling.transform}>
            {charData.strokes.map((path, stroke) => {
              const group = layout.groups[stroke];
              return group >= 0 && group < zone ? <path key={stroke} d={path} className={`stroke-figure-part${group % 3}`} /> : null;
            })}
          </g>
        ) : null}
      </svg>
      {!done ? (
        <>
          <p className="structure-question">
            Quelle partie va dans la zone orange ? ({zone + 1}/{zoneCount})
          </p>
          <div className="structure-parts-options">
            {question.options[zone].map((option) => (
              <button
                key={option}
                type="button"
                className={`structure-parts-option ui-pressable ${wrong.includes(option) ? 'wrong' : ''}`}
                disabled={wrong.includes(option)}
                onClick={() => choose(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="structure-explain">
          <p className={mistakes ? 'structure-ko' : 'structure-ok'}>{mistakes ? 'Complété !' : 'Bravo, sans erreur !'}</p>
          <p className="structure-intro">
            {describeParts(question.hanzi, question.structure)}
            {cardLine(card)}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      )}
    </section>
  );
}
