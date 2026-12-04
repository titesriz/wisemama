import { useEffect, useMemo, useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import SuccessBurst from './SuccessBurst.jsx';
import LessonTextView from './LessonTextView.jsx';
import { useLessons } from '../context/LessonsContext.jsx';
import { isBackOffice } from '../config.js';
import { generateLessonFlashcards } from '../lib/flashcardGeneration.js';
import { buildLessonsSyncEnvelope, extractLessonsFromPayload, isSyncEnvelope } from '../lib/lessonSyncFormat.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { normalizeLessonText, segmentLessonText } from '../lib/lessonTextSegmentation.js';
import { sortVocabByTextAppearance, charactersSeenBefore, buildLessonWordSet, moveInLessonOrder } from '../lib/vocabularyOrder.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { getLessonsByOrder, normalizeLessonOrder } from '../utils/lessons/lessonOrder.js';
import { getAllWords as getAllVocabWords, upsertWord as upsertVocabWord } from '../utils/database/vocabularyDB.js';
import { checkLesson } from '../lib/lessonChecks.js';
import { MAX_LEVELS, levelOfRef, levelTexts as lessonLevelTexts } from '../lib/lessonLevels.js';

// The editor keeps one text per level (level 1 = sourceText), all three
// always present, empty when unused.
function padLevelTexts(lesson) {
  const texts = lesson ? lessonLevelTexts(lesson) : [];
  return Array.from({ length: MAX_LEVELS }, (_, index) => texts[index] || '');
}

function isHanziOnly(value) {
  return /^[㐀-鿿]+$/.test(String(value || '').trim());
}

function makeDraftCardId() {
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const CJK_CHAR_RE = /[\u3400-\u9fff\uf900-\ufaff]/u;
const PUNCTUATION_RE = /[，。！？；：、,.!?;:()（）《》〈〉「」『』“”"'\-—…]/u;

function keepChinesePunctuationAndLines(raw = '') {
  const text = String(raw || '').replace(/\r\n?/g, '\n');
  let out = '';
  for (const char of text) {
    if (char === '\n') {
      out += '\n';
      continue;
    }
    if (CJK_CHAR_RE.test(char) || PUNCTUATION_RE.test(char) || /\s/.test(char)) {
      out += char;
    }
  }
  return out;
}

function normalizeSourceByLine(raw = '') {
  return keepChinesePunctuationAndLines(raw)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanPunctuation(raw = '') {
  return String(raw || '')
    .replace(/[,;]/g, '，')
    .replace(/[.]/g, '。')
    .replace(/[!]/g, '！')
    .replace(/[?]/g, '？');
}

function extractUniqueChars(raw = '') {
  const seen = new Set();
  const ordered = [];
  for (const char of Array.from(String(raw || ''))) {
    if (!/[\u3400-\u9fff\uf900-\ufaff]/u.test(char)) continue;
    if (seen.has(char)) continue;
    seen.add(char);
    ordered.push(char);
  }
  return ordered;
}

function listToCsv(input) {
  if (!Array.isArray(input)) return '';
  if (input.length && typeof input[0] === 'object') {
    return input.map((item) => item?.hanzi).filter(Boolean).join(', ');
  }
  return input.join(', ');
}

function csvToRelatedWords(input) {
  return String(input || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);
}

function cardCompleteness(card) {
  if (!card) return 0;
  let score = 0;
  if (card.hanzi) score += 15;
  if (card.pinyin) score += 20;
  if (card.french || card.translation?.fr) score += 30;
  if (card.english || card.translation?.en) score += 15;
  if (card.audioUrl) score += 15;
  if (card.imageUrl) score += 5;
  return score;
}

function isChineseChar(char) {
  return /[\u3400-\u9fff\uf900-\ufaff]/u.test(char);
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image_load_failed'));
    };
    image.src = url;
  });
}

function preprocessImageCanvas(image, { contrast = 1.4, threshold = 170 } = {}) {
  const maxWidth = 1800;
  const ratio = image.width > maxWidth ? maxWidth / image.width : 1;
  const width = Math.max(1, Math.floor(image.width * ratio));
  const height = Math.max(1, Math.floor(image.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(image, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const contrasted = (gray - 128) * contrast + 128;
    const bw = contrasted < threshold ? 0 : 255;
    data[i] = bw;
    data[i + 1] = bw;
    data[i + 2] = bw;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function copyImageToCanvas(image) {
  const maxWidth = 1800;
  const ratio = image.width > maxWidth ? maxWidth / image.width : 1;
  const width = Math.max(1, Math.floor(image.width * ratio));
  const height = Math.max(1, Math.floor(image.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.drawImage(image, 0, 0, width, height);
  return canvas;
}

function splitCanvasIntoLineBlocks(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const rowInk = new Array(height).fill(0);

  for (let y = 0; y < height; y += 1) {
    let count = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      if (data[idx] < 200) count += 1;
    }
    rowInk[y] = count;
  }

  const minInk = Math.max(4, Math.floor(width * 0.006));
  const ranges = [];
  let start = -1;
  for (let y = 0; y < height; y += 1) {
    if (rowInk[y] >= minInk && start < 0) start = y;
    if (rowInk[y] < minInk && start >= 0) {
      ranges.push([start, y - 1]);
      start = -1;
    }
  }
  if (start >= 0) ranges.push([start, height - 1]);

  const merged = [];
  const gapMax = 10;
  const minBlockHeight = 18;
  ranges.forEach((range) => {
    if (!merged.length) {
      merged.push(range);
      return;
    }
    const prev = merged[merged.length - 1];
    if (range[0] - prev[1] <= gapMax) {
      prev[1] = range[1];
    } else {
      merged.push(range);
    }
  });

  const blocks = merged
    .filter(([y1, y2]) => y2 - y1 + 1 >= minBlockHeight)
    .map(([y1, y2]) => {
      const margin = 12;
      const top = Math.max(0, y1 - margin);
      const bottom = Math.min(height, y2 + margin);
      const h = Math.max(1, bottom - top);
      const block = document.createElement('canvas');
      block.width = width;
      block.height = h;
      const bctx = block.getContext('2d');
      if (bctx) bctx.drawImage(canvas, 0, top, width, h, 0, 0, width, h);
      return block;
    });

  return blocks.slice(0, 24);
}

export default function LessonEditorBeta({ onBack, onSelectLesson, initialLessonId = '', initialCardHanzi = '', viewMode = 'all' }) {
  const {
    lessons,
    createLesson,
    updateLesson,
    duplicateLesson,
    removeLesson,
    replaceLessons,
    canEditPublishedLesson,
    getPacks,
    repo,
  } = useLessons();
  const sounds = useUiSounds();

  const importRef = useRef(null);

  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [title, setTitle] = useState('');
  const [lessonOrder, setLessonOrder] = useState('');
  const [description, setDescription] = useState('');
  // One text per level; the text field edits the level of the open tab.
  const [levelTexts, setLevelTexts] = useState(() => padLevelTexts(null));
  const [activeLevelIndex, setActiveLevelIndex] = useState(0);
  const sourceText = levelTexts[activeLevelIndex];
  const setSourceText = (value) => {
    setLevelTexts((prev) => prev.map((text, index) => (index === activeLevelIndex ? value : text)));
  };
  const allLevelsSource = levelTexts.filter((text) => text.trim()).join('\n');
  const [rawOcrText, setRawOcrText] = useState('');
  const [cardsDraft, setCardsDraft] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [ocrPsm, setOcrPsm] = useState('6');
  const [ocrUsePreprocess, setOcrUsePreprocess] = useState(true);
  const [ocrUseLineBlocks, setOcrUseLineBlocks] = useState(true);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [showAllPinyin, setShowAllPinyin] = useState(false);
  const [showNewCharsOnly, setShowNewCharsOnly] = useState(false);
  const [structuredMode, setStructuredMode] = useState(true);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('success');
  const [statusTick, setStatusTick] = useState(0);
  const [vocabQuery, setVocabQuery] = useState('');
  const [newWordPinyin, setNewWordPinyin] = useState('');
  const [newWordFrench, setNewWordFrench] = useState('');
  const [newWordEnglish, setNewWordEnglish] = useState('');
  const [showChildPreview, setShowChildPreview] = useState(false);

  const selectedLesson = useMemo(
    () => lessons.find((lesson) => lesson.id === selectedLessonId) || null,
    [lessons, selectedLessonId],
  );
  // Published lessons ship with the app and are read-only here: the way to
  // change one is to duplicate it into a personal lesson. In the back office
  // they are edited in place and saved to the pack files of the repo.
  const isPublishedSelection = Boolean(selectedLesson?.published);
  const readOnly = isPublishedSelection && !canEditPublishedLesson(selectedLessonId);
  const selectedPackName = isPublishedSelection
    ? getPacks().find((pack) => pack.id === selectedLesson?.packId)?.name || selectedLesson?.packId
    : '';
  const orderedLessons = useMemo(() => getLessonsByOrder(lessons), [lessons]);

  const uniqueChars = useMemo(() => extractUniqueChars(sourceText), [sourceText]);
  const allUniqueChars = useMemo(() => extractUniqueChars(allLevelsSource), [allLevelsSource]);
  const sentenceList = useMemo(() => segmentLessonText(sourceText), [sourceText]);

  const cardsByHanzi = useMemo(() => {
    const map = new Map();
    cardsDraft.forEach((card, idx) => {
      if (!card?.hanzi) return;
      if (!map.has(card.hanzi)) map.set(card.hanzi, { card, idx });
      Array.from(card.hanzi).forEach((char) => {
        if (!map.has(char)) map.set(char, { card, idx });
      });
    });
    return map;
  }, [cardsDraft]);

  const currentCard = cardsDraft[currentCardIndex] || null;

  const lessonKnownChars = useMemo(
    () => new Set(cardsDraft.map((card) => card.hanzi).filter(Boolean)),
    [cardsDraft],
  );
  const vocabularyRefs = selectedLesson?.vocabularyRefs || [];
  const vocabRefHanziSet = useMemo(
    () => new Set(vocabularyRefs.map((entry) => entry.hanzi)),
    [vocabularyRefs],
  );
  // Sorted by where each word first appears in the text being edited,
  // instead of insertion order - stays correct automatically as sourceText
  // changes, no manual reordering needed.
  // Only the words of the level being edited.
  const sortedVocabulary = useMemo(
    () => sortVocabByTextAppearance(
      (selectedLesson?.vocabulary || []).filter((word) => levelOfRef(word) === activeLevelIndex + 1),
      sourceText,
    ),
    [selectedLesson?.vocabulary, sourceText, activeLevelIndex],
  );
  // Supplementary = allowed to introduce characters the lesson doesn't
  // teach yet; they get folded into characterRefs instead of being dropped.
  const [addAsSupplementary, setAddAsSupplementary] = useState(false);

  const vocabCandidates = useMemo(() => {
    // Typed pinyin rarely has tone marks or syllable spaces ("bizi"), while
    // stored pinyin always does ("bí zi") - strip both sides down to plain
    // ASCII so a search matches the way a parent actually types.
    const normalizePinyin = (value) =>
      String(value || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\s+/g, '')
        .toLowerCase();
    const query = vocabQuery.trim().toLowerCase();
    const queryPinyin = normalizePinyin(vocabQuery);
    if (!query) return [];
    return getAllVocabWords()
      .filter((word) => !vocabRefHanziSet.has(word.hanzi))
      .filter((word) => addAsSupplementary || Array.from(word.hanzi || '').every((char) => lessonKnownChars.has(char)))
      .filter((word) =>
        word.hanzi.includes(query) ||
        normalizePinyin(word.pinyin).includes(queryPinyin) ||
        (word.french || '').toLowerCase().includes(query) ||
        (word.english || '').toLowerCase().includes(query),
      )
      .slice(0, 8);
  }, [vocabQuery, vocabRefHanziSet, lessonKnownChars, addAsSupplementary]);

  // Vocabulary edits save immediately (unlike title/sourceText, which wait
  // for the Sauvegarder button) and can now change which characters the
  // lesson teaches (supplementary words), so cardsDraft - and only
  // cardsDraft, not the unsaved text/title fields - is resynced from the
  // freshly saved lesson right after.
  const syncCardsDraftFrom = (expandedLesson) => {
    if (expandedLesson) setCardsDraft(expandedLesson.cards || []);
  };

  const addVocabWord = (hanzi) => {
    if (!selectedLessonId || !hanzi || vocabRefHanziSet.has(hanzi)) return;
    if (readOnly) {
      applyStatus('Lecon publiee : duplique-la pour la modifier.', 'error');
      return;
    }
    const updated = updateLesson(selectedLessonId, {
      vocabularyRefs: [...vocabularyRefs, { hanzi, supplementary: addAsSupplementary, level: activeLevelIndex + 1 }],
    });
    syncCardsDraftFrom(updated);
    setVocabQuery('');
    applyStatus(`Mot de vocabulaire ajoute au niveau ${activeLevelIndex + 1}.`);
  };

  // Characters hidden from the lesson's lists and fiches (they stay in its
  // texts and cards). Hint: the earlier lesson where each one was seen.
  const hiddenVocabulary = selectedLesson?.hiddenVocabulary || [];
  const seenBefore = useMemo(
    () => (selectedLesson ? charactersSeenBefore(selectedLesson, orderedLessons) : new Map()),
    [selectedLesson, orderedLessons],
  );
  const toggleHiddenCharacter = (hanzi) => {
    if (!selectedLessonId) return;
    if (readOnly) {
      applyStatus('Lecon publiee : duplique-la pour la modifier.', 'error');
      return;
    }
    const hide = !hiddenVocabulary.includes(hanzi);
    const next = hide ? [...hiddenVocabulary, hanzi] : hiddenVocabulary.filter((char) => char !== hanzi);
    const updated = updateLesson(selectedLessonId, { hiddenVocabulary: next });
    if (updated) syncCardsDraftFrom(updated);
    applyStatus(hide ? `${hanzi} masqué des listes et des fiches.` : `${hanzi} de nouveau dans les listes.`);
  };

  // The order of the lesson's fiches (and of its vocabulary lists), as the
  // child sees it; moving one saves the whole order (lesson.vocabularyOrder),
  // like hiding a character. Empty order = the order of the texts.
  const ficheOrder = useMemo(() => (selectedLesson ? buildLessonWordSet(selectedLesson) : []), [selectedLesson]);
  const hasCuratedOrder = Boolean(selectedLesson?.vocabularyOrder?.length);
  const saveFicheOrder = (order, message) => {
    if (!selectedLessonId) return;
    if (readOnly) {
      applyStatus('Lecon publiee : duplique-la pour la modifier.', 'error');
      return;
    }
    const updated = updateLesson(selectedLessonId, { vocabularyOrder: order });
    if (updated) syncCardsDraftFrom(updated);
    applyStatus(message);
  };
  const moveFiche = (hanzi, delta) => {
    const order = moveInLessonOrder(selectedLesson, hanzi, delta);
    if (order) saveFicheOrder(order, `${hanzi} déplacé ${delta < 0 ? 'plus tôt' : 'plus tard'}.`);
  };

  const removeVocabWord = (hanzi) => {
    if (!selectedLessonId) return;
    if (readOnly) {
      applyStatus('Lecon publiee : duplique-la pour la modifier.', 'error');
      return;
    }
    const updated = updateLesson(selectedLessonId, { vocabularyRefs: vocabularyRefs.filter((ref) => ref.hanzi !== hanzi) });
    syncCardsDraftFrom(updated);
    applyStatus('Mot de vocabulaire retire.');
  };

  const trimmedVocabQuery = vocabQuery.trim();
  const canOfferNewWord =
    selectedLessonId &&
    isHanziOnly(trimmedVocabQuery) &&
    !vocabRefHanziSet.has(trimmedVocabQuery) &&
    !getAllVocabWords().some((word) => word.hanzi === trimmedVocabQuery) &&
    (addAsSupplementary || Array.from(trimmedVocabQuery).every((char) => lessonKnownChars.has(char))) &&
    vocabCandidates.length === 0;

  const createAndAddWord = () => {
    const hanzi = trimmedVocabQuery;
    if (!hanzi || !selectedLessonId) return;
    if (readOnly) {
      applyStatus('Lecon publiee : duplique-la pour la modifier.', 'error');
      return;
    }
    if (!newWordPinyin.trim() && !newWordFrench.trim() && !newWordEnglish.trim()) {
      applyStatus('Ajoute au moins le pinyin ou une traduction.', 'error');
      return;
    }
    upsertVocabWord(hanzi, {
      pinyin: newWordPinyin.trim(),
      french: newWordFrench.trim(),
      english: newWordEnglish.trim(),
      appearsInLessons: [selectedLessonId],
      sources: ['manual'],
    });
    const updated = updateLesson(selectedLessonId, {
      vocabularyRefs: [...vocabularyRefs, { hanzi, supplementary: addAsSupplementary, level: activeLevelIndex + 1 }],
    });
    syncCardsDraftFrom(updated);
    setVocabQuery('');
    setNewWordPinyin('');
    setNewWordFrench('');
    setNewWordEnglish('');
    applyStatus(`${hanzi} cree et ajoute a la leçon.`);
  };

  useEffect(() => {
    setCurrentCardIndex((prev) => {
      if (!cardsDraft.length) return 0;
      if (prev < 0) return 0;
      if (prev > cardsDraft.length - 1) return cardsDraft.length - 1;
      return prev;
    });
  }, [cardsDraft.length]);

  useEffect(() => {
    const onKey = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || event.target?.isContentEditable) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setCurrentCardIndex((prev) => Math.max(0, prev - 1));
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setCurrentCardIndex((prev) => Math.min(cardsDraft.length - 1, prev + 1));
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveLesson();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'g') {
        event.preventDefault();
        regenerateCards();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Quality checks, recomputed as the draft changes. Errors block saving,
  // warnings are listed and each one leads to the place to fix.
  const issues = useMemo(
    () =>
      checkLesson({
        title,
        order: lessonOrder,
        sourceText: levelTexts[0],
        extraTexts: levelTexts.slice(1),
        cards: cardsDraft,
        vocabulary: selectedLesson?.vocabulary || [],
        lessonId: selectedLessonId,
        packId: selectedLesson?.packId || '',
        otherLessons: lessons,
      }),
    [title, lessonOrder, levelTexts, cardsDraft, selectedLesson, selectedLessonId, lessons],
  );
  const draftStarted = Boolean(selectedLessonId || title.trim() || allLevelsSource.trim());
  const showChecks = draftStarted && !readOnly;

  const goToIssue = (issue) => {
    const { field, cardIndex } = issue.target || {};
    if (typeof cardIndex === 'number') setCurrentCardIndex(cardIndex);
    // Wait for the card to be on screen before reaching for its field.
    window.setTimeout(() => {
      const element = document.getElementById(`lesson-edit-${field}`);
      if (!element) return;
      element.scrollIntoView({ block: 'center', behavior: 'smooth' });
      element.focus({ preventScroll: true });
    }, 0);
  };

  const applyStatus = (message, type = 'success') => {
    setStatus(message);
    setStatusType(type);
    setStatusTick((prev) => prev + 1);
    if (type === 'success') sounds.playSuccess();
    else sounds.playError();
  };

  const resetDraftLesson = () => {
    setSelectedLessonId('');
    setTitle('');
    setLessonOrder('');
    setDescription('');
    setLevelTexts(padLevelTexts(null));
    setActiveLevelIndex(0);
    setRawOcrText('');
    setCardsDraft([]);
    setCurrentCardIndex(0);
    setStatus('');
    setStatusType('success');
    onSelectLesson?.('');
  };

  useEffect(() => {
    resetDraftLesson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLesson = (lessonId, knownLesson = null) => {
    setSelectedLessonId(lessonId);
    onSelectLesson?.(lessonId);

    if (!lessonId) {
      setTitle('');
      setLessonOrder('');
      setDescription('');
      setLevelTexts(padLevelTexts(null));
      setActiveLevelIndex(0);
      setRawOcrText('');
      setCardsDraft([]);
      setCurrentCardIndex(0);
      return;
    }

    const lesson = knownLesson || lessons.find((item) => item.id === lessonId);
    if (!lesson) return;

    setTitle(lesson.title || '');
    setLessonOrder(lesson.order ? String(lesson.order) : '');
    setDescription(lesson.description || '');
    setLevelTexts(padLevelTexts(lesson));
    setActiveLevelIndex(0);
    setRawOcrText('');
    setCardsDraft(lesson.cards || []);
    setCurrentCardIndex(0);
  };

  // Follow the lesson the caller asks for, once per request: a later change
  // of the lesson list (save, duplicate) must not throw the selection away.
  const appliedInitialIdRef = useRef(null);
  useEffect(() => {
    if (appliedInitialIdRef.current === initialLessonId) return;
    if (initialLessonId && !lessons.some((item) => item.id === initialLessonId)) return;
    appliedInitialIdRef.current = initialLessonId;
    if (initialLessonId !== selectedLessonId) loadLesson(initialLessonId);
    // Opened from a fiche: show that card, its French field in view.
    const cards = lessons.find((item) => item.id === initialLessonId)?.cards || [];
    const cardIndex = initialCardHanzi ? cards.findIndex((card) => card.hanzi === initialCardHanzi) : -1;
    if (cardIndex >= 0) goToIssue({ target: { field: 'french', cardIndex } });
  }, [initialLessonId, lessons]);

  const runOcrFromFiles = async (files) => {
    if (!files?.length) return;
    setIsScanning(true);
    setStatus('');
    setOcrProgress(0);

    const worker = await createWorker('chi_sim', 1, {
      logger: (msg) => {
        if (msg?.status === 'recognizing text' && typeof msg.progress === 'number') {
          setOcrProgress(Math.round(msg.progress * 100));
        }
      },
    });
    try {
      await worker.setParameters({
        tessedit_pageseg_mode: ocrPsm,
        preserve_interword_spaces: '1',
      });

      let mergedText = '';
      for (const file of files) {
        const image = await loadImageElement(file);
        const processed = ocrUsePreprocess ? preprocessImageCanvas(image) : copyImageToCanvas(image);
        const blocks = ocrUseLineBlocks ? splitCanvasIntoLineBlocks(processed) : [];
        const ocrTargets = blocks.length ? blocks : [processed];
        let fileText = '';

        for (const target of ocrTargets) {
          const { data } = await worker.recognize(target);
          fileText += `${fileText ? '\n' : ''}${data?.text || ''}`;
        }

        mergedText += `${mergedText ? '\n' : ''}${fileText}`;
      }
      const cleanRaw = String(mergedText || '').trim();
      setRawOcrText(cleanRaw);
      setSourceText(normalizeLessonText(normalizeSourceByLine(cleanRaw), 'structured'));
      applyStatus('OCR termine. Verifie puis genere les fiches.');
    } catch {
      applyStatus('OCR impossible. Essaie une image plus nette.', 'error');
    } finally {
      await worker.terminate();
      setIsScanning(false);
      setOcrProgress(0);
    }
  };

  const onPickOcrFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    await runOcrFromFiles(files);
  };

  const regenerateCards = () => {
    if (!title.trim()) {
      applyStatus('Titre obligatoire.', 'error');
      return;
    }
    if (!allLevelsSource.trim()) {
      applyStatus('Texte source vide.', 'error');
      return;
    }

    // One set of cards for the whole lesson: the characters of every level.
    const pinyinToggles = selectedLesson?.pinyinToggles || {};
    const nextCards = generateLessonFlashcards({
      lessonId: selectedLessonId,
      sourceText: allLevelsSource,
      pinyinToggles,
      previousCards: cardsDraft.length ? cardsDraft : selectedLesson?.cards || [],
      generationMode: 'characters',
    });

    if (!nextCards.length) {
      applyStatus('Aucune fiche generee depuis ce texte.', 'error');
      return;
    }

    setCardsDraft(nextCards);
    setCurrentCardIndex(0);
    applyStatus(`Generation OK: ${nextCards.length} fiches.`);
  };

  const regenerateCardsKeepEdits = () => {
    regenerateCards();
    setStatus('Regeneration terminee (edits manuels conserves si possible).');
  };

  const patchCard = (cardId, patch = {}, manualKey = '') => {
    setCardsDraft((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        const nextManual = { ...(card.manualOverrides || {}) };
        if (manualKey) nextManual[manualKey] = true;
        const nextCard = { ...card, ...patch, manualOverrides: nextManual };

        if (Object.prototype.hasOwnProperty.call(patch, 'french')) {
          nextCard.translation = { ...(card.translation || {}), fr: patch.french };
        }
        if (Object.prototype.hasOwnProperty.call(patch, 'english')) {
          nextCard.translation = { ...(nextCard.translation || card.translation || {}), en: patch.english };
        }
        return nextCard;
      }),
    );
  };

  const saveLesson = () => {
    if (readOnly) {
      applyStatus('Lecon publiee : duplique-la pour la modifier.', 'error');
      return;
    }
    const blocking = issues.find((issue) => issue.level === 'error');
    if (blocking) {
      applyStatus(blocking.message, 'error');
      goToIssue(blocking);
      return;
    }
    const warningCount = issues.length;
    const toCheck = warningCount
      ? ` ${warningCount} point${warningCount > 1 ? 's' : ''} à vérifier ci-dessus.`
      : '';

    const pinyinToggles = Object.fromEntries(
      cardsDraft.map((card) => [card.hanzi, card.pinyinEnabled !== false]),
    );

    const normalizedTexts = levelTexts.map((text) => (text.trim() ? normalizeLessonText(text, structuredMode ? 'structured' : 'free') : ''));
    if (normalizedTexts.some((text, index) => text !== levelTexts[index])) {
      setLevelTexts(normalizedTexts);
    }
    const normalizedSource = normalizedTexts[0];

    const payload = {
      title: title.trim(),
      order: normalizeLessonOrder(lessonOrder, undefined),
      description: description.trim(),
      sourceText: normalizedSource,
      extraLevels: normalizedTexts.slice(1).map((text) => ({ sourceText: text })),
      notes: selectedLesson?.notes || '',
      pinyinToggles,
      autoGenerated: true,
      cards: cardsDraft.map((card) => {
        const fr = card.french || card.translation?.fr || '';
        const en = card.english || card.translation?.en || '';
        return {
          ...card,
          french: fr,
          english: en,
          translation: {
            ...(card.translation || {}),
            fr,
            en,
          },
          relatedVocabularyText: listToCsv(card.relatedVocabulary || []),
        };
      }),
    };

    if (selectedLessonId) {
      updateLesson(selectedLessonId, payload);
      onSelectLesson?.(selectedLessonId);
      applyStatus(`${isPublishedSelection ? 'Leçon enregistrée dans le dépôt.' : 'Leçon enregistrée.'}${toCheck}`);
      return;
    }

    const created = createLesson(payload);
    setSelectedLessonId(created.id);
    onSelectLesson?.(created.id);
    applyStatus(`Leçon créée.${toCheck}`);
  };

  const handleDuplicateLesson = () => {
    if (!selectedLessonId) {
      applyStatus('Selectionne une lecon a dupliquer.', 'error');
      return;
    }
    const copy = duplicateLesson(selectedLessonId);
    if (!copy) {
      applyStatus('Duplication impossible.', 'error');
      return;
    }
    loadLesson(copy.id, copy);
    applyStatus('Lecon dupliquee.');
  };

  const handleDeleteLesson = () => {
    if (!selectedLessonId) {
      applyStatus('Selectionne une lecon a supprimer.', 'error');
      return;
    }
    if (readOnly) {
      applyStatus('Lecon publiee : elle ne peut pas etre supprimee.', 'error');
      return;
    }
    const question = isPublishedSelection
      ? `Retirer cette leçon du pack publié « ${selectedPackName} » ? Le fichier du dépôt sera modifié.`
      : 'Supprimer cette lecon ?';
    if (!window.confirm(question)) return;
    removeLesson(selectedLessonId);
    loadLesson('');
    applyStatus('Lecon supprimee.');
  };

  const duplicateCurrentCard = () => {
    if (!currentCard) return;
    setCardsDraft((prev) => {
      const copy = { ...currentCard, id: makeDraftCardId() };
      const next = [...prev];
      next.splice(currentCardIndex + 1, 0, copy);
      return next;
    });
    setCurrentCardIndex((prev) => prev + 1);
    applyStatus('Fiche dupliquee.');
  };

  const deleteCurrentCard = () => {
    if (!currentCard) return;
    if (!window.confirm('Supprimer cette fiche ?')) return;
    setCardsDraft((prev) => prev.filter((card) => card.id !== currentCard.id));
    setCurrentCardIndex((prev) => Math.max(0, prev - 1));
    applyStatus('Fiche supprimee.');
  };

  const exportCurrentLesson = () => {
    if (!title.trim()) {
      applyStatus('Aucune lecon a exporter.', 'error');
      return;
    }
    const payload = {
      id: selectedLessonId || 'draft-lesson',
      title: title.trim(),
      description: description.trim(),
      sourceText: levelTexts[0],
      extraLevels: levelTexts.slice(1).map((text) => ({ sourceText: text })),
      cards: cardsDraft,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `wisemama-lesson-${payload.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    applyStatus('Lecon exportee.');
  };

  const exportAllLessons = () => {
    const payload = buildLessonsSyncEnvelope(lessons);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'wisemama-lessons-sync.json';
    anchor.click();
    URL.revokeObjectURL(url);
    applyStatus('Toutes les lecons exportees.');
  };

  const importLessonsFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedLessons = extractLessonsFromPayload(parsed);
      if (!Array.isArray(importedLessons) || importedLessons.length === 0) {
        throw new Error('invalid');
      }
      replaceLessons(importedLessons);
      loadLesson(importedLessons[0]?.id || '');
      applyStatus(isSyncEnvelope(parsed) ? 'Import sync termine.' : 'Import termine (format brut).');
    } catch {
      applyStatus('Import invalide. Verifie le JSON.', 'error');
    }
  };

  const autoFillPinyinCurrentCard = () => {
    if (!currentCard?.hanzi) return;
    const p = pinyinFromText(currentCard.hanzi, { type: 'num', toneType: 'num' }) || '';
    patchCard(currentCard.id, { pinyin: p }, 'pinyin');
  };

  const debugSourceText = () => {
    const raw = sourceText;
    const json = JSON.stringify(raw);
    const parsed = JSON.parse(json);
    const segments = segmentLessonText(raw);
    console.log('Raw:', raw);
    console.log('JSON:', json);
    console.log('Parsed:', parsed);
    console.log('Segments:', segments);
    window.alert(
      `Caracteres: ${raw.length}\nRetours ligne: ${(raw.match(/\n/g) || []).length}\nPhrases: ${segments.length}`,
    );
  };

  // The child's reading screen, fed with the draft as it stands (saved or
  // not), so what is checked here is what the child will get.
  if (showChildPreview) {
    const previewLesson = {
      id: selectedLessonId || 'draft-preview',
      title: title.trim() || 'Leçon sans titre',
      order: normalizeLessonOrder(lessonOrder, undefined),
      sourceText: normalizeLessonText(levelTexts[0], structuredMode ? 'structured' : 'free'),
      extraLevels: levelTexts.slice(1).map((text) => ({
        sourceText: text.trim() ? normalizeLessonText(text, structuredMode ? 'structured' : 'free') : '',
      })),
      cards: cardsDraft.map((card) => ({
        ...card,
        french: card.french || card.translation?.fr || '',
        english: card.english || card.translation?.en || '',
      })),
      vocabulary: selectedLesson?.vocabulary || [],
    };
    return (
      <section className="lesson-child-preview">
        <div className="lesson-child-preview-bar">
          <span>
            <strong>Aperçu enfant</strong> · {previewLesson.title}
            {isPublishedSelection ? '' : ' · brouillon en cours, rien n’est enregistré ici'}
          </span>
          <button type="button" className="button ui-pressable" onClick={() => setShowChildPreview(false)}>
            Retour à l’éditeur
          </button>
        </div>
        <LessonTextView shellHeader lesson={previewLesson} lessons={lessons} initialLevel={activeLevelIndex + 1} />
      </section>
    );
  }

  return (
    <section className={`lesson-beta-page lesson-pro-page lesson-pro-view-${viewMode}`}>
      <header className="lesson-beta-top lesson-pro-header">
        {onBack ? (
          <button type="button" className="home-hanzi-btn ui-pressable" onClick={onBack} aria-label="Retour landing">
            文
          </button>
        ) : null}
        <div>
          <h2>Lesson Creator Pro</h2>
          <p>Texte source, apercu enfant, edition fiche par fiche.</p>
        </div>
        <div className="lesson-pro-header-actions">
          <button type="button" className="button ui-pressable" onClick={saveLesson} disabled={readOnly}>💾 Sauvegarder</button>
          <button
            type="button"
            className="button secondary ui-pressable"
            onClick={() => {
              setShowChildPreview(true);
              window.scrollTo(0, 0);
            }}
            disabled={!allLevelsSource.trim()}
          >
            👁 Aperçu enfant
          </button>
          <button type="button" className="button secondary ui-pressable" onClick={exportCurrentLesson}>📤 Export JSON</button>
          {onBack ? <button type="button" className="button secondary ui-pressable" onClick={onBack}>Fermer</button> : null}
        </div>
      </header>

      {isPublishedSelection && !readOnly ? (
        <div className="lesson-readonly-note lesson-backoffice-note">
          <span>
            Back office · leçon publiée du pack « {selectedPackName} ». Sauvegarder écrit dans le fichier du pack
            (src/data/packs/{selectedLesson?.packId}.json) ; « Publier » dans l’atelier de packs en fait un commit.
          </span>
        </div>
      ) : null}

      {isBackOffice && repo.error ? <p className="error-line">{repo.error}</p> : null}

      {readOnly ? (
        // Read-only: every field below is locked (the fieldset), so nothing
        // can be typed and then lost; switching lessons and duplicating stay
        // available here.
        <div className="lesson-readonly-note lesson-readonly-banner" role="status">
          <strong>Lecture seule</strong>
          <span>
            {isBackOffice
              ? 'Leçon publiée à l’ancien format (fiches écrites dans la leçon) : le back office ne la modifie pas. Tu peux la déplacer dans l’atelier de packs, ou la dupliquer.'
              : 'Cette leçon fait partie de l’appli : ici elle ne peut pas être modifiée. Pour la modifier, ouvre le back office sur l’ordinateur ; ou duplique-la : la copie va dans « Mes leçons », sur cet appareil seulement.'}
          </span>
          <div className="lesson-readonly-actions">
            <select aria-label="Changer de leçon" value={selectedLessonId} onChange={(e) => loadLesson(e.target.value)}>
              <option value="">Nouvelle lecon</option>
              {orderedLessons.map((lesson) => (
                <option key={lesson.id} value={lesson.id}>{lesson.order ? `${lesson.order}. ` : ''}{lesson.title}</option>
              ))}
            </select>
            <button type="button" className="button secondary ui-pressable" onClick={handleDuplicateLesson}>
              Dupliquer pour modifier
            </button>
          </div>
        </div>
      ) : null}

      {showChecks ? (
        <section className="lesson-checks" aria-label="Contrôles de qualité">
          {issues.length ? (
            <>
              <strong>
                {issues.length} point{issues.length > 1 ? 's' : ''} à vérifier
              </strong>
              <ul>
                {issues.map((issue, index) => (
                  <li key={`${issue.code}-${index}`} className={issue.level === 'error' ? 'is-error' : ''}>
                    <span>{issue.level === 'error' ? 'Bloquant · ' : ''}{issue.message}</span>
                    <button type="button" className="lesson-checks-link" onClick={() => goToIssue(issue)}>
                      Corriger
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <strong className="lesson-checks-ok">Contrôles : rien à signaler.</strong>
          )}
        </section>
      ) : null}

      <fieldset className="lesson-readonly-fieldset" disabled={readOnly} aria-disabled={readOnly}>
      <div className="lesson-pro-columns">
        <section className="lesson-beta-card lesson-pro-col source-col">
          <div className="lesson-beta-grid">
            <label className="lesson-field">
              <span>Lecon</span>
              <select value={selectedLessonId} onChange={(e) => loadLesson(e.target.value)}>
                <option value="">Nouvelle lecon</option>
                {orderedLessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>{lesson.order ? `${lesson.order}. ` : ''}{lesson.title}</option>
                ))}
              </select>
            </label>
            <label className="lesson-field">
              <span>Titre *</span>
              <input id="lesson-edit-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Lecon manuel 3" />
            </label>
            <label className="lesson-field">
              <span>Ordre</span>
              <input
                id="lesson-edit-order"
                type="number"
                min="1"
                value={lessonOrder}
                onChange={(e) => setLessonOrder(e.target.value)}
                placeholder="1"
              />
            </label>
          </div>

          <label className="lesson-field">
            <span>Description</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Contexte de lecon" />
          </label>

          <div className="lesson-beta-actions">
            <label className="lesson-field checkbox-field lesson-field-inline">
              <span>Mode structure (1 phrase / ligne)</span>
              <input
                type="checkbox"
                checked={structuredMode}
                onChange={(e) => setStructuredMode(e.target.checked)}
              />
            </label>
            <label className="ocr-upload-btn ui-pressable">
              <input type="file" accept="image/*" multiple disabled={isScanning} onChange={onPickOcrFiles} />
              {isScanning ? 'OCR en cours...' : 'Importer image(s) OCR'}
            </label>
            <div className="ocr-mode-chip">OCR: chinois simplifie</div>
            <label className="lesson-field lesson-field-inline">
              <span>PSM</span>
              <select value={ocrPsm} onChange={(e) => setOcrPsm(e.target.value)} disabled={isScanning}>
                <option value="6">6 (bloc uniforme)</option>
                <option value="7">7 (ligne unique)</option>
                <option value="11">11 (texte epars)</option>
              </select>
            </label>
            <label className="lesson-field checkbox-field lesson-field-inline">
              <span>Pre-traitement</span>
              <input type="checkbox" checked={ocrUsePreprocess} onChange={(e) => setOcrUsePreprocess(e.target.checked)} disabled={isScanning} />
            </label>
            <label className="lesson-field checkbox-field lesson-field-inline">
              <span>OCR par lignes</span>
              <input type="checkbox" checked={ocrUseLineBlocks} onChange={(e) => setOcrUseLineBlocks(e.target.checked)} disabled={isScanning} />
            </label>
            <button type="button" className="button secondary ui-pressable" onClick={() => setSourceText(normalizeSourceByLine(sourceText))}>
              🔄 Normaliser
            </button>
            <button type="button" className="button secondary ui-pressable" onClick={() => setSourceText(cleanPunctuation(sourceText))}>
              ✂️ Nettoyer
            </button>
            <button type="button" className="button secondary ui-pressable" onClick={debugSourceText}>
              🔍 Debug SourceText
            </button>
          </div>

          {isScanning ? <div className="ocr-progress-line">OCR: {ocrProgress}%</div> : null}

          <label className="lesson-field">
            <span>Texte OCR brut</span>
            <textarea value={rawOcrText} readOnly placeholder="Le texte OCR brut apparait ici apres import image." />
          </label>

          <div className="lesson-level-editor-tabs" role="tablist" aria-label="Niveaux de la leçon">
            {levelTexts.map((text, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === activeLevelIndex}
                className={`lesson-level-tab ui-pressable${index === activeLevelIndex ? ' active' : ''}`}
                onClick={() => setActiveLevelIndex(index)}
              >
                Niveau {index + 1}
                <small>{text.trim() ? ` · ${extractUniqueChars(text).length} car.` : index === 0 ? ' · vide' : ' · facultatif'}</small>
              </button>
            ))}
          </div>
          <p className="lesson-level-editor-hint">
            {activeLevelIndex === 0
              ? 'Niveau 1 : le texte de base de la leçon, avec son vocabulaire de base.'
              : `Niveau ${activeLevelIndex + 1} (facultatif) : un autre texte sur le thème de la leçon, avec du vocabulaire en plus. Laisse vide pour ne pas l’afficher.`}
          </p>

          <label className="lesson-field">
            <span>Texte du niveau {activeLevelIndex + 1}</span>
            <textarea
              id="lesson-edit-text"
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              className="source-textarea"
              placeholder={structuredMode ? '老师您早！\n您早！\n老师您好！\n您好！' : '老师您早！您早！老师您好！您好！'}
              style={{
                whiteSpace: 'pre-wrap',
                lineHeight: structuredMode ? 2 : 1.5,
              }}
            />
          </label>

          <div className="text-stats">📊 {uniqueChars.length} caracteres uniques • {sentenceList.length} phrases</div>
          <div className="segment-preview">
            <h4>📋 Phrases detectees ({sentenceList.length})</h4>
            {sentenceList.length ? (
              sentenceList.map((sentence, index) => (
                <div key={`${sentence}-${index}`} className="sentence-item">
                  {index + 1}. {sentence}
                </div>
              ))
            ) : (
              <div className="sentence-item muted">Aucune phrase detectee.</div>
            )}
          </div>

          <div className="lesson-beta-actions">
            <button type="button" className="button secondary ui-pressable" onClick={regenerateCards}>
              ✨ {cardsDraft.length ? 'Regenerer' : 'Generer'} fiches ({allUniqueChars.length}, tous niveaux)
            </button>
            <button type="button" className="button secondary ui-pressable" onClick={regenerateCardsKeepEdits}>
              🔄 Regenerer (garder edits)
            </button>
          </div>

          <div className="lesson-beta-actions">
            <button type="button" className="button secondary ui-pressable" onClick={handleDuplicateLesson}>Dupliquer lecon</button>
            <button type="button" className="button secondary ui-pressable" onClick={handleDeleteLesson} disabled={readOnly}>Supprimer lecon</button>
            <button type="button" className="button secondary ui-pressable" onClick={exportAllLessons}>Export tout</button>
            <button type="button" className="button secondary ui-pressable" onClick={() => importRef.current?.click()}>Import JSON</button>
            <input ref={importRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={importLessonsFile} />
          </div>
        </section>

        <section className="lesson-beta-card lesson-pro-col preview-col">
          <div className="parent-panel-head">
            <h3>👁 Apercu rapide</h3>
            <div className="lesson-beta-actions">
              <button
                type="button"
                className={`button secondary ui-pressable ${showAllPinyin ? 'active' : ''}`}
                onClick={() => setShowAllPinyin((prev) => !prev)}
              >
                Tous les pinyin
              </button>
              <button
                type="button"
                className={`button secondary ui-pressable ${showNewCharsOnly ? 'active' : ''}`}
                onClick={() => setShowNewCharsOnly((prev) => !prev)}
              >
                Nouveaux
              </button>
            </div>
          </div>

          <div className="lesson-preview-surface">
            {sentenceList.length ? sentenceList.map((sentence, sentenceIndex) => (
              <p key={`${sentence}-${sentenceIndex}`} className="lesson-preview-line">
                <button
                  type="button"
                  className="lesson-text-audio ui-pressable"
                  aria-label={`Lire phrase ${sentenceIndex + 1}`}
                  onClick={() => speakHanzi(sentence)}
                >🔊</button>
                <span className="lesson-preview-phrase">
                  {Array.from(sentence).map((char, charIndex) => {
                    if (!isChineseChar(char)) {
                      return <span key={`${sentenceIndex}-${charIndex}`}>{char}</span>;
                    }
                    const cardEntry = cardsByHanzi.get(char);
                    const card = cardEntry?.card;
                    const incomplete = !(card?.french || card?.english);
                    const hideThis = showNewCharsOnly && !incomplete;
                    return (
                      <span
                        key={`${sentenceIndex}-${charIndex}`}
                        className={`lesson-preview-char ${incomplete ? 'new' : 'learned'} ${hideThis ? 'muted' : ''}`}
                        title={[card?.french, card?.english].filter(Boolean).join(' · ') || 'Traduction non disponible'}
                        onClick={() => {
                          if (typeof cardEntry?.idx === 'number') setCurrentCardIndex(cardEntry.idx);
                        }}
                      >
                        {showAllPinyin ? <span className="lesson-preview-pinyin">{formatPinyinDisplay(card?.pinyin || '')}</span> : null}
                        <span>{char}</span>
                      </span>
                    );
                  })}
                </span>
              </p>
            )) : <p className="parent-empty">Aucun texte source.</p>}
          </div>

          <div className="lesson-preview-vocab">
            <h4>Caractères ({cardsDraft.length})</h4>
            <div className="lesson-preview-vocab-list">
              {cardsDraft.map((card, idx) => (
                <button
                  key={card.id}
                  type="button"
                  className={`lesson-text-vocab-chip ui-pressable ${idx === currentCardIndex ? 'active' : ''}`}
                  onClick={() => setCurrentCardIndex(idx)}
                >
                  {card.hanzi}
                </button>
              ))}
            </div>
          </div>

          <div className="lesson-preview-vocab" id="lesson-edit-vocabulary" tabIndex={-1}>
            <h4>Vocabulaire du niveau {activeLevelIndex + 1} ({sortedVocabulary.length})</h4>
            <div className="lesson-preview-vocab-list">
              {sortedVocabulary.map((word) => (
                <button
                  key={word.id}
                  type="button"
                  className={`lesson-text-vocab-chip ui-pressable vocab-chip-removable ${word.supplementary ? 'vocab-chip-supplementary' : ''}`}
                  title={`${formatPinyinDisplay(word.pinyin || '')} · ${word.french || word.english || ''}${word.supplementary ? ' · supplementaire' : ''} - cliquer pour retirer`}
                  onClick={() => removeVocabWord(word.hanzi)}
                >
                  {word.hanzi} {word.supplementary ? <span aria-hidden="true">+</span> : null} <span aria-hidden="true">×</span>
                </button>
              ))}
              {!sortedVocabulary.length ? (
                <span className="parent-empty">Aucun mot de vocabulaire pour ce niveau.</span>
              ) : null}
            </div>
            {selectedLesson?.cards?.length ? (
              <div className="lesson-hidden-vocab" id="lesson-edit-hidden-vocabulary">
                <h4>Caractères dans les listes et les fiches</h4>
                <p className="lesson-hidden-vocab-help">
                  Toucher un caractère pour le masquer des listes de vocabulaire, des fiches, de l'écriture et de la dictée
                  de cette leçon. Il reste dans les textes et les autres exercices.
                </p>
                <div className="lesson-preview-vocab-list">
                  {selectedLesson.cards.map((card) => {
                    const hidden = hiddenVocabulary.includes(card.hanzi);
                    const seenIn = seenBefore.get(card.hanzi);
                    return (
                      <button
                        key={card.id || card.hanzi}
                        type="button"
                        className={`lesson-text-vocab-chip ui-pressable lesson-hidden-vocab-chip ${hidden ? 'is-hidden' : ''}`}
                        aria-pressed={hidden}
                        title={`${hidden ? 'Masqué - toucher pour le remettre' : 'Toucher pour le masquer'}${seenIn ? ` · déjà vu : ${seenIn}` : ''}`}
                        onClick={() => toggleHiddenCharacter(card.hanzi)}
                        disabled={readOnly}
                      >
                        <span className="lesson-hidden-vocab-hanzi">{card.hanzi}</span>
                        {seenIn ? <small className="lesson-hidden-vocab-seen">déjà vu : {seenIn.split(' - ')[0]}</small> : null}
                        {hidden ? <small className="lesson-hidden-vocab-state">masqué</small> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {ficheOrder.length > 1 ? (
              <div className="lesson-hidden-vocab lesson-fiche-order" id="lesson-edit-fiche-order">
                <h4>Ordre des fiches</h4>
                <p className="lesson-hidden-vocab-help">
                  L&apos;ordre des fiches et des listes de vocabulaire de cette leçon. Les flèches avancent ou reculent une fiche.
                  {hasCuratedOrder ? ' Ordre choisi à la main.' : ' Pour l’instant : l’ordre des textes.'}
                </p>
                <ol className="lesson-fiche-order-list">
                  {ficheOrder.map((entry, index) => (
                    <li key={entry.hanzi} className="lesson-fiche-order-item">
                      <button
                        type="button"
                        className="lesson-fiche-order-move ui-pressable"
                        onClick={() => moveFiche(entry.hanzi, -1)}
                        disabled={readOnly || index === 0}
                        aria-label={`Avancer ${entry.hanzi}`}
                      >
                        ←
                      </button>
                      <span className="lesson-fiche-order-hanzi">
                        <small>{index + 1}</small> {entry.hanzi}
                      </span>
                      <button
                        type="button"
                        className="lesson-fiche-order-move ui-pressable"
                        onClick={() => moveFiche(entry.hanzi, 1)}
                        disabled={readOnly || index === ficheOrder.length - 1}
                        aria-label={`Reculer ${entry.hanzi}`}
                      >
                        →
                      </button>
                    </li>
                  ))}
                </ol>
                {hasCuratedOrder ? (
                  <button
                    type="button"
                    className="button secondary ui-pressable"
                    onClick={() => saveFicheOrder([], 'Ordre des textes rétabli.')}
                    disabled={readOnly}
                  >
                    Revenir à l&apos;ordre des textes
                  </button>
                ) : null}
              </div>
            ) : null}
            {selectedLessonId ? (
              <div className="lesson-vocab-add">
                <label className="lesson-vocab-supplementary-toggle">
                  <input
                    type="checkbox"
                    checked={addAsSupplementary}
                    onChange={(event) => setAddAsSupplementary(event.target.checked)}
                  />
                  Vocabulaire supplementaire (peut introduire un caractere pas encore enseigne dans cette leçon)
                </label>
                <input
                  type="text"
                  value={vocabQuery}
                  onChange={(event) => setVocabQuery(event.target.value)}
                  placeholder="Chercher un mot (hanzi, pinyin, traduction)..."
                />
                {vocabQuery.trim() ? (
                  vocabCandidates.length ? (
                    <div className="lesson-vocab-suggestions">
                      {vocabCandidates.map((word) => (
                        <button
                          key={word.id}
                          type="button"
                          className="lesson-vocab-suggestion ui-pressable"
                          onClick={() => addVocabWord(word.hanzi)}
                        >
                          <strong>{word.hanzi}</strong>
                          <span>{formatPinyinDisplay(word.pinyin || '')} · {word.french || word.english || ''}</span>
                        </button>
                      ))}
                    </div>
                  ) : canOfferNewWord ? (
                    <div className="lesson-vocab-create">
                      <p className="parent-empty">
                        « {trimmedVocabQuery} » n'existe pas encore dans la base. L'ajouter :
                      </p>
                      <input
                        type="text"
                        value={newWordPinyin}
                        onChange={(event) => setNewWordPinyin(event.target.value)}
                        placeholder="Pinyin (ex: bi2 zi5)"
                      />
                      <input
                        type="text"
                        value={newWordFrench}
                        onChange={(event) => setNewWordFrench(event.target.value)}
                        placeholder="Francais"
                      />
                      <input
                        type="text"
                        value={newWordEnglish}
                        onChange={(event) => setNewWordEnglish(event.target.value)}
                        placeholder="Anglais (optionnel)"
                      />
                      <button type="button" className="button ui-pressable" onClick={createAndAddWord}>
                        Creer « {trimmedVocabQuery} » et ajouter a la leçon
                      </button>
                    </div>
                  ) : (
                    <p className="parent-empty">
                      {addAsSupplementary
                        ? 'Aucun mot ne correspond dans la base de vocabulaire.'
                        : 'Aucun mot ne correspond (seuls les mots dont tous les caracteres sont deja dans cette leçon peuvent etre ajoutes - coche "vocabulaire supplementaire" sinon).'}
                    </p>
                  )
                ) : null}
              </div>
            ) : (
              <p className="parent-empty">Sauvegarde la leçon avant d'ajouter du vocabulaire.</p>
            )}
          </div>

          <p className="preview-note">💡 Pour voir l’écran exact de l’enfant : bouton « Aperçu enfant » en haut.</p>
        </section>

        <section className="lesson-beta-card lesson-pro-col editor-col">
          <div className="parent-panel-head">
            <h3>✏️ Fiche {cardsDraft.length ? currentCardIndex + 1 : 0}/{cardsDraft.length}</h3>
            <div className="lesson-beta-actions">
              <button
                type="button"
                className="button secondary ui-pressable"
                onClick={() => setCurrentCardIndex((prev) => Math.max(0, prev - 1))}
                disabled={currentCardIndex <= 0}
              >
                ◄ Prec
              </button>
              <button
                type="button"
                className="button secondary ui-pressable"
                onClick={() => setCurrentCardIndex((prev) => Math.min(cardsDraft.length - 1, prev + 1))}
                disabled={currentCardIndex >= cardsDraft.length - 1}
              >
                Suiv ►
              </button>
            </div>
          </div>

          {currentCard ? (
            <article className="card-edit-item card-edit-focus">
              <div className="card-edit-head">
                <strong>{currentCard.hanzi || 'Carte'}</strong>
                <span className={`beta-dict-badge ${currentCard?.meta?.dictFound === false ? 'incomplete' : 'ok'}`}>
                  {currentCard?.meta?.dictFound === false ? 'auto / incomplete' : 'auto / complete'}
                </span>
              </div>

              <div className="card-edit-display">
                <div className="hanzi-display">{currentCard.hanzi || '字'}</div>
                <div className="pinyin-display">{formatPinyinDisplay(currentCard.pinyin || '')}</div>
              </div>

              <div className="card-grid">
                <label className="lesson-field checkbox-field">
                  <span>Pinyin ON/OFF</span>
                  <input
                    type="checkbox"
                    checked={currentCard.pinyinEnabled !== false}
                    onChange={(e) => patchCard(currentCard.id, { pinyinEnabled: e.target.checked })}
                  />
                </label>

                <label className="lesson-field">
                  <span>Pinyin</span>
                  <div className="input-inline-action">
                    <input id="lesson-edit-pinyin" value={currentCard.pinyin || ''} onChange={(e) => patchCard(currentCard.id, { pinyin: e.target.value }, 'pinyin')} />
                    <button type="button" className="button secondary button-sm ui-pressable" onClick={autoFillPinyinCurrentCard}>🔄 Auto</button>
                  </div>
                </label>

                <label className="lesson-field">
                  <span>Francais</span>
                  <input id="lesson-edit-french" value={currentCard.french || currentCard.translation?.fr || ''} onChange={(e) => patchCard(currentCard.id, { french: e.target.value }, 'french')} />
                </label>

                <label className="lesson-field">
                  <span>Anglais</span>
                  <input value={currentCard.english || currentCard.translation?.en || ''} onChange={(e) => patchCard(currentCard.id, { english: e.target.value }, 'english')} />
                </label>

                <label className="lesson-field">
                  <span>Audio URL</span>
                  <input value={currentCard.audioUrl || ''} onChange={(e) => patchCard(currentCard.id, { audioUrl: e.target.value || null })} />
                </label>

                <label className="lesson-field">
                  <span>Image URL</span>
                  <input value={currentCard.imageUrl || ''} onChange={(e) => patchCard(currentCard.id, { imageUrl: e.target.value || null })} />
                </label>

                <label className="lesson-field">
                  <span>Vocabulaire lie (CSV, max 5)</span>
                  <input
                    value={currentCard.relatedVocabularyText || listToCsv(currentCard.relatedWords || currentCard.relatedVocabulary)}
                    onChange={(e) => {
                      const words = csvToRelatedWords(e.target.value);
                      const relatedWords = words.map((hanzi) => ({ hanzi, pinyin: '', en: '' }));
                      patchCard(currentCard.id, {
                        relatedVocabularyText: e.target.value,
                        relatedVocabulary: words,
                        relatedWords,
                      }, 'relatedVocabulary');
                    }}
                  />
                </label>
              </div>

              <div className="card-completeness">
                <div className="completeness-label">Completude: {cardCompleteness(currentCard)}%</div>
                <div className="completeness-bar"><div className="completeness-fill" style={{ width: `${cardCompleteness(currentCard)}%` }} /></div>
              </div>

              <div className="lesson-beta-actions">
                <button type="button" className="button ui-pressable" onClick={saveLesson}>
                  💾 Sauvegarder fiche
                </button>
                <button type="button" className="button secondary ui-pressable" onClick={duplicateCurrentCard}>📋 Dupliquer fiche</button>
                <button type="button" className="button secondary ui-pressable" onClick={deleteCurrentCard}>🗑️ Supprimer fiche</button>
              </div>
            </article>
          ) : (
            <p className="parent-empty">Aucune fiche a editer.</p>
          )}
        </section>
      </div>
      </fieldset>

      {status ? (
        <p className={statusType === 'error' ? 'error-line' : 'ok-line wm-ok-line wm-success-pulse'}>
          {status}
          {statusType === 'success' ? <SuccessBurst trigger={statusTick} /> : null}
        </p>
      ) : null}
    </section>
  );
}
