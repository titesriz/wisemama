/**
 * The French dictionary (Fiche -> Dictionnaire -> Chercher dans le
 * dictionnaire): CFDICT entries (scripts/build-dictionary.mjs, CC BY-SA
 * 3.0, chine.in), 3.6 MB, so their own chunk, loaded when the page opens.
 * The search below is pure (tested with `node --test`); the page is
 * DictionaryLookupPage.jsx.
 *
 * Entry: { simplified, traditional, pinyin (numbered, as in CFDICT),
 * senses: [string], rank, and the forms the search compares }.
 */
import { formatPinyinDisplay } from './pinyinDisplay.js';

let entries = null;
let loading = null;

const HAN = /\p{Script=Han}/u;
const TONE_MARK = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;

// French words compared without accents or case: "école" = "ecole".
export function plain(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Pinyin without tones or spaces: "nǚ ér" / "nu:3 er2" -> "nuer".
function toneless(pinyin) {
  return plain(formatPinyinDisplay(String(pinyin || '').replace(/u:/gi, 'ü'))).replace(/[^a-z]/g, '');
}

// Pinyin with its tone marks, no spaces: "nu:3 er2" -> "nǚér".
function marked(pinyin) {
  return formatPinyinDisplay(String(pinyin || '').replace(/u:/gi, 'ü').toLowerCase()).replace(/[\s'·]/g, '');
}

const PROPER = /\((société|marque|nom de famille|prénom)/i;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Entries from the file's rows, with what the search compares computed
 * once (pinyin without tones / with marks, senses without accents nor
 * brackets) and a commonness rank: how many words of the dictionary use
 * the character (好, 学 are in hundreds, 嚆 in one); a word takes its
 * rarest character.
 */
export function toEntries(rows = []) {
  const uses = new Map();
  rows.forEach(([simplified]) => {
    const chars = Array.from(simplified || '');
    if (chars.length > 1) new Set(chars).forEach((char) => uses.set(char, (uses.get(char) || 0) + 1));
  });
  return rows.map(([simplified, traditional, pinyin, senses]) => {
    const list = String(senses || '').split('/').filter(Boolean);
    return {
      simplified,
      traditional: traditional || simplified,
      pinyin,
      senses: list,
      rank: Math.min(...Array.from(simplified).map((char) => uses.get(char) || 0)),
      // Only a name (郝 "(nom de famille)", 好时 "Hershey's (société)").
      proper: list.length > 0 && list.every((sense) => PROPER.test(sense)),
      toneless: toneless(pinyin),
      marked: marked(pinyin),
      // "(fig.) aimer" -> "aimer"
      plainSenses: list.map((sense) => plain(sense.replace(/\([^)]*\)/g, ' '))),
    };
  });
}

export function loadDictionary() {
  if (entries) return Promise.resolve(entries);
  if (!loading) {
    loading = import('../data/dictionary-fr.json')
      .then((module) => {
        entries = toEntries(module.default || module);
        return entries;
      })
      .catch((error) => {
        loading = null; // try again next time (e.g. offline at first)
        throw error;
      });
  }
  return loading;
}

function frenchScore(entry, query, wordPattern) {
  let best = 0;
  entry.plainSenses.forEach((text, index) => {
    const first = index === 0 ? 5 : 0;
    if (text === query) best = Math.max(best, 40 + first);
    else if (best < 20 + first && text.includes(query) && wordPattern.test(text)) best = 20 + first;
  });
  return best;
}

/**
 * Entries for what the child typed, best first (up to limit):
 * - Chinese: the word itself, then the words starting with it, then the
 *   words containing it (simplified or traditional);
 * - Latin letters: pinyin (hao, hǎo, hao3, nihao, ni hao: with tones only
 *   the same tones) and French words (école finds 学校).
 * Words of the lessons (known: Set of hanzi) come first among equals, then
 * the commoner ones (rank), then the shorter ones; names (companies,
 * family names) come after the rest.
 */
export function searchDictionary(list, rawQuery, { known = new Set(), hidden = new Set(), limit = 40 } = {}) {
  const query = String(rawQuery || '').trim();
  if (!query || !list?.length) return [];
  const scored = [];
  if (HAN.test(query)) {
    list.forEach((entry) => {
      if (hidden.has(entry.simplified)) return;
      const forms = [entry.simplified, entry.traditional];
      let score = 0;
      if (forms.includes(query)) score = 100;
      else if (forms.some((form) => form.startsWith(query))) score = 50;
      else if (forms.some((form) => form.includes(query))) score = 20;
      if (score) scored.push([entry, score]);
    });
  } else {
    const withTones = /[1-5]/.test(query) || TONE_MARK.test(query);
    const pinyinQuery = withTones ? marked(query) : toneless(query);
    const frenchQuery = plain(query);
    const wordPattern = new RegExp(`(^|[^a-z])${escapeRegExp(frenchQuery)}([^a-z]|$)`);
    // é, è are also French letters: école is looked up as French too.
    const french = !/[1-5]/.test(query) && frenchQuery.length >= 2;
    list.forEach((entry) => {
      if (hidden.has(entry.simplified)) return;
      const pinyin = withTones ? entry.marked : entry.toneless;
      let score = 0;
      if (pinyin === pinyinQuery) score = 90;
      else if (pinyinQuery.length >= 2 && pinyin.startsWith(pinyinQuery)) score = 30;
      if (french) score = Math.max(score, frenchScore(entry, frenchQuery, wordPattern));
      if (score) scored.push([entry, score]);
    });
  }
  return scored
    .map(([entry, score]) => [entry, score + (known.has(entry.simplified) ? 8 : 0) - (entry.proper ? 15 : 0)])
    .sort((a, b) => b[1] - a[1] || b[0].rank - a[0].rank || a[0].simplified.length - b[0].simplified.length)
    .slice(0, limit)
    .map(([entry]) => entry);
}

/** The entries of one word (好 has hǎo and hào), in the data's order. */
export function entriesOf(list, hanzi, hidden = new Set()) {
  if (hidden.has(hanzi)) return [];
  return (list || []).filter((entry) => entry.simplified === hanzi || entry.traditional === hanzi);
}

/**
 * Words of 2 characters or more that contain a character, once each (the
 * first entry of each, names left out), the lesson words first, then the commoner and
 * shorter ones.
 */
export function wordsWith(list, char, { known = new Set(), hidden = new Set(), limit = 24 } = {}) {
  const seen = new Set();
  const found = [];
  (list || []).forEach((entry) => {
    const word = entry.simplified;
    if (Array.from(word).length < 2 || seen.has(word) || hidden.has(word) || entry.proper || !word.includes(char)) return;
    seen.add(word);
    found.push(entry);
  });
  return found
    .sort((a, b) => Number(known.has(b.simplified)) - Number(known.has(a.simplified))
      || b.rank - a.rank
      || Array.from(a.simplified).length - Array.from(b.simplified).length)
    .slice(0, limit);
}
