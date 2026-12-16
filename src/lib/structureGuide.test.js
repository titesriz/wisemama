import test from 'node:test';
import assert from 'node:assert/strict';
import { structureParts, parseWriterTransform, PART_COLORS } from './structureGuide.js';

test('structureParts: the part of each stroke, the parts in writing order', () => {
  // 您 = 你 over 心: strokes 0-6 in part 0, 7-10 in part 1.
  const structure = { decomposition: '⿱你心', matches: [[0, 0], [0, 1], [0, 2], [0, 3], [0], [0], [0], [1], [1], [1], [1]] };
  const { parts, strokePart } = structureParts(structure, 11);
  assert.deepEqual(parts.map((part) => [part.label, part.color]), [['你', PART_COLORS[0]], ['心', PART_COLORS[1]]]);
  assert.deepEqual(strokePart, [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
});

test('structureParts: no data, or a stroke without a part', () => {
  assert.deepEqual(structureParts(null, 2), { parts: [], strokePart: [-1, -1] });
  const { parts, strokePart } = structureParts({ decomposition: '⿰亻尔', matches: [[0], null, [1]] }, 3);
  assert.deepEqual(strokePart, [0, -1, 1]);
  assert.equal(parts.length, 2);
});

test('parseWriterTransform: places a data point on the board', () => {
  const t = parseWriterTransform('translate(30, 270.5) scale(0.25, -0.25)');
  assert.deepEqual(t.place([100, 200]), [55, 220.5]);
  assert.equal(parseWriterTransform(''), null);
});
