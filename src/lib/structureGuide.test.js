import test from 'node:test';
import assert from 'node:assert/strict';
import { structureZones, parseWriterTransform, zoneRect } from './structureGuide.js';

test('structureZones: nothing without data, nor for a single part', () => {
  assert.equal(structureZones('', {}, () => null), null);
  assert.equal(structureZones('一', { medians: [[[0, 0], [10, 0]]] }, () => ({ decomposition: '一', matches: [[0]] })), null);
});

test('parseWriterTransform: places a data point on the board', () => {
  const t = parseWriterTransform('translate(30, 270.5) scale(0.25, -0.25)');
  assert.deepEqual(t.place([100, 200]), [55, 220.5]);
  assert.equal(parseWriterTransform(''), null);
});

test('zoneRect: the data box (y up) as a board rect (y down)', () => {
  const placed = parseWriterTransform('translate(0, 900) scale(1, -1)');
  assert.deepEqual(zoneRect({ minX: 100, maxX: 300, minY: 0, maxY: 500 }, placed), { x: 100, y: 400, width: 200, height: 500 });
});
