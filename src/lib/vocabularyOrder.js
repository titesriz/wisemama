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
