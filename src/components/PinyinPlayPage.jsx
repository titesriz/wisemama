import { useEffect, useMemo, useRef, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { FINALS, INITIALS, cardsFor, combine, noteFor, soundCards } from '../lib/pinyinPlay.js';
import { loadDictionary } from '../lib/dictionary.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import '../styles/pinyin-play.css';

/**
 * « Pinyin musical » (Jeux, Anna 2026-12-12): the Hanyu Pinyin chart. A tile
 * plays its note and its sound; an initial + a final make a syllable
 * (y + i = yi) and open its flash card. No « whole syllables » group
 * (Anna, 2026-12-12). Each syllable has a stack of cards: its own, then
 * every character of the dictionary with that sound, commonest first
 * (« tout le dico ouvert », Anna 2026-12-12). Nothing is recorded: it is a game.
 */
export default function PinyinPlayPage() {
  const sounds = useUiSounds();
  const audioRef = useRef(null);
  const [initial, setInitial] = useState(null);
  const [final, setFinal] = useState(null);
  const [card, setCard] = useState(null);
  const [miss, setMiss] = useState(false);
  const [entries, setEntries] = useState(null);

  // The dictionary (3.6 MB, its own chunk): until it is there, the chart's
  // own cards still play.
  useEffect(() => {
    let alive = true;
    loadDictionary().then((list) => { if (alive) setEntries(list); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const bySound = useMemo(() => soundCards(entries || []), [entries]);
  const knownSounds = useMemo(() => new Set(bySound.keys()), [bySound]);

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
    const list = cardsFor(syllable, bySound);
    if (!list.length) return;
    sounds.playSuccess();
    setCard({ syllable, list, index: 0 });
    window.setTimeout(() => speakHanzi(list[0].hanzi), 450);
  };

  const turnCard = (step) => {
    if (!card) return;
    const index = (card.index + step + card.list.length) % card.list.length;
    sounds.playTap();
    setCard({ ...card, index });
    speakHanzi(card.list[index].hanzi);
  };

  const tryCombine = (nextInitial, nextFinal) => {
    if (!nextInitial || !nextFinal) return;
    const syllable = combine(nextInitial.text, nextFinal.text, knownSounds);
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

  const closeCard = () => {
    sounds.playTap();
    setCard(null);
    setInitial(null);
    setFinal(null);
  };

  const result = initial && final ? combine(initial.text, final.text, knownSounds) : null;
  const shown = card ? card.list[card.index] : null;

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

      {card ? (
        <div className="pinyin-play-overlay" role="dialog" aria-modal="true" aria-label={`Fiche de ${card.syllable}`} onClick={closeCard}>
          <div className="pinyin-play-card wm-enter-fade" onClick={(event) => event.stopPropagation()}>
            {initial && final ? (
              <p className="pinyin-play-card-sum">{initial.text} + {final.text} = {card.syllable}</p>
            ) : null}
            <p className="pinyin-play-card-syllable">{card.syllable}</p>
            <button type="button" className="pinyin-play-card-hanzi ui-pressable" lang="zh" onClick={() => speakHanzi(shown.hanzi)} aria-label={`${shown.hanzi}, écouter`}>
              {shown.hanzi}
            </button>
            {shown.pinyin ? <p className="pinyin-play-card-tone">{formatPinyinDisplay(shown.pinyin.replace(/u:/gi, 'ü'))}</p> : null}
            <p className="pinyin-play-card-meaning">{shown.meaning}</p>
            {card.list.length > 1 ? (
              <div className="pinyin-play-card-more">
                <button type="button" className="pinyin-play-card-turn ui-pressable" onClick={() => turnCard(-1)} aria-label="Carte précédente">←</button>
                <span className="pinyin-play-card-count">{card.index + 1} / {card.list.length}</span>
                <button type="button" className="pinyin-play-card-turn ui-pressable" onClick={() => turnCard(1)}>Autre carte →</button>
              </div>
            ) : null}
            <div className="pinyin-play-card-actions">
              <button type="button" className="pinyin-play-card-btn is-listen ui-pressable" onClick={() => speakHanzi(shown.hanzi)}>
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
