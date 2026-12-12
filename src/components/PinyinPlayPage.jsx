import { useRef, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { CARDS, FINALS, INITIALS, WHOLE_SYLLABLES, combine, noteFor } from '../lib/pinyinPlay.js';
import '../styles/pinyin-play.css';

/**
 * « Pinyin musical » (Jeux, Anna 2026-12-12): the Hanyu Pinyin chart. A tile
 * plays its note and its sound; an initial + a final make a syllable
 * (y + i = yi) and open its flash card; a whole syllable opens its card
 * at once. Nothing is recorded: it is a game.
 */
export default function PinyinPlayPage() {
  const sounds = useUiSounds();
  const audioRef = useRef(null);
  const [initial, setInitial] = useState(null);
  const [final, setFinal] = useState(null);
  const [card, setCard] = useState(null);
  const [miss, setMiss] = useState(false);

  // A short xylophone-like note (Web Audio), silent where unavailable.
  const playNote = (frequency) => {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!audioRef.current) audioRef.current = new Context();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.6);
    } catch {
      // a game: no sound is fine
    }
  };

  const openCard = (syllable) => {
    const found = CARDS[syllable];
    if (!found) return;
    sounds.playSuccess();
    setCard(found);
    window.setTimeout(() => speakHanzi(found.hanzi), 450);
  };

  const tryCombine = (nextInitial, nextFinal) => {
    if (!nextInitial || !nextFinal) return;
    const syllable = combine(nextInitial.text, nextFinal.text);
    if (syllable) {
      openCard(syllable);
      return;
    }
    sounds.playError();
    setMiss(true);
    window.setTimeout(() => setMiss(false), 900);
  };

  const pickInitial = (tile, index) => {
    playNote(noteFor(index));
    speakHanzi(tile.voice);
    setInitial(tile);
    tryCombine(tile, final);
  };

  const pickFinal = (tile, index) => {
    playNote(noteFor(index));
    speakHanzi(tile.voice);
    setFinal(tile);
    tryCombine(initial, tile);
  };

  const pickWhole = (syllable, index) => {
    playNote(noteFor(index));
    openCard(syllable);
  };

  const closeCard = () => {
    sounds.playTap();
    setCard(null);
    setInitial(null);
    setFinal(null);
  };

  const result = initial && final ? combine(initial.text, final.text) : null;

  return (
    <section className="pinyin-play">
      <header className="pinyin-play-head">
        <h1>Pinyin musical</h1>
        <p>Touche une initiale puis une finale : écoute-les se combiner.</p>
      </header>

      <div className={`pinyin-play-equation${miss ? ' is-miss' : ''}`} aria-live="polite">
        <span className={`pinyin-play-slot is-initial${initial ? '' : ' is-empty'}`}>{initial?.text || '?'}</span>
        <span className="pinyin-play-op">+</span>
        <span className={`pinyin-play-slot is-final${final ? '' : ' is-empty'}`}>{final?.text || '?'}</span>
        <span className="pinyin-play-op">=</span>
        <span className={`pinyin-play-slot is-result${result ? '' : ' is-empty'}`}>{miss ? '✗' : result || '?'}</span>
      </div>
      {miss ? <p className="pinyin-play-miss">Ces deux-là ne vont pas ensemble. Essaie une autre !</p> : null}

      <div className="pinyin-play-group is-initials">
        <h2>Initiales</h2>
        <div className="pinyin-play-tiles">
          {INITIALS.map((tile, index) => (
            <button
              key={tile.text}
              type="button"
              className={`pinyin-play-tile ui-pressable${initial?.text === tile.text ? ' is-picked' : ''}`}
              onClick={() => pickInitial(tile, index)}
            >
              {tile.text}
            </button>
          ))}
        </div>
      </div>

      <div className="pinyin-play-group is-finals">
        <h2>Finales</h2>
        <div className="pinyin-play-tiles">
          {FINALS.map((tile, index) => (
            <button
              key={tile.text}
              type="button"
              className={`pinyin-play-tile ui-pressable${final?.text === tile.text ? ' is-picked' : ''}`}
              onClick={() => pickFinal(tile, index)}
            >
              {tile.text}
            </button>
          ))}
        </div>
      </div>

      <div className="pinyin-play-group is-whole">
        <h2>Syllabes entières</h2>
        <div className="pinyin-play-tiles">
          {WHOLE_SYLLABLES.map((syllable, index) => (
            <button key={syllable} type="button" className="pinyin-play-tile ui-pressable" onClick={() => pickWhole(syllable, index)}>
              {syllable}
            </button>
          ))}
        </div>
      </div>

      {card ? (
        <div className="pinyin-play-overlay" role="dialog" aria-modal="true" aria-label={`Fiche de ${card.syllable}`} onClick={closeCard}>
          <div className="pinyin-play-card wm-enter-fade" onClick={(event) => event.stopPropagation()}>
            {initial && final ? (
              <p className="pinyin-play-card-sum">{initial.text} + {final.text} = {card.syllable}</p>
            ) : null}
            <p className="pinyin-play-card-syllable">{card.syllable}</p>
            <button type="button" className="pinyin-play-card-hanzi ui-pressable" lang="zh" onClick={() => speakHanzi(card.hanzi)} aria-label={`${card.hanzi}, écouter`}>
              {card.hanzi}
            </button>
            <p className="pinyin-play-card-meaning">{card.meaning}</p>
            <div className="pinyin-play-card-actions">
              <button type="button" className="pinyin-play-card-btn is-listen ui-pressable" onClick={() => speakHanzi(card.hanzi)}>
                🔊 Écouter
              </button>
              <button type="button" className="pinyin-play-card-btn ui-pressable" onClick={closeCard}>
                Encore ! 🎵
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
