import { useEffect, useMemo, useRef, useState } from 'react';
import AvatarRenderer from './AvatarRenderer.jsx';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { getAllSeenCharsBefore, getLessonsByOrder } from '../utils/lessons/lessonOrder.js';
import { getUnsureHanzi } from '../lib/studyMarks.js';
import LessonWritingSheet from './printables/LessonWritingSheet.jsx';

const WRITING_LEVELS = ['facile', 'moyen', 'difficile'];

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

// The cards whose word the child last marked "Pas sûr" on the flashcards
// (studyMarks.js): the default choice outside a track.
function unsureCardIdsOf(lesson, profileId) {
  const cards = (lesson?.cards || []).filter((card) => card?.hanzi);
  const unsure = new Set(getUnsureHanzi(profileId, cards.map((card) => card.hanzi)));
  return cards.filter((card) => unsure.has(card.hanzi)).map((card) => card.id);
}

// The page opens on "Sélection" when the child has "pas sûr" words in this
// lesson, and on every card otherwise.
function defaultSelection(lesson, profileId, onlyHanzi) {
  // Opened from a lesson's track: the characters of that text (trackProgress.js).
  if (onlyHanzi?.length) {
    const wanted = new Set(onlyHanzi);
    return new Set((lesson?.cards || []).filter((card) => wanted.has(card?.hanzi)).map((card) => card.id));
  }
  const unsure = unsureCardIdsOf(lesson, profileId);
  return new Set(unsure.length ? unsure : (lesson?.cards || []).map((card) => card.id));
}

function getCardProgressStars(lessonId, cardId, progressMap) {
  const key = `${lessonId}:${cardId}`;
  return Number(progressMap?.[key] || 0);
}

function getCharacterStatus(lessonId, card, progressMap, seenCharsBeforeSet) {
  const stars = getCardProgressStars(lessonId, card.id, progressMap);
  if (stars >= 2) return 'learned';
  if (stars >= 1) return 'learning';
  const hasSeenBefore = Array.from(String(card?.hanzi || '')).some((char) => seenCharsBeforeSet.has(char));
  if (hasSeenBefore) return 'learning';
  return 'new';
}

