import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import StrokeFigure from './StrokeFigure.jsx';
import { useCharData } from '../hooks/useCharData.js';

const isHan = (char) => /[㐀-鿿豈-﫿]/u.test(char);

/**
 * The character(s) of a fiche drawn from their strokes, in place of the
 * text, for the fiche's tools (Anna, 2026-12-13):
 *   mode 'radical'  the radical's strokes lit, the rest drawn
 *   mode 'traits'   the strokes drawn one after the other, character
 *                   after character
 *   mode 'static'   the character drawn whole: the fiche itself, so it has
 *                   the very shape of the animation (Anna, 2026-12-13);
 *                   nothing while the strokes load (no flash of the
 *                   font), the text only for a character without strokes
 * Fills its box (the .module-hanzi-large area): one square per character,
 * with the same margin in the three modes, so a character keeps its size
 * from one to the other (Anna, 2026-12-13).
 */
const MARGIN = 0.06;
// slots: room for at least that many characters, so the characters of
// several boxes keep one size (the Évaluation's answers, Anna 2026-12-13).
export default function CardStrokes({ hanzi = '', mode = 'radical', slots = 1 }) {
  const chars = Array.from(hanzi).filter(isHan);
  const { data, failed } = useCharData(chars);
  const boxRef = useRef(null);
  const [side, setSide] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const measure = () => {
      const { width, height } = box.getBoundingClientRect();
      setSide(Math.floor(Math.min(height, width / Math.max(1, slots, chars.length))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [chars.length, slots]);

  const ready = chars.length > 0 && chars.every((char) => data[char]);
  const padding = Math.round(side * MARGIN);
  if (mode === 'static') {
    const withoutStrokes = !chars.length || failed.length > 0;
    return (
      <span ref={boxRef} className="card-strokes card-strokes-static" role="img" aria-label={hanzi}>
        {side > 0 && ready
          ? chars.map((char, index) => <StrokeFigure key={`${char}-${index}`} data={data[char]} size={side} padding={padding} />)
          : withoutStrokes ? <span className="card-strokes-text" aria-hidden="true">{hanzi}</span> : null}
      </span>
    );
  }
  return (
    <div ref={boxRef} className="card-strokes" aria-label={mode === 'radical' ? `${hanzi}, radical en couleur` : `${hanzi}, ordre des traits`}>
      {side > 0 && mode === 'radical'
        ? chars.map((char, index) => {
          const radical = new Set(data[char]?.radStrokes || []);
          return <StrokeFigure key={`${char}-${index}`} data={data[char]} size={side} padding={padding} styleOf={(stroke) => (radical.has(stroke) ? 'hl' : 'on')} />;
        })
        : null}
      {side > 0 && mode === 'traits' ? <StrokeAnimation chars={chars} side={side} padding={padding} ready={chars.every((char) => data[char])} /> : null}
    </div>
  );
}

// The characters animated in turn, then shown whole; starts again on a tap.
function StrokeAnimation({ chars, side, padding, ready }) {
  const refs = useRef([]);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!ready) return undefined;
    let cancelled = false;
    const writers = chars.map((char, index) => {
      const target = refs.current[index];
      if (!target) return null;
      target.innerHTML = '';
      return HanziWriter.create(target, char, {
        width: side,
        height: side,
        padding,
        showCharacter: false,
        showOutline: true,
        strokeColor: '#1f2a5a',
        outlineColor: '#dfe3ee',
        strokeAnimationSpeed: 1.2,
        delayBetweenStrokes: 250,
      });
    });
    (async () => {
      for (const writer of writers) {
        if (cancelled || !writer) return;
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => writer.animateCharacter({ onComplete: resolve }));
      }
    })();
    return () => {
      cancelled = true;
      writers.forEach((writer) => writer?.pauseAnimation?.());
    };
  }, [chars.join(''), side, padding, ready, run]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button type="button" className="card-strokes-replay" onClick={() => setRun((value) => value + 1)} aria-label="Revoir l'animation">
      {chars.map((char, index) => (
        <span key={`${char}-${index}`} ref={(node) => { refs.current[index] = node; }} style={{ width: side, height: side }} />
      ))}
    </button>
  );
}
