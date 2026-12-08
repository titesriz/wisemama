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

// Combine a lesson's characters and vocabulary into one browsing order,
// weaving each vocabulary word in right after the last of its component
// characters instead of appending all vocabulary after every character -
// otherwise a lesson with many characters buries its vocabulary at the very
// end of the deck, several clicks past where a reader would stop looking.
export function buildLessonWordSet(lesson) {
  // Characters Anna hid from the lesson's vocabulary: no fiche, no writing,
  // no dictation for them here.
  const cards = withoutHiddenVocab(lesson?.cards || [], lesson?.hiddenVocabulary);
  const vocabulary = lesson?.vocabulary || [];
  const cardOrderIndex = new Map(cards.map((card, index) => [card.hanzi, index]));
  const vocabByLastCharIndex = new Map();
  const unplacedVocab = [];

  vocabulary.forEach((word) => {
    // A one-character word (a character added to a lesson whose text does
    // not have it) is already its character's fiche (or hidden with it).
    if (Array.from(word?.hanzi || '').length === 1) return;
    const charIndices = Array.from(word?.hanzi || '')
      .map((char) => cardOrderIndex.get(char))
      .filter((index) => index !== undefined);
    if (!charIndices.length) {
      unplacedVocab.push(word);
      return;
    }
    const lastIndex = Math.max(...charIndices);
    if (!vocabByLastCharIndex.has(lastIndex)) vocabByLastCharIndex.set(lastIndex, []);
    vocabByLastCharIndex.get(lastIndex).push(word);
  });

  const result = [];
  cards.forEach((card, index) => {
    result.push(card);
    if (vocabByLastCharIndex.has(index)) {
      result.push(...vocabByLastCharIndex.get(index));
    }
  });
  result.push(...unplacedVocab);
  // A curated lesson (vocabularyOrder, set by Anna): its order first, the
  // cards and words it does not list after, woven as above.
  const order = Array.isArray(lesson?.vocabularyOrder) ? lesson.vocabularyOrder : [];
  if (!order.length) return result;
  const position = new Map(order.map((hanzi, index) => [hanzi, index]));
  const listed = result.filter((item) => position.has(item.hanzi)).sort((a, b) => position.get(a.hanzi) - position.get(b.hanzi));
  return [...listed, ...result.filter((item) => !position.has(item.hanzi))];
}

/**
 * The order to save after moving one fiche (by hanzi) `delta` places
 * (-1 earlier, +1 later) in a lesson's fiches as buildLessonWordSet lists
 * them. Returns every fiche's hanzi, so the saved order covers the whole
 * deck; null when the fiche is not found or cannot move further.
 */
export function moveInLessonOrder(lesson, hanzi, delta) {
  const order = buildLessonWordSet(lesson).map((entry) => entry.hanzi);
  const from = order.indexOf(hanzi);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= order.length) return null;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, hanzi);
  return next;
}
