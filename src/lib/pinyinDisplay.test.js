import test from 'node:test';
import assert from 'node:assert/strict';
import { extractToneAccent, formatPinyinDisplay } from './pinyinDisplay.js';

test('pinyin: tone numbers become tone marks on the right vowel', () => {
  assert.equal(formatPinyinDisplay('ma1'), 'mā');
  assert.equal(formatPinyinDisplay('hao3'), 'hǎo');
  assert.equal(formatPinyinDisplay('xie4'), 'xiè');
  assert.equal(formatPinyinDisplay('gou3'), 'gǒu', 'ou: the mark goes on the o');
  assert.equal(formatPinyinDisplay('dui4'), 'duì', 'otherwise on the last vowel');
  assert.equal(formatPinyinDisplay('wo3 men5'), 'wǒ men', 'tone 5 is neutral');
  assert.equal(formatPinyinDisplay('ba4ba0'), 'bàba', 'tone 0 is neutral too');
});

test('pinyin: ü written as v or u:, capitals kept, marked pinyin left alone', () => {
  assert.equal(formatPinyinDisplay('lv4'), 'lǜ');
  assert.equal(formatPinyinDisplay('nu:3'), 'nǚ');
  assert.equal(formatPinyinDisplay('Ma1'), 'Mā');
  assert.equal(formatPinyinDisplay('nǐ hǎo'), 'nǐ hǎo');
  assert.equal(formatPinyinDisplay(''), '');
});

test('pinyin: the tone accent of a syllable', () => {
  assert.deepEqual(extractToneAccent('ma1'), { accent: '¯', tone: 1 });
  assert.deepEqual(extractToneAccent('hǎo'), { accent: 'ˇ', tone: 3 });
  assert.deepEqual(extractToneAccent('men5'), { accent: '·', tone: 0 });
  assert.deepEqual(extractToneAccent('de'), { accent: '·', tone: 0 });
  assert.deepEqual(extractToneAccent(''), { accent: '', tone: 0 });
});
