import { useEffect, useState } from 'react';
import WritingPractice from './WritingPractice.jsx';
import { getProfileEvents } from '../lib/quizLog.js';
import { writingStars } from '../lib/trackProgress.js';

export default function WritingOnlyPage({
  profile,
  parentProfile,
  activeLesson,
  lessons = [],
  cardIndex,
  writingDifficulty = 1,
  writingMode = null,
  journeyMode = false,
  journeyQueue = [],
  journeyPosition = 0,
  onPrev,
  onNext,
  onBack,
  onGoHome,
  onOpenAvatarEditor,
  shellHeader = false,
  onOpenLessonText,
  onSelectLesson,
  onSwitchModule,
  onOpenRadical,
  onSuccess,
  onJourneyRestart,
  onSessionComplete,
  starFlow = false,
  onChangeLevel,
  onRedo,
}) {
  const [showEndScreen, setShowEndScreen] = useState(false);
  useEffect(() => setShowEndScreen(false), [journeyQueue]);

  const effectiveIndex = journeyMode && journeyQueue.length
    ? journeyQueue[journeyPosition] ?? journeyQueue[0] ?? 0
    : cardIndex;
  const currentCard = activeLesson?.cards?.[effectiveIndex] || null;
  const totalCards = journeyMode && journeyQueue.length ? journeyQueue.length : activeLesson?.cards?.length || 0;
  const displayIndex = journeyMode && journeyQueue.length ? journeyPosition : cardIndex;

  const isLastJourneyCard = journeyMode && journeyQueue.length > 0 && journeyPosition >= journeyQueue.length - 1;

  const handleNext = () => {
    if (isLastJourneyCard && starFlow) {
      setShowEndScreen(true);
    } else if (isLastJourneyCard) {
      onSessionComplete?.();
    } else {
      onNext?.();
    }
  };

  if (!activeLesson || !currentCard) {
    return (
      <section className="writing-only-page">
        <p className="empty">Aucune carte disponible.</p>
        <button type="button" className="button secondary" onClick={onBack}>
          Retour
        </button>
      </section>
    );
  }

  // A track's Écriture done (Anna, 2026-12-14): the characters without
  // their three stars, to write again, or on to the next step.
  if (showEndScreen) {
    const events = getProfileEvents(profile?.id);
    const cards = journeyQueue.map((index) => activeLesson.cards?.[index]).filter(Boolean);
    const unfinished = cards
      .map((entry) => ({ card: entry, stars: writingStars(Array.from(entry.hanzi || '')[0] || '', events) }))
      .filter((item) => item.stars < 3);
    return (
      <section className="writing-only-page">
        <div className="module-complete-screen writing-end-screen wm-enter-fade">
          <div className="module-complete-emoji" aria-hidden="true">{unfinished.length ? '✏️' : '🌟'}</div>
          <h2>{unfinished.length ? 'Écriture terminée' : 'Toutes les étoiles !'}</h2>
          <p>
            {unfinished.length
              ? (unfinished.length === 1 ? 'Un caractère n’a pas encore ses 3 étoiles.' : `${unfinished.length} caractères n’ont pas encore leurs 3 étoiles.`)
              : 'Chaque caractère a ses 3 étoiles.'}
          </p>
          {unfinished.length ? (
            <ul className="writing-end-list">
              {unfinished.map(({ card: entry, stars }) => (
                <li key={entry.id} className="writing-end-item">
                  <span className="writing-end-hanzi">{Array.from(entry.hanzi || '')[0]}</span>
                  <span className="writing-end-stars" aria-label={`${stars} étoile${stars > 1 ? 's' : ''} sur 3`}>
                    {[0, 1, 2].map((index) => <span key={index} className={index < stars ? 'is-on' : ''} aria-hidden="true">★</span>)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="module-complete-actions">
            {unfinished.length ? (
              <button type="button" className="button" onClick={() => onRedo?.(unfinished.map((item) => item.card.id))}>
                {unfinished.length === 1 ? 'Refaire le caractère' : `Refaire les ${unfinished.length}`}
              </button>
            ) : null}
            <button type="button" className={unfinished.length ? 'button secondary' : 'button'} onClick={() => onSessionComplete?.()}>
              Étape suivante →
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="writing-only-page">
      <WritingPractice
        hanzi={currentCard.hanzi}
        card={currentCard}
        lessonId={activeLesson.id}
        lessonTitle={activeLesson.title}
        lessons={lessons}
        profile={profile}
        parentProfile={parentProfile}
        writingDifficulty={writingDifficulty}
        writingMode={writingMode}
        cardIndex={displayIndex}
        totalCards={totalCards}
        onPrev={onPrev}
        onNext={handleNext}
        onOpenLessonText={onOpenLessonText}
        onSelectLesson={onSelectLesson}
        onSwitchModule={onSwitchModule}
        onOpenRadical={onOpenRadical}
        onBack={onBack}
        onGoHome={onGoHome}
        onOpenAvatarEditor={onOpenAvatarEditor}
        shellHeader={shellHeader}
        standalone
        onSuccess={onSuccess}
        starFlow={starFlow}
        onChangeLevel={onChangeLevel}
      />
    </section>
  );
}
