/**
 * The family's own packs, in localStorage (key 'wisemama-personal-packs').
 * Published packs are not stored here: they ship with the app
 * (publishedContent.js). Logic lives in packWorkshop.js.
 */

import { getPublishedPacks } from './publishedContent.js';
import { normalizePacks } from './packWorkshop.js';

const STORAGE_KEY = 'wisemama-personal-packs';

export function getPersonalPacks() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return normalizePacks(stored, getPublishedPacks().map((pack) => pack.id));
  } catch {
    return [];
  }
}

// Returns false when the browser refuses the write (storage full, private mode).
export function savePersonalPacks(packs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(packs));
    return true;
  } catch {
    return false;
  }
}
