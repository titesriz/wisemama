import { useEffect, useState } from 'react';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import WritingPractice from './WritingPractice.jsx';

export default function LessonVocabWritingPage({
  profile,
  lessonId,
  lessonTitle,
  word,
  writingDifficulty = 1,
  onBack,
  onGoHome,
  onOpenAvatarEditor,
  onSwitchModule,
  onSuccess,
  onPrevWord,
  onNextWord,
  // Where this word is in the whole series (the lesson's characters), so
  // the counter and « Terminer » speak of the series, not of the word.
  position = null,
  total = null,
  onFinish,
  shellHeader = false,
}) {
  const [charPosition, setCharPosition] = useState(0);

  useEffect(() => {
    setCharPosition(0);
  }, [word?.id]);

  // Past the first character of the series, leaving asks first.
  useExerciseInProgress((position || 0) > 0);

  if (!word) {
    return (
      <section className="writing-only-page">
        <p className="empty">Aucun mot de vocabulaire disponible.</p>
        <button type="button" className="button secondary" onClick={onBack}>
          Retour
        </button>
      </section>
    );
  }

  const charQueue = Array.from(word.hanzi || '');
  const targetChar = charQueue[charPosition] || charQueue[0] || '';
  const isLastChar = charPosition >= charQueue.length - 1;

  const inSeries = total !== null && position !== null && charQueue.length === 1;
  const lastOfSeries = inSeries && position + 1 >= total;

  const handleNext = () => {
    if (isLastChar && lastOfSeries && onFinish) {
      onFinish();
    } else if (isLastChar) {
      onNextWord?.();
    } else {
      setCharPosition((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (charPosition === 0) {
      onPrevWord?.();
    } else {
      setCharPosition((prev) => prev - 1);
    }
  };

  return (
    <section className="writing-only-page">
      <WritingPractice
        hanzi={targetChar}
        card={word}
        lessonId={lessonId}
        lessonTitle={lessonTitle}
        writingDifficulty={writingDifficulty}
        profile={profile}
        cardIndex={inSeries ? position : charPosition}
        totalCards={inSeries ? total : charQueue.length}
        onPrev={handlePrev}
        onNext={handleNext}
        onSwitchModule={onSwitchModule}
        onBack={onBack}
        onGoHome={onGoHome}
        onOpenAvatarEditor={onOpenAvatarEditor}
        shellHeader={shellHeader}
        standalone
        onSuccess={onSuccess}
      />
    </section>
  );
}
