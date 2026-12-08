import { useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { isBackOffice } from '../config.js';
import { useLessons } from '../context/LessonsContext.jsx';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useCharData } from '../hooks/useCharData.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { displayRadical, findCharacterStructure, getCharacterStructureData } from '../lib/characterStructure.js';
import { dictionaryPage, radicalTable } from '../lib/dictionaryGame.js';
import { classifyStructure, STRUCTURE_KINDS } from '../lib/structureKinds.js';
import { loadDictionary, searchDictionary, entriesOf, wordsWith } from '../lib/dictionary.js';
import { getDictionaryHidden, getRadicalMeaning, getRadicalMeaningIn } from '../utils/database/publishedContent.js';
import StructurePartsFigure, { describeParts } from './StructurePartsFigure.jsx';
import '../styles/dictionary-lookup.css';

const EXAMPLES = ['好', 'mama', 'école', 'xué'];
const pinyinOf = (raw) => formatPinyinDisplay(String(raw || '').replace(/u:/gi, 'ü'));

// What the lessons say about their words: { [hanzi]: [{ lesson, pinyin, french }] }.
function lessonIndex(lessons = []) {
  const index = new Map();
  lessons.forEach((lesson) => {
    [...(lesson?.cards || []), ...(lesson?.vocabulary || [])].forEach((item) => {
      const hanzi = String(item?.hanzi || '');
      if (!hanzi) return;
      if (!index.has(hanzi)) index.set(hanzi, []);
      const list = index.get(hanzi);
      if (!list.some((entry) => entry.lesson === lesson.title)) {
        list.push({ lesson: lesson.title || '', pinyin: item.pinyin || '', french: item.french || item.translation?.fr || '' });
      }
    });
  });
  return index;
}

function StrokesPlayer({ hanzi }) {
  const ref = useRef(null);
  const writerRef = useRef(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    element.innerHTML = '';
    writerRef.current = HanziWriter.create(element, hanzi, {
      width: 150,
      height: 150,
      padding: 8,
      showOutline: true,
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 250,
    });
    return () => {
      writerRef.current = null;
      element.innerHTML = '';
    };
  }, [hanzi]);
  return (
    <div className="dictionary-lookup-strokes">
      <div ref={ref} className="dictionary-lookup-writer" />
      <button type="button" className="button secondary ui-pressable" onClick={() => writerRef.current?.animateCharacter()}>
        Voir les traits
      </button>
    </div>
  );
}

