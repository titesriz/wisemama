/**
 * "Les composants" (module 14, step 4): the zones of a character (where
 * each of its parts sits) and, for each zone, 4 parts to choose from.
 * Pure functions only (randomness from Math.random), tested with
 * `node --test`. The screen is StructurePartsSession.jsx.
 *
 * Zones are in hanzi-writer coordinates (1024 box, y up, top at 900,
 * bottom at -124), from the stroke medians grouped by strokeGroups().
 */
import { groupByKind, lessonCharacters } from './structureKinds.js';

export const PARTS_KINDS = ['side', 'stack', 'enclose', 'mixed'];
const BOX = { minX: 0, maxX: 1024, minY: -124, maxY: 900 };
// Medians run along the middle of the strokes: the zone is a bit wider.
const MARGIN = 55;

/**
 * The labels of the zones, in the order of strokeGroups()'s groups: each
 * top-level part, or its own parts when the classification splits it
 * again (想 -> 木, 目, 心).
 */
export function zoneLabels(classified) {
  if (!classified || classified.kind === 'single') return [];
  return classified.parts.flatMap((part, index) => classified.subParts[index] || [part]);
}

/** One box { minX, maxX, minY, maxY } per group, or null when a group has no stroke. */
export function zoneBoxes(charData, groups, count) {
  const medians = charData?.medians || [];
  if (!count || medians.length !== groups.length) return null;
  const points = Array.from({ length: count }, () => []);
  groups.forEach((group, stroke) => {
    if (group >= 0) points[group].push(...(medians[stroke] || []));
  });
  if (points.some((list) => !list.length)) return null;
  return points.map((list) => {
    const xs = list.map(([x]) => x);
    const ys = list.map(([, y]) => y);
    return {
      minX: Math.max(BOX.minX, Math.min(...xs) - MARGIN),
      maxX: Math.min(BOX.maxX, Math.max(...xs) + MARGIN),
      minY: Math.max(BOX.minY, Math.min(...ys) - MARGIN),
      maxY: Math.min(BOX.maxY, Math.max(...ys) + MARGIN),
    };
  });
}

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

// 4 distinct options: the answer, then the preferred ones, then the others.
function pickOptions(answer, preferred, others, count = 4) {
  const options = [answer];
  [...shuffle(preferred), ...shuffle(others)].forEach((option) => {
    if (option && options.length < count && !options.includes(option)) options.push(option);
  });
  return options.length === count ? shuffle(options) : null;
}

/**
 * Up to count characters of the lesson that split into parts, each
 * { hanzi, structure, labels, options: [[4 labels] per zone] }. The other
 * parts of the same character come first among the wrong options (which
 * part goes where), then parts of the lesson's other characters, then
 * extraParts (e.g. the radicals with a meaning).
 */
export function buildPartsQuiz({ cards = [], structureOf, extraParts = [], count = 8 }) {
  const groups = groupByKind(lessonCharacters([{ cards }]), structureOf);
  const items = PARTS_KINDS.flatMap((kind) => groups[kind]);
  const lessonParts = [...new Set(items.flatMap((item) => zoneLabels(item.structure)))];
  const questions = [];
  shuffle(items).forEach((item) => {
    if (questions.length >= count) return;
    const labels = zoneLabels(item.structure);
    if (labels.length < 2 || labels.some((label) => label.includes('？'))) return;
    const options = labels.map((label) => pickOptions(
      label,
      labels.filter((other) => other !== label),
      lessonParts.concat(extraParts).filter((other) => other !== label && !other.includes('？')),
    ));
    if (options.some((list) => !list)) return;
    questions.push({ hanzi: item.hanzi, structure: item.structure, labels, options });
  });
  return questions;
}
