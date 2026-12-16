// « Structure » on the writing screen (Anna, 2026-12-16): the advanced
// guide drawn on the character's grid - each part of the character in its
// own colour, the number of each stroke where it starts. Pure helpers,
// tested with `node --test`; WritingPractice draws them.

import { getTopLevelComponents } from './characterDecomposition.js';

// Pale enough to write over, distinct enough to tell the parts apart.
export const PART_COLORS = ['#ff9f43', '#4ecdc4', '#a29bfe', '#fd79a8', '#55efc4', '#fdcb6e'];

/**
 * The parts of a character and, for each stroke, the part it belongs to
 * (-1 when the data does not say). structure: character-structure.json
 * entry ({ decomposition, matches }); strokeCount: hanzi-writer's.
 */
export function structureParts(structure, strokeCount = 0) {
  const parts = getTopLevelComponents(structure?.decomposition || '')
    .map((part) => ({ index: part.index, label: part.label }));
  const matches = Array.isArray(structure?.matches) ? structure.matches : [];
  const known = new Set(parts.map((part) => part.index));
  const strokePart = Array.from({ length: strokeCount }, (_, stroke) => {
    const match = matches[stroke];
    const part = Array.isArray(match) ? match[0] : null;
    return Number.isInteger(part) && known.has(part) ? part : -1;
  });
  // Only the parts that own a stroke, in the order they are written.
  const used = parts
    .filter((part) => strokePart.includes(part.index))
    .sort((a, b) => strokePart.indexOf(a.index) - strokePart.indexOf(b.index))
    .map((part, order) => ({ ...part, color: PART_COLORS[order % PART_COLORS.length] }));
  return { parts: used, strokePart };
}

/**
 * hanzi-writer draws in a 1024 box through « translate(x, y) scale(s, -s) »:
 * where a point of its data lands on the board, or null.
 */
export function parseWriterTransform(transform = '') {
  const numbers = String(transform).match(/-?\d+(\.\d+)?(e-?\d+)?/g)?.map(Number) || [];
  if (numbers.length < 3) return null;
  const [x, y, scale] = numbers;
  return { x, y, scale, place: ([px, py]) => [x + scale * px, y - scale * py] };
}
