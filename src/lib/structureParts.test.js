import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneLabels, zoneBoxes, buildPartsQuiz, zonePosition, zoneOrder, zoneWords } from './structureParts.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const data = {
  好: { decomposition: '⿰女子', strokes: 6 },
  女: { decomposition: '？', strokes: 3 },
  子: { decomposition: '？', strokes: 3 },
  想: { decomposition: '⿱相心', strokes: 13 },
  相: { decomposition: '⿰木目', strokes: 9 },
  木: { decomposition: '？', strokes: 4 },
  目: { decomposition: '？', strokes: 5 },
  心: { decomposition: '？', strokes: 4 },
  国: { decomposition: '⿴囗玉', strokes: 8 },
  囗: { decomposition: '？', strokes: 3 },
  玉: { decomposition: '？', strokes: 5 },
  人: { decomposition: '？', strokes: 2 },
  那: { decomposition: '⿰⿹？？阝', strokes: 6 },
};
const structureOf = (hanzi) => data[hanzi] || null;

test('structure parts: zone labels follow the groups', () => {
  assert.deepEqual(zoneLabels({ kind: 'side', parts: ['女', '子'], subParts: [null, null] }), ['女', '子']);
  assert.deepEqual(zoneLabels({ kind: 'mixed', parts: ['相', '心'], subParts: [['木', '目'], null] }), ['木', '目', '心']);
  assert.deepEqual(zoneLabels({ kind: 'single', parts: ['人'], subParts: [null] }), []);
});

test('structure parts: one box per group, widened and kept in the square', () => {
  const boxes = zoneBoxes({ medians: [[[100, 800], [400, 0]], [[600, 880], [1000, -100]]] }, [0, 1], 2);
  assert.deepEqual(boxes, [
    { minX: 45, maxX: 455, minY: -55, maxY: 855 },
    { minX: 545, maxX: 1024, minY: -124, maxY: 900 },
  ]);
  assert.equal(zoneBoxes({ medians: [[[0, 0]]] }, [0, 1], 2), null, 'counts differ');
  assert.equal(zoneBoxes({ medians: [[[0, 0]], [[1, 1]]] }, [0, 0], 2), null, 'a group without stroke');
});

test('structure parts quiz: split characters only, 4 options per zone', () => {
  const cards = ['好', '想', '国', '人', '那', '好好'].map((hanzi) => ({ hanzi }));
  const quiz = buildPartsQuiz({ cards, structureOf, extraParts: ['口', '日', '月'] });
  assert.deepEqual(quiz.map((q) => q.hanzi).sort(), ['国', '好', '想'].sort(), '人 does not split, 那 is uncertain');
  quiz.forEach((q) => {
    assert.equal(q.options.length, q.labels.length);
    q.options.forEach((options, zone) => {
      assert.equal(options.length, 4);
      assert.equal(new Set(options).size, 4);
      assert.ok(options.includes(q.labels[zone]));
    });
  });
  const xiang = quiz.find((q) => q.hanzi === '想');
  assert.deepEqual(xiang.labels, ['木', '目', '心']);
  xiang.options.forEach((options, zone) => {
    xiang.labels.forEach((label) => assert.ok(options.includes(label), `the other parts come first (zone ${zone})`));
  });
  assert.equal(buildPartsQuiz({ cards, structureOf, count: 1 }).length, 1);
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['structure-parts'], ['caractere']);
});

test('structure parts: where a zone is, in words', () => {
  const left = { minX: 0, maxX: 450, minY: -100, maxY: 880 };
  const right = { minX: 500, maxX: 1000, minY: -100, maxY: 880 };
  assert.equal(zonePosition(left, [left, right]), 'à gauche');
  assert.equal(zonePosition(right, [left, right]), 'à droite');
  const top = { minX: 0, maxX: 1000, minY: 450, maxY: 880 };
  const bottom = { minX: 0, maxX: 1000, minY: -100, maxY: 400 };
  assert.equal(zonePosition(top, [top, bottom]), 'en haut');
  assert.equal(zonePosition(bottom, [top, bottom]), 'en bas');
  // 想: 木 | 目 over 心
  const mu = { minX: 0, maxX: 450, minY: 400, maxY: 880 };
  const eye = { minX: 550, maxX: 1000, minY: 400, maxY: 880 };
  assert.equal(zonePosition(mu, [mu, eye, bottom]), 'en haut à gauche');
  assert.equal(zonePosition(eye, [mu, eye, bottom]), 'en haut à droite');
  // 国: 囗 around 玉
  const frame = { minX: 0, maxX: 1000, minY: -100, maxY: 880 };
  const inner = { minX: 300, maxX: 700, minY: 200, maxY: 600 };
  assert.equal(zonePosition(frame, [frame, inner]), 'autour');
  assert.equal(zonePosition(inner, [frame, inner]), 'à l’intérieur');
  // 睛: 目 | 龶 over 月 (the right column)
  const qing = { minX: 520, maxX: 1000, minY: 450, maxY: 880 };
  const yue = { minX: 520, maxX: 1000, minY: -100, maxY: 400 };
  assert.equal(zonePosition(qing, [left, qing, yue]), 'en haut à droite');
  assert.equal(zonePosition(yue, [left, qing, yue]), 'en bas à droite');
  // three parts side by side: the middle one
  const mid = { minX: 340, maxX: 660, minY: -100, maxY: 880 };
  assert.equal(zonePosition(mid, [left, mid, right]), 'au milieu');
});

test('structure parts: the order the strokes visit the zones', () => {
  assert.deepEqual(zoneOrder([0, 0, 1, 1]), [0, 1]);
  assert.deepEqual(zoneOrder([1, 1, 1, 0, 0, -1]), [1, 0], '这: 辶 last');
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['structure-write'], ['ecriture']);
});

test('structure parts: zone words by rank for side by side and top-bottom', () => {
  const box = { minX: 0, maxX: 1000, minY: 0, maxY: 900 };
  assert.deepEqual(zoneWords('stack', [box, box, box]), ['en haut', 'au milieu', 'en bas']);
  assert.deepEqual(zoneWords('side', [box, box]), ['à gauche', 'à droite']);
  const mu = { minX: 0, maxX: 450, minY: 400, maxY: 880 };
  const eye = { minX: 550, maxX: 1000, minY: 400, maxY: 880 };
  const heart = { minX: 0, maxX: 1000, minY: -100, maxY: 350 };
  assert.deepEqual(zoneWords('mixed', [mu, eye, heart]), ['en haut à gauche', 'en haut à droite', 'en bas']);
});
