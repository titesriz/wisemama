/**
 * The pack choice and the step bar (Anna's iPad review, 2026-12-12 23:15):
 * Leçon -> a page of big pack buttons -> the pack's lessons; inside a
 * lesson of a track pack, the footer is the track itself. Pure, tested
 * with `node --test`.
 */

// Placeholders until the packs' pictures come (Anna, 2026-12-12).
const PACK_EMOJI = { eli: '🌸', core: '📚', hsk1: '🏮', 'hsk1-lessons': '🐉' };

/**
 * What a pack button shows: its picture (pack.emoji, else a placeholder),
 * its difficulty (pack.difficulty; else 2 when it needs another pack
 * first, pack.requires, else 1) and the name of that other pack.
 */
export function packDisplay(pack, packs = []) {
  const required = pack?.requires ? packs.find((entry) => entry.id === pack.requires) : null;
  return {
    emoji: pack?.emoji || PACK_EMOJI[pack?.id] || '📦',
    difficulty: Number(pack?.difficulty) || (pack?.requires ? 2 : 1),
    requires: required ? required.name || required.id : '',
  };
}

/**
 * The pack choice in order (Anna, 2026-12-13): the pack in progress first,
 * then the one recommended next (a pack that requires it, else the next
 * by difficulty), then the others by difficulty. { packs, nextId }.
 */
export function orderPacks(packs = [], activeId = '', allPacks = packs) {
  const level = (pack) => packDisplay(pack, allPacks).difficulty;
  const byLevel = [...packs].sort((a, b) => level(a) - level(b));
  const current = packs.find((pack) => pack.id === activeId);
  if (!current) return { packs: byLevel, nextId: '' };
  const rest = byLevel.filter((pack) => pack !== current);
  const next = rest.find((pack) => pack.requires === current.id)
    || rest.find((pack) => level(pack) >= level(current))
    || rest[0];
  return { packs: [current, ...(next ? [next] : []), ...rest.filter((pack) => pack !== next)], nextId: next?.id || '' };
}

/** The lesson a pack opens on: the one in progress when it is in the pack, else its first. */
export function currentLessonOf(packLessons = [], activeLessonId = '') {
  if (packLessons.some((lesson) => lesson.id === activeLessonId)) return activeLessonId;
  return packLessons[0]?.id || '';
}

/** The steps a child can open, in order: [{ level, step }], text after text. */
export function trackSequence(texts = []) {
  return texts.flatMap((text) => (text.steps || []).map((step) => ({ level: text.level, step })));
}

/** The step before (-1) or after (+1) `cursor`, across texts; null at either end. */
export function neighbourStep(texts, cursor, direction) {
  const sequence = trackSequence(texts);
  const index = sequence.findIndex((entry) => entry.level === cursor?.level && entry.step === cursor?.step);
  if (index < 0) return null;
  return sequence[index + direction] || null;
}

/** A lesson's line on the pack page: « Texte 2 · 3 / 5 étapes », or done. */
export function lessonSummary(progress) {
  const texts = progress?.texts || [];
  if (!texts.length) return { complete: false, label: '' };
  if (texts.every((text) => text.complete)) return { complete: true, label: '✓ Terminée' };
  const text = texts[progress.current] || texts.find((entry) => !entry.complete) || texts[0];
  const done = text.steps.filter((step) => text.done[step]).length;
  if (!done && texts.every((entry) => !entry.steps.some((step) => entry.done[step]))) return { complete: false, label: 'Pas commencée' };
  return { complete: false, label: `Texte ${text.level} · ${done} / ${text.steps.length} étapes` };
}
