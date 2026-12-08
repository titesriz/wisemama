/**
 * Published content: the packs, characters and words shipped with the app.
 * Read-only for families, and always read from here - never copied into
 * localStorage - so a new app version updates it without touching anything
 * the family created (see contentLayers.js).
 *
 * In the back office the page changes it in memory, with the same changeset
 * the local server writes to the files (applyPublishedChangeset).
 */

import packManifest from '../../data/packs/manifest.json';
import bundledCharacterDb from '../../data/character-database.json';
import bundledVocabularyDb from '../../data/vocabulary-database.json';
import radicalMeanings from '../../data/radical-meanings.json';
import strokesContent from '../../data/strokes-content.json';
import dictionaryHidden from '../../data/dictionary-hidden.json';
import { radicalMeaningIn } from '../../lib/radicalSense.js';
import { enrichCharacterDatabase, enrichCharacterRecord } from '../../lib/characterStructure.js';
import { applyChangeset } from '../../lib/backoffice/changeset.js';

// One file per pack (src/data/packs/<id>.json), each a flat lesson array
// already tagged with its own packId; the manifest says which ones ship.
const packFiles = import.meta.glob('../../data/packs/*.json', { eager: true, import: 'default' });

function packFile(packId) {
  const lessons = packFiles[`../../data/packs/${packId}.json`];
  return Array.isArray(lessons) ? lessons : [];
}

const manifest = Array.isArray(packManifest) ? packManifest : [];
let content = {
  manifest,
  packs: Object.fromEntries(manifest.map((pack) => [pack.id, packFile(pack.id)])),
  characters: bundledCharacterDb && typeof bundledCharacterDb === 'object' ? bundledCharacterDb : {},
  words: Array.isArray(bundledVocabularyDb) ? bundledVocabularyDb : [],
  radicals: radicalMeanings && typeof radicalMeanings === 'object' ? radicalMeanings : {},
  strokes: strokesContent && typeof strokesContent === 'object' ? strokesContent : { strokes: [], rules: [] },
  dictionaryHidden: Array.isArray(dictionaryHidden) ? dictionaryHidden : [],
};

// Bumped on every in-memory change, so caches built on top know to rebuild.
let version = 0;
let publishedLessons = [];
let publishedLessonIds = new Set();
let publishedCharacters = {};
let publishedWordsByHanzi = new Map();

function rebuild() {
  publishedLessons = content.manifest.flatMap((pack) => content.packs[pack.id] || []);
  publishedLessonIds = new Set(publishedLessons.map((lesson) => lesson.id));
  publishedCharacters = enrichCharacterDatabase(content.characters);
  publishedWordsByHanzi = new Map(content.words.map((word) => [word.hanzi, word]));
}
rebuild();

export function getPublishedVersion() {
  return version;
}

export function getPublishedContent() {
  return content;
}

// Back office only. Throws (and changes nothing) on an invalid changeset.
export function applyPublishedChangeset(changeset) {
  content = applyChangeset(content, changeset).content;
  version += 1;
  rebuild();
}

// Back office only: puts back a state from getPublishedContent() when the
// local server refused a change already shown.
export function restorePublishedContent(previous) {
  content = previous;
  version += 1;
  rebuild();
}

export function getPublishedPacks() {
  return content.manifest;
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
  return content.words;
}

export function getPublishedWord(hanzi) {
  return publishedWordsByHanzi.get(hanzi) || null;
}

// French meaning of the radicals: { [radical]: { french, checked } }.
// checked = reviewed by Anna; the others are drafts, used all the same.
export function getRadicalMeanings() {
  return content.radicals || {};
}

export function getRadicalMeaning(radical) {
  return content.radicals?.[radical]?.french || '';
}

// The meaning of a radical inside one character, given that character's
// structure ({ decomposition }): 阝 is « colline » in 院, « ville » in 都.
export function getRadicalMeaningIn(radical, structure) {
  return radicalMeaningIn(content.radicals?.[radical], radical, structure);
}

// Words never shown in the dictionary (dictionary-hidden.json, back office).
export function getDictionaryHidden() {
  return content.dictionaryHidden || [];
}

// The basic strokes and the stroke order rules (strokes-content.json).
export function getStrokesContent() {
  return content.strokes || { strokes: [], rules: [] };
}

export function isPublishedWord(hanzi) {
  return publishedWordsByHanzi.has(hanzi);
}

// Characters a family adds themselves get the same structure data (radical,
// decomposition) as published ones.
export const enrichLocalCharacter = enrichCharacterRecord;
