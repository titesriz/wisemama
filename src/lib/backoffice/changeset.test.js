import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChangeset,
  characterChangesForLesson,
  hasEditableFormat,
  mergeContentChanges,
  packIdFromName,
  serializeJson,
  wordChangesForLesson,
} from './changeset.js';

const lesson = (id, packId, order, extra = {}) => ({ id, packId, order, title: id, sourceText: '', ...extra });

const base = () => ({
  manifest: [{ id: 'core', name: 'Principal', description: '' }, { id: 'hsk1', name: 'HSK', description: '' }],
  packs: { core: [lesson('a', 'core', 1), lesson('b', 'core', 2)], hsk1: [lesson('h', 'hsk1', 100)] },
  characters: { 我: { hanzi: '我', pinyin: 'wo3', french: 'je', english: 'I', audioRecordings: [{ id: 'x' }], appearsInLessons: ['a'] } },
  words: [{ id: '我们', hanzi: '我们', pinyin: 'wo3 men5', french: 'nous', appearsInLessons: ['a'] }],
});

test('changeset: a lesson is replaced in place and only its pack file is touched', () => {
  const content = base();
  const { content: next, touched } = applyChangeset(content, {
    lessons: [{ ...content.packs.core[0], title: 'Nouveau titre', cards: [{ hanzi: '我' }], published: true }],
  });
  assert.deepEqual(next.packs.core.map((item) => item.title), ['Nouveau titre', 'b']);
  assert.equal('cards' in next.packs.core[0], false);
  assert.equal('published' in next.packs.core[0], false);
  assert.deepEqual(touched, { manifest: false, packIds: ['core'], characters: false, words: false, radicals: false, strokes: false, dictionaryHidden: false });
  assert.equal(content.packs.core[0].title, 'a', 'input left unchanged');
});

test('changeset: empty extra levels are not written to a lesson that never had any', () => {
  const content = base();
  const { content: next } = applyChangeset(content, { lessons: [{ ...content.packs.core[0], extraLevels: [] }] });
  assert.equal('extraLevels' in next.packs.core[0], false);
  const withLevels = applyChangeset(content, { lessons: [{ ...content.packs.core[0], extraLevels: [{ sourceText: '猫' }] }] }).content;
  const cleared = applyChangeset(withLevels, { lessons: [{ ...withLevels.packs.core[0], extraLevels: [] }] }).content;
  assert.deepEqual(cleared.packs.core[0].extraLevels, []);
});

test('changeset: moving a lesson to another pack touches both files', () => {
  const { content: next, touched } = applyChangeset(base(), { lessons: [lesson('b', 'hsk1', 101)] });
  assert.deepEqual(next.packs.core.map((item) => item.id), ['a']);
  assert.deepEqual(next.packs.hsk1.map((item) => item.id), ['h', 'b']);
  assert.deepEqual(touched.packIds.sort(), ['core', 'hsk1']);
});

test('changeset: a new pack is added to the manifest with its lessons; renaming keeps its place', () => {
  const { content: next, touched } = applyChangeset(base(), {
    packs: [{ id: 'animaux', name: ' Les animaux ', description: 'La ferme' }, { id: 'core', name: 'Leçons', description: '' }],
    lessons: [lesson('p1', 'animaux', 1)],
  });
  assert.deepEqual(next.manifest.map((pack) => `${pack.id}:${pack.name}`), ['core:Leçons', 'hsk1:HSK', 'animaux:Les animaux']);
  assert.deepEqual(next.packs.animaux.map((item) => item.id), ['p1']);
  assert.equal(touched.manifest, true);
  assert.deepEqual(touched.packIds, ['animaux']);
});

test('changeset: invalid changes are refused', () => {
  assert.throws(() => applyChangeset(base(), { lessons: [lesson('z', 'nowhere', 1)] }), /pack inconnu/);
  assert.throws(() => applyChangeset(base(), { packs: [{ id: '../x', name: 'X' }] }), /invalide/);
  assert.throws(() => applyChangeset(base(), { packs: [{ id: 'manifest', name: 'X' }] }), /invalide/);
  assert.throws(() => applyChangeset(base(), { packs: [{ id: 'ok', name: ' ' }] }), /nom/);
  assert.throws(() => applyChangeset(base(), { characters: { ab: {} } }), /Caractère invalide/);
});

test('changeset: removing a lesson', () => {
  const { content: next, touched } = applyChangeset(base(), { removeLessonIds: ['a'] });
  assert.deepEqual(next.packs.core.map((item) => item.id), ['b']);
  assert.deepEqual(touched.packIds, ['core']);
});

