import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  INITIALS, FINALS, parseSyllable, parseWordPinyin, spokenForm, writtenForm, writtenWord, syllableOptions, buildPinyinSession,
} from './pinyinBuilder.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

test('pinyin builder: syllables in both formats', () => {
  assert.deepEqual(parseSyllable('lǐ'), { initial: 'l', final: 'i', tone: 3 });
  assert.deepEqual(parseSyllable('li3'), { initial: 'l', final: 'i', tone: 3 });
  assert.deepEqual(parseSyllable('ba'), { initial: 'b', final: 'a', tone: 5 }, 'neutral tone');
  assert.deepEqual(parseSyllable('bu5'), { initial: 'b', final: 'u', tone: 5 });
  assert.deepEqual(parseSyllable('zhōng'), { initial: 'zh', final: 'ong', tone: 1 });
  assert.deepEqual(parseSyllable('ài'), { initial: '', final: 'ai', tone: 4 }, 'no initial');
  assert.deepEqual(parseSyllable('èr'), { initial: '', final: 'er', tone: 4 });
  assert.deepEqual(parseSyllable('Běi'), { initial: 'b', final: 'ei', tone: 3 });
  assert.deepEqual(parseSyllable('wǒ'), { initial: 'w', final: 'o', tone: 3 });
  assert.deepEqual(parseSyllable('yī'), { initial: 'y', final: 'i', tone: 1 });
  assert.equal(parseSyllable('xyz'), null);
  assert.equal(parseSyllable(''), null);
});

test('pinyin builder: ü keeps its dots on the tile, loses them when written', () => {
  assert.deepEqual(parseSyllable('jú'), { initial: 'j', final: 'ü', tone: 2 });
  assert.deepEqual(parseSyllable('xué'), { initial: 'x', final: 'üe', tone: 2 });
  assert.deepEqual(parseSyllable('yuán'), { initial: 'y', final: 'üan', tone: 2 });
  assert.deepEqual(parseSyllable('qun2'), { initial: 'q', final: 'ün', tone: 2 });
  assert.deepEqual(parseSyllable('lǜ'), { initial: 'l', final: 'ü', tone: 4 });
  assert.deepEqual(parseSyllable('nv3'), { initial: 'n', final: 'ü', tone: 3 });
  assert.deepEqual(parseSyllable('lu:4'), { initial: 'l', final: 'ü', tone: 4 });
  assert.equal(spokenForm({ initial: 'j', final: 'ü', tone: 2 }), 'jǘ');
  assert.equal(writtenForm({ initial: 'j', final: 'ü', tone: 2 }), 'jú');
  assert.equal(writtenForm({ initial: 'x', final: 'üe', tone: 2 }), 'xué');
  assert.equal(writtenForm({ initial: 'l', final: 'ü', tone: 4 }), 'lǜ', 'after l the dots stay');
});

test('pinyin builder: the tone mark goes on the right vowel', () => {
  const written = (text) => writtenForm(parseSyllable(text));
  assert.equal(written('hao3'), 'hǎo');
  assert.equal(written('gou3'), 'gǒu');
  assert.equal(written('liu4'), 'liù');
  assert.equal(written('gui4'), 'guì');
  assert.equal(written('xie4'), 'xiè');
  assert.equal(written('ma5'), 'ma');
});

test('pinyin builder: every syllable of the vocabulary data is readable', () => {
  const data = JSON.parse(fs.readFileSync(new URL('../data/vocabulary-database.json', import.meta.url), 'utf8'));
  const words = Array.isArray(data) ? data : Object.values(data);
  const unread = words.filter((word) => !parseWordPinyin(word.pinyin, word.hanzi)).map((word) => `${word.hanzi}=${word.pinyin}`);
  assert.deepEqual(unread, []);
});

