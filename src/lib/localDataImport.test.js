import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_SCHEMA,
  backupIsDue,
  dataUrlToBlob,
  daysSinceBackup,
  inspectBackup,
  planLocalStorageRestore,
  reviveAudioRecord,
} from './localDataImport.js';
import { isWiseMamaLocalKey } from './localDataExport.js';

test('backup: the character-lesson links are part of the family data', () => {
  assert.equal(isWiseMamaLocalKey('lesson-links'), true);
  assert.equal(isWiseMamaLocalKey('wisemama-quiz-log-v1'), true);
  assert.equal(isWiseMamaLocalKey('someone-elses-key'), false);
});

test('backup: a full family backup is recognised and summarised', () => {
  const info = inspectBackup({
    schema: BACKUP_SCHEMA,
    exportedAt: '2026-12-03T10:00:00.000Z',
    localStorage: { 'wisemama-ftue-v1': {}, 'lesson-links': [], 'other-key': 1 },
    indexedDb: { 'wisemama-audio-v1': { parentModels: [{}, {}], childAttempts: [{}] } },
  });
  assert.deepEqual(info, { ok: true, exportedAt: '2026-12-03T10:00:00.000Z', keyCount: 2, parentRecordings: 2, childRecordings: 1 });
});

test('backup: a content-only export or a random file is refused with a reason', () => {
  const contentOnly = inspectBackup({ exportedAt: 'x', lessons: [], characters: [] });
  assert.equal(contentOnly.ok, false);
  assert.match(contentOnly.error, /export de contenu/);
  assert.equal(inspectBackup(null).ok, false);
  assert.equal(inspectBackup('text').ok, false);
});

test('backup: restoring sets the backup keys and removes the app keys it does not have', () => {
  const plan = planLocalStorageRestore(
    { 'wisemama-ftue-v1': { completed: true }, 'wisemama-hanzi-font': 'ukai', 'not-ours': 1 },
    ['wisemama-ftue-v1', 'wisemama-quiz-log-v1', 'lesson-links', 'other-site'],
  );
  assert.deepEqual(plan.toSet, [
    ['wisemama-ftue-v1', '{"completed":true}'],
    ['wisemama-hanzi-font', 'ukai'],
  ]);
  assert.deepEqual(plan.toRemove, ['wisemama-quiz-log-v1', 'lesson-links']);
});

test('backup: recordings come back as audio blobs', async () => {
  const blob = dataUrlToBlob('data:audio/webm;base64,AAEC');
  assert.equal(blob.type, 'audio/webm');
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [0, 1, 2]);
  const record = reviveAudioRecord({ cardKey: 'l1:c1', blobDataUrl: 'data:audio/webm;base64,AAEC', blobType: 'audio/webm', blobSize: 3 });
  assert.equal(record.cardKey, 'l1:c1');
  assert.equal(record.blob.size, 3);
  assert.equal('blobDataUrl' in record, false);
  assert.equal(dataUrlToBlob('not a data url'), null);
});

test('backup: the reminder is due after 14 days or when there is no backup', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  assert.equal(daysSinceBackup('2026-12-03T12:00:00Z', now), 17);
  assert.equal(daysSinceBackup('', now), null);
  assert.equal(backupIsDue('', now), true);
  assert.equal(backupIsDue('2026-12-03T12:00:00Z', now), true);
  assert.equal(backupIsDue('2026-12-15T12:00:00Z', now), false);
});
