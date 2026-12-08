/**
 * The radical as a clue to the meaning (module 25): for a character of the
 * lesson, find its radical, then the meaning of that radical, then read how
 * the character is built. Pure functions only (randomness from
 * Math.random), tested with `node --test`. The screen is RadicalClueSession.jsx.
 *
 * structureOf(hanzi) -> { radical, components, etymology: { type, semantic, phonetic } } | null
 * meaningOf(radical, structure?) -> French meaning or '' (in that character when structure is given)
 */

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

// 4 distinct options: the answer, the preferred ones, then the others.
function pickOptions(answer, preferred, others, count = 4) {
  const options = [answer];
  [...shuffle(preferred), ...shuffle(others)].forEach((option) => {
    if (option && options.length < count && !options.includes(option)) options.push(option);
  });
  return options.length === count ? shuffle(options) : null;
}

/**
 * Questions for the single characters of the lesson (up to count), each
 * { hanzi, radical, meaning, findOptions (null when the character is its own
 * radical), meaningOptions, type, phonetic }. A character without a radical
 * or without a radical meaning is left out.
 */
export function buildRadicalClueSession({ cards = [], structureOf, meaningOf, allMeanings = {}, count = 10 }) {
  const chars = [...new Set(cards.map((card) => String(card?.hanzi || '')).filter((hanzi) => Array.from(hanzi).length === 1))];
  const lessonRadicals = [...new Set(chars.map((hanzi) => structureOf(hanzi)?.radical).filter(Boolean))];
  const allRadicals = Object.keys(allMeanings);
  const questions = [];
  shuffle(chars).forEach((hanzi) => {
    if (questions.length >= count) return;
    const structure = structureOf(hanzi);
    const radical = structure?.radical;
    const meaning = radical ? meaningOf(radical, structure) : '';
    if (!radical || !meaning) return;
    const parts = (structure.components || []).filter((part) => part !== radical);
    const findOptions = hanzi === radical
      ? null
      : pickOptions(radical, parts, lessonRadicals.concat(allRadicals).filter((other) => other !== radical));
    const lessonMeanings = lessonRadicals.filter((other) => other !== radical).map((other) => meaningOf(other));
    const meaningOptions = pickOptions(
      meaning,
      lessonMeanings,
      allRadicals.filter((other) => other !== radical).map((other) => meaningOf(other)),
    );
    if ((hanzi !== radical && !findOptions) || !meaningOptions) return;
    const etymology = structure.etymology || {};
    // The sound part is only named when it can be seen in the character
    // (爷's 耶 comes from the traditional form 爺).
    const phonetic = etymology.type === 'pictophonetic' && etymology.phonetic !== radical && parts.includes(etymology.phonetic)
      ? etymology.phonetic
      : '';
    questions.push({
      hanzi,
      radical,
      meaning,
      findOptions,
      meaningOptions,
      type: hanzi === radical ? 'self' : etymology.type || '',
      phonetic,
      parts: structure.components || [],
    });
  });
  return questions;
}

/**
 * The explanation shown after the two steps, from the etymology data only.
 *   charMeaning: French meaning of the character; pinyinOf(hanzi) for the
 *   sound part.
 */
export function explainRadical(question, { charMeaning = '', pinyinOf = () => '' } = {}) {
  const { hanzi, radical, meaning, type, phonetic, parts } = question;
  const target = charMeaning ? `${hanzi} (${charMeaning})` : hanzi;
  if (type === 'self') return `${hanzi} est lui-même un radical : « ${meaning} ».`;
  if (type === 'pictophonetic' && phonetic) {
    const sound = pinyinOf(phonetic);
    return `${radical} (${meaning}) donne le sens, ${phonetic}${sound ? ` (${sound})` : ''} donne le son → ${target}.`;
  }
  if (type === 'ideographic' && parts.length > 1) {
    return `${parts.join(' + ')} : les parties s’unissent pour former l’idée → ${target}. Le radical est ${radical} (${meaning}).`;
  }
  if (type === 'pictographic') return `${hanzi} vient d’un dessin. Son radical est ${radical} (${meaning}).`;
  return `Le radical de ${target} est ${radical} (${meaning}).`;
}
