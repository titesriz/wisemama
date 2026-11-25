import { useEffect, useMemo, useState } from 'react';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { levelTexts } from '../lib/lessonLevels.js';
import { buildTilesSession, checkTiles } from '../lib/sentenceTiles.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import { getAllWords } from '../utils/database/vocabularyDB.js';
import '../styles/sentence-tiles.css';

const MAX_TRIES = 2;
const PINYIN_KEY = 'wisemama-sentence-tiles-pinyin';

function readPinyin() {
  try {
    return window.localStorage.getItem(PINYIN_KEY) === 'on';
  } catch {
    return false;
  }
}

// The pinyin of a tile, its punctuation left out.
function tilePinyin(text) {
  const chars = String(text).replace(/[，、；：,;:]/gu, '');
  return chars ? pinyinFromText(chars) : '';
}

/**
 * Sentences in tiles (module 17, stage 1, sentenceTiles.js): a sentence of
 * the lesson texts cut into word tiles, shuffled like fridge magnets; the
 * child taps them in order (tap a placed one to send it back), then
 * checks. Wrong tiles light up; after 2 tries the sentence is shown. Help:
 * hear the sentence (the device's voice), pinyin on the tiles. One event
 * per sentence in the results journal (correct = right the first time).
 */
export default function SentenceTilesSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState([]);
  const [tries, setTries] = useState(0);
  const [check, setCheck] = useState(null); // { correct, wrong } of the last check
  const [done, setDone] = useState(false);
  const [showPinyin, setShowPinyin] = useState(readPinyin);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const newSession = () => ({
    id: createSessionId(),
    sentences: buildTilesSession({
      texts: levelTexts(lesson),
      words: [...getAllWords().map((word) => word.hanzi), ...(lesson?.vocabulary || []).map((word) => word.hanzi)],
      fineWords: (lesson?.vocabulary || []).map((word) => word.hanzi),
    }),
  });

  useEffect(() => {
    setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sentence = session?.sentences[index];
  const pinyinOf = useMemo(
    () => Object.fromEntries((sentence?.tiles || []).map((tile) => [tile.id, tilePinyin(tile.text)])),
    [sentence],
  );

  if (!session) return null;
  if (!session.sentences.length) return <p className="empty">Pas de phrase à construire dans cette leçon.</p>;

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setPlaced([]);
    setTries(0);
    setCheck(null);
    setDone(false);
    setScore({ right: 0, total: 0 });
  };

  if (!sentence) {
    return (
      <section className="sentence-tiles" aria-label="Résultat">
        <h2 className="sentence-tiles-title">Bravo !</h2>
        <p className="sentence-tiles-score">{score.right}/{score.total}</p>
        <p className="sentence-tiles-label">phrases justes du premier coup</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const tileOf = (id) => sentence.tiles.find((tile) => tile.id === id);
  const pool = sentence.pool.filter((id) => !placed.includes(id));
  const full = placed.length === sentence.tiles.length;

  const place = (id) => {
    if (done) return;
    sounds.playTap();
    setCheck(null);
    setPlaced((prev) => [...prev, id]);
  };

  const unplace = (id) => {
    if (done) return;
    sounds.playTap();
    setCheck(null);
    setPlaced((prev) => prev.filter((item) => item !== id));
  };

  const finish = (correct, wrongTries) => {
    setDone(true);
    setScore((prev) => ({ right: prev.right + (correct ? 1 : 0), total: prev.total + 1 }));
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: sentence.text,
      hanzi: sentence.text,
      questionType: 'sentence-tiles',
      correct,
      mistakes: wrongTries,
    });
  };

  const verify = () => {
    const result = checkTiles(sentence, placed);
    setCheck(result);
    if (result.correct) {
      sounds.playSuccess();
      finish(tries === 0, tries);
      return;
    }
    sounds.playError();
    const nextTries = tries + 1;
    setTries(nextTries);
    if (nextTries >= MAX_TRIES) {
      // Shown in order, the child reads the right sentence.
      setPlaced(sentence.tiles.map((tile) => tile.id));
      finish(false, nextTries);
    }
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setPlaced([]);
    setTries(0);
    setCheck(null);
    setDone(false);
  };

  const togglePinyin = () => {
    sounds.playTap();
    setShowPinyin((prev) => {
      try {
        window.localStorage.setItem(PINYIN_KEY, prev ? 'off' : 'on');
      } catch {
        // kept for this visit only
      }
      return !prev;
    });
  };

  const tileButton = (id, onClick, state = '') => (
    <button key={id} type="button" className={`sentence-tiles-tile ui-pressable ${state}`} onClick={() => onClick(id)} disabled={done}>
      {showPinyin ? <span className="sentence-tiles-pinyin">{pinyinOf[id]}</span> : null}
      <span className="sentence-tiles-hanzi">{tileOf(id).text}</span>
    </button>
  );

  return (
    <section className="sentence-tiles" aria-label={`Construire des phrases ${lesson?.title || ''}`}>
      <div className="sentence-tiles-progress">
        <span>Phrase {index + 1}/{session.sentences.length}</span>
        <span>{score.right} juste{score.right > 1 ? 's' : ''}</span>
      </div>
      <p className="sentence-tiles-question">Remets les mots dans l’ordre.</p>
      <div className="sentence-tiles-help">
        <button type="button" className="button secondary ui-pressable" onClick={() => speakHanzi(`${sentence.text}${sentence.end}`)}>
          Écouter la phrase
        </button>
        <button type="button" className="button secondary ui-pressable" onClick={togglePinyin} aria-pressed={showPinyin}>
          {showPinyin ? 'Cacher le pinyin' : 'Montrer le pinyin'}
        </button>
      </div>

      <div className={`sentence-tiles-line ${done ? (check?.correct ? 'correct' : 'shown') : ''}`} aria-label="La phrase">
        {placed.map((id, position) => tileButton(id, unplace, check && !check.correct && !done && check.wrong.includes(position) ? 'wrong' : 'placed'))}
        {!full ? <span className="sentence-tiles-slot" aria-hidden="true" /> : null}
        <span className="sentence-tiles-end">{sentence.end}</span>
      </div>

      {!done ? (
        <div className="sentence-tiles-pool" aria-label="Les mots">
          {pool.map((id) => tileButton(id, place))}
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
        <div className="sentence-tiles-feedback">
          <p className={check?.correct ? 'sentence-tiles-ok' : 'sentence-tiles-ko'}>
            {check?.correct ? (tries ? 'Trouvé !' : 'Bravo, du premier coup !') : 'Voici la phrase :'}
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.sentences.length ? 'Voir mon score' : 'Phrase suivante ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
