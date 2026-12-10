/**
 * « Caractère acquis » (Anna, 2026-12-08 to 2026-12-10): for each character
 * or word, whether the child has acquired it, recomputed from the results
 * journal (quizLog.js) - nothing stored apart.
 *
 * Three facets (pinyin dropped as a facet):
 *   lire           3 successes in 3 different exercises, among them the
 *                  Évaluation, the fiche (« Je le savais ») and the reading
 *                  of the lesson text (« Je sais lire sans pinyin »)
 *   signification  3 successes in 3 different exercises, among them the
 *                  Évaluation and the fiche
 *   ecrire         3 successes without a model and without a hint
 *                  (writing « Difficile » or « Dictée »), any exercise
 * Each facet is 'nouveau' (never tried), 'a-revoir' (tried, not acquired
 * yet) or 'acquis'. Once acquired, it stays acquired: failures after that
 * don't count against it.
 *
 * What an item needs: a word, lire + signification (words are not
 * written); a character, the three, unless it is « à reconnaître » in its
 * pack (lire + signification, writing not required); a Bonus entry (🗣️ in
 * Notion), nothing (shown, not required).
 *
 * Pure functions, tested with `node --test`.
 */

import { QUESTION_TYPE_COMPETENCIES } from './quizLog.js';

export const FACETS = ['lire', 'signification', 'ecrire'];
export const PROOFS_NEEDED = 3;
const REQUIRED_EXERCISES = {
  lire: ['evaluation', 'fiche', 'lecture'],
  signification: ['evaluation', 'fiche'],
};
// Writing without a model and without a hint (both run hanzi-writer with no
// hint after mistakes, App.jsx WRITING_MODE_DIFFICULTY).
const WRITING_WITHOUT_MODEL = new Set(['writing-difficile', 'writing-dictee', 'dictee-writing']);

const HAN = /[㐀-鿿豈-﫿]/u;

// The exercise an event comes from, for « 3 exercices différents ».
function exerciseOf(event, evaluationSessionIds) {
  const type = String(event?.questionType || '');
  if (type === 'flashcard-mark') return 'fiche';
  if (type === 'text-reading') return 'lecture';
  if (evaluationSessionIds.has(event?.sessionId)) return 'evaluation';
  if (type.startsWith('writing-') || type === 'dictee-writing') return 'ecriture';
  if (type.startsWith('match-')) return 'associer';
  if (type.startsWith('cloze-')) return 'phrases-a-trous';
  if (type === 'sentence-tiles' || type.startsWith('qa-')) return 'phrases';
  return 'quiz';
}

function facetsOf(event) {
  const type = event?.questionType;
  if (type === 'flashcard-mark') return ['lire', 'signification'];
  if (type === 'text-reading') return ['lire'];
  if (WRITING_WITHOUT_MODEL.has(type)) return ['ecrire'];
  const competencies = QUESTION_TYPE_COMPETENCIES[type] || [];
  const facets = [];
  if (competencies.includes('caractere') || competencies.includes('ecoute')) facets.push('lire');
  if (competencies.includes('signification')) facets.push('signification');
  return facets;
}

/**
 * The journal's events as proofs: [{ hanzi, facet, exercise, correct }].
 * options.idToHanzi: { cardOrWordId: hanzi } for events that only carry an
 * id; options.evaluationSessionIds: the sessions that were an Évaluation
 * (seriesLog.js). A 'text-reading' event proves every hanzi of its
 * hanziList.
 */
export function proofsFromEvents(events = [], options = {}) {
  const idToHanzi = options.idToHanzi || {};
  const evaluationSessionIds = new Set(options.evaluationSessionIds || []);
  const proofs = [];
  for (const event of events) {
    const facets = facetsOf(event);
    if (!facets.length) continue;
    const exercise = exerciseOf(event, evaluationSessionIds);
    const fromId = idToHanzi[event?.charId] || (HAN.test(String(event?.charId || '')) ? event.charId : '');
    const hanziList = Array.isArray(event?.hanziList) ? event.hanziList : [event?.hanzi || fromId];
    for (const hanzi of hanziList.filter(Boolean)) {
      for (const facet of facets) proofs.push({ hanzi, facet, exercise, correct: Boolean(event.correct) });
    }
  }
  return proofs;
}

// 'nouveau' | 'a-revoir' | 'acquis' for one facet of one hanzi.
export function facetStatus(proofs, hanzi, facet) {
  const mine = proofs.filter((proof) => proof.hanzi === hanzi && proof.facet === facet);
  if (!mine.length) return 'nouveau';
  const successes = mine.filter((proof) => proof.correct);
  if (facet === 'ecrire') return successes.length >= PROOFS_NEEDED ? 'acquis' : 'a-revoir';
  const exercises = new Set(successes.map((proof) => proof.exercise));
  const required = REQUIRED_EXERCISES[facet] || [];
  const acquired = exercises.size >= PROOFS_NEEDED && required.every((exercise) => exercises.has(exercise));
  return acquired ? 'acquis' : 'a-revoir';
}

// The facets an entry needs: { word, bonus, oral } describe it.
export function requiredFacets({ word = false, recognizeOnly = false, oral = false } = {}) {
  if (oral) return [];
  if (word || recognizeOnly) return ['lire', 'signification'];
  return FACETS;
}

/**
 * The status of an entry: { status, facets }, status being 'oral',
 * 'nouveau' (nothing tried), 'acquis' (every required facet acquired) or
 * 'a-revoir'.
 */
export function entryStatus(proofs, hanzi, kind = {}) {
  const required = requiredFacets(kind);
  if (!required.length) return { status: 'oral', facets: {} };
  const facets = Object.fromEntries(required.map((facet) => [facet, facetStatus(proofs, hanzi, facet)]));
  const values = Object.values(facets);
  let status = 'a-revoir';
  if (values.every((value) => value === 'acquis')) status = 'acquis';
  else if (values.every((value) => value === 'nouveau')) status = 'nouveau';
  return { status, facets };
}
