import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isBackOffice } from '../config.js';
import { enrichCharacterRecord } from '../lib/characterStructure.js';
import { allLevelsText, normalizeExtraLevels, levelOfRef } from '../lib/lessonLevels.js';
import { getLessonsByOrder, normalizeLessonOrder } from '../utils/lessons/lessonOrder.js';
import {
  getAllLessons as getAllLessonsV2,
  createLesson as createLessonV2,
  updateLesson as updateLessonV2,
  deleteLesson as deleteLessonV2,
  setAllLessons as setAllLessonsV2,
} from '../utils/database/lessonDB.js';
import {
  getCharacter,
  upsertCharacter,
  getAllCharacters,
} from '../utils/database/characterDB.js';
import {
  getWord as getVocabWord,
  addWordToLesson as addVocabWordToLesson,
  getAllWords as getAllVocabWords,
} from '../utils/database/vocabularyDB.js';
import { migrateLessonsV1ToV2 } from '../utils/database/migration.js';
import {
  getPublishedPacks,
  getPublishedLessons,
  getPublishedWords,
  isPublishedLesson,
  getPublishedContent,
  applyPublishedChangeset,
  restorePublishedContent,
} from '../utils/database/publishedContent.js';
import { saveToRepo, getRepoStatus, publishRepo } from '../utils/database/repoContent.js';
import {
  characterChangesForLesson,
  wordChangesForLesson,
  mergeContentChanges,
  hasEditableFormat,
  packIdFromName,
} from '../lib/backoffice/changeset.js';
import { runStorageSplit, PRE_SPLIT_BACKUP_KEY } from '../utils/database/storageSplit.js';
import { getPersonalPacks, savePersonalPacks } from '../utils/database/personalPackDB.js';
import {
  addPack,
  editPack,
  removePack,
  movePack as movePackInList,
  moveLessonInPack as planLessonMove,
  orderAtEndOfPack,
  lessonsOfPack,
} from '../utils/database/packWorkshop.js';
import { addLink as addLessonLink, getAllLinks as getAllLessonLinks } from '../utils/database/lessonLinksDB.js';
import { primaryAudioUrl } from '../lib/audioUrl.js';

const lessonsStorageKey = 'wisemama-lessons-ui-v2';
const lessonsStorageVersion = '2026-03-11-v2-ui';
const LessonsContext = createContext(null);

// Lesson packs: published packs ship with the app as separate files
// (publishedContent.js), so a pack can be toggled off (hidden everywhere) or
// exported on its own without touching the rest of the content.
const enabledPacksStorageKey = 'wisemama-enabled-packs';

function loadEnabledPackIds() {
  const all = getPublishedPacks().map((pack) => pack.id);
  try {
    const raw = localStorage.getItem(enabledPacksStorageKey);
    if (!raw) return all;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : all;
  } catch {
    return all;
  }
}

function saveEnabledPackIds(ids) {
  try {
    localStorage.setItem(enabledPacksStorageKey, JSON.stringify(ids));
  } catch {
    // no-op
  }
}

function safeString(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value;
}

function normalizeCard(card, index = 0) {
  const rawManual = card?.manualOverrides && typeof card.manualOverrides === 'object' ? card.manualOverrides : {};
  const rawTranslation = card?.translation && typeof card.translation === 'object' ? card.translation : {};
  const translationEn = safeString(rawTranslation.en, safeString(card?.english, ''));
  const translationFr = safeString(rawTranslation.fr, safeString(card?.french, ''));
  const relatedVocabulary = Array.isArray(card?.relatedVocabulary)
    ? card.relatedVocabulary.map((item) => safeString(item)).filter(Boolean)
    : [];
  const relatedWords = Array.isArray(card?.relatedWords)
    ? card.relatedWords
      .map((item) => ({
        hanzi: safeString(item?.hanzi),
        pinyin: safeString(item?.pinyin),
        en: safeString(item?.en),
      }))
      .filter((item) => item.hanzi)
    : relatedVocabulary.map((hanzi) => ({ hanzi, pinyin: '', en: '' }));
  const relatedVocabularyText = safeString(card?.relatedVocabularyText, relatedVocabulary.join(', '));
  return {
    id: safeString(card?.id, `card-${Date.now()}-${index}`),
    lessonId: safeString(card?.lessonId, ''),
    hanzi: safeString(card?.hanzi),
    pinyinEnabled: card?.pinyinEnabled !== false,
    pinyin: safeString(card?.pinyin),
    // Present only when the traditional form differs from the simplified
    // hanzi above; no loaded data source populates this yet (see audit
    // notes), so this passthrough is future-proofing, not live data today.
    traditional: safeString(card?.traditional),
    translation: {
      en: translationEn,
      fr: translationFr,
    },
    french: translationFr,
    english: translationEn,
    meanings: Array.isArray(card?.meanings) ? card.meanings.map((item) => safeString(item)).filter(Boolean) : [],
    classifiers: Array.isArray(card?.classifiers) ? card.classifiers.map((item) => safeString(item)).filter(Boolean) : [],
    partOfSpeech: safeString(card?.partOfSpeech, ''),
    exampleSentence: safeString(card?.exampleSentence, ''),
    notes: safeString(card?.notes, ''),
    relatedWords,
    relatedVocabulary,
    relatedVocabularyText,
    meta: {
      dictFound: card?.meta?.dictFound !== false,
    },
    manualOverrides: {
      pinyin: Boolean(rawManual.pinyin),
      french: Boolean(rawManual.french),
      english: Boolean(rawManual.english),
      exampleSentence: Boolean(rawManual.exampleSentence),
      relatedVocabulary: Boolean(rawManual.relatedVocabulary),
    },
    imageUrl: card?.imageUrl === null ? null : safeString(card?.imageUrl, null),
    audioUrl: card?.audioUrl === null ? null : safeString(card?.audioUrl, null),
  };
}

