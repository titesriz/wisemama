/**
 * The parent's view of « acquis » (Anna, 2026-12-10): for each lesson of a
 * track pack, each item the track teaches with where it stands in each
 * facet (acquisition.js), and the lesson's count of acquired items.
 *
 * Pure functions, tested with `node --test`.
 */

import { PROOFS_NEEDED, entryStatus, facetStatus, requiredFacets } from './acquisition.js';
import { lessonTrack } from './lessonTrack.js';
import { PACK_WRITING } from '../data/packWriting.js';

// Packs whose lessons follow the track (LessonTrackPage): manifest « track ».
export const isTrackPack = (pack) => Boolean(pack?.track);

/**
 * lessonTrack / lessonAcquisition options for a lesson of its pack: when
 * the pack has a writing list (manifest « writing », packWriting.js), the
 * lesson's other characters are « à reconnaître ».
 */
export function trackOptions(lesson, pack) {
  const list = PACK_WRITING[pack?.writing];
  if (!list) return {};
  const writable = new Set(list);
  const refs = (lesson?.characterRefs || []).map((ref) => (typeof ref === 'string' ? ref : ref?.hanzi)).filter(Boolean);
  return { recognizeOnly: [...new Set(refs)].filter((char) => !writable.has(char)) };
}

// How far a facet is: successes counted the way facetStatus counts them
// (distinct exercises; plain successes for writing), at most PROOFS_NEEDED.
export function facetCount(proofs, hanzi, facet) {
  // A word to write: as far as its least written character.
  const chars = Array.from(String(hanzi || '')).filter((char) => /[㐀-鿿豈-﫿]/u.test(char));
  if (facet === 'ecrire' && chars.length > 1) return Math.min(...chars.map((char) => facetCount(proofs, char, facet)));
  const successes = proofs.filter((proof) => proof.hanzi === hanzi && proof.facet === facet && proof.correct);
  const count = facet === 'ecrire' ? successes.length : new Set(successes.map((proof) => proof.exercise)).size;
  return Math.min(PROOFS_NEEDED, count);
}

/**
 * { items: [{ hanzi, level, kind, status, facets: { [facet]: { status,
 * count } } }], acquired, total } for one lesson, kind being { level }
 * (lessonTrack.entryLevel). options: lessonTrack's. Bonus items (🗣️ in Notion) are
 * listed (status 'oral'), not counted.
 */
export function lessonAcquisition(lesson, proofs = [], options = {}) {
  const items = [];
  lessonTrack(lesson, options).forEach((text) => {
    const add = (hanzi, kind) => {
      const { status, facets } = entryStatus(proofs, hanzi, kind);
      const withCounts = Object.fromEntries(
        requiredFacets(kind).map((facet) => [facet, { status: facets[facet], count: facetCount(proofs, hanzi, facet) }]),
      );
      items.push({ hanzi, level: text.level, kind, status, facets: withCounts });
    };
    [...text.newCharacters, ...text.newWords, ...text.oral].forEach((hanzi) => add(hanzi, { level: text.levels[hanzi] }));
  });
  const counted = items.filter((item) => item.status !== 'oral');
  return { items, acquired: counted.filter((item) => item.status === 'acquis').length, total: counted.length };
}

/**
 * What the earlier lessons of the pack taught (characters and words, not
 * the Bonus), the previous lesson first: the review that tops up a short
 * Évaluation (nextEvaluationItems). [{ lessonId, hanzi, level }]
 */
export function earlierLessonItems(lesson, lessons = []) {
  const order = Number(lesson?.order);
  return lessons
    .filter((other) => other.id !== lesson?.id && (other.packId || '') === (lesson?.packId || '') && Number(other.order) < order)
    .sort((a, b) => Number(b.order) - Number(a.order))
    .flatMap((other) => lessonTrack(other).flatMap((text) => [...text.newCharacters, ...text.newWords].map((hanzi) => ({ lessonId: other.id, hanzi, level: text.levels[hanzi] }))));
}

/**
 * The characters the child already reads, from the lessons before this one
 * in its pack (Anna, 2026-12-10: text 1 of lesson X opens with the pinyin of
 * what is new against lessons 1..X-1). A character counts when it, or a word
 * holding it, has its « lire » facet acquired. Bonus items do not count.
 */
export function knownBefore(lesson, lessons = [], proofs = []) {
  const order = Number(lesson?.order);
  const earlier = lessons.filter(
    (other) => other.id !== lesson?.id && (other.packId || '') === (lesson?.packId || '') && Number(other.order) < order,
  );
  const known = new Set();
  earlier.forEach((other) => {
    lessonTrack(other).forEach((text) => {
      [...text.newCharacters, ...text.newWords].forEach((hanzi) => {
        if (facetStatus(proofs, hanzi, 'lire') === 'acquis') Array.from(hanzi).forEach((char) => known.add(char));
      });
    });
  });
  return known;
}
