/**
 * Vocabulary Database (multi-character words)
 * Sibling collection to characterDB.js's character-database: single hanzi
 * live there, words of 2+ characters live here. Same "appears in" tagging
 * shape (appearsInLessons / hskLevel / hskOrder / decks / sources).
 * localStorage key: 'vocabulary-database'
 *
 * Published words are read from the bundle (publishedContent.js);
 * localStorage only holds the family's own words, plus the personal lessons
 * a published word was added to. Readers always get the merged view.
 */

import { getPublishedWords, getPublishedWord, getPublishedVersion } from './publishedContent.js';
import { mergeVocabulary, toLocalWord } from './contentLayers.js';

const STORAGE_KEY = 'vocabulary-database';

/**
 * @typedef {Object} VocabWord
 * @property {string} id - = hanzi (primary key)
 * @property {string} hanzi
 * @property {string} pinyin
 * @property {string} traditional - only set when it differs from hanzi
 * @property {string} french
 * @property {string} english
 * @property {string[]} appearsInLessons
 * @property {number|null} hskLevel
 * @property {number|null} hskOrder
 * @property {string[]} decks
 * @property {string[]} sources
 */

// The merged view is rebuilt only when the stored layer or the published
// content (back office) changes.
let mergedCache = { raw: null, version: -1, words: null };

function parseLocalWords(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getAllWords() {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  const version = getPublishedVersion();
  if (mergedCache.words && mergedCache.raw === raw && mergedCache.version === version) return mergedCache.words;
  const words = mergeVocabulary(getPublishedWords(), parseLocalWords(raw));
  mergedCache = { raw, version, words };
  return words;
}

export function getWord(hanzi) {
  if (!hanzi) return null;
  return getAllWords().find((word) => word.hanzi === hanzi) || null;
}

export function getWordsByLesson(lessonId) {
  if (!lessonId) return [];
  return getAllWords().filter((word) => (word.appearsInLessons || []).includes(lessonId));
}

export function getWordsByHskLevel(level) {
  return getAllWords()
    .filter((word) => word.hskLevel === level && word.hskOrder !== null)
    .sort((a, b) => (a.hskOrder ?? 0) - (b.hskOrder ?? 0));
}

// Single write path: stores only what belongs to the family for this word
// (everything when it is their own, see toLocalWord).
function saveWord(hanzi, word) {
  const local = parseLocalWords(localStorage.getItem(STORAGE_KEY) || '').filter((item) => item?.hanzi !== hanzi);
  const layer = toLocalWord(word, getPublishedWord(hanzi));
  if (layer) local.push(layer);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
  return getWord(hanzi);
}

export function wordExists(hanzi) {
  return getWord(hanzi) !== null;
}

export function createWord(hanzi, data = {}) {
  const existing = getWord(hanzi);
  if (existing) {
    console.warn(`Word ${hanzi} already exists. Use updateWord instead.`);
    return existing;
  }

  return saveWord(hanzi, {
    id: hanzi,
    hanzi,
    pinyin: data.pinyin || '',
    traditional: data.traditional || '',
    french: data.french || '',
    english: data.english || '',
    appearsInLessons: data.appearsInLessons || [],
    hskLevel: data.hskLevel ?? null,
    hskOrder: data.hskOrder ?? null,
    decks: data.decks || [],
    sources: data.sources || ['manual'],
  });
}

export function updateWord(hanzi, updates) {
  const existing = getWord(hanzi);
  if (!existing) {
    console.error(`Word ${hanzi} does not exist. Use createWord first.`);
    return null;
  }

  return saveWord(hanzi, { ...existing, ...updates, hanzi, id: hanzi });
}

export function upsertWord(hanzi, data) {
  if (wordExists(hanzi)) return updateWord(hanzi, data);
  return createWord(hanzi, data);
}

export function deleteWord(hanzi) {
  if (getPublishedWord(hanzi)) return false;
  const local = parseLocalWords(localStorage.getItem(STORAGE_KEY) || '');
  const next = local.filter((word) => word?.hanzi !== hanzi);
  if (next.length === local.length) return false;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return true;
}

export function addWordToLesson(hanzi, lessonId) {
  const word = getWord(hanzi);
  if (!word) return null;
  if ((word.appearsInLessons || []).includes(lessonId)) return word;
  return updateWord(hanzi, { appearsInLessons: [...(word.appearsInLessons || []), lessonId] });
}
