// Restoring a family backup made by localDataExport.js (schema
// wisemama.local-export.v2): every app key of localStorage and the audio
// recordings of IndexedDB (the parent's voice, the child's attempts).
//
// Restoring REPLACES what this browser holds: app keys missing from the
// backup are removed, the audio stores are emptied then refilled. The
// parent space downloads a backup of the current data first.
import { isWiseMamaLocalKey } from './localDataExport.js';

export const BACKUP_SCHEMA = 'wisemama.local-export.v2';
export const LAST_BACKUP_KEY = 'wisemama-last-backup';
export const BACKUP_REMINDER_DAYS = 14;

const AUDIO_DB_NAME = 'wisemama-audio-v1';
const AUDIO_DB_VERSION = 1;
const AUDIO_STORES = { parentModels: 'cardAudioModels', childAttempts: 'childAudioAttempts' };

// What the file holds, or why it cannot be restored.
export function inspectBackup(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: "Ce fichier n'est pas une sauvegarde WenGarden." };
  }
  if (payload.schema !== BACKUP_SCHEMA || !payload.localStorage || typeof payload.localStorage !== 'object') {
    return {
      ok: false,
      error: "Ce fichier n'est pas une sauvegarde complète de la famille (ce n'est peut-être qu'un export de contenu).",
    };
  }
  const audio = payload.indexedDb?.[AUDIO_DB_NAME] || {};
  const keys = Object.keys(payload.localStorage).filter(isWiseMamaLocalKey);
  return {
    ok: true,
    exportedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : '',
    keyCount: keys.length,
    parentRecordings: Array.isArray(audio.parentModels) ? audio.parentModels.length : 0,
    childRecordings: Array.isArray(audio.childAttempts) ? audio.childAttempts.length : 0,
  };
}

// Which localStorage keys to write and which to remove, so the browser ends
// up holding exactly the backup's app keys (other sites' keys are untouched).
export function planLocalStorageRestore(backupEntries, currentKeys) {
  const entries = Object.entries(backupEntries || {}).filter(([key]) => isWiseMamaLocalKey(key));
  const kept = new Set(entries.map(([key]) => key));
  return {
    toSet: entries.map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]),
    toRemove: (currentKeys || []).filter((key) => isWiseMamaLocalKey(key) && !kept.has(key)),
  };
}

export function dataUrlToBlob(dataUrl, fallbackType = 'application/octet-stream') {
  const match = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(String(dataUrl || ''));
  if (!match) return null;
  const type = match[1] || fallbackType;
  const raw = match[2] ? atob(match[3]) : decodeURIComponent(match[3]);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type });
}

// An exported audio record back to what the app stores (Blob fields).
export function reviveAudioRecord(record) {
  const next = { ...record };
  if (typeof record?.blobDataUrl === 'string') {
    next.blob = dataUrlToBlob(record.blobDataUrl, record.blobType);
  }
  if (typeof record?.audioBlobDataUrl === 'string') {
    next.audioBlob = dataUrlToBlob(record.audioBlobDataUrl, record.audioBlobType);
  }
  ['blobDataUrl', 'blobType', 'blobSize', 'audioBlobDataUrl', 'audioBlobType', 'audioBlobSize'].forEach((field) => {
    delete next[field];
  });
  return next;
}

// Days since the last backup, or null when there has never been one.
export function daysSinceBackup(lastBackupIso, now = new Date()) {
  const time = Date.parse(lastBackupIso || '');
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now.getTime() - time) / 86400000));
}

export function backupIsDue(lastBackupIso, now = new Date()) {
  const days = daysSinceBackup(lastBackupIso, now);
  return days === null || days >= BACKUP_REMINDER_DAYS;
}

function openAudioDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const request = indexedDB.open(AUDIO_DB_NAME, AUDIO_DB_VERSION);
    request.onerror = () => reject(request.error || new Error('Failed to open audio DB'));
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORES.parentModels)) {
        db.createObjectStore(AUDIO_STORES.parentModels, { keyPath: 'cardKey' });
      }
      if (!db.objectStoreNames.contains(AUDIO_STORES.childAttempts)) {
        const store = db.createObjectStore(AUDIO_STORES.childAttempts, { keyPath: 'id' });
        store.createIndex('cardKey', 'cardKey', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

function replaceStore(db, storeName, records) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    records.forEach((record) => store.put(record));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Failed restoring ${storeName}`));
  });
}

async function restoreAudio(audio) {
  const db = await openAudioDb();
  if (!db) return;
  try {
    for (const [field, storeName] of Object.entries(AUDIO_STORES)) {
      const records = Array.isArray(audio?.[field]) ? audio[field].map(reviveAudioRecord) : [];
      await replaceStore(db, storeName, records);
    }
  } finally {
    db.close();
  }
}

// Replaces this browser's app data with the backup. The caller reloads the
// page afterwards so every screen reads the restored data.
export async function restoreBackup(payload, storage = globalThis.localStorage) {
  const info = inspectBackup(payload);
  if (!info.ok) throw new Error(info.error);
  const currentKeys = [];
  for (let i = 0; i < storage.length; i += 1) currentKeys.push(storage.key(i));
  const { toSet, toRemove } = planLocalStorageRestore(payload.localStorage, currentKeys);
  toRemove.forEach((key) => storage.removeItem(key));
  toSet.forEach(([key, value]) => storage.setItem(key, value));
  await restoreAudio(payload.indexedDb?.[AUDIO_DB_NAME]);
  return info;
}
