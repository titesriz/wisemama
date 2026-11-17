import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeCharacters,
  toLocalCharacter,
  thinLocalCharacters,
  mergeVocabulary,
  toLocalWord,
  thinLocalWords,
  splitStoredLessons,
} from './contentLayers.js';

const newProgress = { status: 'new', confidence: 0, totalPractices: 0, modules: {} };
const publishedChars = {
  我: {
    hanzi: '我',
    pinyin: 'wo3',
    french: 'je',
    audioRecordings: [{ id: 'bundled', url: 'indexeddb://parent-model/l1:c1' }],
    images: [],
    progress: newProgress,
    appearsInLessons: ['l1'],
  },
};

test('published content wins over a stale local copy', () => {
  const local = { 我: { ...publishedChars.我, french: 'moi (ancien)', audioRecordings: [] } };
  const merged = mergeCharacters(publishedChars, local);
  assert.equal(merged.我.french, 'je');
  // An empty seeded array is not a family recording: the bundle's stays.
  assert.equal(merged.我.audioRecordings[0].id, 'bundled');
});

test('family recordings, progress and extra lessons survive on a published character', () => {
  const progress = { status: 'learning', confidence: 0.3, totalPractices: 2, modules: {} };
  const local = {
    我: { hanzi: '我', audioRecordings: [{ id: 'mine', url: 'x' }], progress, appearsInLessons: ['mine-1'] },
  };
  const merged = mergeCharacters(publishedChars, local);
  assert.equal(merged.我.audioRecordings[0].id, 'mine');
  assert.equal(merged.我.progress.status, 'learning');
  assert.deepEqual(merged.我.appearsInLessons, ['l1', 'mine-1']);
});

test('local-only characters are kept whole and enriched', () => {
  const local = { 龘: { hanzi: '龘', french: 'dragons' } };
  const merged = mergeCharacters(publishedChars, local, (hanzi, record) => ({ ...record, radical: '龍' }));
  assert.deepEqual(merged.龘, { hanzi: '龘', french: 'dragons', radical: '龍' });
});

test('toLocalCharacter stores only the family fields of a published character', () => {
  const edited = {
    ...publishedChars.我,
    french: 'tentative de modification',
    images: [{ id: 'img', url: 'data:' }],
    appearsInLessons: ['l1', 'mine-1'],
  };
  assert.deepEqual(toLocalCharacter(edited, publishedChars.我), {
    hanzi: '我',
    images: [{ id: 'img', url: 'data:' }],
    appearsInLessons: ['mine-1'],
  });
  assert.equal(toLocalCharacter(publishedChars.我, publishedChars.我), null);
  const own = { hanzi: '龘', french: 'dragons' };
  assert.equal(toLocalCharacter(own, undefined), own);
});

test('thinning then merging gives the same view as the legacy full store', () => {
  const legacy = {
    我: { ...publishedChars.我, audioRecordings: [{ id: 'mine', url: 'x' }], appearsInLessons: ['l1', 'mine-1'] },
    龘: { hanzi: '龘', french: 'dragons' },
  };
  const thin = thinLocalCharacters(legacy, publishedChars);
  assert.deepEqual(Object.keys(thin.我).sort(), ['appearsInLessons', 'audioRecordings', 'hanzi']);
  assert.deepEqual(mergeCharacters(publishedChars, thin), mergeCharacters(publishedChars, legacy));
});

const publishedWords = [
  { id: '爸爸', hanzi: '爸爸', french: 'papa', appearsInLessons: ['l1'] },
  { id: '妈妈', hanzi: '妈妈', french: 'maman', appearsInLessons: [] },
];

test('vocabulary: published words are read from the bundle, personal words are added', () => {
  const local = [
    { id: '爸爸', hanzi: '爸爸', french: 'papounet', appearsInLessons: ['l1', 'mine-1'] },
    { id: '我家', hanzi: '我家', french: 'ma famille', appearsInLessons: ['mine-1'] },
  ];
  const merged = mergeVocabulary(publishedWords, local);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].french, 'papa');
  assert.deepEqual(merged[0].appearsInLessons, ['l1', 'mine-1']);
  assert.equal(merged[1], publishedWords[1]);
  assert.equal(merged[2].hanzi, '我家');
});

test('vocabulary: only the personal part is stored', () => {
  assert.equal(toLocalWord({ ...publishedWords[0], french: 'x' }, publishedWords[0]), null);
  assert.deepEqual(
    toLocalWord({ ...publishedWords[0], appearsInLessons: ['l1', 'mine-1'] }, publishedWords[0]),
    { hanzi: '爸爸', appearsInLessons: ['mine-1'] },
  );
  const seeded = [...publishedWords, { id: '我家', hanzi: '我家', french: 'ma famille', appearsInLessons: [] }];
  assert.deepEqual(thinLocalWords(seeded, publishedWords).map((word) => word.hanzi), ['我家']);
});

const publishedLessons = [
  { id: 'l1', packId: 'core', title: 'Leçon 1', sourceText: '我', characterRefs: ['我'], lastUpdated: '2026-06-10T00:00:00.000Z' },
  { id: 'l2', packId: 'core', title: 'Leçon 2', sourceText: '你', characterRefs: ['你'], lastUpdated: '2026-06-10T00:00:00.000Z' },
];
const ids = { makeId: () => 'new-id', makeGlobalId: () => 'new-global-id' };

test('split: an untouched or outdated copy of a published lesson is dropped', () => {
  const stored = [
    { ...publishedLessons[0] },
    // Seeded from an older bundle: differs, but was never edited locally.
    { ...publishedLessons[1], sourceText: '你好', lastUpdated: '2026-03-01T00:00:00.000Z' },
  ];
  const result = splitStoredLessons(stored, publishedLessons, ids);
  assert.deepEqual(result, { personal: [], dropped: 2, converted: 0 });
});

test('split: a locally edited published lesson becomes a personal copy', () => {
  const stored = [{ ...publishedLessons[0], sourceText: '我们', lastUpdated: '2026-09-01T00:00:00.000Z' }];
  const { personal, converted } = splitStoredLessons(stored, publishedLessons, ids);
  assert.equal(converted, 1);
  assert.equal(personal[0].id, 'new-id');
  assert.equal(personal[0].globalLessonId, 'new-global-id');
  assert.equal(personal[0].packId, '');
  assert.equal(personal[0].title, 'Leçon 1 (ma version)');
  assert.equal(personal[0].sourceText, '我们');
});

test('split: a lesson the bundle does not know stays personal, outside any pack', () => {
  const stored = [{ id: 'mine-1', packId: 'core', title: 'Ma leçon', sourceText: '家' }];
  const { personal, dropped } = splitStoredLessons(stored, publishedLessons, ids);
  assert.equal(dropped, 0);
  assert.deepEqual(personal, [{ id: 'mine-1', packId: '', title: 'Ma leçon', sourceText: '家' }]);
});