function CharacterDetails({ hanzi, onOpen, list, known, hidden }) {
  const structure = useCharacterStructure(hanzi);
  const { data } = useCharData([hanzi]);
  const classified = structure ? classifyStructure(hanzi, findCharacterStructure) : null;
  const kind = classified && !classified.uncertain ? STRUCTURE_KINDS.find((item) => item.id === classified.kind) : null;
  const radicalMeaning = structure?.radical ? getRadicalMeaningIn(structure.radical, structure) : '';
  const related = useMemo(() => wordsWith(list, hanzi, { known, hidden }), [list, hanzi, known, hidden]);
  return (
    <>
      <div className="dictionary-lookup-facts">
        <StrokesPlayer hanzi={hanzi} />
        <dl>
          {structure?.strokes ? (
            <>
              <dt>Traits</dt>
              <dd>{structure.strokes}</dd>
            </>
          ) : null}
          {structure?.radical ? (
            <>
              <dt>Radical</dt>
              <dd>
                <button type="button" className="dictionary-lookup-link" onClick={() => onOpen(displayRadical(structure.radical))}>{displayRadical(structure.radical)}</button>
                {radicalMeaning ? ` · ${radicalMeaning}` : ''}
              </dd>
            </>
          ) : null}
          {kind ? (
            <>
              <dt>Structure</dt>
              <dd>
                {kind.label}
                {classified.kind !== 'single' ? ` · ${describeParts(hanzi, classified).replace(`${hanzi} = `, '')}` : ''}
              </dd>
            </>
          ) : null}
        </dl>
        {kind && classified.kind !== 'single' ? (
          <StructurePartsFigure hanzi={hanzi} data={data[hanzi]} structure={classified} size={110} />
        ) : null}
      </div>
      {related.length ? (
        <section className="dictionary-lookup-related" aria-label={`Mots avec ${hanzi}`}>
          <h3>Mots avec {hanzi}</h3>
          <div className="dictionary-lookup-chips">
            {related.map((entry) => (
              <button key={entry.simplified} type="button" className="dictionary-lookup-chip ui-pressable" onClick={() => onOpen(entry.simplified)}>
                <span className="dictionary-lookup-chip-hanzi">{entry.simplified}</span>
                <span>{entry.senses[0]}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

/**
 * Chercher dans le dictionnaire (dictionary.js, CFDICT): search by
 * character, pinyin or French word, then the page of a word: readings and
 * senses, what the lessons say about it and, for a character, its strokes,
 * radical, structure and the words that use it. The back office can hide
 * a word (dictionary-hidden.json).
 */
export default function DictionaryLookupPage({ lessons = [] }) {
  const sounds = useUiSounds();
  const { mode } = useScriptMode();
  const { hideDictionaryWord } = useLessons();
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [trail, setTrail] = useState([]); // the words opened, last one shown
  // Looking up by radical: the table of radicals, then one radical's page.
  const [byRadical, setByRadical] = useState(false);
  const [radical, setRadical] = useState('');
  const structureReady = useCharacterStructure('口');

  useEffect(() => {
    let alive = true;
    loadDictionary().then(
      (entries) => {
        if (alive) setList(entries);
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  const lessonsOf = useMemo(() => lessonIndex(lessons), [lessons]);
  const known = useMemo(() => new Set(lessonsOf.keys()), [lessonsOf]);
  const hiddenList = getDictionaryHidden();
  const hidden = useMemo(() => new Set(hiddenList), [hiddenList]);
  const results = useMemo(
    () => (list ? searchDictionary(list, query, { known, hidden, limit: 40 }) : []),
    [list, query, known, hidden],
  );
  const inDictionary = useMemo(() => new Set((list || []).map((entry) => entry.simplified)), [list]);
  const table = useMemo(() => {
    const structure = getCharacterStructureData();
    return structure ? radicalTable(structure) : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureReady]);
  // The characters of a radical with a dictionary entry, grouped by the
  // strokes besides the radical: [{ remaining, chars }].
  const radicalPage = useMemo(() => {
    const structure = getCharacterStructureData();
    if (!radical || !structure) return [];
    const total = structure[radical]?.strokes || 0;
    const groups = [];
    for (let remaining = 0; remaining <= 30; remaining += 1) {
      const chars = dictionaryPage(structure, radical, remaining).filter((char) => inDictionary.has(char) && !hidden.has(char));
      if (chars.length) groups.push({ remaining, chars });
    }
    return total ? groups : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radical, structureReady, inDictionary, hidden]);

  if (failed) return <p className="empty">Le dictionnaire n’a pas pu se charger. Vérifie la connexion et réessaie.</p>;
  if (!list) return <p className="empty">Chargement du dictionnaire…</p>;

  const show = (entry) => (mode === 'traditional' ? entry.traditional : entry.simplified);
  const open = (hanzi) => {
    sounds.playTap();
    setTrail((prev) => [...prev, hanzi]);
  };
  const current = trail[trail.length - 1];

  if (current) {
    const entries = entriesOf(list, current, hidden);
    const inLessons = lessonsOf.get(current) || [];
    const chars = Array.from(current);
    const title = entries[0] ? show(entries[0]) : current;
    return (
      <section className="dictionary-lookup" aria-label={`Dictionnaire : ${current}`}>
        <div className="dictionary-lookup-nav">
          <button type="button" className="button secondary ui-pressable" onClick={() => setTrail((prev) => prev.slice(0, -1))}>
            ← Retour
          </button>
          {trail.length > 1 ? (
            <button type="button" className="button secondary ui-pressable" onClick={() => setTrail([])}>Résultats</button>
          ) : null}
        </div>
        <div className="dictionary-lookup-head">
          <button type="button" className="dictionary-lookup-hanzi ui-pressable" onClick={() => speakHanzi(current)} aria-label={`${current}, écouter`}>
            {title}
          </button>
          <div className="dictionary-lookup-readings">
            {entries.map((entry, index) => (
              <div key={`${entry.pinyin}-${index}`} className="dictionary-lookup-reading">
                <span className="dictionary-lookup-pinyin">{pinyinOf(entry.pinyin)}</span>
                <ol>
                  {entry.senses.map((sense) => <li key={sense}>{sense}</li>)}
                </ol>
              </div>
            ))}
            {!entries.length && !inLessons.length ? <p className="empty">Ce mot n’est pas dans le dictionnaire.</p> : null}
          </div>
        </div>
        {inLessons.length ? (
          <div className="dictionary-lookup-lessons">
            <strong>Dans tes leçons</strong>
            {inLessons.map((item) => (
              <p key={item.lesson}>
                {item.lesson}
                {item.french ? ` : ${pinyinOf(item.pinyin)} · ${item.french}` : ''}
              </p>
            ))}
          </div>
        ) : null}
        {chars.length > 1 ? (
          <div className="dictionary-lookup-chips" aria-label="Les caractères du mot">
            {chars.map((char, index) => (
              <button key={`${char}-${index}`} type="button" className="dictionary-lookup-chip ui-pressable" onClick={() => open(char)}>
                <span className="dictionary-lookup-chip-hanzi">{char}</span>
                <span>{entriesOf(list, char, hidden)[0]?.senses[0] || ''}</span>
              </button>
            ))}
          </div>
        ) : (
          <CharacterDetails key={current} hanzi={current} onOpen={open} list={list} known={known} hidden={hidden} />
        )}
        {isBackOffice && entries.length ? (
          <button
            type="button"
            className="button secondary ui-pressable dictionary-lookup-hide"
            onClick={() => {
              if (hideDictionaryWord(current)) setTrail((prev) => prev.slice(0, -1));
            }}
          >
            Cacher « {current} » du dictionnaire
          </button>
        ) : null}
        <p className="dictionary-lookup-source">Source : CFDICT, chine.in (licence CC BY-SA 3.0)</p>
      </section>
    );
  }

  return (
    <section className="dictionary-lookup" aria-label="Chercher dans le dictionnaire">
      <label className="dictionary-lookup-search" htmlFor="dictionary-query">
        <span>Un caractère, du pinyin ou un mot en français</span>
        <input
          id="dictionary-query"
          type="search"
          value={query}
          autoComplete="off"
          lang="zh"
          placeholder="好, hao, bonjour…"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <button
        type="button"
        className={`dictionary-lookup-radical-toggle ui-pressable ${byRadical ? 'active' : ''}`}
        onClick={() => {
          sounds.playTap();
          setByRadical((prev) => !prev);
          setRadical('');
        }}
        aria-pressed={byRadical}
      >
        {byRadical ? '← Chercher par mot' : 'Chercher par radical'}
      </button>
      {byRadical ? (
        radical ? (
          <section className="dictionary-lookup-radical-page" aria-label={`Caractères du radical ${displayRadical(radical)}`}>
            <div className="dictionary-lookup-nav">
              <button type="button" className="button secondary ui-pressable" onClick={() => setRadical('')}>← Les radicaux</button>
            </div>
            <h3>
              <span className="dictionary-lookup-radical-big">{displayRadical(radical)}</span>
              {getRadicalMeaning(radical) ? ` · ${getRadicalMeaning(radical)}` : ''}
            </h3>
            <p className="dictionary-lookup-hint">Rangés par nombre de traits en plus du radical. En vert : les caractères de tes leçons.</p>
            {radicalPage.length ? radicalPage.map((group) => (
              <div key={group.remaining} className="dictionary-lookup-radical-group">
                <span className="dictionary-lookup-radical-count">+{group.remaining}</span>
                <div className="dictionary-lookup-chips">
                  {group.chars.map((char) => (
                    <button key={char} type="button" className={`dictionary-lookup-chip ui-pressable ${known.has(char) ? 'known' : ''}`} onClick={() => open(char)}>
                      <span className="dictionary-lookup-chip-hanzi">{char}</span>
                    </button>
                  ))}
                </div>
              </div>
            )) : <p className="empty">Pas de caractère de ce radical dans le dictionnaire.</p>}
          </section>
        ) : (
          <section className="dictionary-lookup-radicals" aria-label="Les radicaux">
            <p className="dictionary-lookup-hint">Choisis un radical, rangé par nombre de traits.</p>
            {table.map((row) => (
              <div key={row.strokes} className="dictionary-lookup-radical-group">
                <span className="dictionary-lookup-radical-count">{row.strokes}</span>
                <div className="dictionary-lookup-chips">
                  {row.radicals.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="dictionary-lookup-chip dictionary-lookup-radical-chip ui-pressable"
                      onClick={() => {
                        sounds.playTap();
                        setRadical(item);
                      }}
                      title={getRadicalMeaning(item) || ''}
                    >
                      <span className="dictionary-lookup-chip-hanzi">{displayRadical(item)}</span>
                      {/* ⺼ shows as 月: its meaning tells the two apart. */}
                      {displayRadical(item) !== item ? <span className="dictionary-lookup-radical-sense">{getRadicalMeaning(item).split(',')[0]}</span> : null}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )
      ) : null}
      {!byRadical && !query.trim() ? (
        <div className="dictionary-lookup-examples">
          <span>Par exemple :</span>
          {EXAMPLES.map((example) => (
            <button key={example} type="button" className="dictionary-lookup-chip ui-pressable" onClick={() => setQuery(example)}>
              {example}
            </button>
          ))}
        </div>
      ) : null}
      {!byRadical && query.trim() && !results.length ? <p className="empty">Rien trouvé pour « {query.trim()} ».</p> : null}
      <ul className="dictionary-lookup-results" hidden={byRadical}>
        {results.map((entry, index) => (
          <li key={`${entry.simplified}-${entry.pinyin}-${index}`}>
            <button type="button" className="dictionary-lookup-result ui-pressable" onClick={() => open(entry.simplified)}>
              <span className="dictionary-lookup-result-hanzi">{show(entry)}</span>
              <span className="dictionary-lookup-result-text">
                <span className="dictionary-lookup-pinyin">{pinyinOf(entry.pinyin)}</span>
                <span>{entry.senses.slice(0, 3).join(' ; ')}</span>
              </span>
              {known.has(entry.simplified) ? <span className="dictionary-lookup-badge">leçon</span> : null}
            </button>
          </li>
        ))}
      </ul>
      <p className="dictionary-lookup-source">Source : CFDICT, chine.in (licence CC BY-SA 3.0)</p>
    </section>
  );
}
