/**
 * Published content: the packs, characters and words shipped with the app.
 * Read-only for families, and always read from here - never copied into
 * localStorage - so a new app version updates it without touching anything
 * the family created (see contentLayers.js).
 */

import packManifest from '../../data/packs/manifest.json';
import packCore from '../../data/packs/core.json';
import packLegacyTest from '../../data/packs/legacy-test.json';
import packHsk1 from '../../data/packs/hsk1.json';
import bundledCharacterDb from '../../data/character-database.json';
import bundledVocabularyDb from '../../data/vocabulary-database.json';
import { enrichCharacterDatabase, enrichCharacterRecord } from '../../lib/characterStructure.js';

// Each pack file is a flat lesson array already tagged with its own packId.
const PACK_FILES = { core: packCore, 'legacy-test': packLegacyTest, hsk1: packHsk1 };

const publishedLessons = packManifest.flatMap((pack) => {
  const lessons = PACK_FILES[pack.id];
  return Array.isArray(lessons) ? lessons : [];
});
const publishedLessonIds = new Set(publishedLessons.map((lesson) => lesson.id));

const publishedCharacters = enrichCharacterDatabase(
  bundledCharacterDb && typeof bundledCharacterDb === 'object' ? bundledCharacterDb : {},
);

const publishedWords = Array.isArray(bundledVocabularyDb) ? bundledVocabularyDb : [];
const publishedWordsByHanzi = new Map(publishedWords.map((word) => [word.hanzi, word]));

export function getPublishedPacks() {
  return packManifest;
}

export function getPublishedLessons() {
  return publishedLessons;
}

export function isPublishedLesson(lessonId) {
  return publishedLessonIds.has(lessonId);
}

export function getPublishedCharacters() {
  return publishedCharacters;
}

export function isPublishedCharacter(hanzi) {
  return Object.prototype.hasOwnProperty.call(publishedCharacters, hanzi);
}

export function getPublishedWords() {
  return publishedWords;
}

export function getPublishedWord(hanzi) {
  return publishedWordsByHanzi.get(hanzi) || null;
}

export function isPublishedWord(hanzi) {
  return publishedWordsByHanzi.has(hanzi);
}

// Characters a family adds themselves get the same structure data (radical,
// decomposition) as published ones.
export const enrichLocalCharacter = enrichCharacterRecord;