test('pinyin builder: the r of 儿 is given, joined to the syllable before', () => {
  const syllables = parseWordPinyin('nǎ r', '哪儿');
  assert.deepEqual(syllables, [{ initial: 'n', final: 'a', tone: 3 }, { initial: '', final: 'r', tone: 5, erhua: true }]);
  assert.equal(writtenWord(syllables), 'nǎr');
  assert.equal(writtenWord(parseWordPinyin('li3 mao4', '礼貌')), 'lǐmào');
  assert.deepEqual(parseWordPinyin('ér zi', '儿子')[0], { initial: '', final: 'er', tone: 2 }, 'a 儿 first is ér');
});

test('pinyin builder: 4 initials and 4 finals, the confusable ones first', () => {
  for (let i = 0; i < 20; i += 1) {
    const { initials, finals } = syllableOptions({ initial: 'zh', final: 'ang' });
    assert.equal(initials.length, 4);
    assert.equal(new Set(initials).size, 4);
    assert.ok(initials.includes('zh'));
    assert.ok(initials.every((item) => INITIALS.includes(item)));
    assert.ok(initials.filter((item) => ['z', 'ch', 'j'].includes(item)).length >= 2, 'two confusable initials');
    assert.equal(finals.length, 4);
    assert.ok(finals.includes('ang'));
    assert.ok(finals.includes('an'), 'the nasal pair');
    assert.ok(finals.every((item) => FINALS.includes(item)));
  }
  assert.ok(syllableOptions({ initial: '', final: 'ai' }).initials.includes(''));
});

test('pinyin builder: a session of lesson words, then characters', () => {
  const cards = [{ hanzi: '礼', pinyin: 'li3' }, { hanzi: '貌', pinyin: 'mao4' }, { hanzi: '好', pinyin: 'hao3', french: 'bien' }];
  const vocabulary = [{ hanzi: '礼貌', pinyin: 'lǐ mào', french: 'politesse' }, { hanzi: '谢谢', pinyin: 'xiè' }];
  const session = buildPinyinSession({ cards, vocabulary });
  assert.deepEqual(session.map((item) => item.hanzi).sort(), ['好', '礼貌'].sort(), '谢谢 has one syllable for 2 characters; 礼 and 貌 are in 礼貌');
  const word = session.find((item) => item.hanzi === '礼貌');
  assert.equal(word.french, 'politesse');
  assert.deepEqual(word.syllables.map(({ initial, final, tone }) => [initial, final, tone]), [['l', 'i', 3], ['m', 'ao', 4]]);
  word.syllables.forEach((syllable) => {
    assert.ok(syllable.initials.includes(syllable.initial));
    assert.ok(syllable.finals.includes(syllable.final));
  });
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['pinyin-sound'], ['pinyin']);
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['pinyin-tone'], ['pinyin']);
});

test('pinyin builder: joined pinyin is cut into one syllable per character', () => {
  const cut = (pinyin, hanzi) => parseWordPinyin(pinyin, hanzi).map(({ initial, final, tone }) => `${initial}+${final}${tone}`).join(' ');
  assert.equal(cut('wǒmen', '我们'), 'w+o3 m+en5');
  assert.equal(cut('Zhōngguó', '中国'), 'zh+ong1 g+uo2');
  assert.equal(cut('xuéxiào', '学校'), 'x+üe2 x+iao4');
  assert.equal(cut('nǚ\'ér', '女儿'.replace('\'', '')), 'n+ü3 +er2');
  assert.equal(cut('nǚér', '女儿'), 'n+ü3 +er2', 'two tone marks cannot be one syllable; ér needs no apostrophe');
  assert.equal(cut('yīdiǎnr', '一点儿'), 'y+i1 d+ian3 +r5');
  assert.equal(parseWordPinyin('lǐmiàn', '里'), null, 'more syllables than characters');
  assert.equal(parseSyllable('nǚé'), null);
  assert.equal(parseWordPinyin('xiè', '谢谢'), null, 'no vowel-first syllable inside a joined word');
  assert.equal(cut("xī'ān", '西安'), 'x+i1 +an1');
});
