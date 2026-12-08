import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClozeSession, clozeCandidates, cjkCount, distractorsFor, toneless } from './clozeEngine.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const pool = [
  { hanzi: '早', pinyin: 'zao3' },
  { hanzi: '草', pinyin: 'cao3' },
  { hanzi: '子', pinyin: 'zi3' },
  { hanzi: '好', pinyin: 'hao3' },
  { hanzi: '他', pinyin: 'tā' },
  { hanzi: '她', pinyin: 'ta1' },
  { hanzi: '我', pinyin: 'wo3' },
  { hanzi: '你', pinyin: 'ni3' },
  { hanzi: '是', pinyin: 'shi4' },
  { hanzi: '十', pinyin: 'shi2' },
  { hanzi: '猫', pinyin: 'mao1' },
  { hanzi: '同学', pinyin: 'tóng xué' },
  { hanzi: '老师', pinyin: 'lǎo shī' },
  { hanzi: '妈妈', pinyin: 'mā ma' },
  { hanzi: '爸爸', pinyin: 'bà ba' },
];
const radicals = { 早: '日', 草: '艹', 是: '日', 时: '日' };
const radicalOf = (hanzi) => radicals[hanzi] || '';

test('cloze: helpers', () => {
  assert.equal(cjkCount('老师您早！'), 4);
  assert.equal(toneless('mā'), 'ma');
  assert.equal(toneless('ma1'), 'ma');
  assert.equal(toneless('tóng xué'), 'tong xue');
});

test('cloze: wrong options sharing the sound or the radical come first', () => {
  const sound = distractorsFor({ answer: '他', before: '', after: '是我', pool, radicalOf, count: 1 });
  assert.deepEqual(sound, ['她']);
  const radical = distractorsFor({ answer: '早', before: '您', after: '！', pool, radicalOf, count: 1 });
  assert.deepEqual(radical, ['是']);
  const shi = distractorsFor({ answer: '是', before: '他', after: '我', pool, radicalOf, count: 2 });
  assert.deepEqual(shi.sort(), ['十', '早'].sort());
});

test('cloze: words of the sentence own text come first, before closer ones from elsewhere', () => {
  // 她 shares the sound of 他, but 猫 and 你 are in the text.
  const context = '你有猫吗？他是我同学。';
  const wrong = distractorsFor({ answer: '他', before: '', after: '是我', pool, radicalOf, context, count: 2 });
  assert.equal(wrong.length, 2);
  assert.ok(wrong.every((hanzi) => context.includes(hanzi)), wrong.join());
  assert.ok(!wrong.includes('她'));
  // Not enough in the text: the others fill in.
  const filled = distractorsFor({ answer: '他', before: '', after: '是我', pool, radicalOf, context: '你呢？他同学。', count: 3 });
  assert.equal(filled.length, 3);
  assert.ok(filled.includes('你'));
});

test('cloze: an option that makes another sentence of the texts is never offered', () => {
  const existing = new Set(['我有猫。', '你有猫。']);
  for (let i = 0; i < 30; i += 1) {
    const wrong = distractorsFor({ answer: '我', before: '', after: '有猫。', pool, existingSentences: existing });
    assert.equal(wrong.includes('你'), false);
    assert.equal(wrong.length, 3);
    assert.ok(!wrong.includes('我'));
  }
});

test('cloze: the piece of sentence around the gap counts too, and variants are left out', () => {
  const lines = ['同学你好！你好！', '同学再见！再见！'];
  const words = [...pool, { hanzi: '你好', pinyin: 'nǐ hǎo' }, { hanzi: '再见', pinyin: 'zài jiàn' }];
  for (let i = 0; i < 30; i += 1) {
    const wrong = distractorsFor({ answer: '再见', before: '同学', after: '！再见！', pool: words, existingSentences: new Set(lines) });
    assert.equal(wrong.includes('你好'), false, '同学你好！ is in the texts');
  }
  const withVariant = [
    ...pool.map((entry) => (entry.hanzi === '你' ? { ...entry, french: 'tu; toi' } : entry.hanzi === '他' ? { ...entry, french: 'il' } : entry.hanzi === '她' ? { ...entry, french: 'elle' } : entry)),
    { hanzi: '妳', pinyin: 'nǐ', french: 'tu (féminin)' },
  ];
  assert.ok(distractorsFor({ answer: '他', before: '', after: '好！', pool: withVariant, count: 1 }).includes('她'), '他 / 她 stay a good trap');
  for (let i = 0; i < 30; i += 1) {
    assert.equal(distractorsFor({ answer: '你', before: '', after: '好！', pool: withVariant }).includes('妳'), false);
  }
});

test('cloze: words are left out whole, as long as the options', () => {
  const wrong = distractorsFor({ answer: '老师', before: '', after: '您早！', pool });
  assert.equal(wrong.length, 3);
  wrong.forEach((option) => assert.equal(Array.from(option).length, 2));
});

test('cloze: candidates - a word when there is one, enough context, no reported sentence', () => {
  const candidates = clozeCandidates({
    sentences: ['老师您早！', '您早！', '同学你好！', '我有猫。', '我有猫。'],
    words: ['老师', '同学'],
    characters: ['老', '师', '您', '早', '同', '学', '你', '好', '我', '有', '猫'],
    excluded: ['我有猫。'],
  });
  const bySentence = (sentence) => candidates.filter((c) => c.sentence === sentence).map((c) => c.answer);
  assert.deepEqual(bySentence('老师您早！'), ['老师']);
  assert.deepEqual(bySentence('同学你好！'), ['同学']);
  assert.deepEqual(bySentence('您早！'), [], 'only 2 characters: no room for a gap');
  assert.deepEqual(bySentence('我有猫。'), [], 'reported as ambiguous');
  const one = candidates.find((c) => c.answer === '老师');
  assert.deepEqual([one.before, one.after, one.isWord], ['', '您早！', true]);
});

test('cloze: a session takes different sentences first and has 4 options each', () => {
  const sentences = ['我有猫。', '你好吗？', '他是我爸爸。', '她是我妈妈。', '我是老师。'];
  const candidates = clozeCandidates({
    sentences,
    words: ['爸爸', '妈妈', '老师'],
    characters: ['我', '有', '猫', '你', '好', '他', '是', '她'],
  });
  const session = buildClozeSession({ candidates, pool, radicalOf, existingSentences: new Set(sentences), count: 4 });
  assert.equal(session.length, 4);
  assert.equal(new Set(session.map((q) => q.sentence)).size, 4);
  session.forEach((q) => {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    assert.equal(q.before + q.answer + q.after, q.sentence);
  });
  ['cloze-char', 'cloze-word'].forEach((type) => assert.ok(QUESTION_TYPE_COMPETENCIES[type], type));
});