export default function LessonWritingSetupPage({
  profile,
  lesson,
  lessons = [],
  progressMap = {},
  onStartPractice,
  onBack,
  onGoHome,
  onSelectLesson,
  onOpenAvatarEditor,
  shellHeader = false,
  initialHanzi = null,
  // From a track: only these characters are shown (the text's).
  onlyHanzi = null,
  // From a track: no mode to choose, each character gets its own
  // (facile, moyen, difficile - trackProgress.writingModeFor).
  autoMode = false,
}) {
  const [selectedCardIds, setSelectedCardIds] = useState(() => defaultSelection(lesson, profile?.id, initialHanzi));
  // « Sélection »: the child's own choice, kept when a preset is tapped
  // (Anna, 2026-12-13: it stayed grey while she was choosing).
  const [ownSelection, setOwnSelection] = useState(() => [...defaultSelection(lesson, profile?.id, initialHanzi)]);
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  const lessonPickerRef = useRef(null);

  useEffect(() => {
    const initial = defaultSelection(lesson, profile?.id, initialHanzi);
    setSelectedCardIds(initial);
    setOwnSelection([...initial]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, lesson?.cards, profile?.id, initialHanzi?.join('')]);

  useEffect(() => {
    if (!showLessonPicker) return undefined;

    const handlePointerDown = (event) => {
      if (!lessonPickerRef.current?.contains(event.target)) {
        setShowLessonPicker(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [showLessonPicker]);

  const availableLessons = useMemo(() => {
    if (lessons.length) return getLessonsByOrder(lessons);
    return lesson ? [lesson] : [];
  }, [lesson, lessons]);

  const seenCharsBeforeSet = useMemo(
    () => new Set(getAllSeenCharsBefore(lesson?.id, lessons)),
    [lesson?.id, lessons],
  );

  const shownKey = onlyHanzi?.join('') || '';
  const vocabulary = useMemo(() => {
    const shown = onlyHanzi?.length ? new Set(onlyHanzi) : null;
    return (lesson?.cards || []).map((card, index) => ({ card, index })).filter(({ card }) => card?.hanzi && (!shown || shown.has(card.hanzi))).map(({ card, index }) => ({
      id: card.id,
      index,
      hanzi: card.hanzi,
      pinyin: card.pinyin || '',
      french: card.french || '',
      english: card.english || '',
      status: getCharacterStatus(lesson.id, card, progressMap, seenCharsBeforeSet),
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.cards, lesson?.id, progressMap, seenCharsBeforeSet, shownKey]);

  // The 田字格 sheet of the chosen characters (Anna, 2026-12-16).
  const [showSheet, setShowSheet] = useState(false);
  const selectedVocabulary = useMemo(
    () => vocabulary.filter((item) => selectedCardIds.has(item.id)),
    [selectedCardIds, vocabulary],
  );

  const journeyStartIndex = useMemo(() => {
    const firstNew = selectedVocabulary.find((item) => item.status !== 'learned');
    return firstNew ? firstNew.index : 0;
  }, [selectedVocabulary]);

  const journeyStartCard = lesson?.cards?.[journeyStartIndex] || null;

  // Characters never met in an earlier lesson, regardless of practice progress.
  const newCardIds = useMemo(
    () => (lesson?.cards || [])
      .filter((card) => card?.hanzi && !Array.from(String(card.hanzi)).some((char) => seenCharsBeforeSet.has(char)))
      .map((card) => card.id),
    [lesson?.cards, seenCharsBeforeSet],
  );

  const toggleVocabularySelection = (cardId) => {
    const next = new Set(selectedCardIds);
    if (next.has(cardId)) next.delete(cardId);
    else next.add(cardId);
    setSelectedCardIds(next);
    setOwnSelection([...next]);
  };

  const selectionPresets = useMemo(() => {
    const validIds = new Set(vocabulary.map((item) => item.id));
    return [
      { id: 'all', label: 'Tous', ids: vocabulary.map((item) => item.id) },
      { id: 'new', label: 'Nouveaux', ids: newCardIds.filter((id) => validIds.has(id)) },
      { id: 'saved', label: 'Sélection', ids: ownSelection.filter((id) => validIds.has(id)) },
      { id: 'none', label: 'Aucun', ids: [] },
    ];
  }, [vocabulary, newCardIds, ownSelection]);

  const activePresetId = useMemo(() => {
    const match = selectionPresets.find((preset) => (
      preset.ids.length === selectedCardIds.size && preset.ids.every((id) => selectedCardIds.has(id))
    ));
    return match?.id || null;
  }, [selectionPresets, selectedCardIds]);

  const startWriting = (level) => {
    onStartPractice?.(selectedVocabulary.map((item) => item.id), level);
  };

  const startDicteeGuided = () => {
    onStartPractice?.(shuffle(selectedVocabulary.map((item) => item.id)), 'dictee');
  };

  if (!lesson) {
    return (
      <section className="writing-setup-page">
        <p className="empty">Aucune leçon sélectionnée.</p>
        <button type="button" className="button secondary" onClick={onBack}>
          Retour
        </button>
      </section>
    );
  }

  return (
    <section className="lesson-text-page">
      <div className="landing-new-shell lesson-text-shell">
        <article ref={lessonPickerRef} className="profile-card-kid lesson-text-frame">
          {shellHeader ? null : (
          <div className="current-lesson-card lesson-text-current-card lesson-text-sticky-header">
            <div className="lesson-header lesson-header-with-avatar lesson-text-topbar">
              <button type="button" className="lesson-home-logo app-logo ui-pressable" onClick={onGoHome} aria-label="Retour landing">
                文
              </button>
              <div className="lesson-info lesson-text-title-block">
                <span className="lesson-text-mode-label">Écriture</span>
                <h3 className="lesson-title lesson-text-card-title">{lesson.title || 'Lecon'}</h3>
              </div>
              <button
                type="button"
                className="change-lesson-btn icon-only ui-pressable"
                onClick={() => setShowLessonPicker((prev) => !prev)}
                aria-label="Changer de lecon"
              >
                🗂️
              </button>
              <button
                type="button"
                className="lesson-avatar lesson-avatar-single lesson-avatar-btn ui-pressable"
                aria-label="Modifier l'avatar de l'enfant"
                onClick={() => onOpenAvatarEditor?.()}
              >
                <AvatarRenderer
                  config={profile?.avatar}
                  size={48}
                  className="landing-avatar-circle"
                  alt={`Avatar ${profile?.name || 'Enfant'}`}
                  loading="eager"
                />
              </button>
            </div>
            {showLessonPicker ? (
              <div
                className="lesson-picker-dropdown"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                {availableLessons.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`lesson-option ui-pressable ${item.id === lesson?.id ? 'active' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setShowLessonPicker(false);
                      onSelectLesson?.(item.id);
                    }}
                  >
                    <div className="option-preview">
                      {item.coverImage ? <img src={item.coverImage} alt="" /> : <span>📘</span>}
                    </div>
                    <div className="option-info">
                      <strong>{item.order ? `${item.order}. ` : ''}{item.title || 'Lecon'}</strong>
                      <span className="option-meta">{item.cards?.length || 0} cartes</span>
                    </div>
                    {item.id === lesson?.id ? <span className="checkmark">✓</span> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          )}

      <div className="vocabulary-section lesson-text-vocab writing-setup-section">
        <h2 className="writing-setup-step-title">1) Choisis les caractères</h2>
        <div className="writing-setup-presets" role="group" aria-label="Choix des caractères">
          {selectionPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`writing-setup-preset ui-pressable ${activePresetId === preset.id ? 'active' : ''}`}
              aria-pressed={activePresetId === preset.id}
              disabled={preset.id !== 'none' && preset.ids.length === 0}
              onClick={() => setSelectedCardIds(new Set(preset.ids))}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="vocab-grid-with-controls">
          <div className="vocabulary-grid">
            {vocabulary.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`vocab-card ${item.status} ${selectedCardIds.has(item.id) ? 'selected' : 'unselected'}`}
                title={`${item.hanzi} (${formatPinyinDisplay(item.pinyin)}) - ${item.french || item.english || ''}`}
                onClick={() => toggleVocabularySelection(item.id)}
              >
                <div className="vocab-hanzi">{item.hanzi}</div>
                <div className="vocab-status">{selectedCardIds.has(item.id) ? '✓' : '○'}</div>
                <div className="vocab-pinyin-hint">{formatPinyinDisplay(item.pinyin)}</div>
              </button>
            ))}
          </div>
        </div>
        <p className="writing-setup-count">
          {selectedVocabulary.length === 0
            ? 'Sélectionne au moins 1 caractère'
            : `${selectedVocabulary.length} caractère${selectedVocabulary.length !== 1 ? 's' : ''} sélectionné${selectedVocabulary.length !== 1 ? 's' : ''}`}
        </p>
        <button
          type="button"
          className="writing-setup-sheet-btn ui-pressable"
          onClick={() => setShowSheet(true)}
          disabled={selectedVocabulary.length === 0}
        >
          🖨️ Feuille d'écriture (PDF)
        </button>
        {showSheet ? (
          <LessonWritingSheet
            lesson={lesson}
            onlyHanzi={selectedVocabulary.map((item) => item.hanzi)}
            onClose={() => setShowSheet(false)}
          />
        ) : null}
        {autoMode ? (
          <div className="writing-setup-auto">
            <button
              type="button"
              className="writing-setup-start ui-pressable"
              onClick={() => startWriting('auto')}
              disabled={!journeyStartCard || selectedVocabulary.length === 0}
            >
              ✏️ Commencer
            </button>
            <p className="writing-setup-auto-note">Chaque caractère a son mode : facile, puis moyen, puis difficile quand il est réussi.</p>
          </div>
        ) : (<>
        <h2 className="writing-setup-step-title">2) Choisis le mode</h2>
        <div className="writing-setup-modes">
          <div className="writing-setup-mode-group" role="group" aria-label="Écriture">
            <span className="writing-setup-mode-label">✏️ Écriture</span>
            {WRITING_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                className="writing-setup-mode-btn ui-pressable"
                onClick={() => startWriting(level)}
                disabled={!journeyStartCard || selectedVocabulary.length === 0}
              >
                {level}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="writing-setup-mode-btn writing-setup-dictee-btn ui-pressable"
            onClick={startDicteeGuided}
            disabled={!journeyStartCard || selectedVocabulary.length === 0}
          >
            Dictée
          </button>
        </div>
        </>)}
      </div>
        </article>
      </div>
    </section>
  );
}
