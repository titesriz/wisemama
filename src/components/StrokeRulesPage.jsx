import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { getStrokesContent } from '../utils/database/publishedContent.js';
import '../styles/strokes.css';

const SIZE = 120;

/**
 * The stroke order rules (module 10): each rule with its example
 * character, drawn stroke by stroke when tapped. Content from
 * strokes-content.json (drafts checked by Anna in the back office).
 */
export default function StrokeRulesPage() {
  const sounds = useUiSounds();
  const { rules } = getStrokesContent();
  const [playing, setPlaying] = useState('');
  const refs = useRef({});

  useEffect(() => {
    const element = refs.current[playing];
    const rule = rules.find((item) => item.id === playing);
    if (!element || !rule) return undefined;
    element.innerHTML = '';
    const writer = HanziWriter.create(element, rule.example, {
      width: SIZE,
      height: SIZE,
      padding: 8,
      showCharacter: false,
      showOutline: true,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 400,
    });
    writer.animateCharacter();
    return () => {
      element.innerHTML = '';
    };
  }, [playing, rules]);

  return (
    <section className="strokes-page" aria-label="Les règles de l’ordre des traits">
      <h2 className="strokes-page-title">L’ordre des traits</h2>
      <p className="strokes-page-text">Touche un exemple pour le voir s’écrire trait par trait.</p>
      <ol className="strokes-rules">
        {rules.map((rule) => (
          <li key={rule.id} className="strokes-rule">
            <button
              type="button"
              className="strokes-rule-example ui-pressable"
              onClick={() => {
                sounds.playTap();
                setPlaying(rule.id);
              }}
              aria-label={`Voir ${rule.example} s’écrire`}
            >
              {playing === rule.id ? (
                <span key="anim" className="strokes-rule-anim" ref={(el) => { refs.current[rule.id] = el; }} />
              ) : (
                <span key="char" className="strokes-rule-char">{rule.example}</span>
              )}
            </button>
            <span className="strokes-rule-text">{rule.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
