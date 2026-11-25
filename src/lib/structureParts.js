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

// A zone whose centre is this close to the middle is not "à gauche" etc.
const CENTRE = 0.08;
const INSIDE_SLACK = 30;

/**
 * Where a zone sits in the character, in words for the child: "à gauche",
 * "en haut", "en haut à droite", "au milieu", "à l’intérieur", "autour" (a part spanning
 * the whole character: the outer part of an enclosure). From the zone's centre and size within the
 * box around all the zones.
 */
export function zonePosition(box, boxes) {
  const all = {
    minX: Math.min(...boxes.map((item) => item.minX)),
    maxX: Math.max(...boxes.map((item) => item.maxX)),
    minY: Math.min(...boxes.map((item) => item.minY)),
    maxY: Math.max(...boxes.map((item) => item.maxY)),
  };
  const width = all.maxX - all.minX || 1;
  const height = all.maxY - all.minY || 1;
  const wide = (box.maxX - box.minX) / width > 0.8;
  const tall = (box.maxY - box.minY) / height > 0.8;
  const cx = ((box.minX + box.maxX) / 2 - all.minX) / width;
  const cy = (all.maxY - (box.minY + box.maxY) / 2) / height; // 0 = top
  // The outer part of an enclosure (国's 囗, 这's 辶) spans everything.
  if (wide && tall) return 'autour';
  const inside = boxes.some((other) => other !== box
    && other.minX <= box.minX + INSIDE_SLACK && other.maxX >= box.maxX - INSIDE_SLACK
    && other.minY <= box.minY + INSIDE_SLACK && other.maxY >= box.maxY - INSIDE_SLACK);
  if (inside) return 'à l’intérieur';
  const vertical = tall ? '' : cy < 0.5 - CENTRE ? 'en haut' : cy > 0.5 + CENTRE ? 'en bas' : '';
  const horizontal = wide ? '' : cx < 0.5 - CENTRE ? 'à gauche' : cx > 0.5 + CENTRE ? 'à droite' : '';
  if (vertical && horizontal) return `${vertical} ${horizontal}`;
  return vertical || horizontal || 'au milieu';
}

/**
 * The zones in the order the strokes visit them (each group once, at its
 * first stroke): [1, 0] for 这, whose 辶 is written last.
 */
export function zoneOrder(groups) {
  const order = [];
  groups.forEach((group) => {
    if (group >= 0 && !order.includes(group)) order.push(group);
  });
  return order;
}

const RANKS = {
  side: ['à gauche', 'au milieu', 'à droite'],
  stack: ['en haut', 'au milieu', 'en bas'],
};

/**
 * The words for each zone of a character: for side by side and top-bottom
 * characters by rank (高 = 亠 en haut, 口 au milieu, 冋 en bas), else from
 * where the zone sits (zonePosition).
 */
export function zoneWords(kind, boxes) {
  const ranks = RANKS[kind];
  if (ranks && boxes.length <= 3) {
    return boxes.map((box, index) => {
      if (index === 0) return ranks[0];
      return index === boxes.length - 1 ? ranks[2] : ranks[1];
    });
  }
  return boxes.map((box) => zonePosition(box, boxes));
}
