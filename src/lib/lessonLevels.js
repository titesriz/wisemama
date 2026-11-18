/**
 * Lesson levels: a lesson has up to three texts on its theme. Level 1 is the
 * lesson's sourceText and carries the base vocabulary; levels 2 and 3 are
 * optional extra texts (lesson.extraLevels = [{ sourceText }, ...]) that
 * bring vocabulary on top. The lesson keeps one character list for all its
 * levels. Pure functions only, tested with `node --test`.
 */

export const MAX_LEVELS = 3;

// [{ sourceText }] for levels 2 and 3, with trailing empty levels dropped.
export function normalizeExtraLevels(raw) {
  const levels = (Array.isArray(raw) ? raw : [])
    .slice(0, MAX_LEVELS - 1)
    .map((level) => ({ sourceText: typeof level?.sourceText === 'string' ? level.sourceText : '' }));
  while (levels.length && !levels[levels.length - 1].sourceText.trim()) levels.pop();
  return levels;
}

// The texts of every level, level 1 first (empty ones included).
export function levelTexts(lesson) {
  return [String(lesson?.sourceText || ''), ...normalizeExtraLevels(lesson?.extraLevels).map((level) => level.sourceText)];
}

// Levels shown to the child: level 1 always, the others when they have text.
export function filledLevels(lesson) {
  return levelTexts(lesson)
    .map((text, index) => ({ level: index + 1, text }))
    .filter((entry) => entry.level === 1 || entry.text.trim());
}

// Every level's text, for what concerns the whole lesson (its characters).
export function allLevelsText(lesson) {
  return levelTexts(lesson).filter((text) => text.trim()).join('\n');
}

export function levelOfRef(entry) {
  const level = Math.floor(Number(entry?.level));
  return level >= 1 && level <= MAX_LEVELS ? level : 1;
}

// Level where some hanzi first shows up in the texts; 1 when it shows up in
// none (cards written without a text).
export function levelOfHanzi(hanzi, texts = []) {
  if (!hanzi) return 1;
  const index = texts.findIndex((text) => String(text || '').includes(hanzi));
  return index >= 0 ? index + 1 : 1;
}
