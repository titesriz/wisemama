// Journal of the "évaluations en série": one short record per evaluation
// (see seriesRecord in seriesEval.js), by profile and deck. The answers
// themselves also go to the quiz journal (quizLog.js) as ordinary events,
// so the scores by competency keep counting them.

export const SERIES_LOG_KEY = 'wisemama-quiz-series-v1';
export const MAX_SERIES_PER_DECK = 100;

// Pure: the store with the record added, oldest records dropped past max.
export function appendSeriesRecord(store, profileId, deckId, record, max = MAX_SERIES_PER_DECK) {
  const profileStore = store[profileId] || {};
  const records = [...(profileStore[deckId] || []), record];
  if (records.length > max) records.splice(0, records.length - max);
  return { ...store, [profileId]: { ...profileStore, [deckId]: records } };
}

function readStore() {
  try {
    const raw = localStorage.getItem(SERIES_LOG_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function logSeriesRecord({ profileId, deckId, record }) {
  if (!profileId || !deckId) return;
  try {
    localStorage.setItem(SERIES_LOG_KEY, JSON.stringify(appendSeriesRecord(readStore(), profileId, deckId, record)));
  } catch {
    // Best-effort logging only - never break the evaluation over storage.
  }
}

export function getSeriesRecords(profileId, deckId) {
  if (!profileId || !deckId) return [];
  return readStore()[profileId]?.[deckId] || [];
}
