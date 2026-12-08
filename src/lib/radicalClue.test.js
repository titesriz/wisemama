import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRadicalClueSession, explainRadical } from './radicalClue.js';
import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

const structures = {
  妈: { radical: '女', components: ['女', '马'], etymology: { type: 'pictophonetic', semantic: '女', phonetic: '马' } },
  好: { radical: '女', components: ['女', '子'], etymology: { type: 'ideographic' } },
  家: { radical: '宀', components: ['宀', '豕'], etymology: { type: 'pictophonetic', semantic: '宀', phonetic: '豕' } },
  口: { radical: '口', components: [], etymology: { type: 'pictographic' } },
  我: { radical: '戈', components: ['手', '戈'], etymology: { type: 'pictographic' } },
  谁: { radical: '讠', components: ['讠', '隹'], etymology: { type: 'pictophonetic', semantic: '讠', phonetic: '隹' } },
  爷: { radical: '父', components: ['父', '卩'], etymology: { type: 'pictophonetic', semantic: '父', phonetic: '耶' } },
  桌: { radical: '木', components: ['卓', '木'], etymology: {} },
  无: { radical: '无', components: [] },
};
const meanings = { 父: { french: 'père' }, 女: { french: 'femme' }, 宀: { french: 'toit' }, 口: { french: 'bouche' }, 戈: { french: 'arme' }, 讠: { french: 'parole' }, 木: { french: 'arbre' }, 水: { french: 'eau' }, 火: { french: 'feu' } };
const structureOf = (hanzi) => structures[hanzi] || null;
const meaningOf = (radical) => meanings[radical]?.french || '';
const cards = Object.keys(structures).map((hanzi) => ({ hanzi })).concat([{ hanzi: '妈妈' }]);

test('radical clue: one question per single character with a radical meaning', () => {
  const session = buildRadicalClueSession({ cards, structureOf, meaningOf, allMeanings: meanings });
  assert.deepEqual(session.map((q) => q.hanzi).sort(), ['口', '妈', '好', '家', '我', '桌', '谁', '爷'].sort(), '无 has no meaning');
  session.forEach((q) => {
    assert.equal(q.meaningOptions.length, 4);
    assert.ok(q.meaningOptions.includes(q.meaning));
    assert.equal(new Set(q.meaningOptions).size, 4);
    if (q.hanzi === q.radical) {
      assert.equal(q.findOptions, null, 'its own radical: no find step');
    } else {
      assert.equal(q.findOptions.length, 4);
      assert.ok(q.findOptions.includes(q.radical));
      assert.equal(new Set(q.findOptions).size, 4);
    }
  });
  const ma = session.find((q) => q.hanzi === '妈');
  assert.ok(ma.findOptions.includes('马'), 'the other part of the character is a trap');
  assert.equal(ma.phonetic, '马');
  ['radical-find', 'radical-meaning'].forEach((type) => assert.ok(QUESTION_TYPE_COMPETENCIES[type], type));
});

test('radical clue: the explanation depends on how the character is built', () => {
  const session = buildRadicalClueSession({ cards, structureOf, meaningOf, allMeanings: meanings });
  const q = (hanzi) => session.find((item) => item.hanzi === hanzi);
  const pinyinOf = (hanzi) => ({ 马: 'mǎ' })[hanzi] || '';
  assert.equal(explainRadical(q('妈'), { charMeaning: 'maman', pinyinOf }), '女 (femme) donne le sens, 马 (mǎ) donne le son → 妈 (maman).');
  assert.equal(explainRadical(q('好'), { charMeaning: 'bien' }), '女 + 子 : les parties s’unissent pour former l’idée → 好 (bien). Le radical est 女 (femme).');
  assert.equal(explainRadical(q('口')), '口 est lui-même un radical : « bouche ».');
  assert.equal(explainRadical(q('我')), '我 vient d’un dessin. Son radical est 戈 (arme).');
  assert.equal(explainRadical(q('桌'), { charMeaning: 'table' }), 'Le radical de 桌 (table) est 木 (arbre).');
  assert.equal(q('爷').phonetic, '', '耶 is not visible in 爷');
  assert.equal(explainRadical(q('爷'), { charMeaning: 'grand-père' }), 'Le radical de 爷 (grand-père) est 父 (père).');
});

test('radical clue: a radical with a meaning per side gets the one of the character', async () => {
  const { radicalMeaningIn } = await import('./radicalSense.js');
  const withFu = {
    ...structures,
    院: { radical: '阝', decomposition: '⿰阝完', components: ['阝', '完'], etymology: { type: 'pictophonetic' } },
    都: { radical: '阝', decomposition: '⿰者阝', components: ['者', '阝'], etymology: { type: 'pictophonetic' } },
  };
  const all = { ...meanings, 阝: { french: 'colline (à gauche), ville (à droite)', bySide: { left: 'colline', right: 'ville' } } };
  const session = buildRadicalClueSession({
    cards: [{ hanzi: '院' }, { hanzi: '都' }, { hanzi: '妈' }, { hanzi: '家' }],
    structureOf: (hanzi) => withFu[hanzi] || null,
    meaningOf: (radical, structure) => (structure ? radicalMeaningIn(all[radical], radical, structure) : all[radical]?.french || ''),
    allMeanings: all,
  });
  const byHanzi = Object.fromEntries(session.map((q) => [q.hanzi, q]));
  assert.equal(byHanzi.院.meaning, 'colline');
  assert.equal(byHanzi.都.meaning, 'ville');
  assert.ok(byHanzi.院.meaningOptions.includes('colline'));
});
