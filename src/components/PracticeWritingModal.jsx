import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { primeSound, speakHanzi } from '../lib/ttsFallback.js';
import '../styles/practice-modal.css';
import { useTianzigeGrid } from '../hooks/useTianzigeGrid.js';
import TianzigeToggle from './TianzigeToggle.jsx';

const SIZE = 260;
// After the success chime, so the two do not overlap.
const SAY_DELAY_MS = 450;

/**
 * A quick practice from a card (the pencil of the fiche): the word's
 * characters traced one after the other over their outline (hanzi-writer
 * quiz, hint after 2 misses). Closes on "Revenir à la fiche", Escape or a
 * tap outside, back to the card. Practice only: nothing is logged.
 * A traced character is said aloud (to tie the sound to the gesture); after
 * the last character of a longer word, the whole word too. The word is the
 * card's recording when it has one (audioSrc), else the device's voice; the
 * first touch unlocks sound on the iPad (primeSound).
 */
export default function PracticeWritingModal({ hanzi, audioSrc = '', onClose }) {
  const [gridVisible, toggleGrid] = useTianzigeGrid();
  const sounds = useUiSounds();
  const chars = Array.from(hanzi || '').filter((char) => /\p{Script=Han}/u.test(char));
  const [index, setIndex] = useState(0);
  // « Recommencer » draws the same character again.
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const targetRef = useRef(null);
  const audioRef = useRef(null);
  const char = chars[index];

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const element = targetRef.current;
    if (!element || !char) return undefined;
    element.innerHTML = '';
    setDone(false);
    setFailed(false);
    let alive = true;
    let sayTimer = 0;
    const writer = HanziWriter.create(element, char, {
      width: SIZE,
      height: SIZE,
      padding: 14,
      showCharacter: false,
      showOutline: true,
      showHintAfterMisses: 2,
      highlightOnComplete: true,
      onLoadCharDataError: () => {
        if (alive) setFailed(true);
      },
    });
    writer.quiz({
      onComplete: () => {
        if (!alive) return;
        sounds.playSuccess();
        setDone(true);
        const wholeWord = chars.length > 1 && index + 1 >= chars.length;
        // The word's recording (or voice): the character alone for a
        // one-character word, after the last character of a longer one.
        const sayWord = () => {
          const audio = audioRef.current;
          if (audio) {
            audio.currentTime = 0;
            audio.play().catch(() => speakHanzi(chars.join('')));
            return;
          }
          speakHanzi(chars.join(''));
        };
        sayTimer = window.setTimeout(() => {
          if (!alive) return;
          if (chars.length === 1) {
            sayWord();
            return;
          }
          speakHanzi(char);
          if (wholeWord) sayTimer = window.setTimeout(() => alive && sayWord(), 900);
        }, SAY_DELAY_MS);
      },
    });
    return () => {
      alive = false;
      window.clearTimeout(sayTimer);
      element.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char, attempt]);

  const last = index + 1 >= chars.length;

  return (
    <div className="practice-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="practice-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`S’exercer à écrire ${hanzi}`}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={() => primeSound(audioRef.current)}
      >
        {audioSrc ? <audio ref={audioRef} src={audioSrc} preload="auto" /> : null}
        <p className="practice-modal-title">
          Écris {char}
          {chars.length > 1 ? <span className="practice-modal-step"> · {index + 1}/{chars.length}</span> : null}
        </p>
        {failed ? (
          <p className="practice-modal-error">Les traits de {char} n’ont pas pu être chargés (connexion ?).</p>
        ) : (
          <div ref={targetRef} className={`practice-modal-writer${gridVisible ? ' tianzige' : ''}`} style={{ width: SIZE, height: SIZE }} />
        )}
        <div className="practice-modal-actions">
          {failed ? null : <TianzigeToggle visible={gridVisible} onToggle={toggleGrid} />}
          {done ? (
            <button
              type="button"
              className="button secondary ui-pressable"
              onClick={() => {
                sounds.playTap();
                setAttempt((prev) => prev + 1);
              }}
            >
              🔄 Recommencer
            </button>
          ) : null}
          {(done || failed) && !last ? (
            <button
              type="button"
              className="button ui-pressable"
              onClick={() => {
                sounds.playTap();
                setIndex((prev) => prev + 1);
              }}
            >
              Caractère suivant ►
            </button>
          ) : null}
          <button type="button" className="button secondary ui-pressable" onClick={onClose}>
            Revenir à la fiche
          </button>
        </div>
      </div>
    </div>
  );
}
