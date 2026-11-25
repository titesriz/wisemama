import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lessonSentences, cutIntoTiles, buildTilesSession, checkTiles, dialoguePairs, buildQuestionSession, MIN_TILES, MAX_TILES } from './sentenceTiles.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

test('sentence tiles: sentences of the texts, without who speaks', () => {
  assert.deepEqual(lessonSentences(['老师您早! 您早!\n老师：你姓什么？', '王和：有。我有一个哥哥。']), [
    { body: '老师您早', end: '!' },
    { body: '您早', end: '!' },
    { body: '你姓什么', end: '？' },
    { body: '有', end: '。' },
    { body: '我有一个哥哥', end: '。' },
  ]);
  assert.deepEqual(lessonSentences(['妈妈的妈妈是外婆，']), [{ body: '妈妈的妈妈是外婆，', end: '' }]);
});

test('sentence tiles: cut into the longest lesson words', () => {
  const words = new Set(['小朋友', '朋友', '礼貌', '对不起', '没关系', '妈妈']);
  assert.deepEqual(cutIntoTiles('小朋友们有礼貌', words), ['小朋友', '们', '有', '礼貌']);
  assert.deepEqual(cutIntoTiles('对不起，没关系', words), ['对不起，', '没关系'], 'the comma stays with the tile before');
  assert.deepEqual(cutIntoTiles('爸爸、妈妈、妹妹和我', words), ['爸', '爸、', '妈妈、', '妹', '妹', '和', '我']);
  assert.equal(cutIntoTiles('我是Anna', words), null);
  assert.equal(cutIntoTiles('，你好', words), null);
});

test('sentence tiles: a session of 3 to 8 tiles, shuffled, once each', () => {
  const texts = ['小朋友们有礼貌。\n小朋友们有礼貌。\n再见！\n一二三四五六七八九十。'];
  for (let i = 0; i < 20; i += 1) {
    const session = buildTilesSession({ texts, words: ['小朋友', '礼貌'] });
    assert.deepEqual(session.map((sentence) => sentence.text), ['小朋友们有礼貌'], '再见 too short, 10 tiles too long, no duplicate');
    const [sentence] = session;
    assert.equal(sentence.end, '。');
    assert.deepEqual(sentence.tiles.map((tile) => tile.text), ['小朋友', '们', '有', '礼貌']);
    assert.deepEqual([...sentence.pool].sort(), sentence.tiles.map((tile) => tile.id).sort());
    assert.notDeepEqual(sentence.pool, sentence.tiles.map((tile) => tile.id), 'never given in order');
  }
  assert.equal(buildTilesSession({ texts: ['我爱你。我爱妳。你好吗？'], count: 1 }).length, 1);
  // Too few tiles with all the words: the lesson's words, then one word at a time
  // into characters, a word the lesson does not teach first.
  const short = (fineWords) => buildTilesSession({ texts: ['同学你好！'], words: ['同学', '你好'], fineWords })[0].tiles.map((tile) => tile.text);
  assert.deepEqual(short(['同学']), ['同学', '你', '好']);
  assert.deepEqual(short([]).length, 3, 'one word split, not both');
  const both = buildTilesSession({ texts: ['老师再见！'], words: ['老师', '再见'], fineWords: ['老师', '再见'] })[0].tiles.map((tile) => tile.text);
  assert.equal(both.length, 3);
  assert.ok(both.includes('老师') || both.includes('再见'));
  const comma = buildTilesSession({ texts: ['对不起，没关系。'], words: ['对不起', '没关系'], fineWords: ['没关系'] })[0].tiles.map((tile) => tile.text);
  assert.deepEqual(comma, ['对', '不', '起，', '没关系'], 'the untaught word is split, its comma kept');
});

