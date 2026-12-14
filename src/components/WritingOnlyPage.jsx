import { useEffect, useMemo, useState } from 'react';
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
  onPractice,
  endNextLabel = 'Étape suivante →',
}) {
  const [showEndScreen, setShowEndScreen] = useState(false);
  useEffect(() => setShowEndScreen(false), [journeyQueue]);
  // When this run started: its dictée results are the answers given since.
  const startedAt = useMemo(() => Date.now(), [journeyQueue]);
  const isDictee = journeyMode && writingMode === 'dictee';

  const effectiveIndex = journeyMode && journeyQueue.length
    ? journeyQueue[journeyPosition] ?? journeyQueue[0] ?? 0
    : cardIndex;
  const currentCard = activeLesson?.cards?.[effectiveIndex] || null;
  const totalCards = journeyMode && journeyQueue.length ? journeyQueue.length : activeLesson?.cards?.length || 0;
  const displayIndex = journeyMode && journeyQueue.length ? journeyPosition : cardIndex;

  const isLastJourneyCard = journeyMode && journeyQueue.length > 0 && journeyPosition >= journeyQueue.length - 1;

  const handleNext = () => {
    if (isLastJourneyCard && (starFlow || isDictee)) {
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

  // A dictée done (Anna, 2026-12-14): each character right or not (a hint
  // used, or skipped, is not); the missed ones are practised again in the
  // Écriture, from facile, with their stars.
  if (showEndScreen && isDictee) {
    const events = getProfileEvents(profile?.id);
    const results = journeyQueue.map((index) => activeLesson.cards?.[index]).filter(Boolean).map((entry) => {
      const char = Array.from(entry.hanzi || '')[0] || '';
      const last = events
        .filter((event) => event?.hanzi === char && event.questionType === 'writing-dictee' && (event.timestamp || 0) >= startedAt)
        .pop();
      return { card: entry, char, right: Boolean(last?.correct) };
    });
    const missed = results.filter((item) => !item.right);
    return (
      <section className="writing-only-page">
        <div className="module-complete-screen writing-end-screen wm-enter-fade">
          <div className="module-complete-emoji" aria-hidden="true">{missed.length ? '🎧' : '🎉'}</div>
          <h2>Dictée : {results.length - missed.length}/{results.length}</h2>
          <p>
            {missed.length
              ? (missed.length === 1 ? 'Un caractère est à repratiquer.' : `${missed.length} caractères sont à repratiquer.`)
              : 'Tous les caractères sont justes !'}
          </p>
          <ul className="writing-end-list">
            {results.map((item) => (
              <li key={item.card.id} className={`writing-end-item ${item.right ? 'is-right' : 'is-missed'}`}>
                <span className="writing-end-hanzi">{item.char}</span>
                <span className="writing-end-verdict">{item.right ? '✓' : '✗'}</span>
              </li>
            ))}
          </ul>
          <div className="module-complete-actions">
            {missed.length ? (
              <button type="button" className="button" onClick={() => onPractice?.(missed.map((item) => item.card.id))}>
                {missed.length === 1 ? 'Repratiquer le caractère' : `Repratiquer les ${missed.length}`}
              </button>
            ) : null}
            <button type="button" className={missed.length ? 'button secondary' : 'button'} onClick={() => onSessionComplete?.()}>
              Étape suivante →
            </button>
          </div>
        </div>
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
              {endNextLabel}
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
