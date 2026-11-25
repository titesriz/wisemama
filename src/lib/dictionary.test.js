import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toEntries, searchDictionary, entriesOf, wordsWith, plain } from './dictionary.js';

const list = toEntries([
  ['好', '', 'hao3', 'bien/bon/agréable'],
  ['好', '', 'hao4', 'aimer/avoir une inclination pour'],
  ['你好', '', 'ni3 hao3', 'bonjour'],
  ['好吃', '', 'hao3 chi1', 'délicieux/bon à manger'],
  ['学校', '學校', 'xue2 xiao4', 'école'],
  ['女儿', '女兒', 'nu:3 er2', 'fille (parenté)'],
  ['号', '號', 'hao4', 'numéro/jour du mois'],
  ['小学', '小學', 'xiao3 xue2', 'école primaire'],
  ['豪', '', 'hao2', 'héroïque'],
  ['郝', '', 'Hao3', '(nom de famille)'],
  ['好时', '', 'Hao3 shi2', "Hershey's (société)"],
]);
const words = (results) => results.map((entry) => `${entry.simplified}:${entry.pinyin}`);

test('dictionary: by character, the word itself first, simplified or traditional', () => {
  assert.deepEqual(words(searchDictionary(list, '好')).slice(0, 2), ['好:hao3', '好:hao4']);
  assert.deepEqual(words(searchDictionary(list, '好')).slice(2).sort(), ['你好:ni3 hao3', '好吃:hao3 chi1', '好时:Hao3 shi2'].sort());
  assert.deepEqual(words(searchDictionary(list, '學校')), ['学校:xue2 xiao4']);
  assert.deepEqual(words(searchDictionary(list, '学')), ['学校:xue2 xiao4', '小学:xiao3 xue2'], 'starting with, then containing');
});

test('dictionary: by pinyin, with or without tones', () => {
  const hao = words(searchDictionary(list, 'hao'));
  assert.deepEqual(hao.slice(0, 4).sort(), ['好:hao3', '好:hao4', '号:hao4', '豪:hao2'].sort());
  assert.deepEqual(words(searchDictionary(list, 'hǎo')).slice(0, 1), ['好:hao3']);
  assert.ok(!words(searchDictionary(list, 'hǎo')).includes('号:hao4'), 'other tone left out');
  assert.deepEqual(words(searchDictionary(list, 'hao4')).slice(0, 2).sort(), ['好:hao4', '号:hao4'].sort());
  assert.deepEqual(words(searchDictionary(list, 'nihao')).slice(0, 1), ['你好:ni3 hao3']);
  assert.deepEqual(words(searchDictionary(list, 'ni hao')).slice(0, 1), ['你好:ni3 hao3']);
  assert.deepEqual(words(searchDictionary(list, 'nǚ ér')), ['女儿:nu:3 er2']);
  assert.deepEqual(words(searchDictionary(list, 'nuer')), ['女儿:nu:3 er2']);
});

test('dictionary: by French word, accents optional, the whole word', () => {
  assert.deepEqual(words(searchDictionary(list, 'école')), ['学校:xue2 xiao4', '小学:xiao3 xue2']);
  assert.deepEqual(words(searchDictionary(list, 'ecole')).slice(0, 1), ['学校:xue2 xiao4']);
  assert.deepEqual(words(searchDictionary(list, 'bon')).slice(0, 1), ['好:hao3']);
  assert.ok(!words(searchDictionary(list, 'bon')).includes('你好:ni3 hao3'), 'bonjour is not bon');
  assert.deepEqual(words(searchDictionary(list, 'fille')), ['女儿:nu:3 er2'], '(parenté) is set aside');
  assert.equal(plain('Élève'), 'eleve');
});

test('dictionary: lesson words first, hidden words never', () => {
  // Among equals (same pinyin), the lesson word first; an exact meaning still beats it.
  assert.deepEqual(words(searchDictionary(list, 'hao', { known: new Set(['号']) }))[0], '号:hao4');
  assert.deepEqual(words(searchDictionary(list, 'école', { known: new Set(['小学']) }))[0], '学校:xue2 xiao4');
  assert.deepEqual(words(searchDictionary(list, 'école', { hidden: new Set(['学校']) })), ['小学:xiao3 xue2']);
  assert.deepEqual(searchDictionary(list, '  '), []);
  assert.equal(searchDictionary(list, 'hao', { limit: 2 }).length, 2);
});

test('dictionary: names after the rest, and not among the words with a character', () => {
  const hao = words(searchDictionary(list, 'hǎo'));
  assert.equal(hao[0], '好:hao3');
  assert.ok(hao.indexOf('郝:Hao3') > hao.indexOf('好:hao3'));
  assert.ok(!words(wordsWith(list, '好')).includes('好时:Hao3 shi2'));
});

test('dictionary: entries of a word and the words with a character', () => {
  assert.deepEqual(words(entriesOf(list, '好')), ['好:hao3', '好:hao4']);
  assert.deepEqual(words(entriesOf(list, '學校')), ['学校:xue2 xiao4']);
  assert.deepEqual(entriesOf(list, '好', new Set(['好'])), []);
  assert.deepEqual(words(wordsWith(list, '好')).sort(), ['你好:ni3 hao3', '好吃:hao3 chi1'].sort());
  assert.deepEqual(words(wordsWith(list, '好', { known: new Set(['好吃']) }))[0], '好吃:hao3 chi1');
});

test('dictionary: the generated file has the expected shape', () => {
  const rows = JSON.parse(fs.readFileSync(new URL('../data/dictionary-fr.json', import.meta.url), 'utf8'));
  assert.ok(rows.length > 50000);
  rows.slice(0, 200).forEach((row) => {
    assert.equal(row.length, 4);
    assert.ok(row[0] && row[2] && row[3]);
  });
  const dict = toEntries(rows);
  assert.ok(entriesOf(dict, '学校').length >= 1);
  assert.equal(searchDictionary(dict, 'école')[0].simplified.length > 0, true);
});