// vocabularyRefs entries used to be plain hanzi strings; normalize to
// { hanzi, supplementary, level } so old pack/localStorage data keeps
// loading. level = the lesson level the word is taught in (1 by default).
function normalizeVocabularyRefs(vocabularyRefs) {
  if (!Array.isArray(vocabularyRefs)) return [];
  return vocabularyRefs
    .map((entry) => (typeof entry === 'string'
      ? { hanzi: entry, supplementary: false, level: 1 }
      : { hanzi: safeString(entry?.hanzi), supplementary: Boolean(entry?.supplementary), level: levelOfRef(entry) }))
    .filter((entry) => entry.hanzi);
}

// A non-supplementary vocabulary word must be built entirely from characters
// already taught in that lesson (via sourceText/cards); anything else is
// dropped rather than shown broken. A supplementary word is exempt from that
// check - its new characters are folded into characterRefs by
// normalizeLesson instead, so the word is never "broken". Resolved against
// the shared vocabulary collection (vocabulary-database.json /
// vocabularyDB.js), not stored inline on the lesson.
function resolveVocabWord(entry, baseKnownChars) {
  const hanzi = entry?.hanzi;
  if (!hanzi) return null;
  if (!entry.supplementary) {
    const allCharsKnown = Array.from(hanzi).every((char) => baseKnownChars.has(char));
    if (!allCharsKnown) return null;
  }
  const word = getVocabWord(hanzi);
  if (!word) return null;
  return {
    id: safeString(word.id, hanzi),
    hanzi,
    pinyin: safeString(word.pinyin),
    traditional: safeString(word.traditional),
    french: safeString(word.french),
    english: safeString(word.english),
    supplementary: Boolean(entry.supplementary),
    level: levelOfRef(entry),
  };
}

function normalizeLesson(lesson, index = 0) {
  const lessonId = safeString(lesson?.id, `lesson-${Date.now()}-${index}`);
  const baseCards = Array.isArray(lesson?.cards)
    ? lesson.cards.map((c, i) => normalizeCard({ ...c, lessonId: c?.lessonId || lessonId }, i))
    : [];
  const baseKnownChars = new Set(baseCards.map((card) => card.hanzi).filter(Boolean));
  const vocabularyRefs = normalizeVocabularyRefs(lesson?.vocabularyRefs);
  const vocabulary = vocabularyRefs.map((entry) => resolveVocabWord(entry, baseKnownChars)).filter(Boolean);

  // characterRefs = sourceText/cards characters + every resolved vocabulary
  // word's characters (supplementary entries are usually the only ones that
  // add anything new here, since non-supplementary ones are already a
  // subset of baseKnownChars by construction).
  const cardMap = Object.fromEntries(baseCards.map((card) => [card.hanzi, card.id]));
  const extraChars = [];
  vocabulary.forEach((word) => {
    Array.from(word.hanzi).forEach((char) => {
      if (!baseKnownChars.has(char) && !extraChars.includes(char)) extraChars.push(char);
    });
  });
  const extraCards = extraChars.map((char, i) =>
    buildCardFromCharacter(char, lessonId, cardMap, baseCards.length + i));
  const cards = [...baseCards, ...extraCards];

  const rawPinyinToggles = lesson?.pinyinToggles && typeof lesson.pinyinToggles === 'object'
    ? lesson.pinyinToggles
    : {};
  const pinyinToggles = Object.fromEntries(
    Object.entries(rawPinyinToggles).map(([key, value]) => [String(key), Boolean(value)]),
  );
  return {
    id: lessonId,
    globalLessonId: safeString(lesson?.globalLessonId, makeGlobalLessonId()),
    title: safeString(lesson?.title, `Lecon ${index + 1}`),
    order: normalizeLessonOrder(lesson?.order, index + 1),
    description: safeString(lesson?.description, ''),
    sourceText: safeString(lesson?.sourceText, ''),
    extraLevels: normalizeExtraLevels(lesson?.extraLevels),
    notes: safeString(lesson?.notes, ''),
    pinyinToggles,
    autoGenerated: Boolean(lesson?.autoGenerated),
    updatedAt: safeString(lesson?.updatedAt, ''),
    cards,
    vocabulary,
    vocabularyRefs,
    // Anna's order of the vocabulary lists ([hanzi]); empty: the text order.
    vocabularyOrder: Array.isArray(lesson?.vocabularyOrder) ? lesson.vocabularyOrder.filter((hanzi) => typeof hanzi === 'string') : [],
    // Characters Anna hid from the lists and fiches of this lesson ([hanzi]).
    hiddenVocabulary: Array.isArray(lesson?.hiddenVocabulary) ? lesson.hiddenVocabulary.filter((hanzi) => typeof hanzi === 'string') : [],
    // « À l'oral » only (🗣️ in Notion): lines of the texts and vocabulary
    // entries the child hears and repeats, out of what she must read,
    // write or be evaluated on (scripts/import-notion-lessons.mjs).
    oralLines: Array.isArray(lesson?.oralLines) ? lesson.oralLines.filter((line) => typeof line === 'string') : [],
    oralVocabulary: Array.isArray(lesson?.oralVocabulary) ? lesson.oralVocabulary.filter((hanzi) => typeof hanzi === 'string') : [],
    // ✏️ / 👁️ of the Notion page (lessonTrack.entryLevel); absent: the
    // earlier rule (characters to write, words to read).
    ...(lesson?.vocabularyLevels && typeof lesson.vocabularyLevels === 'object' ? {
      vocabularyLevels: {
        ecrire: (lesson.vocabularyLevels.ecrire || []).filter((hanzi) => typeof hanzi === 'string'),
        reconnaitre: (lesson.vocabularyLevels.reconnaitre || []).filter((hanzi) => typeof hanzi === 'string'),
      },
    } : {}),
    packId: safeString(lesson?.packId, ''),
    published: Boolean(lesson?.published),
  };
}