test('changeset: characters keep family fields, merge lessons; new ones get the full shape', () => {
  const { content: next } = applyChangeset(base(), {
    characters: {
      我: { french: 'moi', audioRecordings: [], progress: { status: 'mastered' }, appearsInLessons: ['b'] },
      猫: { pinyin: 'mao1', french: 'chat', appearsInLessons: ['b'] },
    },
  });
  assert.equal(next.characters.我.french, 'moi');
  assert.deepEqual(next.characters.我.audioRecordings, [{ id: 'x' }]);
  assert.equal('progress' in next.characters.我, false);
  assert.deepEqual(next.characters.我.appearsInLessons, ['a', 'b']);
  assert.equal(next.characters.猫.pinyin, 'mao1');
  assert.deepEqual(next.characters.猫.audioRecordings, []);
  assert.deepEqual(next.characters.猫.appearsInLessons, ['b']);
});

test('changeset: radical meanings are set, checked or not, and validated', () => {
  const content = { ...base(), radicals: { 女: { french: 'femme', checked: true } } };
  const { content: next, touched } = applyChangeset(content, {
    radicals: { 女: { french: ' fille, femme ', checked: true }, 宀: { french: 'toit' } },
  });
  assert.deepEqual(next.radicals, { 女: { french: 'fille, femme', checked: true }, 宀: { french: 'toit', checked: false } });
  assert.equal(touched.radicals, true);
  assert.equal(content.radicals.女.french, 'femme', 'input left unchanged');
  assert.throws(() => applyChangeset(content, { radicals: { 女: { french: ' ' } } }), /doit avoir un sens/);
  assert.throws(() => applyChangeset(content, { radicals: { 女子: { french: 'x' } } }), /Radical invalide/);
  assert.equal(applyChangeset(base(), {}).touched.radicals, false);
});

test('changeset: a radical meaning per side is set, kept, or cleared', () => {
  const content = { ...base(), radicals: { 阝: { french: 'colline, ville', checked: false } } };
  const set = applyChangeset(content, {
    radicals: { 阝: { french: 'colline, ville', checked: true, bySide: { left: ' colline ', right: 'ville', top: 'x' } } },
  }).content;
  assert.deepEqual(set.radicals.阝, { french: 'colline, ville', checked: true, bySide: { left: 'colline', right: 'ville' } });
  const kept = applyChangeset(set, { radicals: { 阝: { french: 'colline ou ville', checked: true } } }).content;
  assert.deepEqual(kept.radicals.阝.bySide, { left: 'colline', right: 'ville' }, 'kept when only the general meaning changes');
  const cleared = applyChangeset(set, { radicals: { 阝: { french: 'colline, ville', checked: true, bySide: { left: '', right: ' ' } } } }).content;
  assert.equal('bySide' in cleared.radicals.阝, false);
});

test('changeset: basic stroke and order rule texts are edited and validated', () => {
  const content = {
    ...base(),
    strokes: {
      strokes: [{ id: 'heng', hanzi: '横', name: 'horizontal', description: 'gauche à droite', examples: [['一', 0]], checked: false }],
      rules: [{ id: 'top-bottom', text: 'De haut en bas.', example: '三', checked: false }],
    },
  };
  const { content: next, touched } = applyChangeset(content, {
    strokeTexts: { heng: { name: ' trait horizontal ', checked: true } },
    ruleTexts: { 'top-bottom': { text: 'Du haut vers le bas.', checked: true } },
  });
  assert.deepEqual(next.strokes.strokes[0], { id: 'heng', hanzi: '横', name: 'trait horizontal', description: 'gauche à droite', examples: [['一', 0]], checked: true });
  assert.deepEqual(next.strokes.rules[0], { id: 'top-bottom', text: 'Du haut vers le bas.', example: '三', checked: true });
  assert.equal(touched.strokes, true);
  assert.equal(content.strokes.strokes[0].checked, false, 'input left unchanged');
  assert.throws(() => applyChangeset(content, { strokeTexts: { nope: { name: 'x' } } }), /Trait inconnu/);
  assert.throws(() => applyChangeset(content, { strokeTexts: { heng: { description: ' ' } } }), /nom et une description/);
  assert.throws(() => applyChangeset(content, { ruleTexts: { 'top-bottom': { text: '' } } }), /texte/);
});

test('changeset: words hidden from the dictionary', () => {
  const content = { ...base(), dictionaryHidden: ['坏'] };
  const { content: next, touched } = applyChangeset(content, { hideWords: ['狗屎', ' 坏 '], showWords: [] });
  assert.deepEqual(next.dictionaryHidden, ['坏', '狗屎'].sort());
  assert.equal(touched.dictionaryHidden, true);
  assert.deepEqual(applyChangeset(next, { showWords: ['坏'] }).content.dictionaryHidden, ['狗屎']);
  assert.deepEqual(content.dictionaryHidden, ['坏'], 'input left unchanged');
  assert.throws(() => applyChangeset(content, { hideWords: ['abc'] }), /invalide/);
});

