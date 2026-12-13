import { useEffect, useMemo, useRef, useState } from 'react';
import AvatarRenderer from './AvatarRenderer.jsx';
import CharacterGlossChar from './CharacterGlossChar.jsx';
import '../styles/radical-discovery.css';
import '../styles/lesson-track.css';
import { formatPinyinDisplay, extractToneAccent } from '../lib/pinyinDisplay.js';
import { segmentLessonText } from '../lib/lessonTextSegmentation.js';
import { getTraditionalChar } from '../lib/traditionalForm.js';
import { sortVocabByLessonOrder, withoutHiddenVocab } from '../lib/vocabularyOrder.js';
import { contextReadings, wordPinyinInContext } from '../lib/contextPinyin.js';
import WordCardPopover from './WordCardPopover.jsx';
import LessonWritingSheet from './printables/LessonWritingSheet.jsx';
import { filledLevels, levelTexts } from '../lib/lessonLevels.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { getAllSeenCharsBefore, getLessonsByOrder } from '../utils/lessons/lessonOrder.js';
import { finishReading, saveReading, startReading, withActivity, withEndReached, withPinyinMode, withTap } from '../lib/readingLog.js';
import { tapCharacter } from '../lib/tapWord.js';
import { loadDictionary } from '../lib/dictionary.js';

const WORD_GLOSS_MS = 4000;

function isChineseChar(char) {
  return /[\u3400-\u9fff]/.test(char);
}

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function playAudioUrl(url) {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
    };
    audio.onended = () => {
      cleanup();
      resolve();
    };
    audio.onerror = () => {
      cleanup();
      resolve();
    };
    audio.play().catch(() => {
      cleanup();
      resolve();
    });
  });
}

function speakText(text) {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.85;
    utterance.pitch = 1;
    utterance.onend = resolve;
    utterance.onerror = resolve;
    synth.speak(utterance);
  });
}

function getCardProgressStars(lessonId, cardId, progressMap) {
  const key = `${lessonId}:${cardId}`;
  return Number(progressMap?.[key] || 0);
}

function getCharacterStatus(lessonId, card, progressMap, seenCharsBeforeSet = new Set()) {
  const stars = getCardProgressStars(lessonId, card.id, progressMap);
  if (stars >= 2) return 'learned';
  if (stars >= 1) return 'learning';
  const hasSeenBefore = Array.from(String(card?.hanzi || '')).some((char) => seenCharsBeforeSet.has(char));
  if (hasSeenBefore) return 'learning';
  return 'new';
}

// A sentence's characters in groups that do not break across lines: each
// character with the punctuation right after it (no "。" alone at the
// start of a line). [{ start, chars: [{ char, charIndex }] }]
function groupWithPunctuation(sentence) {
  const groups = [];
  Array.from(sentence).forEach((char, charIndex) => {
    const last = groups[groups.length - 1];
    if (last && !isChineseChar(char) && char.trim()) last.chars.push({ char, charIndex });
    else groups.push({ start: charIndex, chars: [{ char, charIndex }] });
  });
  return groups;
}

