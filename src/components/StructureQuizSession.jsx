import { useEffect, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useCharData } from '../hooks/useCharData.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { STRUCTURE_KINDS, buildStructureQuiz } from '../lib/structureKinds.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import StructureDiagram from './StructureDiagram.jsx';
import StructurePartsFigure, { describeParts } from './StructurePartsFigure.jsx';
import '../styles/structure.css';

/**
 * "Quelle structure ?" (module 14, structureKinds.js): a character of the
 * lesson, the child picks how it is built among the five kinds, then sees
 * its parts in colour. Each answer goes to the results journal.
 */
export default function StructureQuizSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const newSession = () => ({
    id: createSessionId(),
    questions: buildStructureQuiz({ cards: lesson?.cards || [], structureOf: findCharacterStructure }),
  });

  useEffect(() => {
    if (structureReady && !session) setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureReady]);

  const question = session?.questions[index];
  const { data } = useCharData(question ? [question.hanzi] : []);

  if (!session) return <p className="empty">Chargement des structures…</p>;
  if (!session.questions.length) return <p className="empty">Pas de caractère de cette leçon dont la structure est connue.</p>;

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setAnswer(null);
    setScore({ right: 0, total: 0 });
  };

  if (!question) {
    return (
      <section className="structure-page" aria-label="Résultat">
        <h2 className="structure-title">Bravo !</h2>
        <p className="structure-score">{score.right}/{score.total}</p>
        <p className="structure-intro">réponses justes</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const card = (lesson?.cards || []).find((item) => item.hanzi === question.hanzi);
  const right = STRUCTURE_KINDS.find((kind) => kind.id === question.kind);

  const choose = (kindId) => {
    const correct = kindId === question.kind;
    setAnswer(kindId);
    if (correct) sounds.playSuccess();
    else sounds.playError();
    setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: question.hanzi,
      hanzi: question.hanzi,
      questionType: 'structure-kind',
      correct,
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setAnswer(null);
  };

  const optionState = (kindId) => {
    if (answer === null) return '';
    if (kindId === question.kind) return 'correct';
    return kindId === answer ? 'wrong' : '';
  };

  return (
    <section className="structure-page" aria-label={`Structure ${lesson?.title || ''}`}>
      <div className="structure-progress">
        <span>Caractère {index + 1}/{session.questions.length}</span>
        <span>{score.right} juste{score.right > 1 ? 's' : ''}</span>
      </div>
      {answer === null ? (
        <button
          type="button"
          className="structure-quiz-char ui-pressable"
          onClick={() => speakHanzi(question.hanzi)}
          aria-label={`${question.hanzi}, écouter`}
        >
          {question.hanzi}
        </button>
      ) : (
        <button
          type="button"
          className="structure-quiz-figure ui-pressable"
          onClick={() => speakHanzi(question.hanzi)}
          aria-label={`${question.hanzi}, écouter`}
        >
          <StructurePartsFigure hanzi={question.hanzi} data={data[question.hanzi]} structure={question.structure} size={180} />
        </button>
      )}
      <p className="structure-question">Comment ce caractère est-il construit ?</p>
      <div className="structure-options">
        {STRUCTURE_KINDS.map((kind) => (
          <button
            key={kind.id}
            type="button"
            className={`structure-option ui-pressable ${optionState(kind.id)}`}
            disabled={answer !== null}
            onClick={() => choose(kind.id)}
          >
            <StructureDiagram kind={kind.id} size={48} />
            <span>{kind.label}</span>
          </button>
        ))}
      </div>
      {answer !== null ? (
        <div className="structure-explain">
          <p className={answer === question.kind ? 'structure-ok' : 'structure-ko'}>
            {answer === question.kind ? 'Oui !' : 'Pas tout à fait :'} {right.label.toLowerCase()}
            {question.structure.variant ? `, ${question.structure.variant}` : ''}.
          </p>
          <p className="structure-intro">
            {describeParts(question.hanzi, question.structure)}
            {card ? ` · ${formatPinyinDisplay(card.pinyin || '')} · ${card.french || card.translation?.fr || ''}` : ''}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
