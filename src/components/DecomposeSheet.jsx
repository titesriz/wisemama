import StructurePartsFigure, { describeParts } from './StructurePartsFigure.jsx';
import { useCharData } from '../hooks/useCharData.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { classifyStructure } from '../lib/structureKinds.js';
import { displayRadical, findCharacterStructure } from '../lib/characterStructure.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { getPublishedCharacters, getRadicalMeaningIn, getRadicalMeanings } from '../utils/database/publishedContent.js';
import '../styles/strokes.css';
import '../styles/structure.css';

const isHan = (char) => /[㐀-鿿豈-﫿]/u.test(char);

/**
 * « Décomposer », a tool of the fiche (Anna, 2026-12-13): a card over the
 * fiche, closed with ✕, showing how each character is built: its parts in
 * colour (好 = 女 + 子), each part's pinyin and meaning, and its radical.
 */
export default function DecomposeSheet({ hanzi = '', onClose }) {
  const chars = [...new Set(Array.from(hanzi).filter(isHan))];
  // Re-renders once the structure data has arrived (loaded after start).
  useCharacterStructure(chars[0]);
  const { data } = useCharData(chars);
  const known = getPublishedCharacters() || {};
  const radicals = getRadicalMeanings();
  // A part's pinyin and meaning: as a character, else as a radical (扌).
  const partText = (part) => [formatPinyinDisplay(known[part]?.pinyin || ''), known[part]?.french || radicals[part]?.french || '']
    .filter(Boolean).join(' · ');

  return (
    <div className="decompose-backdrop" role="presentation" onClick={onClose}>
      <div className="decompose-sheet" role="dialog" aria-modal="true" aria-label={`Décomposer ${hanzi}`} onClick={(event) => event.stopPropagation()}>
        <button type="button" className="decompose-close ui-pressable" onClick={onClose} aria-label="Fermer">✕</button>
        {chars.map((char) => {
          const structure = classifyStructure(char, findCharacterStructure);
          const raw = findCharacterStructure(char);
          const parts = structure && structure.kind !== 'single' ? structure.parts : [];
          const radical = raw?.radical ? displayRadical(raw.radical) : '';
          const radicalMeaning = raw?.radical ? getRadicalMeaningIn(raw.radical, raw) : '';
          return (
            <section key={char} className="decompose-char">
              <StructurePartsFigure hanzi={char} data={data[char]} structure={structure} size={150} />
              <p className="decompose-formula">{structure ? describeParts(char, structure) : char}</p>
              {parts.length ? (
                <ul className="decompose-parts">
                  {parts.map((part, index) => (
                    <li key={`${part}-${index}`} className={`decompose-part decompose-part-${Math.min(index, 2)}`}>
                      <span className="decompose-part-hanzi">{part}</span>
                      <span className="decompose-part-text">
                        {partText(part)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {radical ? (
                <p className="decompose-radical">
                  <span className="card-tool-radical-glyph" aria-hidden="true">部</span>
                  Radical : <strong>{radical}</strong>{radicalMeaning ? ` · ${radicalMeaning}` : ''}
                </p>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
