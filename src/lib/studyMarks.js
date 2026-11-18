/**
 * What the child last said about a word on the flashcards: "Je connais"
 * (known) or "Pas sûr" (unsure), per profile, keyed by hanzi so a mark made
 * in one deck counts everywhere the word appears. The last tap wins.
 * localStorage key: 'wisemama-study-marks'
 *   { [profileId]: { [hanzi]: { mark: 'known' | 'unsure', at: ISO date } } }
 */

const STORAGE_KEY = 'wisemama-study-marks';
export const STUDY_MARKS = ['known', 'unsure'];

// Pure: the store with one more mark.
export function withStudyMark(store, profileId, hanzi, mark, at) {
  if (!profileId || !hanzi || !STUDY_MARKS.includes(mark)) return store;
  const profileMarks = { ...(store?.[profileId] || {}), [hanzi]: { mark, at } };
  return { ...(store || {}), [profileId]: profileMarks };
}

// Pure: the words of the list the child is unsure about.
export function unsureOf(store, profileId, hanziList = []) {
  const profileMarks = store?.[profileId] || {};
  return hanziList.filter((hanzi) => profileMarks[hanzi]?.mark === 'unsure');
}

function readStore() {
  if (typeof localStorage === 'undefined') return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordStudyMark(profileId, hanzi, mark) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withStudyMark(readStore(), profileId, hanzi, mark, new Date().toISOString())));
  } catch {
    // storage full or blocked: the marks are a convenience only
  }
}

export function getUnsureHanzi(profileId, hanziList) {
  return unsureOf(readStore(), profileId, hanziList);
}
