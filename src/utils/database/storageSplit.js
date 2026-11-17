/**
 * One-time migration to the layered storage (see contentLayers.js).
 *
 * Before it, the bundled packs, characters and words were copied into
 * localStorage on first launch and mixed with the family's own content.
 * This keeps only the family's part and leaves the rest to the bundle.
 * The stores are backed up as they were first; if the backup cannot be
 * written nothing is changed and the split is retried on the next launch -
 * reads already work on the old format in the meantime.
 */

import { getAllLessons, setAllLessons } from './lessonDB.js';
import { migrateFromLocalStorageV1 } from './migration.js';
import { getPublishedLessons, getPublishedCharacters, getPublishedWords } from './publishedContent.js';
import { splitStoredLessons, thinLocalCharacters, thinLocalWords } from './contentLayers.js';

const SPLIT_DONE_KEY = 'wisemama-storage-split-v1';
export const PRE_SPLIT_BACKUP_KEY = 'wisemama-pre-split-backup';

function parseOr(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function runStorageSplit({ makeId, makeGlobalId }) {
  try {
    if (localStorage.getItem(SPLIT_DONE_KEY)) return { status: 'done' };

    // Very old installs: bring v1 lessons into lessons-v2 first, so they go
    // through the same split as everything else.
    if (!localStorage.getItem('lessons-v2') && localStorage.getItem('wisemama-lessons-v1')) {
      try {
        migrateFromLocalStorageV1({ reset: false });
      } catch {
        // no-op: the v1 payload stays where it is
      }
    }

    const rawLessons = localStorage.getItem('lessons-v2');
    const rawCharacters = localStorage.getItem('character-database');
    const rawVocabulary = localStorage.getItem('vocabulary-database');
    if (rawLessons === null && rawCharacters === null && rawVocabulary === null) {
      localStorage.setItem(SPLIT_DONE_KEY, new Date().toISOString());
      return { status: 'fresh' };
    }

    try {
      localStorage.setItem(
        PRE_SPLIT_BACKUP_KEY,
        JSON.stringify({
          savedAt: new Date().toISOString(),
          lessons: rawLessons,
          characters: rawCharacters,
          vocabulary: rawVocabulary,
        }),
      );
    } catch {
      return { status: 'postponed' };
    }

    const { personal, dropped, converted } = splitStoredLessons(getAllLessons(), getPublishedLessons(), {
      makeId,
      makeGlobalId,
    });
    setAllLessons(personal);
    if (rawCharacters !== null) {
      const characters = thinLocalCharacters(parseOr(rawCharacters, {}), getPublishedCharacters());
      localStorage.setItem('character-database', JSON.stringify(characters));
    }
    if (rawVocabulary !== null) {
      const stored = parseOr(rawVocabulary, []);
      const words = thinLocalWords(Array.isArray(stored) ? stored : [], getPublishedWords());
      localStorage.setItem('vocabulary-database', JSON.stringify(words));
    }
    localStorage.setItem(SPLIT_DONE_KEY, new Date().toISOString());
    return { status: 'split', personal: personal.length, dropped, converted };
  } catch {
    return { status: 'postponed' };
  }
}
