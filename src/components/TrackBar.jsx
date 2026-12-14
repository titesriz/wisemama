import { Fragment, useEffect, useRef } from 'react';

const STEPS = {
  lire: { icon: '📖', label: 'Lire' },
  fiches: { icon: '🃏', label: 'Flashcards' },
  reconnaitre: { icon: '🔍', label: 'Reconnaître' },
  ecriture: { icon: '✏️', label: 'Écriture' },
  evaluation: { icon: '⭐', label: 'Évaluation' },
  dictee: { icon: '🎧', label: 'Dictée' },
  relire: { icon: '✅', label: 'Relire' },
};

/**
 * The footer inside a lesson of a pack with a track (Anna's iPad review,
 * 2026-12-12), in place of Leçon / Fiche / Écriture / Évaluation: « 🗂️
 * Leçons » (out of the lesson, to the pack's page), then a band with the
 * steps of every text (« Texte 1 », « Texte 2 »...), scrolled with a finger
 * and centred on the step on screen; only a tap opens a step (no arrows,
 * Anna 2026-12-13). Every tap goes through `leave` (« Quitter
 * l'exercice ? »).
 */
export default function TrackBar({ texts = [], cursor, onOpen, onLeave, leave }) {
  const bandRef = useRef(null);
  const hereRef = useRef(null);
  useEffect(() => {
    const band = bandRef.current;
    const here = hereRef.current;
    if (!band || !here) return;
    const bandBox = band.getBoundingClientRect();
    const hereBox = here.getBoundingClientRect();
    band.scrollLeft += hereBox.left + hereBox.width / 2 - (bandBox.left + bandBox.width / 2);
  }, [cursor?.level, cursor?.step]);
  if (!texts.length) return null;
  return (
    <nav className="app-shell-footer app-shell-trackbar" aria-label="Parcours de la leçon">
      <button type="button" className="trackbar-leave ui-pressable" onClick={() => leave(onLeave)}>
        <span aria-hidden="true">🗂️</span> Leçons
      </button>
      <div className="trackbar-band" ref={bandRef}>
        {texts.map((text) => (
          <Fragment key={text.level}>
            {texts.length > 1 ? <span className="trackbar-text">Texte {text.level}</span> : null}
            {Object.keys(STEPS).filter((step) => text.steps.includes(step)).map((step) => {
              const isHere = cursor?.level === text.level && cursor?.step === step;
              const done = text.done?.[step];
              return (
                <button
                  key={step}
                  ref={isHere ? hereRef : null}
                  type="button"
                  className={`trackbar-step ui-pressable${isHere ? ' is-here' : ''}${done ? ' is-done' : ''}`}
                  aria-current={isHere ? 'step' : undefined}
                  aria-label={`Texte ${text.level}, ${STEPS[step].label}${done ? ', fait' : ''}`}
                  onClick={() => !isHere && leave(() => onOpen(text.level, step))}
                >
                  <span aria-hidden="true">{STEPS[step].icon}</span>
                  <small>{STEPS[step].label}</small>
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
    </nav>
  );
}