test('sentence tiles: checking, identical tiles interchangeable', () => {
  const sentence = { text: '您早您早老师', tiles: [{ id: 't0', text: '您早' }, { id: 't1', text: '您早' }, { id: 't2', text: '老师' }] };
  assert.deepEqual(checkTiles(sentence, ['t1', 't0', 't2']), { correct: true, wrong: [] });
  assert.deepEqual(checkTiles(sentence, ['t2', 't0', 't1']), { correct: false, wrong: [0, 2] });
  assert.deepEqual(checkTiles(sentence, ['t0', 't1']), { correct: false, wrong: [] }, 'not finished');
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['sentence-tiles'], ['caractere', 'signification']);
});

test('sentence tiles: every core lesson gives sentences', () => {
  const lessons = Object.values(JSON.parse(fs.readFileSync(new URL('../data/packs/core.json', import.meta.url), 'utf8')));
  const counts = lessons.map((lesson) => buildTilesSession({
    texts: [lesson.sourceText, ...(lesson.extraLevels || []).map((level) => level?.text || '')],
    words: (lesson.vocabularyRefs || []).map((ref) => (typeof ref === 'string' ? ref : ref.hanzi)),
    count: 50,
  }).length);
  assert.ok(counts.filter((count) => count > 0).length >= lessons.length - 2, `sentences per lesson: ${counts.join(',')}`);
  assert.ok(MIN_TILES <= MAX_TILES);
});

test('question-answer: pairs from the dialogues, a turn as one answer', () => {
  const pairs = dialoguePairs([
    '老师：你有哥哥吗？\n王和：有。我有一个哥哥。\n老师：他几岁？\n王和：八岁。\n关文文：我喜欢白色。',
    '你叫什么？我叫天一。\n气球，气球，什么颜色？\n红色。\n气球，气球，什么颜色？\n红色。',
    '老师：你好吗？\n老师：好！',
  ]);
  assert.deepEqual(pairs, [
    { speaker: '老师', question: { body: '你有哥哥吗', end: '？' }, answer: { speaker: '王和', body: '有。我有一个哥哥', end: '。' } },
    { speaker: '老师', question: { body: '他几岁', end: '？' }, answer: { speaker: '王和', body: '八岁', end: '。' } },
    { speaker: '', question: { body: '你叫什么', end: '？' }, answer: { speaker: '', body: '我叫天一', end: '。' } },
    { speaker: '', question: { body: '气球，气球，什么颜色', end: '？' }, answer: { speaker: '', body: '红色', end: '。' } },
  ], 'a speaker does not answer themselves; the same pair once');
});

test('question-answer: the answer in tiles, and 3 answers to choose from', () => {
  const texts = ['老师：你有哥哥吗？\n王和：有。我有一个哥哥。\n老师：他几岁？\n王和：八岁。'];
  const session = buildQuestionSession({ texts, words: ['哥哥'], otherAnswers: ['八岁。', '四岁。', '我姓王。', '有。我有一个哥哥。'] });
  assert.equal(session.length, 2);
  const brother = session.find((item) => item.question.body === '你有哥哥吗');
  assert.deepEqual(brother.tiles.map((tile) => tile.text), ['有。', '我', '有', '一', '个', '哥哥']);
  assert.equal(brother.end, '。');
  assert.equal(brother.speaker, '老师');
  assert.equal(brother.answerSpeaker, '王和');
  assert.equal(brother.choices.length, 3);
  assert.ok(brother.choices.includes('有。我有一个哥哥。'));
  assert.equal(new Set(brother.choices).size, 3);
  const age = session.find((item) => item.question.body === '他几岁');
  assert.deepEqual(age.tiles.map((tile) => tile.text), ['八', '岁'], 'a 1-word answer split into 2 tiles');
  assert.equal(buildQuestionSession({ texts, otherAnswers: ['八岁。'] })[0].choices, null, 'not 2 other answers');
  assert.equal(checkTiles(age, ['t0', 't1']).correct, true);
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['qa-choice'], ['signification']);
  assert.deepEqual(QUESTION_TYPE_COMPETENCIES['qa-tiles'], ['caractere', 'signification']);
});
