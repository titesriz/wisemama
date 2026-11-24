/**
 * Radical families (module 13): the characters of the lessons grouped by
 * their radical, to see the radical as a clue to the meaning (女: 妈 姐 妹
 * 她...). Pure functions only, tested with `node --test`. The page is
 * RadicalFamiliesPage.jsx.
 */

/**
 * families: [{ radical, characters: [{ hanzi, pinyin, french, lessons }] }],
 * the largest families first (then by radical), characters in lesson order,
 * once each. radicalOf(hanzi) -> radical or ''.
 */
export function buildRadicalFamilies(lessons = [], radicalOf = () => '') {
  const families = new Map();
  lessons.forEach((lesson) => {
    (lesson?.cards || []).forEach((card) => {
      const hanzi = String(card?.hanzi || '');
      if (Array.from(hanzi).length !== 1) return;
      const radical = radicalOf(hanzi);
      if (!radical) return;
      if (!families.has(radical)) families.set(radical, new Map());
      const members = families.get(radical);
      const existing = members.get(hanzi);
      if (existing) {
        if (!existing.lessons.includes(lesson.title)) existing.lessons.push(lesson.title);
        return;
      }
      members.set(hanzi, {
        hanzi,
        pinyin: card.pinyin || '',
        french: card.french || card.translation?.fr || '',
        lessons: [lesson.title || ''],
      });
    });
  });
  return [...families.entries()]
    .map(([radical, members]) => ({ radical, characters: [...members.values()] }))
    .sort((a, b) => b.characters.length - a.characters.length || a.radical.localeCompare(b.radical));
}
