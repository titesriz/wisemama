/**
 * Quality checks on a lesson being edited. Pure: takes the draft, returns
 * what to fix, each issue pointing at the place to fix it.
 *
 * An issue is { level, code, message, target }:
 *   level  'error' blocks saving, 'warning' does not;
 *   target { field: 'title' | 'order' | 'text' | 'vocabulary' }
 *          or { field: 'pinyin' | 'french', cardIndex }.
 *
 * sourceText is the level 1 text (required); extraTexts the texts of levels
 * 2 and 3 (optional). The cards cover the characters of every level.
 */

const CJK_CHAR_RE = /[㐀-鿿豈-﫿]/u;

function hanziOf(text) {
  return Array.from(String(text || '')).filter((char) => CJK_CHAR_RE.test(char));
}

function frenchOf(entry) {
  return String(entry?.french || entry?.translation?.fr || '').trim();
}

export function checkLesson({
  title = '',
  order = '',
  sourceText = '',
  extraTexts = [],
  cards = [],
  vocabulary = [],
  lessonId = '',
  packId = '',
  otherLessons = [],
} = {}) {
  const issues = [];
  const add = (level, code, message, target) => issues.push({ level, code, message, target });

  const cleanTitle = String(title).trim();
  const allText = [sourceText, ...extraTexts].map((text) => String(text || '')).join('\n');
  const others = otherLessons.filter((lesson) => lesson && lesson.id !== lessonId);

  // --- Missing fields ---
  if (!cleanTitle) add('error', 'missing-title', 'La leçon n’a pas de titre.', { field: 'title' });
  if (!String(sourceText).trim()) {
    add('error', 'missing-text', 'La leçon n’a pas de texte.', { field: 'text' });
  } else if (!cards.length) {
    add('error', 'missing-cards', 'Aucune fiche : génère les fiches depuis le texte.', { field: 'text' });
  }

  if (String(extraTexts[1] || '').trim() && !String(extraTexts[0] || '').trim()) {
    add('warning', 'level-gap', 'Le niveau 3 a un texte mais pas le niveau 2.', { field: 'text' });
  }

  cards.forEach((card, cardIndex) => {
    if (!card?.hanzi) return;
    if (!String(card.pinyin || '').trim()) {
      add('warning', 'card-missing-pinyin', `Fiche ${card.hanzi} : pinyin manquant.`, { field: 'pinyin', cardIndex });
    }
    if (!frenchOf(card)) {
      add('warning', 'card-missing-french', `Fiche ${card.hanzi} : traduction française manquante.`, {
        field: 'french',
        cardIndex,
      });
    }
  });

  vocabulary.forEach((word) => {
    if (!word?.hanzi) return;
    const missing = [];
    if (!String(word.pinyin || '').trim()) missing.push('pinyin');
    if (!frenchOf(word)) missing.push('traduction française');
    if (missing.length) {
      add('warning', 'word-incomplete', `Mot ${word.hanzi} : ${missing.join(' et ')} manquant${missing.length > 1 ? 's' : ''}.`, {
        field: 'vocabulary',
      });
    }
  });

  // --- Characters that are not taught ---
  const cardIndexByHanzi = new Map();
  cards.forEach((card, cardIndex) => {
    if (card?.hanzi && !cardIndexByHanzi.has(card.hanzi)) cardIndexByHanzi.set(card.hanzi, cardIndex);
  });

  if (cards.length) {
    const untaught = [...new Set(hanziOf(allText))].filter((char) => !cardIndexByHanzi.has(char));
    if (untaught.length) {
      add(
        'warning',
        'text-char-without-card',
        `${untaught.length > 1 ? 'Caractères du texte' : 'Caractère du texte'} sans fiche : ${untaught.join(' ')}. Régénère les fiches.`,
        { field: 'text' },
      );
    }
  }

  vocabulary.forEach((word) => {
    if (!word?.hanzi || word.supplementary) return;
    const unknown = [...new Set(hanziOf(word.hanzi))].filter((char) => !cardIndexByHanzi.has(char));
    if (unknown.length) {
      add(
        'warning',
        'word-char-not-taught',
        `Mot ${word.hanzi} : ${unknown.join(' ')} n’est pas enseigné dans cette leçon.`,
        { field: 'vocabulary' },
      );
    }
  });

  const expected = new Set([...hanziOf(allText), ...vocabulary.flatMap((word) => hanziOf(word?.hanzi))]);
  cardIndexByHanzi.forEach((cardIndex, hanzi) => {
    if (hanziOf(hanzi).some((char) => !expected.has(char))) {
      add('warning', 'card-not-in-text', `Fiche ${hanzi} : absente du texte et du vocabulaire.`, {
        field: 'pinyin',
        cardIndex,
      });
    }
  });

  // --- Duplicates ---
  const seen = new Set();
  cards.forEach((card, cardIndex) => {
    if (!card?.hanzi) return;
    if (seen.has(card.hanzi)) {
      add('warning', 'duplicate-card', `Fiche ${card.hanzi} en double.`, { field: 'pinyin', cardIndex });
    }
    seen.add(card.hanzi);
  });

  if (cleanTitle) {
    const sameTitle = others.find((lesson) => String(lesson.title || '').trim().toLowerCase() === cleanTitle.toLowerCase());
    if (sameTitle) add('warning', 'duplicate-title', 'Une autre leçon porte déjà ce titre.', { field: 'title' });
  }

  const orderNumber = Number(order);
  if (String(order).trim() && Number.isFinite(orderNumber)) {
    const sameOrder = others.find(
      (lesson) => (lesson.packId || '') === (packId || '') && Number(lesson.order) === orderNumber,
    );
    if (sameOrder) {
      add('warning', 'duplicate-order', `Le numéro ${orderNumber} est déjà pris par « ${sameOrder.title} ».`, {
        field: 'order',
      });
    }
  }

  return issues;
}

export function hasBlockingIssue(issues) {
  return issues.some((issue) => issue.level === 'error');
}
