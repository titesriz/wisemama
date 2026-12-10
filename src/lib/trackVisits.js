/**
 * The steps of a lesson's track that are done just by opening them (Lire,
 * Vocabulaire, see trackProgress.js): when each was last opened from the
 * track, per profile, lesson and text. Nothing else is stored here - the
 * other steps are recomputed from the results journal (quizLog.js).
 */

export const TRACK_VISITS_KEY = 'wisemama-track-visits-v1';

// Pure: the store with the visit added.
export function withVisit(store, profileId, lessonId, level, step, at) {
  const profileStore = store?.[profileId] || {};
  const lessonStore = profileStore[lessonId] || {};
  const levelStore = lessonStore[level] || {};
  return {
    ...store,
    [profileId]: { ...profileStore, [lessonId]: { ...lessonStore, [level]: { ...levelStore, [step]: at } } },
  };
}

function readStore() {
  try {
    const raw = localStorage.getItem(TRACK_VISITS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function recordTrackVisit(profileId, lessonId, level, step) {
  if (!profileId || !lessonId) return;
  try {
    localStorage.setItem(TRACK_VISITS_KEY, JSON.stringify(withVisit(readStore(), profileId, lessonId, level, step, Date.now())));
  } catch {
    // Best-effort only - never break the lesson over storage.
  }
}

// { [level]: { lire, vocabulaire } } for one lesson.
export function getTrackVisits(profileId, lessonId) {
  if (!profileId || !lessonId) return {};
  return readStore()[profileId]?.[lessonId] || {};
}
