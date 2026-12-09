import { useEffect, useState } from 'react';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { levelTexts } from '../lib/lessonLevels.js';
import { buildTilesSession } from '../lib/sentenceTiles.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import { getAllWords } from '../utils/database/vocabularyDB.js';
import TileBuilder from './TileBuilder.jsx';
import '../styles/sentence-tiles.css';

const PINYIN_KEY = 'wisemama-sentence-tiles-pinyin';

// Pinyin on the tiles, kept per device (shared by both stages of module 17).
export function usePinyinOnTiles() {
  const [showPinyin, setShowPinyin] = useState(() => {
    try {
      return window.localStorage.getItem(PINYIN_KEY) === 'on';
    } catch {
      return false;
    }
  });
  const toggle = () => setShowPinyin((prev) => {
    try {
      window.localStorage.setItem(PINYIN_KEY, prev ? 'off' : 'on');
    } catch {
      // kept for this visit only
    }
    return !prev;
  });
  return [showPinyin, toggle];
}

// All the known words, to cut sentences into word tiles.
export function knownWords(lesson) {
  return [...getAllWords().map((word) => word.hanzi), ...(lesson?.vocabulary || []).map((word) => word.hanzi)];
}

/**
 * Sentences in tiles (module 17, stage 1, sentenceTiles.js): a sentence of
 * the lesson texts cut into word tiles, shuffled like fridge magnets, to
 * put back in order (TileBuilder). Help: hear the sentence (the device's
 * voice), pinyin on the tiles. One event per sentence in the results
 * journal (correct = right the first time).
 */
export default function SentenceTilesSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [showPinyin, togglePinyin] = usePinyinOnTiles();
  const [score, setScore] = useState({ right: 0, total: 0 });

  const newSession = () => ({
    id: createSessionId(),
    sentences: buildTilesSession({
      texts: levelTexts(lesson),
      words: knownWords(lesson),
      fineWords: (lesson?.vocabulary || []).map((word) => word.hanzi),
    }),
  });

  useEffect(() => {
    setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useExerciseInProgress(Boolean(session) && (index > 0 || score.total > 0) && index < session.sentences.length);

  if (!session) return null;
  if (!session.sentences.length) return <p className="empty">Pas de phrase à construire dans cette leçon.</p>;

  const sentence = session.sentences[index];

  if (!sentence) {
    return (
      <section className="sentence-tiles" aria-label="Résultat">
        <h2 className="sentence-tiles-title">Bravo !</h2>
        <p className="sentence-tiles-score">{score.right}/{score.total}</p>
        <p className="sentence-tiles-label">phrases justes du premier coup</p>
        <button
          type="button"
          className="button ui-pressable"
          onClick={() => {
            sounds.playTap();
            setSession(newSession());
            setIndex(0);
            setDone(false);
            setScore({ right: 0, total: 0 });
          }}
        >
          Recommencer
        </button>
      </section>
    );
  }

  const finish = ({ correct, tries }) => {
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
      mistakes: tries,
    });
  };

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
        <button
          type="button"
          className="button secondary ui-pressable"
          onClick={() => {
            sounds.playTap();
            togglePinyin();
          }}
          aria-pressed={showPinyin}
        >
          {showPinyin ? 'Cacher le pinyin' : 'Montrer le pinyin'}
        </button>
      </div>
      <TileBuilder key={`${session.id}-${index}`} sentence={sentence} showPinyin={showPinyin} onDone={finish} />
      {done ? (
        <button
          type="button"
          className="button ui-pressable"
          onClick={() => {
            sounds.playTap();
            setIndex((prev) => prev + 1);
            setDone(false);
          }}
        >
          {index + 1 >= session.sentences.length ? 'Voir mon score' : 'Phrase suivante ►'}
        </button>
      ) : null}
    </section>
  );
}
