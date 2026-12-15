import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AvatarRenderer from './AvatarRenderer.jsx';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useSwipeNav } from '../hooks/useSwipeNav.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { getParentModel } from '../lib/audioStore.js';
import { isPlayableAudioUrl } from '../lib/audioUrl.js';
import { speakHanzi, speakText } from '../lib/ttsFallback.js';
import PracticeWritingModal from './PracticeWritingModal.jsx';
import CardStrokes from './CardStrokes.jsx';
import { prefetchCharData } from '../hooks/useCharData.js';
import DecomposeSheet from './DecomposeSheet.jsx';
import { readingsIn, wordPinyinInContext } from '../lib/contextPinyin.js';
import { getAllWords } from '../utils/database/vocabularyDB.js';
import { recordStudyMark } from '../lib/studyMarks.js';

// Reading aloud (modules 18, 23, 27): the card first shows only the
// character (or word) or only the pinyin; the child reads it aloud and says
// the meaning, flips the card to see everything and hear the model, then
// says how it went. No recording of the child's voice.
const READ_MODES = [
  { id: 'off', label: 'Fiche' },
  { id: 'hanzi', label: 'Lire : caractère' },
  { id: 'pinyin', label: 'Lire : pinyin' },
];
const READ_MODE_KEY = 'wisemama-read-aloud-mode';
// v2: « Son » on by default (Anna, 2026-12-14); off only once turned off.
const AUTO_PLAY_KEY = 'wisemama-card-autoplay-v2';

function loadReadMode() {
  try {
    const stored = localStorage.getItem(READ_MODE_KEY);
    return READ_MODES.some((mode) => mode.id === stored) ? stored : 'off';
  } catch {
    return 'off';
  }
}

// Builds the initial study queue from the deck in order. A ref (not state)
// holds the per-session "pas sur" marks so marking a card doesn't itself
// trigger a re-render before the queue-advance logic runs.
function idsOf(words) {
  return words.map((word) => word?.id).filter(Boolean);
}

