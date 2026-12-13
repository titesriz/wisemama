/**
 * Tapping the characters of a word one after the other shows the word
 * (Anna, 2026-12-13): 我 then 们 shows « 我们 : nous ». A selection is
 * { sentence, start, end } (character indexes in the sentence, end
 * included). Pure.
 */

export const MAX_WORD_LENGTH = 4;

// The selection after tapping character `index` of sentence `sentence`:
// next to the selection (after or before it), it grows; anywhere else,
// it starts again on that character.
export function extendSelection(prev, sentence, index) {
  if (prev && prev.sentence === sentence && prev.end - prev.start + 1 < MAX_WORD_LENGTH) {
    if (index === prev.end + 1) return { sentence, start: prev.start, end: index };
    if (index === prev.start - 1) return { sentence, start: index, end: prev.end };
  }
  return { sentence, start: index, end: index };
}

/**
 * The selection kept after a tap, and the word to show (or null).
 * `chars`: the sentence's characters; `isWord(text)`, `isPrefix(text)`:
 * whether a known word is / starts with text. A grown selection that is
 * neither a word nor the start of one starts again on the tapped character.
 */
export function tapCharacter(prev, chars, sentence, index, { isWord, isPrefix }) {
  const grown = extendSelection(prev, sentence, index);
  const text = chars.slice(grown.start, grown.end + 1).join('');
  if (grown.end > grown.start) {
    if (isWord(text)) return { selection: grown, word: text };
    if (isPrefix(text)) return { selection: grown, word: null };
    return { selection: { sentence, start: index, end: index }, word: null };
  }
  return { selection: grown, word: null };
}
