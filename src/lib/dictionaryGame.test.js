import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDictionarySearch, canLookUp, dictionaryPage, numberOptions, radicalTable } from './dictionaryGame.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const structure = {
  女: { radical: '女', components: [], strokes: 3 },
  子: { radical: '子', components: [], strokes: 3 },
  口: { radical: '口', components: [], strokes: 3 },
  马: { radical: '马', components: [], strokes: 3 },
  亻: { radical: '亻', components: [], strokes: 2 },
  好: { radical: '女', components: ['女', '子'], strokes: 6 },
  妈: { radical: '女', components: ['女', '马'], strokes: 6 },
  她: { radical: '女', components: ['女', '也'], strokes: 6 },
  姐: { radical: '女', components: ['女', '且'], strokes: 8 },
  你: { radical: '亻', components: ['亻', '尔'], strokes: 7 },
  吗: { radical: '口', components: ['口', '马'], strokes: 6 },
  怪: { radical: '忄', components: ['忄', '圣'], strokes: 8 },
};

test('dictionary: the table of radicals, by strokes', () => {
  assert.deepEqual(radicalTable(structure), [
    { strokes: 2, radicals: ['亻'] },
    { strokes: 3, radicals: ['口', '女', '子', '马'] },
  ], '忄 has no stroke count: not in the table');
});

test('dictionary: a radical page lists the characters with that many strokes left', () => {
  assert.deepEqual(dictionaryPage(structure, '女', 3), ['她', '好', '妈']);
  assert.deepEqual(dictionaryPage(structure, '女', 5), ['姐']);
  assert.deepEqual(dictionaryPage(structure, '女', 0), ['女']);
  assert.deepEqual(dictionaryPage(structure, '忄', 5), []);
});

test('dictionary: the steps to look 好 up', () => {
  const search = buildDictionarySearch('好', structure);
  assert.equal(search.radical, '女');
  assert.equal(search.radicalStrokes, 3);
  assert.equal(search.totalStrokes, 6);
  assert.equal(search.remaining, 3);
  assert.equal(search.findOptions.length, 4);
  assert.ok(search.findOptions.includes('女') && search.findOptions.includes('子'), 'the other part is a trap');
  assert.ok(search.radicalStrokeOptions.includes(3));
  assert.deepEqual(search.tableRow, ['口', '女', '子', '马']);
  assert.ok(search.remainingOptions.includes(3));
  assert.deepEqual(search.page, ['她', '好', '妈']);
  assert.equal(buildDictionarySearch('怪', structure), null, 'radical strokes unknown');
  assert.equal(buildDictionarySearch('猫', structure), null, 'no data');
  assert.equal(canLookUp(structure, '好'), true);
  assert.equal(canLookUp(structure, '怪'), false);
  assert.equal(radicalTable(structure), radicalTable(structure), 'built once');
  assert.ok(QUESTION_TYPE_COMPETENCIES['dictionary-search']);
});

test('dictionary: a long page is capped but keeps the character', () => {
  const big = { 女: { radical: '女', components: [], strokes: 3 } };
  for (let i = 0; i < 60; i += 1) big[String.fromCodePoint(0x5973 + 1 + i)] = { radical: '女', components: [], strokes: 6 };
  const target = String.fromCodePoint(0x5973 + 30);
  const search = buildDictionarySearch(target, big, { maxPage: 20 });
  assert.equal(search.page.length, 20);
  assert.ok(search.page.includes(target));
});

test('dictionary: number options stay above the minimum', () => {
  for (let i = 0; i < 50; i += 1) {
    const options = numberOptions(0, 0);
    assert.equal(options.length, 4);
    assert.ok(options.includes(0) && options.every((n) => n >= 0));
    assert.deepEqual(options, [...options].sort((a, b) => a - b));
  }
});
