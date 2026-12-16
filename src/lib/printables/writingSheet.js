// The 田字格 writing sheet of a lesson, as data: one row per character of
// the lesson, in the order of its fiches, each row a model box, a few
// boxes to trace over, then empty boxes. LessonWritingSheet draws it.

import { buildLessonWordSet } from '../vocabularyOrder.js';

// Box size in millimetres and boxes per row, for an A4 page with 12 mm
// margins (186 mm of width).
export const WRITING_SHEET_SIZES = {
  large: { label: 'Grandes cases', boxMm: 18, boxes: 10, trace: 3 },
  small: { label: 'Petites cases', boxMm: 14, boxes: 13, trace: 4 },
};

export function writingSheetCells(size = 'large') {
  const { boxes, trace } = WRITING_SHEET_SIZES[size] || WRITING_SHEET_SIZES.large;
  return Array.from({ length: boxes }, (_, index) => (index === 0 ? 'model' : index <= trace ? 'trace' : 'blank'));
}

const isOneChineseChar = (value) => Array.from(String(value || '')).length === 1 && /\p{Script=Han}/u.test(value);

/**
 * Rows of the writing sheet: the lesson's characters (not its words), in
 * the order of its fiches, without the ones Anna hid, each once.
 * onlyHanzi (the characters chosen in Écriture): just those, each
 * character of a word apart; one the lesson does not list comes last,
 * without pinyin.
 */
export function buildWritingSheetRows(lesson, onlyHanzi = null) {
  const seen = new Set();
  const rows = buildLessonWordSet(lesson)
    .filter((entry) => isOneChineseChar(entry?.hanzi))
    .filter((entry) => (seen.has(entry.hanzi) ? false : seen.add(entry.hanzi)))
    .map((entry) => ({
      hanzi: entry.hanzi,
      pinyin: String(entry.pinyin || ''),
      meaning: String(entry.french || entry.english || ''),
    }));
  if (!onlyHanzi) return rows;
  const wanted = [...new Set(onlyHanzi.flatMap((word) => Array.from(String(word || ''))).filter(isOneChineseChar))];
  const byHanzi = new Map(rows.map((row) => [row.hanzi, row]));
  const listed = rows.filter((row) => wanted.includes(row.hanzi));
  const extra = wanted.filter((hanzi) => !byHanzi.has(hanzi)).map((hanzi) => ({ hanzi, pinyin: '', meaning: '' }));
  return [...listed, ...extra];
}