test('changeset: words are merged by hanzi or appended', () => {
  const { content: next, touched } = applyChangeset(base(), {
    words: [{ hanzi: '我们', appearsInLessons: ['b'] }, { hanzi: '小猫', pinyin: 'xiao3 mao1', french: 'chaton' }],
  });
  assert.deepEqual(next.words[0].appearsInLessons, ['a', 'b']);
  assert.equal(next.words[0].french, 'nous');
  assert.deepEqual(next.words[1], {
    id: '小猫', hanzi: '小猫', pinyin: 'xiao3 mao1', traditional: '', french: 'chaton', english: '',
    appearsInLessons: [], hskLevel: null, hskOrder: null, decks: [], sources: ['back-office'],
  });
  assert.equal(touched.words, true);
});

test('changeset: character changes of a lesson only list what differs', () => {
  const published = base().characters;
  const changes = characterChangesForLesson(
    {
      lessonId: 'a',
      characterRefs: ['我', '猫', '有'],
      cards: [
        { hanzi: '我', pinyin: 'wo3', french: 'je', english: 'I' },
        { hanzi: '猫', pinyin: 'mao1', translation: { fr: 'chat' } },
        { hanzi: '我们', pinyin: 'wo3 men5' },
      ],
    },
    published,
    (hanzi) => (hanzi === '有' ? { pinyin: 'you3', french: 'avoir', progress: { status: 'mastered' } } : null),
  );
  assert.deepEqual(changes, {
    猫: { pinyin: 'mao1', pinyinNumbered: 'mao1', french: 'chat', english: '', appearsInLessons: ['a'] },
    有: { pinyin: 'you3', french: 'avoir', appearsInLessons: ['a'] },
  });
});

test('changeset: a card of a character not published yet keeps its other content', () => {
  const changes = characterChangesForLesson(
    { lessonId: 'p1', cards: [{ hanzi: '猫', pinyin: 'mao1', french: 'chat' }] },
    {},
    () => ({ pinyin: 'old', traditional: '貓', relatedWords: [{ word: '小猫' }], audioRecordings: [{ id: 'a' }] }),
  );
  assert.deepEqual(changes.猫, {
    pinyin: 'mao1', pinyinNumbered: 'mao1', french: 'chat', english: '', traditional: '貓',
    relatedWords: [{ word: '小猫' }], appearsInLessons: ['p1'],
  });
});

test('changeset: changes of several lessons merge their lesson lists', () => {
  const merged = mergeContentChanges([
    { characters: { 我: { appearsInLessons: ['a'] } }, words: [{ hanzi: '我们', appearsInLessons: ['a'] }] },
    { characters: { 我: { french: 'moi', appearsInLessons: ['b'] } }, words: [{ hanzi: '我们', appearsInLessons: ['b'] }] },
  ]);
  assert.deepEqual(merged, {
    characters: { 我: { french: 'moi', appearsInLessons: ['a', 'b'] } },
    words: [{ hanzi: '我们', appearsInLessons: ['a', 'b'] }],
  });
});

test('changeset: word changes of a lesson', () => {
  const publishedByHanzi = new Map(base().words.map((word) => [word.hanzi, word]));
  const changes = wordChangesForLesson(
    { lessonId: 'b', vocabularyRefs: [{ hanzi: '我们' }, '小猫', { hanzi: '没有' }] },
    publishedByHanzi,
    (hanzi) => (hanzi === '小猫' ? { hanzi, pinyin: 'xiao3 mao1', french: 'chaton', appearsInLessons: ['x'] } : null),
  );
  assert.deepEqual(changes, [
    { hanzi: '我们', appearsInLessons: ['b'] },
    { pinyin: 'xiao3 mao1', french: 'chaton', hanzi: '小猫', appearsInLessons: ['b'] },
  ]);
});

test('changeset: helpers', () => {
  assert.equal(packIdFromName('Les Animaux de la ferme !'), 'les-animaux-de-la-ferme');
  assert.equal(packIdFromName('Été', ['ete']), 'ete-2');
  assert.equal(packIdFromName('动物'), 'pack');
  assert.equal(serializeJson([1], '\r\n'), '[\r\n  1\r\n]\r\n');
  assert.equal(hasEditableFormat({ characterRefs: ['我'], cards: [{}] }), true);
  assert.equal(hasEditableFormat({ cards: [{ hanzi: '我们' }] }), false);
  assert.equal(hasEditableFormat({}), true);
});
