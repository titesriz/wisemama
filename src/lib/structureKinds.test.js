import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyStructure, groupByKind, buildStructureQuiz, strokeParts, lessonCharacters, STRUCTURE_KINDS } from './structureKinds.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

// Shapes as in the makemeahanzi data (strokes = stroke count).
const data = {
  好: { decomposition: '⿰女子', strokes: 6, matches: [[0], [0], [0], [1], [1], [1]] },
  女: { decomposition: '？', strokes: 3 },
  子: { decomposition: '？', strokes: 3 },
  字: { decomposition: '⿱宀子', strokes: 6 },
  宀: { decomposition: '⿱丶冖', strokes: 3 },
  丶: { decomposition: '？', strokes: 1 },
  冖: { decomposition: '？', strokes: 2 },
  谢: { decomposition: '⿰讠射', strokes: 12 },
  讠: { decomposition: '？', strokes: 2 },
  射: { decomposition: '⿰身寸', strokes: 10 },
  身: { decomposition: '？', strokes: 7 },
  寸: { decomposition: '？', strokes: 3 },
  想: { decomposition: '⿱相心', strokes: 13 },
  相: { decomposition: '⿰木目', strokes: 9 },
  木: { decomposition: '？', strokes: 4 },
  目: { decomposition: '？', strokes: 5 },
  心: { decomposition: '？', strokes: 4 },
  你: { decomposition: '⿰亻尔', strokes: 7 },
  亻: { decomposition: '？', strokes: 2 },
  尔: { decomposition: '⿱⺈小', strokes: 5 },
  '⺈': { decomposition: '？', strokes: 2 },
  小: { decomposition: '？', strokes: 3 },
  国: { decomposition: '⿴囗玉', strokes: 8 },
  囗: { decomposition: '？', strokes: 3 },
  玉: { decomposition: '？', strokes: 5 },
  这: { decomposition: '⿺辶文', strokes: 7 },
  辶: { decomposition: '？', strokes: 3 },
  文: { decomposition: '？', strokes: 4 },
  口: { decomposition: '⿱冂一', strokes: 3 },
  一: { decomposition: '？', strokes: 1 },
  冂: { decomposition: '⿰丨？', strokes: 2 },
  三: { decomposition: '⿱一二', strokes: 3 },
  二: { decomposition: '？', strokes: 2 },
  月: { decomposition: '⿵冂二', strokes: 4 },
  医: { decomposition: '⿷匸矢', strokes: 7 },
  匸: { decomposition: '？', strokes: 2 },
  矢: { decomposition: '？', strokes: 5 },
  礼: { decomposition: '⿰礻乚', strokes: 5 },
  礻: { decomposition: '？', strokes: 4 },
  乚: { decomposition: '？', strokes: 1 },
  那: { decomposition: '⿰⿹？？阝', strokes: 6 },
  来: { decomposition: '⿻未丷', strokes: 7 },
  人: { decomposition: '？', strokes: 2 },
};
const structureOf = (hanzi) => data[hanzi] || null;
const kindOf = (hanzi) => classifyStructure(hanzi, structureOf)?.kind;

test('structure: the five kinds', () => {
  assert.deepEqual(STRUCTURE_KINDS.map((kind) => kind.id), ['side', 'stack', 'enclose', 'mixed', 'single']);
  assert.equal(kindOf('好'), 'side');
  assert.equal(kindOf('字'), 'stack', '宀 = 丶 + 冖 is not a visible split (1 stroke)');
  assert.equal(kindOf('国'), 'enclose');
  assert.equal(kindOf('这'), 'enclose');
  assert.equal(kindOf('医'), 'enclose', 'the open frame 匚 / 匸 encloses');
  assert.equal(kindOf('人'), 'single');
  assert.equal(kindOf('来'), 'single', 'overlaps (⿻) do not split');
  assert.equal(classifyStructure('无', structureOf), null);
});

test('structure: the data over-splits simple shapes, the thresholds keep them whole', () => {
  assert.equal(kindOf('口'), 'single', '口 = 冂 + 一');
  assert.equal(kindOf('三'), 'single', '三 = 一 + 二');
  assert.equal(kindOf('月'), 'single', '冂 is too thin to enclose');
  assert.equal(kindOf('礼'), 'side', 'a 1-stroke piece next to a larger one, side by side');
});

test('structure: a part splitting again, same direction or the other one', () => {
  const xie = classifyStructure('谢', structureOf);
  assert.equal(xie.kind, 'side', 'three parts side by side');
  assert.deepEqual(xie.parts, ['讠', '射']);
  assert.deepEqual(xie.subParts, [null, ['身', '寸']]);
  const xiang = classifyStructure('想', structureOf);
  assert.equal(xiang.kind, 'mixed');
  assert.deepEqual(xiang.subParts, [['木', '目'], null]);
  assert.equal(kindOf('你'), 'side', 'the pieces of a part need 3 strokes (⺈ has 2)');
  assert.equal(classifyStructure('国', structureOf).variant, 'fermé de tous les côtés');
});

test('structure: unknown pieces are uncertain and left out', () => {
  const na = classifyStructure('那', structureOf);
  assert.equal(na.kind, 'single');
  assert.equal(na.uncertain, true);
  const groups = groupByKind([{ hanzi: '那' }, { hanzi: '好' }], structureOf);
  assert.deepEqual(groups.single, []);
  assert.deepEqual(groups.side.map((item) => item.hanzi), ['好']);
});

test('structure: stroke parts and lesson characters', () => {
  assert.deepEqual(strokeParts(data.好), [0, 0, 0, 1, 1, 1]);
  assert.deepEqual(strokeParts({ matches: [[1], null, [0, 1]] }), [1, -1, 0]);
  const chars = lessonCharacters([
    { cards: [{ hanzi: '好', pinyin: 'hǎo', french: 'bien' }, { hanzi: '你好' }] },
    { cards: [{ hanzi: '好' }, { hanzi: '想', translation: { fr: 'penser' } }] },
  ]);
  assert.deepEqual(chars, [{ hanzi: '好', pinyin: 'hǎo', french: 'bien' }, { hanzi: '想', pinyin: '', french: 'penser' }]);
});

test('structure quiz: kinds mixed, capped, logged', () => {
  const cards = ['好', '礼', '谢', '字', '国', '这', '想', '人', '口', '那', '无'].map((hanzi) => ({ hanzi }));
  const quiz = buildStructureQuiz({ cards, structureOf, count: 5 });
  assert.equal(quiz.length, 5);
  assert.deepEqual([...new Set(quiz.map((q) => q.kind))].sort(), ['enclose', 'mixed', 'side', 'single', 'stack'], 'one of each kind first');
  const all = buildStructureQuiz({ cards, structureOf, count: 20 });
  assert.equal(all.length, 9, '那 is uncertain, 无 unknown');
  all.forEach((q) => assert.equal(q.kind, kindOf(q.hanzi)));
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['structure-kind'], ['caractere']);
});
