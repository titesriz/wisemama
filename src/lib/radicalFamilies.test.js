import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRadicalFamilies } from './radicalFamilies.js';

const radicals = { 妈: '女', 姐: '女', 好: '女', 女: '女', 家: '宀', 我: '戈' };
const radicalOf = (hanzi) => radicals[hanzi] || '';

test('radical families: grouped by radical, largest first, each character once', () => {
  const lessons = [
    { title: 'Famille', cards: [{ hanzi: '妈', pinyin: 'mā', french: 'maman' }, { hanzi: '家', pinyin: 'jiā', french: 'maison' }, { hanzi: '爸爸' }] },
    { title: 'Bonjour', cards: [{ hanzi: '好', pinyin: 'hǎo', translation: { fr: 'bien' } }, { hanzi: '妈', pinyin: 'mā' }, { hanzi: '?' }] },
    { title: 'Moi', cards: [{ hanzi: '我', pinyin: 'wǒ', french: 'je' }] },
  ];
  const families = buildRadicalFamilies(lessons, radicalOf);
  assert.deepEqual(families.map((family) => family.radical), ['女', '宀', '戈']);
  assert.deepEqual(families[0].characters.map((c) => c.hanzi), ['妈', '好']);
  assert.deepEqual(families[0].characters[0], { hanzi: '妈', pinyin: 'mā', french: 'maman', lessons: ['Famille', 'Bonjour'] });
  assert.equal(families[0].characters[1].french, 'bien');
  assert.deepEqual(buildRadicalFamilies([], radicalOf), []);
});