export default function LessonTextView({
  lesson,
  lessons = [],
  profile,
  progressMap = {},
  onSelectLesson,
  onGoHome,
  onOpenAvatarEditor,
  onPracticeVocabulary,
  onEditLesson,
  shellHeader = false,
  showLessonPicker: showLessonPickerProp,
  onToggleLessonPicker,
  initialLevel = 1,
  // Opened on the track's « Vocabulaire » step: scroll down to it.
  focusVocabulary = false,
  // The pinyin the text opens with (the track sets it per text).
  initialPinyinMode = 'all',
  // In « Nouveaux » mode, the characters already read (no pinyin) instead
  // of the stars and earlier lessons ([hanzi]; null: the usual rule).
  pinyinKnown = null,
  // The track's « Relire » step: the child says she reads the text without
  // pinyin (onConfirmReading, called once).
  onConfirmReading = null,
  // Opened from a lesson's track: the lists show only what this text
  // brings ([hanzi]; null: the whole lesson).
  vocabularyOnly = null,
  // The track's « Lire »: « ✅ J'ai lu la leçon » at the end of the text
  // (Anna, 2026-12-13), then the next step.
  onNextStep = null,
  // The track (Anna, 2026-12-13): no vocabulary under the text.
  hideVocabulary = false,
  // The track's step this text is read for ('lire', 'relire'), kept with
  // each reading in the reading log (readingLog.js); null off the track.
  readingStep = null,
  // Relire (Anna, 2026-12-13): only « 🎵 Aide tonalité » as pinyin option.
  toneOnly = false,
  // Relire: « 🃏 À revoir » with the lesson's words and characters the
  // child tapped (she needed help on them); called with their hanzi.
  onReviewTapped = null,
}) {
  const { convert } = useScriptMode();
  // A lesson has 1 to 3 levels (texts on its theme, see lessonLevels.js);
  // the child picks one with the buttons above the text, level 1 first.
  const levels = useMemo(() => filledLevels(lesson), [lesson?.sourceText, lesson?.extraLevels]);
  const [activeLevel, setActiveLevel] = useState(initialLevel);
  useEffect(() => {
    setActiveLevel(initialLevel);
  }, [lesson?.id, initialLevel]);
  const currentLevel = levels.some((entry) => entry.level === activeLevel) ? activeLevel : 1;
  const currentLevelText = levels.find((entry) => entry.level === currentLevel)?.text || '';
  const [pinyinMode, setPinyinMode] = useState(initialPinyinMode);
  useEffect(() => {
    setPinyinMode(initialPinyinMode);
  }, [lesson?.id, initialLevel, initialPinyinMode]);
  useEffect(() => {
    if (!focusVocabulary) return;
    const timer = window.setTimeout(() => {
      document.querySelector('.lesson-text-vocab')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [focusVocabulary, lesson?.id, initialLevel]);
  const [manuallyToggledIds, setManuallyToggledIds] = useState(() => new Set());
  const [playingSentenceIndex, setPlayingSentenceIndex] = useState(-1);
  const [showWritingSheet, setShowWritingSheet] = useState(false);
  // The picker can be opened from the AppShell header (outside this
  // component's own DOM subtree) when shellHeader is on, so its open state
  // is controlled by the parent in that case; otherwise this component's
  // own (now-hidden) header button manages it locally.
  const [internalShowLessonPicker, setInternalShowLessonPicker] = useState(false);
  const showLessonPicker = shellHeader ? Boolean(showLessonPickerProp) : internalShowLessonPicker;
  const closeLessonPicker = () => {
    if (shellHeader) onToggleLessonPicker?.();
    else setInternalShowLessonPicker(false);
  };
  const [isScrolled, setIsScrolled] = useState(false);
  const [pinyinCapsuleExpanded, setPinyinCapsuleExpanded] = useState(false);
  // Same collapsible-pill pattern as the pinyin cartouche, but this one acts
  // on the vocabulary sections below (not the lesson text itself): tap to
  // reveal Afficher/Masquer, hiding the translation turns the vocab list
  // into a recall quiz (hanzi + pinyin only).
  const [showVocabTranslation, setShowVocabTranslation] = useState(true);
  // Per-card override on top of the global show/hide mode, same shape as
  // manuallyToggledIds for pinyin: tapping a card flips just that card
  // against whatever the global mode currently says.
  const [manuallyToggledVocabIds, setManuallyToggledVocabIds] = useState(() => new Set());
  // The word whose card is open over the page (the magnifier of a line).
  const [cardHanzi, setCardHanzi] = useState('');
  const [translationCapsuleExpanded, setTranslationCapsuleExpanded] = useState(false);
  // The Traduction options only shrink once the page is scrolled past them
  // (their row has reached the top), not as soon as the page moves
  // (review of 2026-12-08). The marker sits just before that row.
  const [translationScrolled, setTranslationScrolled] = useState(false);
  const translationMarkerRef = useRef(null);
  const lessonPickerRef = useRef(null);
  const availableLessons = useMemo(() => {
    if (lessons.length) return getLessonsByOrder(lessons);
    return lesson ? [lesson] : [];
  }, [lesson, lessons]);
  const seenCharsBeforeSet = useMemo(
    () => new Set(getAllSeenCharsBefore(lesson?.id, lessons)),
    [lesson?.id, lessons],
  );

  useEffect(() => {
    if (pinyinMode === 'all' || pinyinMode === 'tone') {
      setManuallyToggledIds(new Set());
    }
  }, [pinyinMode]);

  useEffect(() => {
    setManuallyToggledVocabIds(new Set());
  }, [showVocabTranslation]);

  useEffect(() => {
    const SCROLL_THRESHOLD = 24;
    const handleScroll = () => {
      const scrolled = window.scrollY > SCROLL_THRESHOLD;
      setIsScrolled(scrolled);
      const headerHeight = document.querySelector('.app-shell-header')?.offsetHeight || 0;
      const markerTop = translationMarkerRef.current?.getBoundingClientRect().top;
      const passed = markerTop !== undefined && markerTop <= headerHeight + 1;
      setTranslationScrolled(passed);
      if (!passed) setTranslationCapsuleExpanded(false);
      if (!scrolled) {
        setPinyinCapsuleExpanded(false);
        setTranslationCapsuleExpanded(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!showLessonPicker) return undefined;

    const handlePointerDown = (event) => {
      if (!lessonPickerRef.current?.contains(event.target)) {
        closeLessonPicker();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [showLessonPicker]);

  const cardByHanzi = useMemo(() => {
    const map = new Map();
    (lesson?.cards || []).forEach((card, index) => {
      if (!card?.hanzi) return;
      map.set(card.hanzi, { card, index });
      Array.from(card.hanzi).forEach((char) => {
        if (!map.has(char)) map.set(char, { card, index });
      });
    });
    return map;
  }, [lesson?.cards]);

  const sentences = useMemo(() => {
    const fallback = (lesson?.cards || []).map((card) => card.hanzi).join('。');
    const baseText = currentLevelText || (currentLevel === 1 ? fallback : '');
    return segmentLessonText(baseText);
  }, [lesson?.cards, currentLevelText, currentLevel]);
  // Bonus lines (🗣️ in Notion, lesson.oralLines): shown, never required;
  // tagged « ⭐ Bonus » (their pinyin follows the text's mode).
  const hanOnly = (text) => Array.from(String(text || '')).filter((char) => isChineseChar(char)).join('');
  const bonusLines = useMemo(() => (lesson?.oralLines || []).map(hanOnly).filter(Boolean), [lesson?.oralLines]);
  const isBonusSentence = (sentence) => {
    const han = hanOnly(sentence);
    return Boolean(han) && bonusLines.some((line) => line.includes(han));
  };
  // The pinyin over each character, read in its sentence (不 bú before a
  // 4th tone, 长 in 长头发 cháng...), else the card's.
  const sentenceReadings = useMemo(
    () => sentences.map((sentence) => contextReadings(sentence, Array.from(sentence).map((char) => cardByHanzi.get(char)?.card?.pinyin || ''), { words: lesson?.vocabulary || [] })),
    [sentences, cardByHanzi, lesson?.vocabulary],
  );

  // The reading log (Anna, 2026-12-13): one record per opening of a text,
  // with the time in each pinyin mode, the time spent, whether the end of
  // the text was reached and whether the child validated.
  const profileId = profile?.id;
  const readingRef = useRef(null);
  const endMarkerRef = useRef(null);
  const tappedRef = useRef([]);
  const closeReading = (validated) => {
    const reading = readingRef.current;
    if (!reading) return;
    readingRef.current = null;
    saveReading(profileId, lesson?.id, finishReading(reading, Date.now(), { validated, tapped: tappedRef.current }));
  };
  useEffect(() => {
    if (!lesson?.id) return undefined;
    readingRef.current = startReading({ at: Date.now(), level: currentLevel, step: readingStep, mode: pinyinMode });
    return () => closeReading(false);
    // pinyinMode: only its value at the opening (its changes are logged below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, currentLevel, readingStep, profileId]);
  useEffect(() => {
    if (readingRef.current) readingRef.current = withPinyinMode(readingRef.current, pinyinMode, Date.now());
  }, [pinyinMode]);
  useEffect(() => {
    const onActivity = () => {
      const reading = readingRef.current;
      const now = Date.now();
      if (reading && now - reading.lastActivity >= 1000) readingRef.current = withActivity(reading, now);
    };
    const events = ['pointerdown', 'scroll', 'keydown'];
    events.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, onActivity));
  }, []);
  useEffect(() => {
    const marker = endMarkerRef.current;
    if (!marker || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver((items) => {
      if (items.some((item) => item.isIntersecting) && readingRef.current) {
        readingRef.current = withEndReached(readingRef.current, Date.now());
      }
    });
    observer.observe(marker);
    return () => observer.disconnect();
  }, [lesson?.id, currentLevel, sentences.length]);
  const validateReading = (callback) => () => {
    closeReading(true);
    callback();
  };

  // Tapping the characters of a word one after the other shows the word
  // (Anna, 2026-12-13): the lesson's words first, else the dictionary
  // (loaded at the first tap).
  const [dictionary, setDictionary] = useState(null);
  const [wordTap, setWordTap] = useState({ selection: null, word: null });
  const lessonWordMap = useMemo(() => {
    const map = new Map();
    [...(lesson?.vocabulary || []), ...(lesson?.cards || [])].forEach((item) => {
      if (Array.from(item?.hanzi || '').length > 1 && !map.has(item.hanzi)) {
        map.set(item.hanzi, item.french || item.english || '');
      }
    });
    return map;
  }, [lesson?.vocabulary, lesson?.cards]);
  const dictionaryWords = useMemo(() => {
    const map = new Map();
    (dictionary || []).forEach((entry) => {
      if (Array.from(entry.simplified).length > 1 && !entry.proper && !map.has(entry.simplified)) {
        map.set(entry.simplified, entry.senses.slice(0, 2).join(' ; '));
      }
    });
    return map;
  }, [dictionary]);
  const wordMeaning = (text) => lessonWordMap.get(text) ?? dictionaryWords.get(text);
  const wordLookup = {
    isWord: (text) => wordMeaning(text) !== undefined,
    isPrefix: (text) => [...lessonWordMap.keys(), ...dictionaryWords.keys()].some((word) => word.length > text.length && word.startsWith(text)),
  };
  const handleCharTap = (sentenceIndex, charIndex) => {
    if (!dictionary) loadDictionary().then(setDictionary).catch(() => {});
    const next = tapCharacter(wordTap.selection, Array.from(sentences[sentenceIndex] || ''), sentenceIndex, charIndex, wordLookup);
    setWordTap(next);
    if (readingRef.current) readingRef.current = withTap(readingRef.current, next.word ? 'word' : 'char', Date.now());
    // What she tapped: a lesson word shown whole replaces its characters.
    const char = Array.from(sentences[sentenceIndex] || '')[charIndex];
    setTapped((prev) => {
      const list = prev.filter((item) => item !== char);
      if (next.word && lessonWordMap.has(next.word)) {
        const parts = new Set(Array.from(next.word));
        return [...list.filter((item) => !parts.has(item) && item !== next.word), next.word];
      }
      return cardByHanzi.get(char)?.card?.hanzi === char ? [...list, char] : list;
    });
  };
  const [tapped, setTapped] = useState([]);
  tappedRef.current = tapped;
  useEffect(() => {
    setTapped([]);
  }, [lesson?.id, currentLevel, readingStep]);
  useEffect(() => {
    if (!wordTap.word) return undefined;
    const timer = window.setTimeout(() => setWordTap({ selection: null, word: null }), WORD_GLOSS_MS);
    const onOutside = (event) => {
      if (!event.target.closest?.('.char')) setWordTap({ selection: null, word: null });
    };
    document.addEventListener('pointerdown', onOutside);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [wordTap]);
  useEffect(() => {
    setWordTap({ selection: null, word: null });
  }, [lesson?.id, currentLevel]);

  // Optional multi-character vocabulary words (e.g. 礼貌) authored per
  // lesson - distinct from the per-character writing selection, which now
  // lives on its own screen (LessonWritingSetupPage). Empty for every
  // lesson that hasn't been given word data yet.
  // The same lists under the three texts (Anna, 02/12/2026): every
  // character and word of the lesson, split into its vocabulary and its
  // supplementary vocabulary, whatever level is shown.
  const allLevelsSource = levelTexts(lesson).join('\n');
  const lessonVocabWords = lesson?.vocabulary || [];
  // Every character the lesson teaches is itself a single-hanzi "word" -
  // same principle as the Vocabulaire editor, which lists characters and
  // vocabulary words together. Without this, "Vocabulaire de la leçon"
  // only ever showed the authored multi-character words, never the
  // characters the child just read in the text above.
  // A character can be supplementary too: a vocabularyRef of one character
  // marked supplementary (Leçon 1: 大 家 都 来 数).
  const supplementaryChars = new Set((lesson?.vocabularyRefs || [])
    .filter((ref) => ref?.supplementary && Array.from(ref.hanzi || '').length === 1)
    .map((ref) => ref.hanzi));
  // Characters Anna hid from this lesson's lists stay out of them.
  const characterEntries = withoutHiddenVocab(lesson?.cards || [], lesson?.hiddenVocabulary)
    .map((card) => ({
    id: card.id,
    hanzi: card.hanzi,
    pinyin: card.pinyin,
    french: card.french,
    english: card.english,
    supplementary: supplementaryChars.has(card.hanzi),
  }));
  // Sorted by where each one first appears in the text instead of
  // insertion/authoring order - matches the order the child actually
  // reads them in, and stays correct automatically as the text is edited.
  // Anna's order when the lesson has one (curated lessons), else the text order.
  const onlySet = Array.isArray(vocabularyOnly) ? new Set(vocabularyOnly) : null;
  const listed = [...characterEntries, ...lessonVocabWords].filter((word) => !onlySet || onlySet.has(word.hanzi));
  const coreVocabWords = sortVocabByLessonOrder(
    listed.filter((word) => !word.supplementary),
    lesson?.vocabularyOrder,
    allLevelsSource,
  );
  const supplementaryVocabWords = sortVocabByLessonOrder(
    listed.filter((word) => word.supplementary),
    lesson?.vocabularyOrder,
    allLevelsSource,
  );

  const playSentence = async (sentence, sentenceIndex) => {
    if (!sentence || playingSentenceIndex >= 0) return;
    setPlayingSentenceIndex(sentenceIndex);
    const chars = Array.from(sentence).filter((char) => isChineseChar(char));

    for (const char of chars) {
      const entry = cardByHanzi.get(char);
      const card = entry?.card;
      if (card?.audioUrl) {
        await playAudioUrl(card.audioUrl);
      } else {
        await speakText(char);
      }
      await wait(120);
    }

    setPlayingSentenceIndex(-1);
  };

  const toggleCharPinyin = (cardId) => {
    setManuallyToggledIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };

  const knownSet = pinyinKnown ? new Set(pinyinKnown) : null;
  const shouldShowPinyin = (card, status) => {
    if (!card || card.pinyinEnabled === false) return false;
    if (manuallyToggledIds.has(card.id)) return true;
    if (pinyinMode === 'all') return true;
    if (pinyinMode === 'new' && knownSet) return !Array.from(String(card.hanzi || '')).every((char) => knownSet.has(char));
    if (pinyinMode === 'new') return status === 'new';
    return false;
  };

  const toggleVocabTranslation = (wordId) => {
    setManuallyToggledVocabIds((prev) => {
      const next = new Set(prev);
      if (next.has(wordId)) next.delete(wordId);
      else next.add(wordId);
      return next;
    });
  };

  // The pinyin of a vocabulary line, after the pinyin mode of the text:
  // all, only the words with a new character, only the tone marks, none.
  const TONE_MARKS = ['¯', '´', 'ˇ', '`'];
  const vocabPinyin = (word) => {
    if (pinyinMode === 'none') return '';
    if (pinyinMode === 'new') {
      const isNew = Array.from(word.hanzi || '').some((char) => {
        const card = cardByHanzi.get(char)?.card;
        return card && getCharacterStatus(lesson.id, card, progressMap, seenCharsBeforeSet) === 'new';
      });
      return isNew ? wordPinyinInContext(word.hanzi, word.pinyin) : '';
    }
    if (pinyinMode === 'tone') {
      return wordPinyinInContext(word.hanzi, word.pinyin)
        .split(' ')
        .map((syllable) => {
          const { tone } = extractToneAccent(syllable);
          return tone >= 1 && tone <= 4 ? TONE_MARKS[tone - 1] : '·';
        })
        .join(' ');
    }
    return wordPinyinInContext(word.hanzi, word.pinyin);
  };

  const hasVocabLists = coreVocabWords.length > 0 || supplementaryVocabWords.length > 0;
  // Relire: one switch, no pinyin ⇄ tone marks only.
  const toneToggle = (
    <button
      type="button"
      className={`lesson-text-tone-toggle ui-pressable${pinyinMode === 'tone' ? ' active' : ''}`}
      aria-pressed={pinyinMode === 'tone'}
      onClick={() => setPinyinMode((mode) => (mode === 'tone' ? 'none' : 'tone'))}
    >
      <span aria-hidden="true">🎵</span> Aide tonalité
    </button>
  );
  // Once the page is scrolled, the Pinyin and Traduction pills sit side by
  // side under the header, over the text and over the vocabulary lists
  // alike (two sticky rows, one per part, with the same content). One opens
  // at a time; its options take the line below. `place` keeps the radio
  // names of the two rows apart.
  const renderFloatingControls = (place, withTranslation = true) => (
    <>
      <button
        type="button"
        className="pinyin-float-btn ui-pressable"
        onClick={() => {
          setPinyinCapsuleExpanded((prev) => !prev);
          setTranslationCapsuleExpanded(false);
        }}
        aria-label="Options pinyin"
        aria-expanded={pinyinCapsuleExpanded}
      >
        <span aria-hidden="true">🔤</span> Pinyin
      </button>
      {hasVocabLists && withTranslation ? (
        <button
          type="button"
          className="pinyin-float-btn ui-pressable"
          onClick={() => {
            setTranslationCapsuleExpanded((prev) => !prev);
            setPinyinCapsuleExpanded(false);
          }}
          aria-label="Options traduction"
          aria-expanded={translationCapsuleExpanded}
        >
          <span aria-hidden="true">🌐</span> Traduction
        </button>
      ) : null}
      {pinyinCapsuleExpanded && toneOnly ? (
        <div className="pinyin-toggle lesson-text-floating-options">{toneToggle}</div>
      ) : pinyinCapsuleExpanded ? (
        <div className="pinyin-toggle lesson-text-floating-options" role="radiogroup" aria-label="Mode pinyin">
          <label className="toggle-option">
            <input type="radio" name={`pinyinMode-${place}`} value="all" checked={pinyinMode === 'all'} onChange={() => setPinyinMode('all')} />
            <span className="radio-label"><span className="radio-icon">🟢</span>Tous les pinyin</span>
          </label>
          <label className="toggle-option">
            <input type="radio" name={`pinyinMode-${place}`} value="new" checked={pinyinMode === 'new'} onChange={() => setPinyinMode('new')} />
            <span className="radio-label"><span className="radio-icon">🆕</span>Nouveaux</span>
          </label>
          <label className="toggle-option">
            <input type="radio" name={`pinyinMode-${place}`} value="tone" checked={pinyinMode === 'tone'} onChange={() => setPinyinMode('tone')} />
            <span className="radio-label"><span className="radio-icon">🎵</span>Aide tonalité</span>
          </label>
          <label className="toggle-option">
            <input type="radio" name={`pinyinMode-${place}`} value="none" checked={pinyinMode === 'none'} onChange={() => setPinyinMode('none')} />
            <span className="radio-label"><span className="radio-icon">⚪</span>Aucun</span>
          </label>
        </div>
      ) : null}
      {hasVocabLists && withTranslation && translationCapsuleExpanded ? (
        <div className="pinyin-toggle lesson-text-floating-options" role="radiogroup" aria-label="Mode traduction">
          <label className="toggle-option">
            <input type="radio" name={`vocabTranslationMode-${place}`} value="shown" checked={showVocabTranslation} onChange={() => setShowVocabTranslation(true)} />
            <span className="radio-label"><span className="radio-icon">🟢</span>Afficher la traduction</span>
          </label>
          <label className="toggle-option">
            <input type="radio" name={`vocabTranslationMode-${place}`} value="hidden" checked={!showVocabTranslation} onChange={() => setShowVocabTranslation(false)} />
            <span className="radio-label"><span className="radio-icon">⚪</span>Masquer la traduction</span>
          </label>
        </div>
      ) : null}
    </>
  );

  const renderVocabWord = (word) => {
    const characters = Array.from(word.hanzi || '');
    const seenChars = new Set();
    // Every character here must show up, even one whose card has no
    // translation yet - dropping it would make the breakdown silently
    // incomplete instead of just showing a gap.
    const breakdown = characters.length > 1
      ? characters
          .filter((char) => {
            if (seenChars.has(char)) return false;
            seenChars.add(char);
            return true;
          })
          .map((char) => ({
            char,
            meaning: cardByHanzi.get(char)?.card?.french || cardByHanzi.get(char)?.card?.english || '',
          }))
      : [];
    // A tapped word shows or hides its pinyin and its translation together
    // (Anna's review of 2026-12-08); the others follow the page's settings.
    const tapped = manuallyToggledVocabIds.has(word.id);
    const isRevealed = tapped ? !showVocabTranslation : showVocabTranslation;
    const pinyinText = tapped ? (isRevealed ? wordPinyinInContext(word.hanzi, word.pinyin) : '') : vocabPinyin(word);
    return (
      <div key={word.id} className="vocab-row-wrap">
      <button
        type="button"
        className="vocab-row ui-pressable"
        title={`${word.hanzi} - clique pour ${isRevealed ? 'cacher' : 'voir'} le pinyin et la traduction`}
        aria-pressed={isRevealed}
        onClick={() => toggleVocabTranslation(word.id)}
      >
        <div className="vocab-row-main">
          <span className="vocab-row-hanzi">{convert(word.hanzi)}</span>
          {pinyinText ? <span className={`vocab-row-pinyin${pinyinMode === 'tone' ? ' vocab-row-tones' : ''}`}>{pinyinText}</span> : null}
          {isRevealed ? (
            <span className="vocab-row-meaning">{word.french || word.english || ''}</span>
          ) : null}
        </div>
        {isRevealed && breakdown.length > 0 ? (
          <div className="vocab-row-breakdown">
            {breakdown.map((item, index) => (
              <span key={item.char} className="vocab-row-breakdown-item">
                {index > 0 ? <span className="vocab-row-breakdown-sep" aria-hidden="true">；</span> : null}
                {convert(item.char)} {item.meaning}
              </span>
            ))}
          </div>
        ) : null}
      </button>
      <button
        type="button"
        className="vocab-row-card-btn ui-pressable"
        onClick={() => setCardHanzi(word.hanzi)}
        aria-label={`Ouvrir la fiche de ${word.hanzi}`}
        title="Ouvrir la fiche"
      >
        🔍
      </button>
      </div>
    );
  };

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
                <span className="lesson-text-mode-label">Leçon</span>
                <h3 className="lesson-title lesson-text-card-title">{lesson?.title || 'Lecon'}</h3>
              </div>
              <button
                type="button"
                className="change-lesson-btn icon-only ui-pressable"
                onClick={() => setInternalShowLessonPicker((prev) => !prev)}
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
          </div>
          )}

          {showLessonPicker ? (
            <div
              className="lesson-picker-dropdown lesson-picker-dropdown-standalone"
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
                    closeLessonPicker();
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

          <div className="lesson-text-content">
          <section className="text-source-section">
            <div className="lesson-section-marker-row">
              <span className="lesson-section-marker">① Lis la leçon</span>
              {onEditLesson ? (
                <button
                  type="button"
                  className="lesson-edit-btn ui-pressable"
                  onClick={onEditLesson}
                  aria-label="Éditer cette leçon"
                  title="Éditer cette leçon"
                >
                  <span aria-hidden="true">✏️</span>
                </button>
              ) : null}
              <button
                type="button"
                className="lesson-edit-btn ui-pressable"
                onClick={() => setShowWritingSheet(true)}
                aria-label="Imprimer une feuille d'écriture"
                title="Imprimer une feuille d'écriture"
              >
                <span aria-hidden="true">🖨️</span>
              </button>
            </div>
            {levels.length > 1 ? (
              <div className="lesson-level-tabs" role="tablist" aria-label="Niveaux de la leçon">
                {levels.map((entry) => (
                  <button
                    key={entry.level}
                    type="button"
                    role="tab"
                    aria-selected={entry.level === currentLevel}
                    className={`lesson-level-tab ui-pressable${entry.level === currentLevel ? ' active' : ''}`}
                    onClick={() => {
                      setActiveLevel(entry.level);
                      setPlayingSentenceIndex(-1);
                    }}
                  >
                    Niveau {entry.level}
                  </button>
                ))}
              </div>
            ) : null}
            {isScrolled ? (
              <div className="lesson-text-top-row lesson-text-sticky-instructions lesson-text-floating-controls">
                {renderFloatingControls('text', translationScrolled)}
              </div>
            ) : toneOnly ? (
              <div className="lesson-text-top-row lesson-text-sticky-instructions">
                <div className="pinyin-toggle">{toneToggle}</div>
              </div>
            ) : (
              <div className="lesson-text-top-row lesson-text-sticky-instructions">
                <div className="pinyin-toggle" role="radiogroup" aria-label="Mode pinyin">
                  <label className="toggle-option">
                    <input type="radio" name="pinyinMode" value="all" checked={pinyinMode === 'all'} onChange={() => setPinyinMode('all')} />
                    <span className="radio-label"><span className="radio-icon">🟢</span>Tous les pinyin</span>
                  </label>
                  <label className="toggle-option">
                    <input type="radio" name="pinyinMode" value="new" checked={pinyinMode === 'new'} onChange={() => setPinyinMode('new')} />
                    <span className="radio-label"><span className="radio-icon">🆕</span>Nouveaux</span>
                  </label>
                  <label className="toggle-option">
                    <input type="radio" name="pinyinMode" value="tone" checked={pinyinMode === 'tone'} onChange={() => setPinyinMode('tone')} />
                    <span className="radio-label"><span className="radio-icon">🎵</span>Aide tonalité</span>
                  </label>
                  <label className="toggle-option">
                    <input type="radio" name="pinyinMode" value="none" checked={pinyinMode === 'none'} onChange={() => setPinyinMode('none')} />
                    <span className="radio-label"><span className="radio-icon">⚪</span>Aucun pinyin</span>
                  </label>
                </div>
              </div>
            )}
            <div className="text-display">
              {sentences.map((sentence, sentenceIndex) => (
                <div key={`${sentence}-${sentenceIndex}`} className={`sentence-line${isBonusSentence(sentence) ? ' is-bonus' : ''}`}>
                  {isBonusSentence(sentence) ? <span className="sentence-bonus-tag">⭐ Bonus</span> : null}
                  <div className="sentence-content">
                    {groupWithPunctuation(sentence).map((group) => (
                    <span key={`${sentenceIndex}-g${group.start}`} className="sentence-group">
                    {group.chars.map(({ char, charIndex }) => {
                      const key = `${sentenceIndex}-${charIndex}`;
                      if (!isChineseChar(char)) {
                        return (
                          <span key={key} className="punctuation">
                            {char}
                          </span>
                        );
                      }

                      const entry = cardByHanzi.get(char);
                      const card = entry?.card;
                      if (!card) {
                        return <span key={key}>{char}</span>;
                      }

                      const status = getCharacterStatus(lesson.id, card, progressMap, seenCharsBeforeSet);
                      const showPinyin = shouldShowPinyin(card, status);
                      const tooltip = [card?.french, card?.english].filter(Boolean).join(' · ');

                      let pinyinSlot = '\u00A0';
                      let toneClass = '';
                      const reading = sentenceReadings[sentenceIndex]?.[charIndex] || formatPinyinDisplay(card.pinyin || '');
                      if (showPinyin) {
                        pinyinSlot = reading;
                      } else if (pinyinMode === 'tone' && !manuallyToggledIds.has(card.id) && card.pinyinEnabled !== false) {
                        const { accent, tone } = extractToneAccent(reading);
                        pinyinSlot = accent;
                        toneClass = ` char-tone-only char-tone-${tone}`;
                      }

                      const selection = wordTap.word ? wordTap.selection : null;
                      const inWord = Boolean(selection) && selection.sentence === sentenceIndex
                        && charIndex >= selection.start && charIndex <= selection.end;
                      const wordStart = inWord && charIndex === selection.start;
                      return (
                        <span
                          key={key}
                          className={`char ${status}${inWord ? ' char-word-selected' : ''}`}
                          title={tooltip || 'Traduction non disponible'}
                          onClick={() => {
                            toggleCharPinyin(card.id);
                            handleCharTap(sentenceIndex, charIndex);
                          }}
                        >
                          {wordStart ? (
                            <span className="char-gloss-popover char-word-popover" role="tooltip">
                              <span className="char-word-popover-hanzi">{convert(wordTap.word)}</span>
                              <strong>{Array.from({ length: selection.end - selection.start + 1 }, (_, offset) => sentenceReadings[sentenceIndex]?.[selection.start + offset] || '').filter(Boolean).join(' ')}</strong>
                              <span>{wordMeaning(wordTap.word) || 'Traduction non disponible'}</span>
                            </span>
                          ) : null}
                          <span className={`char-pinyin-slot${toneClass}`}>
                            {pinyinSlot}
                          </span>
                          <CharacterGlossChar
                            char={char}
                            entry={{ pinyin: card.pinyin, french: card.french, english: card.english, traditional: getTraditionalChar(char) }}
                            trigger="hover"
                            className="char-hanzi"
                            hidePopover={inWord}
                          />
                        </span>
                      );
                    })}
                    </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div ref={endMarkerRef} className="lesson-text-end-marker" aria-hidden="true" />
            {onConfirmReading ? (
              <div className="lesson-text-reading-check">
                <button
                  type="button"
                  className="lesson-text-reading-check-btn ui-pressable"
                  onClick={validateReading(onConfirmReading)}
                >
                  ✅ Je sais lire sans pinyin
                </button>
                {onReviewTapped && tapped.length > 0 ? (
                  <button
                    type="button"
                    className="lesson-text-reading-check-btn lesson-text-review-btn ui-pressable"
                    onClick={() => {
                      closeReading(false);
                      onReviewTapped(tapped);
                    }}
                  >
                    🃏 À revoir : {tapped.map((item) => convert(item)).join(' · ')}
                  </button>
                ) : null}
              </div>
            ) : onNextStep ? (
              <div className="lesson-text-reading-check">
                <button type="button" className="lesson-text-reading-check-btn lesson-text-next-btn ui-pressable" onClick={validateReading(onNextStep)}>
                  ✅ J'ai lu la leçon
                </button>
              </div>
            ) : null}
          </section>


          {!hideVocabulary && (coreVocabWords.length > 0 || supplementaryVocabWords.length > 0) ? (
            <>
              {/* Between the text and the lists: the translation options in
                  place at the top of the page; once scrolled, the same
                  Pinyin + Traduction pills as over the text. */}
              <div ref={translationMarkerRef} aria-hidden="true" />
              <div className={`lesson-text-top-row lesson-text-sticky-instructions lesson-text-vocab-toggle-row${translationScrolled ? ' lesson-text-floating-controls' : ''}`}>
                {translationScrolled ? renderFloatingControls('vocab') : (
                  <div className="pinyin-toggle" role="radiogroup" aria-label="Mode traduction">
                    <label className="toggle-option">
                      <input type="radio" name="vocabTranslationMode" value="shown" checked={showVocabTranslation} onChange={() => setShowVocabTranslation(true)} />
                      <span className="radio-label"><span className="radio-icon">🟢</span>Afficher la traduction</span>
                    </label>
                    <label className="toggle-option">
                      <input type="radio" name="vocabTranslationMode" value="hidden" checked={!showVocabTranslation} onChange={() => setShowVocabTranslation(false)} />
                      <span className="radio-label"><span className="radio-icon">⚪</span>Masquer la traduction</span>
                    </label>
                  </div>
                )}
              </div>

              {coreVocabWords.length > 0 ? (
                <section className="vocabulary-section lesson-text-vocab">
                  <div className="vocab-section-header">
                    <span className="lesson-section-marker">② Vocabulaire de la leçon</span>
                    <span className="vocab-count">
                      {coreVocabWords.length} mot{coreVocabWords.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="vocabulary-list">{coreVocabWords.map(renderVocabWord)}</div>
                </section>
              ) : null}

              {supplementaryVocabWords.length > 0 ? (
                <section className="vocabulary-section lesson-text-vocab">
                  <div className="vocab-section-header">
                    <span className="lesson-section-marker">③ Vocabulaire supplémentaire</span>
                    <span className="vocab-count">
                      {supplementaryVocabWords.length} mot{supplementaryVocabWords.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="vocabulary-list">{supplementaryVocabWords.map(renderVocabWord)}</div>
                </section>
              ) : null}
            </>
          ) : null}
          </div>
        </article>
      </div>
      {cardHanzi ? (
        <WordCardPopover
          key={cardHanzi}
          hanzi={cardHanzi}
          lessonWords={[...coreVocabWords, ...supplementaryVocabWords, ...(lesson?.vocabulary || [])]}
          onClose={() => setCardHanzi('')}
        />
      ) : null}
      {showWritingSheet ? (
        <LessonWritingSheet lesson={lesson} onClose={() => setShowWritingSheet(false)} />
      ) : null}
    </section>
  );
}
