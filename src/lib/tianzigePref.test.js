import test from 'node:test';
import assert from 'node:assert/strict';
import { TIANZIGE_KEY, readTianzigePref, writeTianzigePref } from './tianzigePref.js';

const memoryStorage = () => {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)) };
};

test('tianzige grid: visible by default', () => {
  assert.equal(readTianzigePref(memoryStorage()), true);
});

test('tianzige grid: hiding it is remembered, and showing it again too', () => {
  const storage = memoryStorage();
  writeTianzigePref(false, storage);
  assert.equal(storage.getItem(TIANZIGE_KEY), 'off');
  assert.equal(readTianzigePref(storage), false);
  writeTianzigePref(true, storage);
  assert.equal(readTianzigePref(storage), true);
});

test('tianzige grid: a storage that throws keeps the grid visible', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  assert.equal(readTianzigePref(broken), true);
  assert.equal(writeTianzigePref(false, broken), false);
});
