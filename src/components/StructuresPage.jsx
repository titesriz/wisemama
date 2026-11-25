import { useMemo, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useCharData } from '../hooks/useCharData.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { STRUCTURE_KINDS, groupByKind, lessonCharacters } from '../lib/structureKinds.js';
import StructureDiagram from './StructureDiagram.jsx';
import StructurePartsFigure, { describeParts } from './StructurePartsFigure.jsx';
import WordCardPopover from './WordCardPopover.jsx';
import { lessonTitlesByHanzi, lessonWordList } from '../lib/lessonIndex.js';
import '../styles/structure.css';

const FIRST_EXAMPLES = 12;

function KindExamples({ kind, members, titles, onOpen }) {
  const sounds = useUiSounds();
  const [all, setAll] = useState(false);
  const shown = all ? members : members.slice(0, FIRST_EXAMPLES);
  const { data } = useCharData(shown.map((member) => member.hanzi));
  return (
    <>
      <div className="structure-examples">
        {shown.map((member) => (
          <button
            key={member.hanzi}
            type="button"
            className="structure-example ui-pressable"
            onClick={() => {
              sounds.playTap();
              speakHanzi(member.hanzi);
              onOpen(member.hanzi);
            }}
            aria-label={`${member.hanzi}, ${member.french}, écouter`}
          >
            <StructurePartsFigure hanzi={member.hanzi} data={data[member.hanzi]} structure={member.structure} size={84} />
            <span className="structure-example-parts">{describeParts(member.hanzi, member.structure).replace(`${member.hanzi} = `, '')}</span>
            {kind.id === 'enclose' ? (
              <span className="structure-example-variant">
                <StructureDiagram kind="enclose" operator={member.structure.operator} size={22} />
                {member.structure.variant}
              </span>
            ) : null}
            <span className="structure-example-pinyin">{formatPinyinDisplay(member.pinyin)}</span>
            {titles.get(member.hanzi)?.length ? (
              <span className="structure-example-lessons">{titles.get(member.hanzi).join(' · ')}</span>
            ) : null}
          </button>
        ))}
      </div>
      {!all && members.length > FIRST_EXAMPLES ? (
        <button type="button" className="button secondary ui-pressable" onClick={() => setAll(true)}>
          Voir les {members.length} caractères
        </button>
      ) : null}
    </>
  );
}

/**
 * Character structure (module 14, structureKinds.js), the fiche side: the
 * five kinds, each with the lesson characters built that way, their parts
 * in colour. The exercise is in Évaluation → Structure.
 */
export default function StructuresPage({ lessons = [] }) {
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const [selected, setSelected] = useState('');
  const [cardHanzi, setCardHanzi] = useState('');
  const titles = useMemo(() => lessonTitlesByHanzi(lessons), [lessons]);
  const words = useMemo(() => lessonWordList(lessons), [lessons]);

  const groups = useMemo(
    () => groupByKind(lessonCharacters(lessons), findCharacterStructure),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lessons, structureReady],
  );

  if (!structureReady) return <p className="empty">Chargement des structures…</p>;

  const kind = STRUCTURE_KINDS.find((item) => item.id === selected);
  if (kind) {
    const members = groups[kind.id];
    return (
      <section className="structure-page" aria-label={`Structure ${kind.label}`}>
        <button type="button" className="button secondary ui-pressable structure-back" onClick={() => setSelected('')}>
          ← Toutes les structures
        </button>
        <div className="structure-head">
          <StructureDiagram kind={kind.id} size={84} />
          <div>
            <h2>{kind.label}</h2>
            <p>{kind.text}</p>
          </div>
        </div>
        {members.length ? (
          <KindExamples key={kind.id} kind={kind} members={members} titles={titles} onOpen={setCardHanzi} />
        ) : (
          <p className="empty">Pas encore de caractère des leçons avec cette structure.</p>
        )}
        {cardHanzi ? (
          <WordCardPopover key={cardHanzi} hanzi={cardHanzi} lessonWords={words} lessonTitles={titles} onClose={() => setCardHanzi('')} />
        ) : null}
      </section>
    );
  }

  return (
    <section className="structure-page" aria-label="Structures des caractères">
      <h2 className="structure-title">Comment un caractère est construit</h2>
      <p className="structure-intro">
        Beaucoup de caractères sont faits de plusieurs parties, placées d’une façon précise dans le carré. Choisis une
        structure pour voir les caractères des leçons construits comme ça.
      </p>
      <div className="structure-kinds">
        {STRUCTURE_KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="structure-kind ui-pressable"
            onClick={() => {
              sounds.playTap();
              setSelected(item.id);
            }}
          >
            <StructureDiagram kind={item.id} size={64} />
            <span className="structure-kind-label">{item.label}</span>
            <span className="structure-kind-text">{item.text}</span>
            <span className="structure-kind-count">
              {groups[item.id].length} caractère{groups[item.id].length > 1 ? 's' : ''}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
