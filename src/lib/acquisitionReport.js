/**
 * The parent's view of « acquis » (Anna, 2026-12-10): for each lesson of a
 * track pack, each item the track teaches with where it stands in each
 * facet (acquisition.js), and the lesson's count of acquired items.
 *
 * Pure functions, tested with `node --test`.
 */

import { PROOFS_NEEDED, entryStatus, requiredFacets } from './acquisition.js';
import { lessonTrack } from './lessonTrack.js';

// Packs whose lessons follow the track (LessonTrackPage).
export const TRACK_PACK_IDS = new Set(['eli']);

// How far a facet is: successes counted the way facetStatus counts them
// (distinct exercises; plain successes for writing), at most PROOFS_NEEDED.
export function facetCount(proofs, hanzi, facet) {
  const successes = proofs.filter((proof) => proof.hanzi === hanzi && proof.facet === facet && proof.correct);
  const count = facet === 'ecrire' ? successes.length : new Set(successes.map((proof) => proof.exercise)).size;
  return Math.min(PROOFS_NEEDED, count);
}

/**
 * { items: [{ hanzi, level, kind, status, facets: { [facet]: { status,
 * count } } }], acquired, total } for one lesson. options.recognizeOnly:
 * the pack's characters « à reconnaître ». Bonus items (🗣️ in Notion) are
 * listed (status 'oral'), not counted.
 */
export function lessonAcquisition(lesson, proofs = [], options = {}) {
  const recognizeOnly = new Set(options.recognizeOnly || []);
  const items = [];
  lessonTrack(lesson, options).forEach((text) => {
    const add = (hanzi, kind) => {
      const { status, facets } = entryStatus(proofs, hanzi, kind);
      const withCounts = Object.fromEntries(
        requiredFacets(kind).map((facet) => [facet, { status: facets[facet], count: facetCount(proofs, hanzi, facet) }]),
      );
      items.push({ hanzi, level: text.level, kind, status, facets: withCounts });
    };
    text.newCharacters.forEach((hanzi) => add(hanzi, { recognizeOnly: recognizeOnly.has(hanzi) }));
    text.newWords.forEach((hanzi) => add(hanzi, { word: true }));
    text.oral.forEach((hanzi) => add(hanzi, { oral: true }));
  });
  const counted = items.filter((item) => item.status !== 'oral');
  return { items, acquired: counted.filter((item) => item.status === 'acquis').length, total: counted.length };
}
