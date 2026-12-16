// « Structure » on the writing screen (Anna, 2026-12-16): the dashed zones
// of « Écrire par zone » drawn on the character's grid - one dashed box
// per part, the one of the stroke being written lit, and « Écris 女 à
// gauche ». Computed exactly as StructureWriteSession does. Pure helpers,
// tested with `node --test`; WritingPractice draws them.

import { classifyStructure } from './structureKinds.js';
import { TRACE_KINDS, strokeGroups, separatorLines } from './structureTrace.js';
import { zoneBoxes, zoneLabels, zoneWords } from './structureParts.js';

/**
 * The zones of a character, or null when it has none to show (a single
 * part, interlocked parts like 我, unclear data). charData: hanzi-writer's
 * ({ medians }); structureOf: findCharacterStructure.
 * Returns { labels, groups (zone of each stroke, -1 none), boxes, words }.
 */
export function structureZones(hanzi, charData, structureOf) {
  if (!hanzi || !charData || !structureOf) return null;
  const classified = classifyStructure(hanzi, structureOf);
  if (!classified || classified.uncertain) return null;
  const labels = zoneLabels(classified);
  if (labels.length < 2 || labels.some((label) => label.includes('？'))) return null;
  const { groups, count } = strokeGroups(structureOf(hanzi), classified, structureOf);
  if (count !== labels.length) return null;
  if (TRACE_KINDS.includes(classified.kind) && !separatorLines(charData, groups, count, classified.kind)) return null;
  const boxes = zoneBoxes(charData, groups, count);
  if (!boxes) return null;
  return { labels, groups, boxes, words: zoneWords(classified.kind, boxes) };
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

/** A zone box (data coordinates) as an SVG rect on the board. */
export function zoneRect(box, placed) {
  const [x1, y1] = placed.place([box.minX, box.maxY]);
  const [x2, y2] = placed.place([box.maxX, box.minY]);
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}
