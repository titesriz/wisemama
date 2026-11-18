/**
 * Content layers: published content (shipped with the app, read-only) and the
 * personal layer kept in this browser's localStorage.
 *
 * Published lessons, characters and words are always read from the bundle,
 * so a new version of the app updates them without overwriting anything.
 * localStorage only holds what belongs to the family: their own lessons,
 * characters and words, plus the few per-family fields attached to a
 * published character (recordings, images, progress).
 *
 * Pure functions only - no localStorage, no bundled data - so they can be
 * tested with `node --test`.
 */

import { levelOfRef, normalizeExtraLevels } from '../../lib/lessonLevels.js';

// Fields of a published character that belong to the family, not the pack.
export const USER_CHARACTER_FIELDS = ['audioRecordings', 'images', 'progress'];

function unionList(a = [], b = []) {
  const out = Array.isArray(a) ? [...a] : [];
  (Array.isArray(b) ? b : []).forEach((item) => {
    if (!out.includes(item)) out.push(item);
  });
  return out;
}

function sameJson(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

// A value copied from the bundle at seed time ([] or an untouched "new"
// progress) is not family data: only real content counts, so stale seeded
// copies never mask what a newer bundle ships.
function hasUserValue(field, value) {
  if (field === 'progress') {
    if (!value || typeof value !== 'object') return false;
    return Number(value.totalPractices) > 0 || (Boolean(value.status) && value.status !== 'new');
  }
  return Array.isArray(value) && value.length > 0;
}

export function mergeCharacterRecord(published, local) {
  if (!published) return local || null;
  if (!local || typeof local !== 'object') return published;
  const merged = { ...published };
  USER_CHARACTER_FIELDS.forEach((field) => {
    if (hasUserValue(field, local[field])) merged[field] = local[field];
  });
  merged.appearsInLessons = unionList(published.appearsInLessons, local.appearsInLessons);
  return merged;
}

/**
 * Full character view: every published character with the family's own
 * fields layered on top, plus the characters that only exist locally.
 * Reads a legacy full copy of a published record the same way as a thin
 * one: its content fields are ignored either way.
 */
export function mergeCharacters(published = {}, local = {}, enrichLocal = (hanzi, record) => record) {
  const merged = {};
  Object.keys(published).forEach((hanzi) => {
    merged[hanzi] = mergeCharacterRecord(published[hanzi], local[hanzi]);
  });
  Object.keys(local).forEach((hanzi) => {
    if (published[hanzi] || !local[hanzi] || typeof local[hanzi] !== 'object') return;
    merged[hanzi] = enrichLocal(hanzi, local[hanzi]);
  });
  return merged;
}

/**
 * What to store locally for a character: the whole record when it is the
 * family's own, only the family fields when it is published, null when
 * there is nothing to keep.
 */
export function toLocalCharacter(record, published) {
  if (!record) return null;
  if (!published) return record;
  const layer = {};
  USER_CHARACTER_FIELDS.forEach((field) => {
    if (hasUserValue(field, record[field]) && !sameJson(record[field], published[field])) {
      layer[field] = record[field];
    }
  });
  const publishedLessons = Array.isArray(published.appearsInLessons) ? published.appearsInLessons : [];
  const extraLessons = (Array.isArray(record.appearsInLessons) ? record.appearsInLessons : [])
    .filter((lessonId) => !publishedLessons.includes(lessonId));
  if (extraLessons.length) layer.appearsInLessons = extraLessons;
  return Object.keys(layer).length ? { hanzi: published.hanzi || record.hanzi, ...layer } : null;
}

export function thinLocalCharacters(local = {}, published = {}) {
  const next = {};
  Object.keys(local).forEach((hanzi) => {
    const layer = toLocalCharacter(local[hanzi], published[hanzi]);
    if (layer) next[hanzi] = layer;
  });
  return next;
}

export function mergeVocabulary(publishedWords = [], localWords = []) {
  const localByHanzi = new Map();
  localWords.forEach((word) => {
    if (word?.hanzi) localByHanzi.set(word.hanzi, word);
  });
  const publishedHanzi = new Set();
  const merged = publishedWords.map((word) => {
    publishedHanzi.add(word.hanzi);
    const local = localByHanzi.get(word.hanzi);
    if (!local) return word;
    const appearsInLessons = unionList(word.appearsInLessons, local.appearsInLessons);
    if (appearsInLessons.length === (word.appearsInLessons || []).length) return word;
    return { ...word, appearsInLessons };
  });
  localByHanzi.forEach((word, hanzi) => {
    if (!publishedHanzi.has(hanzi)) merged.push(word);
  });
  return merged;
}

export function toLocalWord(word, published) {
  if (!word) return null;
  if (!published) return word;
  const publishedLessons = Array.isArray(published.appearsInLessons) ? published.appearsInLessons : [];
  const extraLessons = (Array.isArray(word.appearsInLessons) ? word.appearsInLessons : [])
    .filter((lessonId) => !publishedLessons.includes(lessonId));
  return extraLessons.length ? { hanzi: published.hanzi, appearsInLessons: extraLessons } : null;
}

export function thinLocalWords(localWords = [], publishedWords = []) {
  const publishedByHanzi = new Map(publishedWords.map((word) => [word.hanzi, word]));
  return localWords
    .filter((word) => word?.hanzi)
    .map((word) => toLocalWord(word, publishedByHanzi.get(word.hanzi)))
    .filter(Boolean);
}

function normalizeVocabularyRefs(refs) {
  if (!Array.isArray(refs)) return [];
  return refs
    .map((entry) => (typeof entry === 'string'
      ? { hanzi: entry, supplementary: false, level: 1 }
      : { hanzi: String(entry?.hanzi || ''), supplementary: Boolean(entry?.supplementary), level: levelOfRef(entry) }))
    .filter((entry) => entry.hanzi);
}

// What a family would notice if it changed: not ids, dates or card ids.
export function lessonContentSignature(lesson) {
  return JSON.stringify({
    title: String(lesson?.title || ''),
    description: String(lesson?.description || ''),
    sourceText: String(lesson?.sourceText || ''),
    extraLevels: normalizeExtraLevels(lesson?.extraLevels),
    notes: String(lesson?.notes || ''),
    characterRefs: Array.isArray(lesson?.characterRefs) ? lesson.characterRefs : [],
    vocabularyRefs: normalizeVocabularyRefs(lesson?.vocabularyRefs),
  });
}

function toTime(value) {
  const time = Date.parse(value || '');
  return Number.isNaN(time) ? 0 : time;
}

/**
 * One-time split of the old mixed lesson store. A stored copy of a published
 * lesson is dropped (the bundle is now the source), unless the family edited
 * it after the published version was written: then it is kept as a personal
 * copy under a new id. Lessons the bundle does not know are personal.
 */
export function splitStoredLessons(stored = [], publishedLessons = [], { makeId, makeGlobalId } = {}) {
  const publishedById = new Map(publishedLessons.map((lesson) => [lesson.id, lesson]));
  const personal = [];
  let dropped = 0;
  let converted = 0;
  stored.forEach((lesson) => {
    if (!lesson || typeof lesson !== 'object') return;
    const published = publishedById.get(lesson.id);
    if (!published) {
      personal.push({ ...lesson, packId: '' });
      return;
    }
    const edited =
      lessonContentSignature(lesson) !== lessonContentSignature(published) &&
      toTime(lesson.lastUpdated) > toTime(published.lastUpdated);
    if (!edited) {
      dropped += 1;
      return;
    }
    converted += 1;
    personal.push({
      ...lesson,
      id: makeId(),
      globalLessonId: makeGlobalId(),
      packId: '',
      title: `${lesson.title || published.title || 'Lecon'} (ma version)`,
    });
  });
  return { personal, dropped, converted };
}
