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
 * to send it back, then "Vérifier". Wrong tiles light up; after 2 tries the
 * sentence is shown. onDone({ correct, tries }) once, correct = right the
 * first time. Give it a key per sentence so it starts over.
 */
export default function TileBuilder({ sentence, showPinyin = false, onDone, label = 'La phrase' }) {
  const sounds = useUiSounds();
  const [placed, setPlaced] = useState([]);
  const [tries, setTries] = useState(0);
  const [check, setCheck] = useState(null); // { correct, wrong } of the last check
  const [done, setDone] = useState(false);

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
      // Shown in order, the child reads the right sentence.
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
          {check.wrong.length > 1 ? 'Les mots en rouge ne sont pas à leur place' : 'Le mot en rouge n’est pas à sa place'} : touche-les pour les reprendre.
        </p>
      ) : null}
      {done ? (
        <p className={check?.correct ? 'sentence-tiles-ok' : 'sentence-tiles-ko'}>
          {check?.correct ? (tries ? 'Trouvé !' : 'Bravo, du premier coup !') : 'Voici la phrase :'}
        </p>
      ) : null}
    </>
  );
}