function normalizeLessons(input) {
  if (!Array.isArray(input)) return [];
  return getLessonsByOrder(input.map((lesson, index) => normalizeLesson(lesson, index)));
}

// Parent recordings are listed as indexeddb:// labels, which no player can
// load (ERR_UNKNOWN_URL_SCHEME); primaryAudioUrl skips them.
function getPrimaryAudioUrl(char) {
  return primaryAudioUrl(char?.audioRecordings);
}

function getPrimaryImageUrl(char) {
  if (!char?.images?.length) return null;
  return char.images[0]?.url || null;
}

function buildCardFromCharacter(hanzi, lessonId, cardMap, index) {
  const char = enrichCharacterRecord(hanzi, getCharacter(hanzi) || {});
  const id = cardMap[hanzi] || `card-${lessonId}-${index}`;
  const translationEn = safeString(char?.english, safeString(char?.translation?.en, ''));
  const translationFr = safeString(char?.french, safeString(char?.translation?.fr, ''));
  const relatedWords = Array.isArray(char?.relatedWords)
    ? char.relatedWords.map((item) => ({
      hanzi: safeString(item?.word),
      pinyin: safeString(item?.pinyin),
      en: safeString(item?.definition),
    }))
    : [];
  return normalizeCard(
    {
      id,
      lessonId,
      hanzi,
      pinyin: safeString(char?.pinyin, ''),
      traditional: safeString(char?.traditional, ''),
      french: translationFr,
      english: translationEn,
      translation: { en: translationEn, fr: translationFr },
      relatedWords,
      audioUrl: getPrimaryAudioUrl(char),
      imageUrl: getPrimaryImageUrl(char),
    },
    index,
  );
}

function expandLessonFromV2(lesson) {
  const cardMap = lesson?.cardMap && typeof lesson.cardMap === 'object' ? lesson.cardMap : {};
  const characterRefs = Array.isArray(lesson?.characterRefs) ? lesson.characterRefs : [];
  // Fall back to normalizeLesson when lesson already has expanded cards (no characterRefs)
  if (characterRefs.length === 0 && Array.isArray(lesson?.cards) && lesson.cards.length > 0) {
    return normalizeLesson(lesson, 0);
  }
  const cards = characterRefs.map((hanzi, index) => buildCardFromCharacter(hanzi, lesson.id, cardMap, index));
  return normalizeLesson(
    {
      ...lesson,
      cards,
      updatedAt: lesson?.lastUpdated || lesson?.updatedAt || '',
    },
    0,
  );
}

function extractUniqueChars(text = '') {
  const seen = new Set();
  const ordered = [];
  for (const char of Array.from(String(text || ''))) {
    if (!/[\u3400-\u9fff\uf900-\ufaff]/u.test(char)) continue;
    if (seen.has(char)) continue;
    seen.add(char);
    ordered.push(char);
  }
  return ordered;
}

function buildCharacterRefsFromCards(cards = []) {
  const ordered = [];
  cards.forEach((card) => {
    const hanzi = String(card?.hanzi || '');
    if (!hanzi) return;
    extractUniqueChars(hanzi).forEach((char) => {
      if (!ordered.includes(char)) ordered.push(char);
    });
  });
  return ordered;
}

function buildCharacterRefsFromLesson(cards = [], sourceText = '') {
  const ordered = buildCharacterRefsFromCards(cards);
  extractUniqueChars(sourceText).forEach((char) => {
    if (!ordered.includes(char)) ordered.push(char);
  });
  return ordered;
}

function buildCardMapFromCards(cards = []) {
  const map = {};
  cards.forEach((card) => {
    const hanzi = String(card?.hanzi || '');
    if (!hanzi || !card?.id) return;
    extractUniqueChars(hanzi).forEach((char) => {
      if (!map[char]) map[char] = String(card.id);
    });
  });
  return map;
}

function upsertCharacterFromCard(card, lessonId) {
  const hanzi = String(card?.hanzi || '');
  if (!hanzi) return;
  const chars = extractUniqueChars(hanzi);
  chars.forEach((char) => {
    const existing = getCharacter(char);
    const appears = new Set(existing?.appearsInLessons || []);
    appears.add(lessonId);
    const updates = {
      pinyin: safeString(card?.pinyin, existing?.pinyin || ''),
      pinyinNumbered: safeString(card?.pinyin, existing?.pinyinNumbered || ''),
      french: safeString(card?.french || card?.translation?.fr, existing?.french || ''),
      english: safeString(card?.english || card?.translation?.en, existing?.english || ''),
      appearsInLessons: Array.from(appears),
      firstSeenLesson: existing?.firstSeenLesson || lessonId,
      firstSeenDate: existing?.firstSeenDate || new Date().toISOString(),
      relatedWords: Array.isArray(card?.relatedWords)
        ? card.relatedWords.map((item) => ({
          word: safeString(item?.hanzi),
          pinyin: safeString(item?.pinyin),
          definition: safeString(item?.en),
        }))
        : existing?.relatedWords || [],
    };
    if (card?.audioUrl) {
      updates.audioRecordings = [
        {
          id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          url: card.audioUrl,
          recordedBy: 'import',
          recordedByProfile: '',
          recordedDate: new Date().toISOString(),
          duration: 0,
          isPrimary: true,
          quality: 'good',
        },
      ];
    }
    if (card?.imageUrl) {
      updates.images = [
        {
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          url: card.imageUrl,
          source: 'upload',
          uploadedDate: new Date().toISOString(),
        },
      ];
    }
    upsertCharacter(char, enrichCharacterRecord(char, updates));
  });
}

