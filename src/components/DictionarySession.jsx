import { useMemo, useState } from 'react';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { getCharacterStructureData } from '../lib/characterStructure.js';
import { buildDictionarySearch, canLookUp } from '../lib/dictionaryGame.js';
import { getRadicalMeaningIn } from '../utils/database/publishedContent.js';
import { getCharacter } from '../utils/database/characterDB.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/dictionary.css';

const STEPS = ['radical', 'radicalStrokes', 'table', 'remaining', 'page', 'card'];
const SHAKE_MS = 500;

function singleChars(cards = []) {
  return [...new Set(cards.map((card) => String(card?.hanzi || '')).filter((hanzi) => Array.from(hanzi).length === 1))];
}

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/**
 * The dictionary game (module 26, dictionaryGame.js): look a character up
 * like in a paper dictionary's radical index, step by step, until its card.
 * A wrong answer only shakes the button: the child tries again. One journal
 * event per character, right when found without a mistake.
 *   mode 'lesson': the characters of `lesson` one after the other;
 *   mode 'search': the child picks any character met in `lessons`.
 */
export default function DictionarySession({ profile, mode = 'search', lesson = null, lessons = [] }) {
  const sounds = useUiSounds();
  const structureReady = useCharacterStructure('口');
  const structure = structureReady ? getCharacterStructureData() : null;

  const met = useMemo(() => singleChars(lessons.flatMap((item) => item.cards || [])), [lessons]);
  const metSet = useMemo(() => new Set(met), [met]);
  const cardsByHanzi = useMemo(() => {
    const map = new Map();
    lessons.forEach((item) => (item.cards || []).forEach((card) => {
      if (card?.hanzi && !map.has(card.hanzi)) map.set(card.hanzi, card);
    }));
    return map;
  }, [lessons]);

  const [queue, setQueue] = useState(() => (mode === 'lesson' ? shuffle(singleChars(lesson?.cards || [])).slice(0, 10) : []));
  const [queueIndex, setQueueIndex] = useState(0);
  const [target, setTarget] = useState(mode === 'lesson' ? null : '');
  const [step, setStep] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [shaking, setShaking] = useState('');
  const [showTotal, setShowTotal] = useState(false);
  const [sessionId] = useState(createSessionId);
  const [found, setFound] = useState(0);

  const current = mode === 'lesson' ? queue[queueIndex] : target;
  const search = useMemo(
    () => (structure && current ? buildDictionarySearch(current, structure) : null),
    [structure, current],
  );

  if (!structure) return <p className="empty">Chargement du dictionnaire…</p>;

  const startOn = (hanzi) => {
    sounds.playTap();
    setTarget(hanzi);
    setStep(0);
    setMistakes(0);
    setShowTotal(false);
  };

  // --- Choosing a character (search mode) ---
  if (mode === 'search' && !target) {
    return (
      <section className="dictionary" aria-label="Dictionnaire">
        <h2 className="dictionary-title">Le dictionnaire</h2>
        <p className="dictionary-hint">Choisis un caractère, puis cherche-le comme dans un vrai dictionnaire.</p>
        <div className="dictionary-pick-grid">
          {met.filter((hanzi) => canLookUp(structure, hanzi)).map((hanzi) => (
            <button key={hanzi} type="button" className="dictionary-cell ui-pressable" onClick={() => startOn(hanzi)}>
              {hanzi}
            </button>
          ))}
        </div>
      </section>
    );
  }

  // --- End of a lesson run ---
  if (mode === 'lesson' && !current) {
    return (
      <section className="dictionary" aria-label="Résultat">
        <h2 className="dictionary-title">Bravo !</h2>
        <p className="dictionary-score">{found}/{queue.length}</p>
        <p className="dictionary-hint">caractères trouvés sans erreur</p>
      </section>
    );
  }

  if (!search) {
    // Missing data for this character: go on with the next one.
    return (
      <section className="dictionary">
        <p className="empty">{current} n’est pas dans les données du dictionnaire.</p>
        <button
          type="button"
          className="button ui-pressable"
          onClick={() => (mode === 'lesson' ? setQueueIndex((prev) => prev + 1) : setTarget(''))}
        >
          {mode === 'lesson' ? 'Suivant ►' : 'Chercher un autre caractère'}
        </button>
      </section>
    );
  }

  const stepName = STEPS[step];
  const radicalMeaning = getRadicalMeaningIn(search.radical, structure[current]);

  const answer = (value, right, key) => {
    if (value !== right) {
      sounds.playError();
      setMistakes((prev) => prev + 1);
      setShaking(key);
      window.setTimeout(() => setShaking(''), SHAKE_MS);
      return;
    }
    sounds.playSuccess();
    const nextStep = step + 1;
    setStep(nextStep);
    if (STEPS[nextStep] === 'card') {
      speakHanzi(search.hanzi);
      if (mistakes === 0) setFound((prev) => prev + 1);
      logQuizEvent({
        profileId: profile?.id,
        deckId: mode === 'lesson' ? lesson?.id : 'dictionary',
        sessionId,
        charId: search.hanzi,
        hanzi: search.hanzi,
        questionType: 'dictionary-search',
        correct: mistakes === 0,
        mistakes,
      });
    }
  };

  const optionButtons = (options, right, render = (value) => value, extraClass = '') => (
    <div className={`dictionary-options ${extraClass}`}>
      {options.map((value) => (
        <button
          key={value}
          type="button"
          className={`dictionary-option ui-pressable ${shaking === `${stepName}:${value}` ? 'shake' : ''}`}
          onClick={() => answer(value, right, `${stepName}:${value}`)}
        >
          {render(value)}
        </button>
      ))}
    </div>
  );

  const card = cardsByHanzi.get(search.hanzi) || getCharacter(search.hanzi);
  const pinyin = formatPinyinDisplay(card?.pinyin || pinyinFromText(search.hanzi) || '');
  const meaning = card?.french || card?.translation?.fr || '';

  const next = () => {
    sounds.playTap();
    if (mode === 'lesson') {
      setQueueIndex((prev) => prev + 1);
      setStep(0);
      setMistakes(0);
      setShowTotal(false);
    } else {
      setTarget('');
    }
  };

  return (
    <section className="dictionary" aria-label={`Chercher ${search.hanzi}`}>
      <div className="dictionary-progress">
        <span>{mode === 'lesson' ? `Caractère ${queueIndex + 1}/${queue.length}` : 'Recherche'}</span>
        <span>Étape {Math.min(step + 1, 5)}/5</span>
      </div>
      {stepName === 'card' ? null : (
        <>
          <p className="dictionary-hint">Cherche dans le dictionnaire :</p>
          <div className="dictionary-target">{search.hanzi}</div>
        </>
      )}

      {stepName === 'radical' ? (
        <div className="dictionary-step">
          <p className="dictionary-question">① Quel est son radical ?</p>
          {optionButtons(search.findOptions, search.radical, (value) => value, 'dictionary-options-hanzi')}
        </div>
      ) : null}

      {stepName === 'radicalStrokes' ? (
        <div className="dictionary-step">
          <p className="dictionary-question">② Combien de traits a le radical {search.radical} ?</p>
          {optionButtons(search.radicalStrokeOptions, search.radicalStrokes)}
        </div>
      ) : null}

      {stepName === 'table' ? (
        <div className="dictionary-step">
          <p className="dictionary-question">
            ③ Dans la table des radicaux, page « {search.radicalStrokes} trait{search.radicalStrokes > 1 ? 's' : ''} » :
            touche {search.radical}.
          </p>
          {optionButtons(search.tableRow, search.radical, (value) => value, 'dictionary-grid')}
        </div>
      ) : null}

      {stepName === 'remaining' ? (
        <div className="dictionary-step">
          <p className="dictionary-question">
            ④ Combien de traits a {search.hanzi} sans son radical {search.radical} ?
          </p>
          {optionButtons(search.remainingOptions, search.remaining)}
          {showTotal ? (
            <p className="dictionary-hint">
              {search.hanzi} a {search.totalStrokes} traits en tout, {search.radical} en a {search.radicalStrokes}.
            </p>
          ) : (
            <button type="button" className="dictionary-help ui-pressable" onClick={() => setShowTotal(true)}>
              💡 Indice
            </button>
          )}
        </div>
      ) : null}

      {stepName === 'page' ? (
        <div className="dictionary-step">
          <p className="dictionary-question">
            ⑤ Page de {search.radical}, « {search.remaining} trait{search.remaining > 1 ? 's' : ''} » : trouve {search.hanzi}.
          </p>
          {optionButtons(
            search.page,
            search.hanzi,
            (value) => (
              <>
                {value}
                {metSet.has(value) ? <span className="dictionary-met" aria-label="déjà vu" /> : null}
              </>
            ),
            'dictionary-grid',
          )}
          <p className="dictionary-hint">Le point vert : un caractère que tu as déjà vu.</p>
        </div>
      ) : null}

      {stepName === 'card' ? (
        <div className="dictionary-card">
          <button
            type="button"
            className="dictionary-card-hanzi ui-pressable"
            onClick={() => speakHanzi(search.hanzi)}
            aria-label={`${search.hanzi}, écouter`}
          >
            {search.hanzi}
          </button>
          <p className="dictionary-card-pinyin">{pinyin}</p>
          {meaning ? <p className="dictionary-card-meaning">{meaning}</p> : null}
          <dl className="dictionary-card-facts">
            <div><dt>Radical</dt><dd>{search.radical}{radicalMeaning ? ` · ${radicalMeaning}` : ''}</dd></div>
            <div><dt>Traits</dt><dd>{search.totalStrokes} ({search.radicalStrokes} + {search.remaining})</dd></div>
            <div><dt>Dans le dictionnaire</dt><dd>page de {search.radical}, {search.remaining} trait{search.remaining > 1 ? 's' : ''}</dd></div>
          </dl>
          <p className={mistakes ? 'dictionary-hint' : 'dictionary-ok'}>
            {mistakes ? `Trouvé, avec ${mistakes} erreur${mistakes > 1 ? 's' : ''} en route.` : 'Trouvé sans erreur !'}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {mode === 'lesson' ? (queueIndex + 1 >= queue.length ? 'Voir mon score' : 'Suivant ►') : 'Chercher un autre caractère'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
