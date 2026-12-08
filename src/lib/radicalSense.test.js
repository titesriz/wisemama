import test from 'node:test';
import assert from 'node:assert/strict';
import { radicalSide, radicalMeaningIn } from './radicalSense.js';

const fu = { french: 'colline (à gauche), ville (à droite)', bySide: { left: 'colline', right: 'ville' } };

test('radical side: left or right part of a left-right character', () => {
  assert.equal(radicalSide('阝', '⿰阝完'), 'left');
  assert.equal(radicalSide('阝', '⿰者阝'), 'right');
  assert.equal(radicalSide('阝', '⿰⿹？？阝'), 'right');
  assert.equal(radicalSide('口', '⿱口口'), '');
  assert.equal(radicalSide('阝', ''), '');
  assert.equal(radicalSide('', '⿰阝完'), '');
});

test('radical meaning in a character: the side meaning first, the general one otherwise', () => {
  assert.equal(radicalMeaningIn(fu, '阝', { decomposition: '⿰阝完' }), 'colline');
  assert.equal(radicalMeaningIn(fu, '阝', { decomposition: '⿰者阝' }), 'ville');
  assert.equal(radicalMeaningIn(fu, '阝', { decomposition: '⿱阝口' }), fu.french);
  assert.equal(radicalMeaningIn(fu, '阝', null), fu.french);
  assert.equal(radicalMeaningIn({ french: 'lune, mois' }, '月', { decomposition: '⿰月月' }), 'lune, mois');
  assert.equal(radicalMeaningIn({ french: 'x', bySide: { left: ' ' } }, '阝', { decomposition: '⿰阝完' }), 'x');
  assert.equal(radicalMeaningIn(undefined, '阝', { decomposition: '⿰阝完' }), '');
});