function upsertCharacterFromSource(char, lessonId) {
  if (!char) return;
  const existing = getCharacter(char);
  const appears = new Set(existing?.appearsInLessons || []);
  appears.add(lessonId);
  const updates = {
    appearsInLessons: Array.from(appears),
    firstSeenLesson: existing?.firstSeenLesson || lessonId,
    firstSeenDate: existing?.firstSeenDate || new Date().toISOString(),
  };
  upsertCharacter(char, enrichCharacterRecord(char, updates));
}

// Published lessons come from the bundle and are read-only; personal lessons
// are the ones stored in this browser. A stored lesson that carries a
// published id is a leftover of the old mixed store and is ignored.
function loadPersonalLessons() {
  return getAllLessonsV2().filter((lesson) => lesson?.id && !isPublishedLesson(lesson.id));
}

function publishedRecord(lessonId) {
  return getPublishedLessons().find((lesson) => lesson.id === lessonId) || null;
}

function isPublishedPack(packId) {
  return Boolean(packId) && getPublishedPacks().some((pack) => pack.id === packId);
}

// Back office: what a lesson brings to the character and word files.
function contentChangesFor(record, cards = []) {
  return {
    characters: characterChangesForLesson(
      { lessonId: record.id, characterRefs: record.characterRefs || [], cards },
      getPublishedContent().characters,
      getCharacter,
    ),
    words: wordChangesForLesson(
      { lessonId: record.id, vocabularyRefs: record.vocabularyRefs || [] },
      new Map(getPublishedWords().map((word) => [word.hanzi, word])),
      getVocabWord,
    ),
  };
}

function loadAllExpanded() {
  const published = getPublishedLessons().map((lesson) => expandLessonFromV2({ ...lesson, published: true }));
  const personal = loadPersonalLessons().map((lesson) => expandLessonFromV2({ ...lesson, published: false }));
  return getLessonsByOrder([...published, ...personal]);
}

// Runs on every save of a personal lesson. Writes the
// character/vocabulary <-> lesson links to the separate lessonLinksDB
// instead of character-database.json/vocabulary-database.json, so those
// stay pure authored content. Takes the fully expanded lesson (cards +
// resolved vocabulary + packId + order already computed).
function generateLessonLinks(expandedLesson) {
  const { id: lessonId, packId, order } = expandedLesson;
  (expandedLesson.cards || []).forEach((card) => {
    if (!card?.hanzi) return;
    addLessonLink({ entityType: 'character', hanzi: card.hanzi, packId, lessonId, lessonOrder: order });
  });
  (expandedLesson.vocabulary || []).forEach((word) => {
    if (!word?.hanzi) return;
    // resolveVocabWord already checked the word exists in vocabulary-database.json,
    // so this is always a link to an existing word, never a creation.
    addVocabWordToLesson(word.hanzi, lessonId);
    addLessonLink({ entityType: 'vocabulary', hanzi: word.hanzi, packId, lessonId, lessonOrder: order });
  });
}

