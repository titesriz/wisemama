// Sorts vocabulary-like entries ({ hanzi, ... }) by where each one first
// appears in a lesson's text - cheap to compute, and stays correct
// automatically as the text is edited (unlike a hand-dragged order, which
// goes stale the moment the text changes). Entries whose hanzi isn't found
// in the text at all (e.g. supplementary vocabulary unrelated to this
// lesson's reading passage) are kept at the end, in their original
// relative order - there's nothing meaningful to sort them by.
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
