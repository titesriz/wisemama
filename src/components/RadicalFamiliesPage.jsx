import { useMemo, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { displayRadical, findCharacterStructure } from '../lib/characterStructure.js';
import { lessonTitlesByHanzi, lessonWordList } from '../lib/lessonIndex.js';
import WordCardPopover from './WordCardPopover.jsx';
import { getTopLevelComponents } from '../lib/characterDecomposition.js';
import { buildRadicalFamilies } from '../lib/radicalFamilies.js';
import { getRadicalMeaning } from '../utils/database/publishedContent.js';
import '../styles/radical-families.css';

/**
 * Radical families (module 13, radicalFamilies.js): every radical of the
 * lessons with its meaning, then the characters that share it, to see the
 * radical as a clue to the meaning. Nothing to answer here: it is the
 * discovery side; the exercise is in Évaluation.
 */
export default function RadicalFamiliesPage({ lessons = [] }) {
  const sounds = useUiSounds();
  const { convert } = useScriptMode();
  const structureReady = useCharacterStructure('口');
  const [selected, setSelected] = useState('');
  const [cardHanzi, setCardHanzi] = useState('');
  const titles = useMemo(() => lessonTitlesByHanzi(lessons), [lessons]);
  const words = useMemo(() => lessonWordList(lessons), [lessons]);

  const families = useMemo(
    () => buildRadicalFamilies(lessons, (hanzi) => findCharacterStructure(hanzi)?.radical || ''),
    [lessons, structureReady],
  );

  if (!structureReady) {
    return <p className="empty">Chargement des radicaux…</p>;
  }

  const family = families.find((item) => item.radical === selected);

  if (family) {
    const meaning = getRadicalMeaning(family.radical);
    return (
      <section className="radical-families" aria-label={`Famille du radical ${family.radical}`}>
        <button type="button" className="button secondary ui-pressable radical-families-back" onClick={() => setSelected('')}>
          ← Toutes les familles
        </button>
        <div className="radical-families-head">
          <span className="radical-families-radical">{displayRadical(family.radical)}</span>
          <div>
            <h2>{meaning || 'Radical'}</h2>
            <p>
              {family.characters.length} caractère{family.characters.length > 1 ? 's' : ''} des leçons avec ce radical.
              {meaning ? ` Le radical donne souvent un indice du sens : « ${meaning} ».` : ''}
            </p>
          </div>
        </div>
        <div className="radical-families-members">
          {family.characters.map((member) => {
            const structure = findCharacterStructure(member.hanzi);
            const parts = getTopLevelComponents(structure?.decomposition || '').map((part) => part.label);
            const isRadicalItself = member.hanzi === family.radical;
            return (
              <button
                key={member.hanzi}
                type="button"
                className="radical-families-member ui-pressable"
                onClick={() => {
                  sounds.playTap();
                  speakHanzi(member.hanzi);
                  setCardHanzi(member.hanzi);
                }}
                aria-label={`${member.hanzi}, ${member.french}, ouvrir la fiche`}
              >
                <span className="radical-families-hanzi">{convert(member.hanzi)}</span>
                <span className="radical-families-pinyin">{formatPinyinDisplay(member.pinyin)}</span>
                <span className="radical-families-french">{member.french}</span>
                <span className="radical-families-parts">
                  {isRadicalItself ? 'le radical lui-même' : parts.length > 1 ? parts.map(displayRadical).join(' + ') : ''}
                </span>
                {member.lessons?.length ? <span className="radical-families-lessons">{member.lessons.join(' · ')}</span> : null}
              </button>
            );
          })}
        </div>
        {cardHanzi ? (
          <WordCardPopover key={cardHanzi} hanzi={cardHanzi} lessonWords={words} lessonTitles={titles} onClose={() => setCardHanzi('')} />
        ) : null}
      </section>
    );
  }

  return (
    <section className="radical-families" aria-label="Familles de radicaux">
      <h2 className="radical-families-title">Les familles de radicaux</h2>
      <p className="radical-families-intro">
        Le radical est la partie d’un caractère qui donne souvent un indice de son sens. Choisis un radical pour voir sa
        famille.
      </p>
      <div className="radical-families-grid">
        {families.map((item) => (
          <button
            key={item.radical}
            type="button"
            className="radical-families-card ui-pressable"
            onClick={() => {
              sounds.playTap();
              setSelected(item.radical);
            }}
          >
            <span className="radical-families-radical">{displayRadical(item.radical)}</span>
            <span className="radical-families-meaning">{getRadicalMeaning(item.radical) || '—'}</span>
            <span className="radical-families-count">{item.characters.length}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
