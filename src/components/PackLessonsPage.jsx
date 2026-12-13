import { useEffect, useRef, useState } from 'react';
import { packDisplay } from '../lib/packChoice.js';
import '../styles/pack-pages.css';

/**
 * A pack's lessons (Anna's iPad review, 2026-12-12): « Changer de pack »,
 * then the lessons, the current one selected, marked « Reprendre » and
 * scrolled to the top. Tapping a lesson opens its step in progress (a
 * finished lesson unfolds instead); ▾ unfolds its track (renderTrack:
 * the texts and their steps, each one can be opened) right here.
 */
export default function PackLessonsPage({
  pack,
  allPacks = [],
  lessons = [],
  currentLessonId = '',
  expandedLessonId = '',
  summaryOf,
  renderTrack,
  onOpenLesson,
  onChangePack,
}) {
  const [expanded, setExpanded] = useState(() => (expandedLessonId ? [expandedLessonId] : []));
  const currentRef = useRef(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'start' });
  }, [currentLessonId]);
  const toggle = (id) => setExpanded((prev) => (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]));
  const { emoji } = packDisplay(pack, allPacks);

  return (
    <section className="pack-lessons">
      <header className="pack-lessons-head">
        <span className="pack-lessons-emoji" aria-hidden="true">{emoji}</span>
        <h1>{pack?.name || 'Mes leçons'}</h1>
        <button type="button" className="pack-lessons-change ui-pressable" onClick={onChangePack}>
          🔁 Changer de pack
        </button>
      </header>
      <ol className="pack-lessons-list">
        {lessons.map((lesson) => {
          const isCurrent = lesson.id === currentLessonId;
          const isOpen = expanded.includes(lesson.id);
          const summary = summaryOf ? summaryOf(lesson) : null;
          const canUnfold = Boolean(renderTrack && summary);
          return (
            <li
              key={lesson.id}
              ref={isCurrent ? currentRef : null}
              className={`pack-lesson${isCurrent ? ' is-current' : ''}${summary?.complete ? ' is-done' : ''}`}
            >
              <div className="pack-lesson-row">
                <button
                  type="button"
                  className="pack-lesson-open ui-pressable"
                  onClick={() => (summary?.complete && canUnfold ? toggle(lesson.id) : onOpenLesson?.(lesson.id))}
                >
                  {isCurrent ? <span className="pack-lesson-resume">▶ Reprendre</span> : null}
                  {/* No « 101. » before it: the order is internal (the Eli pack's lessons
                      are 101, 102... to sort after the main ones), Anna 2026-12-13. */}
                  <strong>{lesson.title || 'Leçon sans titre'}</strong>
                  <span className="pack-lesson-sub">{summary?.label || `${lesson.cards?.length || 0} fiches`}</span>
                </button>
                {canUnfold ? (
                  <button
                    type="button"
                    className={`pack-lesson-unfold ui-pressable${isOpen ? ' is-open' : ''}`}
                    onClick={() => toggle(lesson.id)}
                    aria-expanded={isOpen}
                    aria-label={isOpen ? 'Replier les étapes' : 'Voir les étapes'}
                  >
                    ▾
                  </button>
                ) : null}
              </div>
              {isOpen && canUnfold ? <div className="pack-lesson-track">{renderTrack(lesson)}</div> : null}
            </li>
          );
        })}
      </ol>
      {!lessons.length ? <p className="parent-empty">Aucune leçon dans ce pack.</p> : null}
    </section>
  );
}
