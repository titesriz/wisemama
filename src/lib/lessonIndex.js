/**
 * Where the words of the lessons come from, to say "dans quelle leçon" on
 * a card. Pure functions only, tested with `node --test`.
 */

/** { [hanzi]: [lesson titles] } over the cards and vocabulary of the lessons, in lesson order. */
export function lessonTitlesByHanzi(lessons = []) {
  const index = new Map();
  lessons.forEach((lesson) => {
    [...(lesson?.cards || []), ...(lesson?.vocabulary || [])].forEach((item) => {
      const hanzi = String(item?.hanzi || '');
      if (!hanzi) return;
      if (!index.has(hanzi)) index.set(hanzi, []);
      const titles = index.get(hanzi);
      if (lesson.title && !titles.includes(lesson.title)) titles.push(lesson.title);
    });
  });
  return index;
}

/** The lessons' cards and vocabulary words, once each: [{ hanzi, pinyin, french, english }]. */
export function lessonWordList(lessons = []) {
  const seen = new Map();
  lessons.forEach((lesson) => {
    [...(lesson?.cards || []), ...(lesson?.vocabulary || [])].forEach((item) => {
      const hanzi = String(item?.hanzi || '');
      if (!hanzi || seen.has(hanzi)) return;
      seen.set(hanzi, {
        hanzi,
        pinyin: item.pinyin || '',
        french: item.french || item.translation?.fr || '',
        english: item.english || item.translation?.en || '',
      });
    });
  });
  return [...seen.values()];
}
