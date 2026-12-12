import { neighbourStep } from '../lib/packChoice.js';

const STEPS = {
  lire: { icon: '📖', label: 'Lire' },
  vocabulaire: { icon: '🔤', label: 'Vocabulaire' },
  fiches: { icon: '🃏', label: 'Fiches' },
  ecriture: { icon: '✏️', label: 'Écriture' },
  evaluation: { icon: '⭐', label: 'Évaluation' },
  relire: { icon: '✅', label: 'Relire' },
};

/**
 * The footer inside a lesson of a pack with a track (Anna's iPad review,
 * 2026-12-12), in place of Leçon / Fiche / Écriture / Évaluation: « 🗂️
 * Leçons » (out of the lesson, to the pack's page), the steps of the text
 * in progress with the cursor on the one on screen, and ← → to go back or
 * on, text after text. Every tap goes through `leave` (« Quitter
 * l'exercice ? »).
 */
export default function TrackBar({ texts = [], cursor, onOpen, onLeave, leave }) {
  const text = texts.find((entry) => entry.level === cursor?.level) || texts[0];
  if (!text) return null;
  const previous = neighbourStep(texts, cursor, -1);
  const next = neighbourStep(texts, cursor, 1);
  const go = (target) => target && leave(() => onOpen(target.level, target.step));
  return (
    <nav className="app-shell-footer app-shell-trackbar" aria-label="Parcours de la leçon">
      <button type="button" className="trackbar-leave ui-pressable" onClick={() => leave(onLeave)}>
        <span aria-hidden="true">🗂️</span> Leçons
      </button>
      <button type="button" className="trackbar-arrow ui-pressable" onClick={() => go(previous)} disabled={!previous} aria-label="Étape précédente">←</button>
      <div className="trackbar-steps">
        {texts.length > 1 ? <span className="trackbar-text">Texte {text.level}</span> : null}
        {Object.keys(STEPS).map((step) => {
          const skipped = !text.steps.includes(step);
          const isHere = cursor?.level === text.level && cursor?.step === step;
          const done = !skipped && text.done?.[step];
          return (
            <button
              key={step}
              type="button"
              className={`trackbar-step ui-pressable${isHere ? ' is-here' : ''}${done ? ' is-done' : ''}${skipped ? ' is-skipped' : ''}`}
              disabled={skipped}
              aria-current={isHere ? 'step' : undefined}
              aria-label={`${STEPS[step].label}${done ? ', fait' : ''}`}
              title={STEPS[step].label}
              onClick={() => !isHere && leave(() => onOpen(text.level, step))}
            >
              <span aria-hidden="true">{STEPS[step].icon}</span>
              <small>{STEPS[step].label}</small>
            </button>
          );
        })}
      </div>
      <button type="button" className="trackbar-arrow ui-pressable" onClick={() => go(next)} disabled={!next} aria-label="Étape suivante">→</button>
    </nav>
  );
}