function makeLessonId() {
  return `lesson-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeGlobalLessonId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `glesson-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function makePackId() {
  return `pack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeCardId() {
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function stampNow() {
  return new Date().toISOString();
}

function defaultCard() {
  return {
    id: makeCardId(),
    lessonId: '',
    hanzi: '',
    pinyinEnabled: true,
    pinyin: '',
    translation: {
      en: '',
      fr: '',
    },
    french: '',
    english: '',
    meanings: [],
    classifiers: [],
    partOfSpeech: '',
    exampleSentence: '',
    notes: '',
    relatedWords: [],
    relatedVocabulary: [],
    relatedVocabularyText: '',
    meta: {
      dictFound: true,
    },
    manualOverrides: {
      pinyin: false,
      french: false,
      english: false,
      exampleSentence: false,
      relatedVocabulary: false,
    },
    imageUrl: null,
    audioUrl: null,
  };
}

function getNextLessonOrder(lessons = []) {
  const max = lessons.reduce((currentMax, lesson) => {
    const order = normalizeLessonOrder(lesson?.order, 0);
    return Math.max(currentMax, order);
  }, 0);
  return max + 1;
}

export function LessonsProvider({ children }) {
  const [allLessons, setAllLessons] = useState(() => []);
  const [enabledPackIds, setEnabledPackIds] = useState(() => loadEnabledPackIds());
  const [personalPacks, setPersonalPacks] = useState(() => getPersonalPacks());
  // A lesson whose pack no longer exists stays reachable, like one outside
  // any pack, instead of disappearing with it.
  const lessons = useMemo(() => {
    const knownPackIds = new Set([...getPublishedPacks(), ...personalPacks].map((pack) => pack.id));
    return allLessons.filter(
      (lesson) => !lesson.packId || !knownPackIds.has(lesson.packId) || enabledPackIds.includes(lesson.packId),
    );
  }, [allLessons, enabledPackIds, personalPacks]);
  const [activeLessonId, setActiveLessonId] = useState(null);

  const reloadLessons = () => {
    const refreshed = loadAllExpanded();
    setAllLessons(refreshed);
    return refreshed;
  };

  // --- Back office: published content written to the repo files by the
  // local server, then committed with publishContent. ---

  const [repo, setRepo] = useState({ saving: 0, error: '', branch: '', changes: [], lastCommit: '' });
  const repoQueue = useRef(Promise.resolve());

  const refreshRepoStatus = () => {
    if (!isBackOffice) return Promise.resolve(null);
    return getRepoStatus().then(
      (result) => {
        setRepo((prev) => ({ ...prev, branch: result.branch, changes: result.changes }));
        return result;
      },
      (error) => {
        setRepo((prev) => ({ ...prev, error: error.message }));
        return null;
      },
    );
  };

  useEffect(() => {
    refreshRepoStatus();
  }, []);

  // Shows the change at once, then has the local server write it (one write
  // at a time, in order). If the server refuses it, the page goes back to
  // what it showed before and says why.
  const writeToRepo = (changeset, { onSaved, onFailed } = {}) => {
    if (!isBackOffice) return false;
    const before = getPublishedContent();
    try {
      applyPublishedChangeset(changeset);
    } catch (error) {
      setRepo((prev) => ({ ...prev, error: error.message }));
      return false;
    }
    reloadLessons();
    setRepo((prev) => ({ ...prev, saving: prev.saving + 1, error: '' }));
    repoQueue.current = repoQueue.current
      .then(() => saveToRepo(changeset))
      .then(
        () => {
          onSaved?.();
          reloadLessons();
          setRepo((prev) => ({ ...prev, saving: prev.saving - 1 }));
          refreshRepoStatus();
        },
        (error) => {
          restorePublishedContent(before);
          onFailed?.();
          reloadLessons();
          setRepo((prev) => ({ ...prev, saving: prev.saving - 1, error: `Pas écrit dans le dépôt : ${error.message}` }));
        },
      );
    return true;
  };

  // Lessons whose cards are written inside the record can be moved but not
  // edited (see hasEditableFormat).
  const canEditPublishedLesson = (lessonId) => isBackOffice && hasEditableFormat(publishedRecord(lessonId));

  // Personal lessons become published lessons of packId (an existing
  // published pack, or one created by the same changeset). They leave this
  // browser's storage before the write, since writing a new pack file makes
  // Vite reload the page, and come back if the write fails.
  const promoteLessons = (lessonIds, packId, { packs = [], keepOrder = false, removePersonalPackId = '' } = {}) => {
    const personal = loadPersonalLessons();
    let nextOrder = orderAtEndOfPack(getPublishedLessons(), packId);
    const records = [];
    const changes = [];
    lessonIds.forEach((lessonId) => {
      const stored = personal.find((lesson) => lesson.id === lessonId);
      if (!stored) return;
      const order = keepOrder && stored.order ? stored.order : nextOrder++;
      const record = { ...stored, packId, order, lastUpdated: stampNow() };
      records.push(record);
      changes.push(contentChangesFor(record, expandLessonFromV2(stored).cards));
    });
    if (!records.length && !packs.length) return false;
    const storedLessons = getAllLessonsV2();
    const storedPacks = getPersonalPacks();
    const promotedIds = new Set(records.map((record) => record.id));
    const putBack = () => {
      setAllLessonsV2(storedLessons);
      if (savePersonalPacks(storedPacks)) setPersonalPacks(storedPacks);
    };
    const changeset = { packs, lessons: records, ...mergeContentChanges(changes) };
    setAllLessonsV2(storedLessons.filter((lesson) => !promotedIds.has(lesson.id)));
    if (removePersonalPackId) {
      const remaining = storedPacks.filter((pack) => pack.id !== removePersonalPackId);
      if (savePersonalPacks(remaining)) setPersonalPacks(remaining);
    }
    if (!writeToRepo(changeset, { onFailed: putBack })) {
      putBack();
      reloadLessons();
      return false;
    }
    return true;
  };

  // Back office: the French meaning of a radical, saved as checked; bySide
  // (optional) its meaning per side, see radicalSense.js.
  const saveRadicalMeaning = (radical, french, bySide) => writeToRepo({
    radicals: { [radical]: { french, checked: true, ...(bySide ? { bySide } : {}) } },
  });

  // Back office: the texts of a basic stroke / an order rule, saved as checked.
  const saveStrokeText = (id, fields) => writeToRepo({ strokeTexts: { [id]: { ...fields, checked: true } } });
  const saveRuleText = (id, text) => writeToRepo({ ruleTexts: { [id]: { text, checked: true } } });
  // Back office: words hidden from the dictionary (on top of the build filter).
  const hideDictionaryWord = (hanzi) => writeToRepo({ hideWords: [hanzi] });
  const showDictionaryWord = (hanzi) => writeToRepo({ showWords: [hanzi] });

  // Commits the content files on the current branch (never pushes).
  const publishContent = async (message) => {
    await repoQueue.current;
    const result = await publishRepo(message);
    setRepo((prev) => ({ ...prev, error: '', lastCommit: result.commit || prev.lastCommit }));
    await refreshRepoStatus();
    return result;
  };

  useEffect(() => {
    runStorageSplit({ makeId: makeLessonId, makeGlobalId: makeGlobalLessonId });
    const refreshed = reloadLessons();
    let storedActiveLessonId = '';
    try {
      const parsed = JSON.parse(localStorage.getItem(lessonsStorageKey) || 'null');
      if (typeof parsed?.activeLessonId === 'string') storedActiveLessonId = parsed.activeLessonId;
    } catch {
      // no-op
    }
    setActiveLessonId(storedActiveLessonId || refreshed[0]?.id || null);
  }, []);

  useEffect(() => {
    if (!lessons.length) {
      if (activeLessonId !== null) setActiveLessonId(null);
      return;
    }
    const isValid = lessons.some((lesson) => lesson.id === activeLessonId);
    if (!isValid) {
      setActiveLessonId(lessons[0].id);
    }
  }, [activeLessonId, lessons]);

  useEffect(() => {
    try {
      localStorage.setItem(
        lessonsStorageKey,
        JSON.stringify({
          version: lessonsStorageVersion,
          activeLessonId,
        }),
      );
    } catch {
      // no-op
    }
  }, [activeLessonId, lessons]);

  const addLesson = () => {
    const nextOrder = getNextLessonOrder(lessons);
    const lesson = createLessonV2({
      title: 'Nouvelle lecon',
      order: nextOrder,
      characterRefs: [],
      notes: '',
    });
    const expanded = expandLessonFromV2(lesson);
    setAllLessons((prev) => getLessonsByOrder([...prev, expanded]));
    setActiveLessonId(lesson.id);
    return lesson.id;
  };

  const removeLesson = (lessonId) => {
    if (isPublishedLesson(lessonId)) {
      if (isBackOffice) writeToRepo({ removeLessonIds: [lessonId] });
      return;
    }
    deleteLessonV2(lessonId);
    reloadLessons();
  };

  const updateLessonTitle = (lessonId, title) => {
    if (isPublishedLesson(lessonId)) {
      if (canEditPublishedLesson(lessonId)) {
        writeToRepo({ lessons: [{ ...publishedRecord(lessonId), title, lastUpdated: stampNow() }] });
      }
      return;
    }
    updateLessonV2(lessonId, { title, lastUpdated: stampNow() });
    reloadLessons();
  };

  const addCard = (lessonId) => {
    setAllLessons((prev) =>
      prev.map((lesson) =>
        lesson.id === lessonId
          ? {
              ...lesson,
              cards: [...lesson.cards, { ...defaultCard(), lessonId: lesson.id }],
              updatedAt: stampNow(),
            }
          : lesson,
      ),
    );
  };

  const removeCard = (lessonId, cardId) => {
    setAllLessons((prev) =>
      prev.map((lesson) => {
        if (lesson.id !== lessonId) return lesson;
        return { ...lesson, cards: lesson.cards.filter((card) => card.id !== cardId), updatedAt: stampNow() };
      }),
    );
  };

  const moveCard = (lessonId, cardId, direction) => {
    setAllLessons((prev) =>
      prev.map((lesson) => {
        if (lesson.id !== lessonId) return lesson;
        const idx = lesson.cards.findIndex((card) => card.id === cardId);
        if (idx < 0) return lesson;
        const target = direction === 'up' ? idx - 1 : idx + 1;
        if (target < 0 || target >= lesson.cards.length) return lesson;
        const nextCards = [...lesson.cards];
        const [item] = nextCards.splice(idx, 1);
        nextCards.splice(target, 0, item);
        return { ...lesson, cards: nextCards, updatedAt: stampNow() };
      }),
    );
  };

  const updateCard = (lessonId, cardId, patch) => {
    setAllLessons((prev) =>
      prev.map((lesson) => {
        if (lesson.id !== lessonId) return lesson;
        return {
          ...lesson,
          updatedAt: stampNow(),
          cards: lesson.cards.map((card) => (card.id === cardId ? { ...card, ...patch } : card)),
        };
      }),
    );
  };

  const createLesson = ({
    title = 'Nouvelle lecon',
    order,
    description = '',
    cards = [defaultCard()],
    sourceText = '',
    extraLevels = [],
    notes = '',
    pinyinToggles = {},
    autoGenerated = false,
  } = {}) => {
    const nextOrder = normalizeLessonOrder(order, getNextLessonOrder(lessons));
    const cardMap = buildCardMapFromCards(cards);
    const levels = normalizeExtraLevels(extraLevels);
    const allText = allLevelsText({ sourceText, extraLevels: levels });
    const characterRefs = buildCharacterRefsFromLesson(cards, allText);
    const lesson = createLessonV2({
      title,
      order: nextOrder,
      description,
      sourceText,
      extraLevels: levels,
      notes,
      characterRefs,
      cardMap,
      pinyinToggles,
      autoGenerated,
    });
    cards.forEach((card) => upsertCharacterFromCard(card, lesson.id));
    extractUniqueChars(allText).forEach((char) => upsertCharacterFromSource(char, lesson.id));
    const expanded = expandLessonFromV2(lesson);
    generateLessonLinks(expanded);
    reloadLessons();
    setActiveLessonId(lesson.id);
    return expanded;
  };

  const updateLesson = (lessonId, patch = {}) => {
    const isPublished = isPublishedLesson(lessonId);
    if (isPublished && !canEditPublishedLesson(lessonId)) return null;
    const nextOrder = normalizeLessonOrder(patch?.order, undefined);
    const cards = Array.isArray(patch?.cards) ? patch.cards : null;
    const cardMap = cards ? buildCardMapFromCards(cards) : undefined;
    // The characters of the lesson come from the texts of all its levels.
    const extraLevels = patch?.extraLevels === undefined ? undefined : normalizeExtraLevels(patch.extraLevels);
    const storedLesson = isPublished ? publishedRecord(lessonId) : getAllLessonsV2().find((item) => item.id === lessonId);
    const allText = patch?.sourceText === undefined && extraLevels === undefined
      ? ''
      : allLevelsText({
        sourceText: patch?.sourceText ?? storedLesson?.sourceText ?? '',
        extraLevels: extraLevels ?? storedLesson?.extraLevels,
      });
    const characterRefs = cards
      ? buildCharacterRefsFromLesson(cards, allText)
      : allText
        ? buildCharacterRefsFromLesson([], allText)
        : undefined;
    const updates = {
      ...patch,
      ...(extraLevels ? { extraLevels } : {}),
      ...(nextOrder ? { order: nextOrder } : {}),
      ...(characterRefs ? { characterRefs } : {}),
      ...(cardMap ? { cardMap } : {}),
      lastUpdated: stampNow(),
    };
    if (isPublished) {
      // Back office: the pack file, plus what the cards say about each
      // character, and words that only existed in this browser.
      const existing = publishedRecord(lessonId);
      const record = { ...existing, ...updates, id: lessonId, packId: existing.packId };
      if (!writeToRepo({ lessons: [record], ...contentChangesFor(record, cards || []) })) return null;
      const saved = publishedRecord(lessonId);
      return saved ? expandLessonFromV2({ ...saved, published: true }) : null;
    }
    updateLessonV2(lessonId, updates);
    if (cards) {
      cards.forEach((card) => upsertCharacterFromCard(card, lessonId));
    }
    if (allText) {
      extractUniqueChars(allText).forEach((char) => upsertCharacterFromSource(char, lessonId));
    }
    const savedLesson = getAllLessonsV2().find((item) => item.id === lessonId);
    const expanded = savedLesson ? expandLessonFromV2(savedLesson) : null;
    if (expanded) generateLessonLinks(expanded);
    reloadLessons();
    return expanded;
  };

  // Works on published lessons too: the copy is a personal lesson, which is
  // how a family adapts a published lesson without changing the pack.
  const duplicateLesson = (lessonId) => {
    const source =
      getPublishedLessons().find((lesson) => lesson.id === lessonId) ||
      loadPersonalLessons().find((lesson) => lesson.id === lessonId);
    if (!source) return null;
    const duplicated = createLessonV2({
      ...source,
      id: '',
      globalLessonId: '',
      packId: '',
      title: `${source.title} (copie)`,
      order: getNextLessonOrder(allLessons),
    });
    const expanded = expandLessonFromV2(duplicated);
    generateLessonLinks(expanded);
    reloadLessons();
    setActiveLessonId(duplicated.id);
    return expanded;
  };

  // Replaces the personal lessons with an imported set; published lessons
  // are not part of it and stay as shipped.
  const replaceLessons = (payload) => {
    const personalPayload = Array.isArray(payload)
      ? payload.filter((lesson) => !isPublishedLesson(lesson?.id))
      : [];
    if (personalPayload.length === 0) {
      throw new Error('invalid_lessons');
    }
    migrateLessonsV1ToV2(personalPayload, { reset: false });
    const refreshed = reloadLessons();
    setActiveLessonId((prev) => (refreshed.some((lesson) => lesson.id === prev) ? prev : refreshed[0]?.id || null));
  };

  const setActiveLesson = (lessonId) => {
    const nextId = typeof lessonId === 'string' ? lessonId : '';
    if (!nextId) return;
    if (!lessons.some((lesson) => lesson.id === nextId)) return;
    setActiveLessonId(nextId);
  };

  const getActiveLesson = () => lessons.find((lesson) => lesson.id === activeLessonId) || null;

  const ensureActiveLesson = () => {
    if (activeLessonId && lessons.some((lesson) => lesson.id === activeLessonId)) return activeLessonId;
    if (lessons.length === 0) return null;
    const firstId = lessons[0].id;
    setActiveLessonId(firstId);
    return firstId;
  };

  // Published packs first, then the family's own, each in its own order.
  const getPacks = () =>
    [
      ...getPublishedPacks().map((pack) => ({ ...pack, personal: false })),
      ...personalPacks.map((pack) => ({ ...pack, personal: true })),
    ].map((pack) => ({
      ...pack,
      enabled: enabledPackIds.includes(pack.id),
      lessonCount: allLessons.filter((lesson) => lesson.packId === pack.id).length,
    }));

  const setPackEnabled = (packId, enabled) => {
    setEnabledPackIds((prev) => {
      const next = enabled ? [...new Set([...prev, packId])] : prev.filter((id) => id !== packId);
      saveEnabledPackIds(next);
      return next;
    });
  };

  const getPackLessons = (packId) => allLessons.filter((lesson) => (lesson.packId || '') === (packId || ''));

  // --- Pack workshop: the family's own packs and the place of personal
  // lessons in them. Published packs and lessons are never changed here. ---

  const storePersonalPacks = (nextPacks) => {
    if (!savePersonalPacks(nextPacks)) return false;
    setPersonalPacks(nextPacks);
    return true;
  };

  const createPack = ({ name, description } = {}) => {
    const added = addPack(personalPacks, { name, description }, makePackId);
    if (!added || !storePersonalPacks(added.packs)) return null;
    setPackEnabled(added.pack.id, true);
    return added.pack;
  };

  const updatePack = (packId, patch) => {
    const published = getPublishedPacks().find((pack) => pack.id === packId);
    if (published) {
      const [edited] = editPack([published], packId, patch);
      return writeToRepo({ packs: [edited] });
    }
    return storePersonalPacks(editPack(personalPacks, packId, patch));
  };

  // Back office: a personal pack and its lessons become a published pack,
  // in a new file named after the pack. Returns { id, lessonCount } or null.
  const publishPack = (packId) => {
    const pack = personalPacks.find((item) => item.id === packId);
    if (!isBackOffice || !pack) return null;
    const id = packIdFromName(pack.name, getPublishedPacks().map((item) => item.id));
    const lessonIds = lessonsOfPack(loadPersonalLessons(), packId).map((lesson) => lesson.id);
    // Enabled first: the write may reload the page.
    setPackEnabled(id, true);
    const ok = promoteLessons(lessonIds, id, {
      packs: [{ id, name: pack.name, description: pack.description }],
      keepOrder: true,
      removePersonalPackId: packId,
    });
    if (!ok) return null;
    return { id, lessonCount: lessonIds.length };
  };

  const movePack = (packId, direction) => storePersonalPacks(movePackInList(personalPacks, packId, direction));

  // Saves where personal lessons sit (pack and order), as [{ id, ...patch }].
  const savePlacements = (changes) => {
    const publishedChanges = [];
    changes.forEach(({ id, ...patch }) => {
      if (isPublishedLesson(id)) {
        if (isBackOffice) publishedChanges.push({ ...publishedRecord(id), ...patch, lastUpdated: stampNow() });
        return;
      }
      const saved = updateLessonV2(id, { ...patch, lastUpdated: stampNow() });
      if (saved) generateLessonLinks(expandLessonFromV2(saved));
    });
    if (publishedChanges.length) writeToRepo({ lessons: publishedChanges });
    if (changes.length) reloadLessons();
  };

  // Deleting a pack keeps its lessons: they go back outside any pack.
  const deletePack = (packId) => {
    if (!personalPacks.some((pack) => pack.id === packId)) return false;
    if (!storePersonalPacks(removePack(personalPacks, packId))) return false;
    savePlacements(
      loadPersonalLessons()
        .filter((lesson) => lesson.packId === packId)
        .map((lesson) => ({ id: lesson.id, packId: '' })),
    );
    setPackEnabled(packId, false);
    return true;
  };

  const moveLessonInPack = (lessonId, direction) => {
    if (isPublishedLesson(lessonId)) {
      if (isBackOffice) savePlacements(planLessonMove(getPublishedLessons(), lessonId, direction));
      return;
    }
    savePlacements(planLessonMove(loadPersonalLessons(), lessonId, direction));
  };

  // In the back office a lesson can also go to a published pack: a personal
  // lesson is then published, a published one changes pack. A published
  // lesson never goes back to this browser's storage.
  const moveLessonToPack = (lessonId, packId = '') => {
    const toPublished = isPublishedPack(packId);
    if (isPublishedLesson(lessonId)) {
      if (!isBackOffice || !toPublished || publishedRecord(lessonId).packId === packId) return;
      savePlacements([{ id: lessonId, packId, order: orderAtEndOfPack(getPublishedLessons(), packId, lessonId) }]);
      return;
    }
    if (toPublished) {
      if (isBackOffice) promoteLessons([lessonId], packId);
      return;
    }
    if (packId && !personalPacks.some((pack) => pack.id === packId)) return;
    const personal = loadPersonalLessons();
    const lesson = personal.find((item) => item.id === lessonId);
    if (!lesson || (lesson.packId || '') === packId) return;
    savePlacements([{ id: lessonId, packId, order: orderAtEndOfPack(personal, packId, lessonId) }]);
  };

  // Bundles this browser's content into one downloadable file: the personal
  // lessons, the full character and vocabulary views (published content plus
  // the family's recordings, images, progress and own entries), the generated
  // links, and the pre-split backup when there is one.
  const exportAllData = () => {
    let preSplitBackup = null;
    try {
      preSplitBackup = JSON.parse(localStorage.getItem(PRE_SPLIT_BACKUP_KEY) || 'null');
    } catch {
      // no-op
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      lessons: loadPersonalLessons(),
      packs: personalPacks,
      characters: getAllCharacters(),
      vocabulary: getAllVocabWords(),
      lessonLinks: getAllLessonLinks(),
      ...(preSplitBackup ? { preSplitBackup } : {}),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `wisemama-export-${Date.now()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const value = useMemo(
    () => ({
      lessons,
      activeLessonId,
      addLesson,
      createLesson,
      removeLesson,
      updateLesson,
      duplicateLesson,
      updateLessonTitle,
      addCard,
      removeCard,
      moveCard,
      updateCard,
      replaceLessons,
      setActiveLesson,
      getActiveLesson,
      ensureActiveLesson,
      getPacks,
      setPackEnabled,
      getPackLessons,
      createPack,
      updatePack,
      deletePack,
      movePack,
      moveLessonInPack,
      moveLessonToPack,
      exportAllData,
      canEditPublishedLesson,
      publishPack,
      publishContent,
      saveRadicalMeaning,
      saveStrokeText,
      saveRuleText,
      hideDictionaryWord,
      showDictionaryWord,
      refreshRepoStatus,
      repo,
    }),
    [activeLessonId, lessons, allLessons, enabledPackIds, personalPacks, repo],
  );

  return <LessonsContext.Provider value={value}>{children}</LessonsContext.Provider>;
}

export function useLessons() {
  const ctx = useContext(LessonsContext);
  if (!ctx) {
    throw new Error('useLessons must be used inside LessonsProvider');
  }
  return ctx;
}
