import { useMemo, useState } from 'react';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { checkTiles } from '../lib/sentenceTiles.js';

const MAX_TRIES = 2;

// The pinyin of a tile, its punctuation left out.
function tilePinyin(text) {
  const chars = String(text).replace(/[，、；：,;:。！？!?]/gu, '');
  return chars ? pinyinFromText(chars) : '';
}

/**
 * The tile board of module 17 (sentenceTiles.js): the sentence line above,
 * the shuffled tiles below; tap a tile to place it next, tap a placed one
 * to send it back, then "Vérifier". Only the lesson's order counts (another
 * order may be right too: the messages say « l'ordre de la leçon », not
 * « faux »). Tiles not in the lesson's place light up; after 2 tries the
 * lesson's sentence is shown under the child's own, to compare.
 * onDone({ correct, tries }) once, correct = right the
 * first time. Give it a key per sentence so it starts over.
 */
export default function TileBuilder({ sentence, showPinyin = false, onDone, label = 'La phrase' }) {
  const sounds = useUiSounds();
  const [placed, setPlaced] = useState([]);
  const [tries, setTries] = useState(0);
  const [check, setCheck] = useState(null); // { correct, wrong } of the last check
  const [done, setDone] = useState(false);
  // The child's last sentence when it was not the lesson's: still shown next
  // to the lesson's, since another order can be right too (the app only
  // knows the lesson's order; a parent can tell).
  const [attempt, setAttempt] = useState('');

  const pinyinOf = useMemo(
    () => Object.fromEntries(sentence.tiles.map((tile) => [tile.id, tilePinyin(tile.text)])),
    [sentence],
  );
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
      setAttempt(placed.map((id) => tileOf(id)?.text || '').join(''));
      setPlaced(sentence.tiles.map((tile) => tile.id));
      setDone(true);
      onDone?.({ correct: false, tries: nextTries });
    }
  };

  const tileButton = (id, into, state = '') => (
    <button key={id} type="button" className={`sentence-tiles-tile ui-pressable ${state}`} onClick={() => move(id, into)} disabled={done}>
      {showPinyin ? <span className="sentence-tiles-pinyin">{pinyinOf[id]}</span> : null}
      <span className="sentence-tiles-hanzi">{tileOf(id).text}</span>
    </button>
  );

  return (
    <>
      {done && !check?.correct && attempt ? (
        <p className="sentence-tiles-attempt">
          <span>{label === 'Ta réponse' ? 'Ta réponse' : 'Ta phrase'} :</span>{' '}
          <span className="sentence-tiles-attempt-text">{attempt}{sentence.end}</span>
        </p>
      ) : null}
      <div className={`sentence-tiles-line ${done ? (check?.correct ? 'correct' : 'shown') : ''}`} aria-label={label}>
        {placed.map((id, position) => tileButton(id, false, check && !check.correct && !done && check.wrong.includes(position) ? 'wrong' : 'placed'))}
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
