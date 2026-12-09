import test from 'node:test';
import assert from 'node:assert/strict';
import { paginateBlocks, pdfFileName } from './pdfPages.js';

test('pdf: blocks fill a page, the next block starts a new one', () => {
  const blocks = [{ top: 0, bottom: 40 }, { top: 50, bottom: 90 }, { top: 100, bottom: 140 }, { top: 150, bottom: 190 }];
  assert.deepEqual(paginateBlocks(blocks, 100), [{ top: 0, bottom: 90 }, { top: 100, bottom: 190 }]);
});

test('pdf: a block taller than a page is cut, nothing is lost', () => {
  assert.deepEqual(paginateBlocks([{ top: 0, bottom: 10 }, { top: 20, bottom: 250 }], 100), [
    { top: 0, bottom: 10 },
    { top: 20, bottom: 120 },
    { top: 120, bottom: 220 },
    { top: 220, bottom: 250 },
  ]);
  assert.deepEqual(paginateBlocks([], 100), []);
});

test('pdf: the file name keeps accents, drops what systems refuse', () => {
  assert.equal(pdfFileName("Feuille d'écriture - Leçon 15 / Les animaux"), "Feuille d'écriture - Leçon 15 - Les animaux.pdf");
  assert.equal(pdfFileName(''), 'WenGarden.pdf');
});
