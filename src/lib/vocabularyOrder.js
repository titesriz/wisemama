// Sorts vocabulary-like entries ({ hanzi, ... }) by where each one first
// appears in a lesson's text - cheap to compute, and stays correct
// automatically as the text is edited (unlike a hand-dragged order, which
// goes stale the moment the text changes). Entries whose hanzi isn't found
// in the text at all (e.g. supplementary vocabulary unrelated to this
// lesson's reading passage) are kept at the end, in their original
// relative order - there's nothing meaningful to sort them by.
/**
 * A lesson's curated order (lesson.vocabularyOrder: [hanzi]) first, as
 * Anna set it; the entries it does not list come after, by where they
 * appear in the text (sortVocabByTextAppearance). No order: the text order.
 */
/**
 * Characters Anna hid from a lesson's vocabulary (lesson.hiddenVocabulary:
 * [hanzi], 02/12/2026): out of its lists, its fiches, its writing and its
 * dictation; still in its texts, its cards and its other exercises.
 */
export function withoutHiddenVocab(entries, hidden = []) {
  const set = new Set(Array.isArray(hidden) ? hidden : []);
  return set.size ? entries.filter((entry) => !set.has(entry.hanzi)) : entries;
}

/**
 * For each character of a lesson, the first earlier lesson (by the given
 * order) that has it - the hint "déjà vu en Leçon 2" of the editor.
 * Lessons: [{ id, title, cards: [{ hanzi }] }], already ordered.
 */
export function charactersSeenBefore(lesson, orderedLessons = []) {
  const seen = new Map();
  for (const other of orderedLessons) {
    if (other.id === lesson?.id) break;
    (other.cards || []).forEach((card) => {
      if (card?.hanzi && !seen.has(card.hanzi)) seen.set(card.hanzi, other.title || '');
    });
  }
  const result = new Map();
  (lesson?.cards || []).forEach((card) => {
    if (seen.has(card.hanzi)) result.set(card.hanzi, seen.get(card.hanzi));
  });
  return result;
}

export function sortVocabByLessonOrder(entries, order = [], sourceText = '') {
  const position = new Map((Array.isArray(order) ? order : []).map((hanzi, index) => [hanzi, index]));
  if (!position.size) return sortVocabByTextAppearance(entries, sourceText);
  const listed = entries.filter((entry) => position.has(entry.hanzi))
    .sort((a, b) => position.get(a.hanzi) - position.get(b.hanzi));
  const others = sortVocabByTextAppearance(entries.filter((entry) => !position.has(entry.hanzi)), sourceText);
  return [...listed, ...others];
}

export function sortVocabByTextAppearance(entries, sourceText) {
  const text = String(sourceText || '');
  return entries
    .map((entry, originalIndex) => ({ entry, index: text.indexOf(entry.hanzi), originalIndex }))
    .sort((a, b) => {
      const aFound = a.index !== -1;
      const bFound = b.index !== -1;
      if (aFound && bFound) return a.index - b.index;
      if (aFound) return -1;
      if (bFound) return 1;
      return a.originalIndex - b.originalIndex;
    })
    .map((item) => item.entry);
}
