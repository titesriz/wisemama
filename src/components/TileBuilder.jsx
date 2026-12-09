import { useMemo, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { checkTiles } from '../lib/sentenceTiles.js';
import { contextReadings } from '../lib/contextPinyin.js';

const MAX_TRIES = 2;

// The pinyin of each tile, read in the whole sentence (了 in 养了 is « le »,
// not « liǎo » as it would be alone), punctuation left out.
function tilesPinyin(tiles) {
  const readings = contextReadings(tiles.map((tile) => tile.text).join(''));
  let at = 0;
  return Object.fromEntries(tiles.map((tile) => {
    const length = Array.from(String(tile.text)).length;
    const syllables = readings.slice(at, at + length).filter(Boolean);
    at += length;
    return [tile.id, syllables.join(' ')];
  }));
}

/**
 * The tile board of module 17 (sentenceTiles.js): the sentence line above,
 * the shuffled tiles below; tap a tile to place it next, tap a placed one
 * to send it back, then "Vérifier". Only the lesson's order counts (another
 * order may be right too: the messages say « l'ordre de la leçon », not
 * « faux »). Tiles not in the lesson's place light up; after 2 tries the
 * child's sentence (misplaced tiles in red) and the lesson's (green) show
 * one above the other, to compare (Anna's test with Eli, 2026-12-09).
 * The pinyin shows on the sentence being built, never on the loose tiles:
 * reading them there would be too easy (same test).
 * onDone({ correct, tries }) once, correct = right the
 * first time. Give it a key per sentence so it starts over.
 */
export default function TileBuilder({ sentence, showPinyin = false, onDone, label = 'La phrase' }) {
  const sounds = useUiSounds();
  const [placed, setPlaced] = useState([]);
  const [tries, setTries] = useState(0);
  const [check, setCheck] = useState(null); // { correct, wrong } of the last check
  const [done, setDone] = useState(false);
  // The child's last sentence when it was not the lesson's: shown above the
  // lesson's, since another order can be right too (the app only knows the
  // lesson's order; a parent can tell). { ids, wrong } (positions in red).
  const [attempt, setAttempt] = useState(null);

  const pinyinOf = useMemo(() => tilesPinyin(sentence.tiles), [sentence]);
  const tileOf = (id) => sentence.tiles.find((tile) => tile.id === id);
  const pool = sentence.pool.filter((id) => !placed.includes(id));
  const full = placed.length === sentence.tiles.length;

  const move = (id, into) => {
    if (done) return;
    sounds.playTap();
    setCheck(null);
    setPlaced((prev) => (into ? [...prev, id] : prev.filter((item) => item !== id)));
  };

  const verify = () => {
    const result = checkTiles(sentence, placed);
    setCheck(result);
    if (result.correct) {
      sounds.playSuccess();
      setDone(true);
      onDone?.({ correct: tries === 0, tries });
      return;
    }
    sounds.playError();
    const nextTries = tries + 1;
    setTries(nextTries);
    if (nextTries >= MAX_TRIES) {
      // The lesson's sentence in order, the child's own kept above it.
      setAttempt({ ids: placed, wrong: result.wrong });
      setPlaced(sentence.tiles.map((tile) => tile.id));
      setDone(true);
      onDone?.({ correct: false, tries: nextTries });
    }
  };

  // withPinyin: tiles on the sentence line show their pinyin (when asked),
  // the loose tiles never do.
  const tileButton = (id, into, state = '', withPinyin = false) => (
    <button key={id} type="button" className={`sentence-tiles-tile ui-pressable ${state}`} onClick={() => move(id, into)} disabled={done}>
      {showPinyin && withPinyin ? <span className="sentence-tiles-pinyin">{pinyinOf[id]}</span> : null}
      <span className="sentence-tiles-hanzi">{tileOf(id).text}</span>
    </button>
  );

  // A row of the comparison: tiles that cannot be tapped.
  const compareRow = (ids, title, tone, wrong = []) => (
    <div className={`sentence-tiles-compare-row ${tone}`}>
      <p className="sentence-tiles-compare-title">{title}</p>
      <div className="sentence-tiles-compare-tiles">
        {ids.map((id, position) => (
          <span key={id} className={`sentence-tiles-tile ${tone === 'mine' && wrong.includes(position) ? 'wrong' : 'placed'}`}>
            {showPinyin ? <span className="sentence-tiles-pinyin">{pinyinOf[id]}</span> : null}
            <span className="sentence-tiles-hanzi">{tileOf(id)?.text}</span>
          </span>
        ))}
        <span className="sentence-tiles-end">{sentence.end}</span>
      </div>
    </div>
  );
  const mine = label === 'Ta réponse' ? 'Ta réponse' : 'Ta phrase';
  const lessons = label === 'Ta réponse' ? 'La réponse de la leçon' : 'La phrase de la leçon';

  if (done && !check?.correct && attempt) {
    return (
      <>
        <div className="sentence-tiles-compare" aria-label="Correction">
          {compareRow(attempt.ids, mine, 'mine', attempt.wrong)}
          {compareRow(sentence.tiles.map((tile) => tile.id), lessons, 'lesson')}
        </div>
        <p className="sentence-tiles-ko">
          Compare les deux : si ta phrase veut dire la même chose, montre-la à un parent.
        </p>
      </>
    );
  }

  return (
    <>
      <div className={`sentence-tiles-line ${done ? (check?.correct ? 'correct' : 'shown') : ''}`} aria-label={label}>
        {placed.map((id, position) => tileButton(id, false, check && !check.correct && !done && check.wrong.includes(position) ? 'wrong' : 'placed', true))}
        {!full ? <span className="sentence-tiles-slot" aria-hidden="true" /> : null}
        <span className="sentence-tiles-end">{sentence.end}</span>
      </div>
      {!done ? (
        <div className="sentence-tiles-pool" aria-label="Les mots">
          {pool.map((id) => tileButton(id, true))}
        </div>
      ) : null}
      {!done && full ? (
        <button type="button" className="button ui-pressable" onClick={verify}>Vérifier</button>
      ) : null}
      {!done && check && !check.correct ? (
        <p className="sentence-tiles-ko">
          Ce n’est pas l’ordre de la leçon :{' '}
          {check.wrong.length > 1 ? 'les mots en rouge ne sont pas à la même place' : 'le mot en rouge n’est pas à la même place'}.
          Touche-les pour les reprendre.
        </p>
      ) : null}
      {done ? (
        <p className={check?.correct ? 'sentence-tiles-ok' : 'sentence-tiles-ko'}>
          {check?.correct
            ? (tries ? 'Trouvé !' : 'Bravo, du premier coup !')
            : 'Voici l’ordre de la leçon. Compare avec ta phrase : si elle veut dire la même chose, montre-la à un parent.'}
        </p>
      ) : null}
    </>
  );
}