export default function ModuleFrame({
  profile,
  lessonTitle,
  modeLabel = '',
  lessonId = '',
  lessons = [],
  words = [],
  card,
  selectedId = '',
  singleLabel = '',
  compoundLabel = '',
  beforeHanzi = null,
  hanziContent = null,
  hanziHint = null,
  onBack,
  onGoHome,
  onOpenLessonText,
  onSelectLesson,
  onSwitchModule,
  modes = ['flashcards', 'audio', 'writing'],
  onOpenPicker,
  onOpenAvatarEditor,
  onEditWord,
  shellHeader = false,
  // Opened on the « Fiches » step of a lesson's track, in two passes
  // (Anna's review of 2026-12-11): « Découvrir », every card face up with
  // Précédent / Suivant and nothing recorded; then « Le sens », the card
  // shows the character only, the child says its sound and meaning, flips
  // it, then « Je le savais » / « À revoir ». No mode to choose.
  trackCard = false,
  // A track's fiches: the end of a round offers « Étape suivante » (Anna, 2026-12-13).
  onTrackNext,
  // 'fiches' (« Flashcards », face up) or 'reconnaitre' (face down).
  trackPass,
  children,
}) {
  const sounds = useUiSounds();
  const audioRef = useRef(null);
  const [audioSrc, setAudioSrc] = useState('');
  const [showLessonPicker, setShowLessonPicker] = useState(false);
  // « Son »: every card landed on is read; the choice is kept (Anna, 2026-12-12).
  const [autoPlay, setAutoPlay] = useState(() => {
    try {
      return localStorage.getItem(AUTO_PLAY_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const autoPlayRef = useRef(false);
  const [readMode, setReadMode] = useState(() => (trackCard ? 'hanzi' : loadReadMode()));
  const [revealed, setRevealed] = useState(false);
  const readModeRef = useRef(readMode);
  const revealedRef = useRef(false);
  const isFirstCardRef = useRef(true);
  const availableLessons = lessons.length ? lessons : [{ id: lessonId || 'current', title: lessonTitle || 'Lecon', cards: [] }];

  // Falls back to the single `card` prop as a one-item deck, so the two
  // still-dead screens that haven't been migrated to `words` (Flashcard/
  // AudioStandaloneUI) keep working rather than rendering an empty frame.
  const deck = words.length ? words : card ? [card] : [];

  // The study queue: which card is "up next" this pass, and which ones got
  // marked "pas sur" and need a second pass once this one is done. Reset
  // whenever the deck itself changes identity (new lesson/theme/word
  // picked), not on every render.
  const [queue, setQueue] = useState(() => idsOf(deck));
  const [position, setPosition] = useState(() => {
    const startIndex = selectedId ? idsOf(deck).indexOf(selectedId) : -1;
    return startIndex === -1 ? 0 : startIndex;
  });
  const [reviewIds, setReviewIds] = useState([]);
  const [isComplete, setIsComplete] = useState(false);
  // End of a pass with cards still "pas sûr": the child chooses to go on
  // with them, stop, or start over - no endless loop (review of 2026-12-08).
  const [passEnd, setPassEnd] = useState(null);
  const [leftUnsure, setLeftUnsure] = useState(0);
  // A track's « Flashcards » are face up, « Je le connais » / « À revoir »
  // on each; « Reconnaître » shows them face down (Anna, 2026-12-13).
  const recognizing = trackCard && trackPass === 'reconnaitre';
  const faceUp = trackCard && !recognizing;
  const markPass = recognizing ? 'reconnaitre' : undefined;
  // From « Flashcards » to « Reconnaître » the deck is the same: start over too.
  const deckKey = `${trackPass || ''}:${deck.map((word) => word?.id).join('|')}`;
  // Every fiche's strokes load at once: the next fiche is drawn at once,
  // without the font showing first (Anna, 2026-12-13).
  useEffect(() => {
    prefetchCharData(deck.flatMap((word) => Array.from(word?.hanzi || '')).filter((char) => /[㐀-鿿]/.test(char)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckKey]);
  const lastDeckKeyRef = useRef(deckKey);

  useEffect(() => {
    if (lastDeckKeyRef.current === deckKey) return;
    lastDeckKeyRef.current = deckKey;
    setQueue(idsOf(deck));
    setPosition(0);
    setReviewIds([]);
    setIsComplete(false);
    setPassEnd(null);
    setLeftUnsure(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckKey]);

  // The deck-change reset above only fires when the deck's own contents
  // change (a new lesson/theme, or tapping a vocab word for its own
  // sub-selection). Picking a specific word from the 🗂️ picker - same
  // deck, different starting point - comes back through `selectedId`
  // instead, so it needs its own jump rather than waiting on deckKey.
  const lastSelectedIdRef = useRef(selectedId);
  useEffect(() => {
    if (!selectedId || selectedId === lastSelectedIdRef.current) return;
    lastSelectedIdRef.current = selectedId;
    const fullIds = idsOf(deck);
    const targetIndex = fullIds.indexOf(selectedId);
    if (targetIndex === -1) return;
    setQueue(fullIds);
    setPosition(targetIndex);
    setReviewIds([]);
    setIsComplete(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const wordById = useMemo(() => new Map(deck.map((word) => [word?.id, word])), [deck]);
  const currentId = queue[position];
  const currentWord = wordById.get(currentId) || null;
  // A word's characters stay on one line: the size shrinks with their
  // number (styles.css, .module-hanzi-large).
  const hanziSizeStyle = { '--hanzi-count': Math.max(1, Array.from(currentWord?.hanzi || '').length) };

  // A new card always starts face down in the reading modes.
  useEffect(() => {
    setRevealed(false);
    revealedRef.current = false;
  }, [currentId, queue]);

  useEffect(() => {
    readModeRef.current = readMode;
    if (trackCard) return;
    try {
      localStorage.setItem(READ_MODE_KEY, readMode);
    } catch {
      // a convenience only
    }
  }, [readMode]);

  const reading = readMode !== 'off';
  const faceDown = reading && !revealed && !faceUp;

  // These slots depend on whichever word is actually showing right now -
  // which lives in this component's own queue state, not in whatever the
  // caller's `word` prop pointed at when the deck was first handed over -
  // so callers pass functions, called here with the live currentWord,
  // rather than pre-rendered nodes that would go stale after the first
  // advance.
  const resolvedBeforeHanzi = typeof beforeHanzi === 'function' ? beforeHanzi(currentWord) : null;
  const resolvedHanziContent = typeof hanziContent === 'function' ? hanziContent(currentWord) : null;
  const resolvedHanziHint = typeof hanziHint === 'function' ? hanziHint(currentWord) : null;
  const isCompoundWord = Array.from(currentWord?.hanzi || '').length > 1;
  const resolvedTypeLabel = isCompoundWord ? (compoundLabel || singleLabel) : singleLabel;

  const advance = (markedUnsure) => {
    // « Je le connais » after a swipe back takes the fiche out of « à revoir ».
    const updatedReview = markedUnsure
      ? (reviewIds.includes(currentId) ? reviewIds : [...reviewIds, currentId])
      : reviewIds.filter((id) => id !== currentId);
    const nextPosition = position + 1;
    if (nextPosition < queue.length) {
      setReviewIds(updatedReview);
      setPosition(nextPosition);
      return;
    }
    // End of this pass - if anything got marked "pas sur", ask what to do
    // next (passEnd); otherwise the whole deck came back clean, done.
    setReviewIds([]);
    if (updatedReview.length) {
      setPassEnd(updatedReview);
    } else if (trackCard && onTrackNext) {
      // A track's fiches all known: straight on to the next step, no
      // « Bravo » screen in between (Anna, 2026-12-13).
      onTrackNext();
    } else {
      setLeftUnsure(0);
      setIsComplete(true);
    }
  };

  const continueUnsure = () => {
    sounds.playTap();
    setQueue(passEnd);
    setPosition(0);
    setPassEnd(null);
  };

  const finishDeck = () => {
    sounds.playTap();
    setLeftUnsure(passEnd?.length || 0);
    setPassEnd(null);
    setIsComplete(true);
  };

  // « Étape suivante »: the track's next step (else back to the lesson).
  const goTrackNext = () => {
    sounds.playTap();
    if (onTrackNext) onTrackNext();
    else onBack?.();
  };

  const restartDeck = () => {
    sounds.playTap();
    setQueue(idsOf(deck));
    setPosition(0);
    setReviewIds([]);
    setPassEnd(null);
    setLeftUnsure(0);
    setIsComplete(false);
  };

  const markKnown = () => {
    sounds.playSuccess();
    advance(false);
  };

  const markUnsure = () => {
    sounds.playTap();
    advance(true);
  };

  // Flashcards (Anna, 2026-12-15): a swipe to the left goes to the next
  // fiche and leaves this one « à revoir » (only « Je le connais » says it
  // is known); a swipe to the right comes back to the previous fiche.
  // Reconnaître, once the card is turned over: a swipe is still « Je le
  // connais ». Not while a card is face down: it has to be read and
  // flipped first.
  const swipeBack = () => {
    if (position <= 0) return;
    sounds.playTap();
    setPosition(position - 1);
  };
  const swipeOn = () => {
    if (recognizing) tapKnown();
    else if (trackCard) tapUnsure();
    else markUnsure();
  };
  const swipeHandlers = useSwipeNav(recognizing ? swipeOn : swipeBack, swipeOn);
  // Face down, a swipe turns the card over (Anna, 2026-12-13).
  const flipCard = () => {
    setRevealed(true);
    revealedRef.current = true;
    playCardAudio();
  };
  const flipSwipe = useSwipeNav(flipCard, flipCard);

  // Only a tap on the buttons is remembered (studyMarks.js, used by the
  // writing selection): swiping through the deck must not clear a "pas sur".
  const tapKnown = () => {
    if (hintUsed) {
      tapUnsure();
      return;
    }
    recordStudyMark(profile?.id, lessonId, currentWord, 'known', markPass);
    markKnown();
  };
  const tapUnsure = () => {
    recordStudyMark(profile?.id, lessonId, currentWord, 'unsure', markPass);
    markUnsure();
  };

  useEffect(() => {
    autoPlayRef.current = autoPlay;
    try {
      localStorage.setItem(AUTO_PLAY_KEY, autoPlay ? 'on' : 'off');
    } catch {
      // a convenience only
    }
  }, [autoPlay]);
  const faceUpRef = useRef(faceUp);
  faceUpRef.current = faceUp;

  const [practicing, setPracticing] = useState(false);
  // The fiche's tools (Anna, 2026-12-13): 'radical' or 'traits' drawn in
  // place of the character, « Décomposer » as a card over the fiche.
  const [cardTool, setCardTool] = useState(null);
  // « Reconnaître » (Anna, 2026-12-14): the pinyin, the French and the
  // English each under a « ? » the child taps to uncover; the sound too
  // (🔊). Any of them used and the card is « à revoir »; the three
  // uncovered and the card counts as turned over.
  const [uncovered, setUncovered] = useState({});
  const [heardSound, setHeardSound] = useState(false);
  const hintLevel = Object.keys(uncovered).length;
  const hintUsed = recognizing && (hintLevel > 0 || heardSound);
  const uncover = (part) => {
    if (uncovered[part]) return;
    const next = { ...uncovered, [part]: true };
    setUncovered(next);
    if (Object.keys(next).length >= 3) flipCard();
    else sounds.playTap();
  };
  // The end of a round keeps the fiche's size (Anna, 2026-12-13).
  const sectionRef = useRef(null);
  const [cardHeight, setCardHeight] = useState(0);
  useLayoutEffect(() => {
    if (isComplete || passEnd || !sectionRef.current) return;
    setCardHeight(sectionRef.current.getBoundingClientRect().height);
  });
  const [decomposing, setDecomposing] = useState(false);
  useEffect(() => {
    setCardTool(null);
    setDecomposing(false);
    setUncovered({});
    setHeardSound(false);
    // A new round too: a fiche « à revoir » comes back with its « ? »
    // covered, even the same one (it looped, Anna 2026-12-14).
  }, [currentId, queue]);
  const toggleTool = (tool) => {
    sounds.playTap();
    setCardTool((current) => (current === tool ? null : tool));
  };

  const playCardAudio = () => {
    sounds.playTap();
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => speakHanzi(currentWord?.hanzi));
      return;
    }
    speakHanzi(currentWord?.hanzi);
  };

  const toggleAutoPlay = () => {
    setAutoPlay((prev) => {
      const next = !prev;
      if (next) {
        // Turning it on plays the card we're already looking at, then every
        // future card we land on auto-plays too.
        playCardAudio();
      } else {
        sounds.playTap();
      }
      return next;
    });
  };

  useEffect(() => {
    let isMounted = true;
    let objectUrl = '';
    // Skip auto-play on this component's very first resolution (arriving on
    // the screen shouldn't itself count as "landing on a card" - only
    // actually advancing after autoPlay is already on should).
    const isFirstCard = isFirstCardRef.current;
    isFirstCardRef.current = false;

    const resolveAudio = async () => {
      let resolvedSrc = '';
      let recordingBlob = null;

      if (lessonId && currentWord?.id) {
        const cardKey = `${lessonId}:${currentWord.id}`;
        try {
          const parentModel = await getParentModel(cardKey);
          if (parentModel?.blob) {
            recordingBlob = parentModel.blob;
            objectUrl = URL.createObjectURL(recordingBlob);
            resolvedSrc = objectUrl;
          }
        } catch {
          // fallthrough to card audio
        }
      }
      if (!recordingBlob) {
        resolvedSrc = isPlayableAudioUrl(currentWord?.audioUrl) ? currentWord.audioUrl : '';
      }

      if (!isMounted) return;
      setAudioSrc(resolvedSrc);

      // Face down, the sound would give the answer away.
      const faceDownNow = readModeRef.current !== 'off' && !revealedRef.current && !faceUpRef.current;
      if (autoPlayRef.current && !isFirstCard && !faceDownNow) {
        if (recordingBlob) {
          const preview = new Audio(objectUrl);
          preview.play().catch(() => speakHanzi(currentWord?.hanzi));
        } else {
          speakHanzi(currentWord?.hanzi);
        }
      }
    };

    resolveAudio();

    return () => {
      isMounted = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [lessonId, currentWord?.id, currentWord?.audioUrl]);

  // The fiche. mask: « Reconnaître » (Anna, 2026-12-13), the same fiche
  // with what tells the answer covered in place (same size): the pinyin and
  // the meanings, uncovered by the hints (the meaning, then the pinyin; the
  // English never), the tools hidden, its note on the readings line.
  const renderFiche = (mask = null) => (
    <div className={`module-card-center wm-enter-fade${mask ? ' module-card-masked' : ''}`}>
      {resolvedBeforeHanzi}
      {/* Tapping the pinyin or the character plays the sound (a word
          of several characters keeps its per-character gloss). */}
      <button
        type="button"
        className={`module-pinyin-large module-tap-sound${mask?.pinyin ? ' is-masked' : ''}`}
        onClick={mask?.pinyin ? () => uncover('pinyin') : playCardAudio}
        aria-label={mask?.pinyin ? 'Montrer le pinyin' : undefined}
      >
        {Array.from(currentWord?.hanzi || '').length > 1
          ? wordPinyinInContext(currentWord.hanzi, currentWord.pinyin)
          : formatPinyinDisplay(currentWord?.pinyin || '')}
      </button>
      {/* The line is always there (empty when there is nothing to
          say) so the fiche keeps the same size and its buttons stay in
          place (Anna's test with Eli, 2026-12-09). */}
      {mask ? (
        <p className="module-other-readings module-card-masked-note">{mask.note}</p>
      ) : Array.from(currentWord?.hanzi || '').length === 1 && readingsIn(currentWord.hanzi, getAllWords()).length > 1 ? (
        <p className="module-other-readings">
          Se lit aussi : {readingsIn(currentWord.hanzi, getAllWords()).filter((reading) => reading !== formatPinyinDisplay(currentWord.pinyin || '')).join(' · ')}
        </p>
      ) : (
        <p className="module-other-readings module-other-readings-empty" aria-hidden="true">&nbsp;</p>
      )}
      {currentWord?.hanzi ? (
        <div className={`card-tools${mask ? ' is-masked-tools' : ''}`} role="group" aria-label="Outils de la fiche">
          {/* « Son », first and round (Anna, 2026-12-14): on, every card
              landed on is read. In Reconnaître it plays the sound, a hint. */}
          {mask ? (
            <button type="button" className="card-tool card-tool-sound ui-pressable" onClick={() => { setHeardSound(true); playCardAudio(); }} aria-label="Écouter (indice)">
              <span aria-hidden="true">🔊</span>
            </button>
          ) : (
            <button
              type="button"
              className={`card-tool card-tool-sound ui-pressable${autoPlay ? ' is-on' : ''}`}
              onClick={toggleAutoPlay}
              aria-pressed={autoPlay}
              aria-label={autoPlay ? 'Son activé' : 'Son coupé'}
            >
              <span aria-hidden="true">{autoPlay ? '🔊' : '🔇'}</span>
            </button>
          )}
          <button type="button" className={`card-tool ui-pressable${cardTool === 'radical' ? ' is-on' : ''}`} onClick={() => toggleTool('radical')} aria-pressed={cardTool === 'radical'} aria-label="Allumer le radical">
            <span className="card-tool-radical-glyph" aria-hidden="true">部</span>
          </button>
          <button type="button" className={`card-tool ui-pressable${cardTool === 'traits' ? ' is-on' : ''}`} onClick={() => toggleTool('traits')} aria-pressed={cardTool === 'traits'} aria-label="Animer les traits">
            <span aria-hidden="true">▶️</span>
          </button>
          <button type="button" className="card-tool ui-pressable" onClick={() => { sounds.playTap(); setDecomposing(true); }} aria-label="Décomposer le caractère">
            <span aria-hidden="true">🧩</span>
          </button>
          <button type="button" className="card-tool ui-pressable" onClick={() => { sounds.playTap(); setPracticing(true); }} aria-label={`Écrire ${currentWord.hanzi}`}>
            <span aria-hidden="true">✏️</span>
          </button>
        </div>
      ) : null}
      {cardTool ? (
        <div className="module-hanzi-large module-hanzi-tool" style={hanziSizeStyle}>
          <CardStrokes key={`${currentId}-${cardTool}`} hanzi={currentWord?.hanzi || ''} mode={cardTool} />
        </div>
      ) : resolvedHanziContent && !mask ? (
        <div className="module-hanzi-large module-hanzi-tool module-hanzi-compound" style={hanziSizeStyle}>{resolvedHanziContent}</div>
      ) : (
        <button
          type="button"
          style={hanziSizeStyle}
          className="module-hanzi-large module-hanzi-tool module-tap-sound"
          onClick={mask ? undefined : playCardAudio}
          aria-label={mask ? currentWord?.hanzi || '' : `${currentWord?.hanzi || ''}, écouter`}
        >
          {/* Drawn from its strokes, like the ▶️ animation. */}
          <CardStrokes key={`${currentId}-static`} hanzi={currentWord?.hanzi || ''} mode="static" />
        </button>
      )}
      {/* Always the same room, hint or not, so the buttons stay put. */}
      <div className="module-hanzi-hint-slot">{mask ? null : resolvedHanziHint}</div>
      {/* « M'exercer » is now the ✏️ of the tools column. */}
      {/* « Corriger la fiche » left the child's fiche (Anna, 2026-12-13):
          fiches are edited from the lesson editor (Espace parent). */}

      <div className="module-translation-flags">
        <div className="module-translation-row">
          <span className="module-translation-flag" aria-hidden="true">🇫🇷</span>
          <button
            type="button"
            className={`module-translation-box module-tap-sound${mask?.french ? ' is-masked' : ''}`}
            onClick={mask?.french ? () => uncover('french') : () => speakText(currentWord?.french, 'fr')}
            disabled={!currentWord?.french}
            aria-label={mask?.french ? 'Montrer le français' : undefined}
          >
            {currentWord?.french || 'Traduction a venir'}
          </button>
        </div>
        <div className="module-translation-row">
          <span className="module-translation-flag" aria-hidden="true">🇬🇧</span>
          <button
            type="button"
            className={`module-translation-box module-tap-sound${mask?.english ? ' is-masked' : ''}`}
            onClick={mask?.english ? () => uncover('english') : () => speakText(currentWord?.english, 'en')}
            disabled={!currentWord?.english}
            aria-label={mask?.english ? "Montrer l'anglais" : undefined}
          >
            {currentWord?.english || ''}
          </button>
        </div>
      </div>
    </div>
  );
  const faceUpCenter = renderFiche();
  const recognizeMask = {
    french: !uncovered.french,
    pinyin: !uncovered.pinyin,
    english: !uncovered.english,
    note: hintUsed ? 'Indice utilisé : cette fiche sera à revoir.' : 'Dis le son et le sens. Touche un « ? » pour un indice.',
  };

  return (
    <section className="writing-screen module-screen" aria-label="Module harmonise" ref={sectionRef} style={(isComplete || passEnd) && cardHeight ? { minHeight: cardHeight } : undefined} {...(isComplete || passEnd ? {} : faceDown ? flipSwipe : swipeHandlers)}>
      {shellHeader ? null : (
      <div className="writing-top-banner">
        <button
          type="button"
          className="writing-logo ui-pressable"
          onClick={() => {
            sounds.playTap();
            if (onGoHome) {
              onGoHome();
            } else {
              onBack?.();
            }
          }}
          aria-label="Retour a l'accueil"
        >
          文
        </button>

        <div className="writing-title-block">
          {modeLabel ? <span className="writing-mode-label">{modeLabel}</span> : null}
          <strong className="writing-title-text">{lessonTitle || 'Lecon'}</strong>
        </div>

        <button
          type="button"
          className="writing-folder-btn ui-pressable"
          onClick={() => {
            sounds.playTap();
            if (onOpenPicker) {
              onOpenPicker();
            } else {
              setShowLessonPicker((prev) => !prev);
            }
          }}
          aria-label="Changer de theme"
        >
          🗂️
        </button>

        <button
          type="button"
          className="writing-avatar-btn ui-pressable"
          onClick={() => {
            sounds.playTap();
            onOpenAvatarEditor?.();
          }}
          aria-label="Modifier l'avatar"
        >
          <AvatarRenderer config={profile?.avatar} size={44} alt="Avatar profil" loading="eager" />
        </button>

        {onOpenLessonText ? (
          <button
            type="button"
            className="writing-read-lesson-btn ui-pressable"
            onClick={() => {
              sounds.playTap();
              onOpenLessonText(lessonId);
            }}
          >
            Lire la lecon
          </button>
        ) : null}
      </div>
      )}

      {showLessonPicker ? (
        <div className="writing-lesson-picker">
          {availableLessons.map((lesson) => (
            <button
              key={lesson.id}
              type="button"
              className={`writing-lesson-picker-item ui-pressable ${lesson.id === lessonId ? 'active' : ''}`}
              onClick={() => {
                sounds.playTap();
                setShowLessonPicker(false);
                onSelectLesson?.(lesson.id);
              }}
            >
              <strong>{lesson.title || 'Lecon'}</strong>
              <span>{lesson.cards?.length || 0} cartes</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="module-top-row">
        {resolvedTypeLabel ? <div className="module-card-type-badge">{resolvedTypeLabel}</div> : <span />}
        {!isComplete && !passEnd && queue.length ? (
          <div className="module-progress-counter">{position + 1}/{queue.length}</div>
        ) : null}
        {/* « Son » moved to the fiche's tools column (Anna, 2026-12-14). */}
        {audioSrc ? <audio ref={audioRef} src={audioSrc} preload="auto" /> : null}
      </div>

      {!isComplete && !passEnd && !trackCard ? (
        <div className="module-read-modes" role="radiogroup" aria-label="Mode de la fiche">
          {READ_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={readMode === mode.id}
              className={`module-read-mode ui-pressable ${readMode === mode.id ? 'active' : ''}`}
              onClick={() => {
                sounds.playTap();
                setReadMode(mode.id);
                setRevealed(false);
                revealedRef.current = false;
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>
      ) : null}

      {passEnd ? (
        <div className="module-complete-screen wm-enter-fade" role="group" aria-label="Fin du tour">
          <div className="module-complete-emoji" aria-hidden="true">👏</div>
          <h2>Tour terminé</h2>
          <p>
            {trackCard
              ? (passEnd.length === 1 ? 'Une fiche est « à revoir ».' : `${passEnd.length} fiches sont « à revoir ».`)
              : (passEnd.length === 1 ? 'Une fiche est encore « pas sûr ».' : `${passEnd.length} fiches sont encore « pas sûr ».`)}
          </p>
          <div className="module-complete-actions">
            <button type="button" className="button" onClick={continueUnsure}>
              {trackCard
                ? (passEnd.length === 1 ? 'Revoir la fiche' : `Revoir les ${passEnd.length} fiches`)
                : (passEnd.length === 1 ? 'Revoir la fiche pas sûre' : `Revoir les ${passEnd.length} pas sûres`)}
            </button>
            {trackCard ? (
              <button type="button" className="button secondary" onClick={goTrackNext}>
                {faceUp ? 'Passer à Reconnaître →' : 'Étape suivante →'}
              </button>
            ) : (
              <>
                <button type="button" className="button secondary" onClick={finishDeck}>
                  Terminer
                </button>
                <button type="button" className="button secondary" onClick={restartDeck}>
                  Recommencer
                </button>
              </>
            )}
          </div>
        </div>
      ) : isComplete ? (
        <div className="module-complete-screen wm-enter-fade">
          <div className="module-complete-emoji" aria-hidden="true">🎉</div>
          <h2>Bravo !</h2>
          <p>
            {leftUnsure
              ? `Séance terminée. ${leftUnsure === 1 ? 'Une fiche' : `${leftUnsure} fiches`} à revoir une prochaine fois.`
              : 'Tu connais tous les mots de cette fiche.'}
          </p>
          <div className="module-complete-actions">
            {trackCard ? (
              <button type="button" className="button" onClick={goTrackNext}>
                Étape suivante →
              </button>
            ) : null}
            {modes.includes('writing') ? (
              <button
                type="button"
                className="button"
                onClick={() => {
                  sounds.playTap();
                  onSwitchModule?.('writing');
                }}
              >
                Écriture
              </button>
            ) : null}
            {modes.includes('quiz') ? (
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  sounds.playTap();
                  onSwitchModule?.('quiz');
                }}
              >
                Évaluation
              </button>
            ) : null}
            {trackCard ? null : (
              <button type="button" className="button secondary" onClick={restartDeck}>
                Recommencer
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {faceDown && recognizing ? renderFiche(recognizeMask) : faceDown ? (
            <div className="module-card-stack">
            <div className="module-card-center module-card-face-down wm-enter-fade">
              <p className="module-read-instruction">
                {hintUsed
                  ? 'Indice utilisé : cette fiche sera à revoir.'
                  : trackCard
                  ? 'Dis le son et le sens, puis retourne la carte.'
                  : <>{readMode === 'pinyin' ? 'Lis ce pinyin à voix haute' : 'Lis à voix haute'}, puis dis ce que ça veut dire.</>}
              </p>
              {readMode === 'pinyin' && currentWord?.pinyin ? (
                <div className="module-pinyin-large module-pinyin-alone">{formatPinyinDisplay(currentWord.pinyin)}</div>
              ) : (
                <div className="module-hanzi-large module-hanzi-tool" style={hanziSizeStyle}>
                  <CardStrokes key={`${currentId}-static`} hanzi={currentWord?.hanzi || ''} mode="static" />
                </div>
              )}
              </div>
              {/* The face-up card, hidden, under the face-down one: both
                  faces take the same height (Anna, 2026-12-13). */}
              <div className="module-card-ghost" aria-hidden="true">{faceUpCenter}</div>
            </div>
          ) : faceUpCenter}

          {children && !faceDown ? <div className="module-content-area">{children}</div> : null}

          {faceDown ? (
            <div className="module-study-actions module-study-actions-single">
              <button
                type="button"
                className={`module-study-btn module-study-btn-flip ui-pressable${trackCard ? ' module-study-btn-flip-wide' : ''}`}
                onClick={flipCard}
              >
                <span className="module-study-btn-flip-icon" aria-hidden="true">🔄</span>
                Retourner la carte
              </button>
            </div>
          ) : hintUsed ? (
            <div className="module-study-actions module-study-actions-single">
              <button type="button" className="module-study-btn module-study-btn-unsure ui-pressable" onClick={tapUnsure}>
                À revoir · fiche suivante →
              </button>
            </div>
          ) : (
            <div className="module-study-actions">
              <button type="button" className="module-study-btn module-study-btn-known ui-pressable" onClick={tapKnown}>
                {recognizing ? 'Je le savais' : trackCard ? 'Je le connais' : reading ? 'Je savais' : 'Je connais'}
              </button>
              <button type="button" className="module-study-btn module-study-btn-unsure ui-pressable" onClick={tapUnsure}>
                {trackCard ? 'À revoir' : 'Pas sûr'}
              </button>
            </div>
          )}
        </>
      )}
      {/* Touches inside these windows stay there: a stroke written in the
          ✏️ window is not a swipe of the fiche (it moved to the next card,
          Anna 2026-12-13). */}
      <div className="module-card-overlays" onTouchStart={(event) => event.stopPropagation()} onTouchEnd={(event) => event.stopPropagation()}>
        {decomposing && currentWord?.hanzi ? (
          <DecomposeSheet hanzi={currentWord.hanzi} onClose={() => setDecomposing(false)} />
        ) : null}
        {practicing && currentWord?.hanzi ? (
          <PracticeWritingModal hanzi={currentWord.hanzi} audioSrc={audioSrc} onClose={() => setPracticing(false)} />
        ) : null}
      </div>
    </section>
  );
}
