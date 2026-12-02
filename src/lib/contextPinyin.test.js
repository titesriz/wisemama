import test from 'node:test';
import assert from 'node:assert/strict';
import { readingsOf, readingsIn, contextReadings, wordPinyinInContext } from './contextPinyin.js';

test('context pinyin: 不 and 一 change with what follows', () => {
  assert.equal(wordPinyinInContext('不客气', 'bù kè qi'), 'bú kè qi', 'the data keeps its neutral tone (qi)');
  assert.equal(wordPinyinInContext('不客气', 'bu4 ke4 qi5'), 'bú kè qi');
  assert.equal(wordPinyinInContext('不好', 'bù hǎo'), 'bù hǎo');
  assert.equal(wordPinyinInContext('一个', 'yī gè'), 'yí gè');
  assert.equal(wordPinyinInContext('第一', 'dì yī'), 'dì yī');
  assert.equal(wordPinyinInContext('一天', 'yī tiān'), 'yì tiān');
});

test('context pinyin: the reading of a character with several', () => {
  assert.deepEqual(readingsOf('长'), ['cháng', 'zhǎng']);
  assert.deepEqual(readingsOf('我'), ['wǒ']);
  assert.deepEqual(readingsOf('，'), []);
  assert.deepEqual(contextReadings('我有长头发。', ['wo3', 'you3', 'zhang3', 'tou2', 'fa5', '']), ['wǒ', 'yǒu', 'cháng', 'tóu', 'fa', '']);
  assert.deepEqual(contextReadings('看了', ['kan4', 'liao3']), ['kàn', 'le']);
});

test('context pinyin: otherwise the data pinyin stays', () => {
  assert.deepEqual(contextReadings('妈妈', ['mā', 'ma']), ['mā', 'ma']);
  assert.deepEqual(contextReadings('客气', ['kè', 'qi']), ['kè', 'qi'], 'pinyin-pro would say qì');
  assert.deepEqual(contextReadings('天一', ['tiān', 'yī']), ['tiān', 'yī']);
  assert.deepEqual(contextReadings('你好', []), ['nǐ', 'hǎo'], 'no data: pinyin-pro');
  assert.equal(wordPinyinInContext('女儿', 'nǚér'), 'nǚ ér');
  assert.equal(wordPinyinInContext('了', 'le5'), 'le', 'a character alone keeps its data pinyin, not the rare liǎo');
  assert.equal(wordPinyinInContext('长', 'cháng'), 'cháng');
});

test('context pinyin: the readings met in the words, not the rare ones', () => {
  const words = [
    { hanzi: '长', pinyin: 'cháng' },
    { hanzi: '长头发', pinyin: 'cháng tóu fa' },
    { hanzi: '校长', pinyin: 'xiào zhǎng' },
    { hanzi: '不', pinyin: 'bù' },
    { hanzi: '不用', pinyin: 'bù yòng' },
  ];
  assert.deepEqual(readingsIn('长', words), ['cháng', 'zhǎng']);
  assert.deepEqual(readingsIn('不', words), ['bù'], 'not fǒu');
  assert.deepEqual(readingsIn('我', words), []);
  const family = [{ hanzi: '妈', pinyin: 'mā' }, { hanzi: '妈妈', pinyin: 'mā ma' }, { hanzi: '地', pinyin: 'dì' }, { hanzi: '慢慢地', pinyin: 'màn màn de' }];
  assert.deepEqual(readingsIn('妈', family), ['mā'], 'the neutral ma of 妈妈 is no other reading');
  assert.deepEqual(readingsIn('地', family).sort(), ['de', 'dì'], 'de is another syllable');
});

test('context pinyin: a word of the data is trusted, in a word or in a sentence', () => {
  assert.equal(wordPinyinInContext('数一数', 'shǔ yi shǔ'), 'shǔ yi shǔ', 'pinyin-pro would say shù');
  const words = [{ hanzi: '数一数', pinyin: 'shǔ yi shǔ' }, { hanzi: '大家', pinyin: 'dà jiā' }];
  assert.deepEqual(contextReadings('大家都来数一数。', [], { words }), ['dà', 'jiā', 'dōu', 'lái', 'shǔ', 'yi', 'shǔ', '']);
  assert.deepEqual(contextReadings('不客气', [], { words: [{ hanzi: '不客气', pinyin: 'bù kè qi' }] }), ['bú', 'kè', 'qi'], '不 still changes');
  assert.deepEqual(contextReadings('我有长头发。', []), ['wǒ', 'yǒu', 'cháng', 'tóu', 'fa', ''], 'no word: pinyin-pro for 长');
});
