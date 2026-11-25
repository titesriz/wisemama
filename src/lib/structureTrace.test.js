import test from 'node:test';
import assert from 'node:assert/strict';
import { strokeGroups, separatorLines, judgeLine, toCharCoords, toBoxCoords } from './structureTrace.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

// 好: 女 on the left (x 100..450), 子 on the right (x 550..900).
const hao = {
  structure: { matches: [[0], [0], [0], [1], [1], [1]] },
  classified: { kind: 'side', parts: ['女', '子'], subParts: [null, null] },
  data: {
    medians: [
      [[120, 700], [400, 300]], [[100, 500], [450, 520]], [[300, 800], [200, 0]],
      [[560, 750], [880, 760]], [[700, 760], [720, -50]], [[550, 400], [900, 410]],
    ],
  },
};
// 谢: 讠 | 射 = 身 | 寸, the sub-parts from 射's own matches.
const xieStructures = { 射: { matches: [[0], [0], [0], [0], [0], [0], [0], [1], [1], [1]] } };
const xie = {
  structure: { matches: [[0], [0], ...Array(10).fill([1])] },
  classified: { kind: 'side', parts: ['讠', '射'], subParts: [null, ['身', '寸']] },
};
const structureOf = (hanzi) => xieStructures[hanzi] || null;

test('structure trace: stroke groups, top-level and split again', () => {
  assert.deepEqual(strokeGroups(hao.structure, hao.classified, structureOf), { groups: [0, 0, 0, 1, 1, 1], count: 2 });
  assert.deepEqual(strokeGroups(xie.structure, xie.classified, structureOf), {
    groups: [0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2],
    count: 3,
  });
  // 爱 ⿱⿱爫冖友: the sub-part from the match path.
  const ai = strokeGroups(
    { matches: [[0, 0], [0, 0], [0, 1], [1], [1]] },
    { kind: 'stack', parts: ['爫冖', '友'], subParts: [['爫', '冖'], null] },
    structureOf,
  );
  assert.deepEqual(ai, { groups: [0, 0, 1, 2, 2], count: 3 });
  // Not split in the classification: the path is ignored.
  assert.deepEqual(
    strokeGroups({ matches: [[0, 0], [0, 1], [1]] }, { kind: 'stack', parts: ['爫冖', '友'], subParts: [null, null] }, structureOf).count,
    2,
  );
});

test('structure trace: the line sits between the parts', () => {
  const { groups, count } = strokeGroups(hao.structure, hao.classified, structureOf);
  const trace = separatorLines(hao.data, groups, count, 'side');
  assert.equal(trace.axis, 'x');
  assert.deepEqual(trace.lines, [{ at: 500, tolerance: 100 }]);
  assert.equal(separatorLines(hao.data, groups, count, 'enclose'), null, 'only side by side and top-bottom');
  assert.equal(separatorLines({ medians: [] }, groups, count, 'side'), null, 'stroke data missing');
  // Top-bottom: y is up, the first part is the upper one.
  const stack = separatorLines({ medians: [[[100, 800], [900, 600]], [[100, 300], [900, 0]]] }, [0, 1], 2, 'stack');
  assert.deepEqual(stack, { axis: 'y', lines: [{ at: 450, tolerance: 200 }] });
  // 我-like: the right part reaches far into the left one.
  const interlocked = { medians: [[[100, 500], [500, 500]], [[250, 600], [900, 600]]] };
  assert.equal(separatorLines(interlocked, [0, 1], 2, 'side'), null);
});

test('structure trace: judging a drawn line', () => {
  const trace = { axis: 'x', lines: [{ at: 300, tolerance: 100 }, { at: 650, tolerance: 100 }] };
  const vertical = (x) => [[x, 850], [x + 10, 400], [x, -50]];
  assert.deepEqual(judgeLine(vertical(640), trace), { ok: true, index: 1, reason: '' });
  assert.deepEqual(judgeLine(vertical(640), trace, [1]), { ok: false, index: -1, reason: 'place' }, 'already placed');
  assert.deepEqual(judgeLine(vertical(330), trace), { ok: true, index: 0, reason: '' });
  assert.equal(judgeLine(vertical(480), trace).reason, 'place');
  assert.equal(judgeLine([[100, 400], [900, 420]], trace).reason, 'direction');
  assert.equal(judgeLine([[300, 400], [300, 300]], trace).reason, 'short');
  assert.equal(judgeLine([[300, 400]], trace).reason, 'short');
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['structure-trace'], ['ecriture']);
});

test('structure trace: screen and character coordinates', () => {
  const scaling = { x: 10, y: 22, scale: 0.25 };
  const point = toCharCoords([60, 100], scaling, 280);
  assert.deepEqual(point, [200, 632]);
  assert.deepEqual(toBoxCoords(point, scaling, 280), [60, 100]);
});
