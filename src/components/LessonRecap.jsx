import { useEffect } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import '../styles/lesson-recap.css';

// Paillettes: fixed positions and delays, so every render is the same.
const SPARKLES = Array.from({ length: 36 }, (_, index) => ({
  left: (index * 37) % 100,
  delay: ((index * 53) % 100) / 40,
  duration: 2.4 + ((index * 29) % 10) / 6,
  color: ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff'][index % 5],
  size: 6 + (index % 4) * 2,
  round: index % 3 === 0,
}));

/**
 * The end of a track lesson (Anna's iPad test, 2026-12-12): what the child
 * did, with paillettes. recap: lessonRecap() of trackProgress.js.
 */
export default function LessonRecap({ title, recap, nextLessonTitle, onNextLesson, onLessons }) {
  const sounds = useUiSounds();
  useEffect(() => {
    sounds.playSuccess?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tap = (action) => () => {
    sounds.playTap();
    action?.();
  };
  const lines = [
    { icon: '🧠', value: `${recap.learned}/${recap.items}`, label: 'mots appris' },
    { icon: '✏️', value: `${recap.written}/${recap.chars}`, label: 'caractères écrits' },
    ...(recap.scoreOf ? [{ icon: '⭐', value: `${recap.score}/${recap.scoreOf}`, label: 'aux évaluations' }] : []),
  ];
  return (
    <div className="lesson-recap" role="dialog" aria-modal="true" aria-labelledby="lesson-recap-title">
      <div className="lesson-recap-sparkles" aria-hidden="true">
        {SPARKLES.map((sparkle, index) => (
          <span
            key={index}
            className={`lesson-recap-sparkle${sparkle.round ? ' is-round' : ''}`}
            style={{
              left: `${sparkle.left}%`,
              width: sparkle.size,
              height: sparkle.size * (sparkle.round ? 1 : 1.6),
              background: sparkle.color,
              animationDelay: `${sparkle.delay}s`,
              animationDuration: `${sparkle.duration}s`,
            }}
          />
        ))}
      </div>
      <div className="lesson-recap-card">
        <div className="lesson-recap-trophy" aria-hidden="true">🏆</div>
        <h2 id="lesson-recap-title" className="lesson-recap-title">Leçon terminée !</h2>
        {title ? <p className="lesson-recap-lesson">{title}</p> : null}
        <ul className="lesson-recap-stats">
          {lines.map((line) => (
            <li key={line.label} className="lesson-recap-stat">
              <span className="lesson-recap-icon" aria-hidden="true">{line.icon}</span>
              <strong className="lesson-recap-value">{line.value}</strong>
              <span className="lesson-recap-label">{line.label}</span>
            </li>
          ))}
        </ul>
        <div className="lesson-recap-actions">
          {onNextLesson ? (
            <button type="button" className="button lesson-recap-next" onClick={tap(onNextLesson)}>
              Leçon suivante{nextLessonTitle ? ` : ${nextLessonTitle}` : ''} →
            </button>
          ) : null}
          <button type="button" className="button secondary" onClick={tap(onLessons)}>
            🗂️ Leçons
          </button>
        </div>
      </div>
    </div>
  );
}
