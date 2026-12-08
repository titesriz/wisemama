// A radical can mean different things depending on where it sits in the
// character: 阝 on the left comes from 阜 (colline: 院, 阳), on the right
// from 邑 (ville: 都, 部). radical-meanings.json may give such a radical a
// meaning per side, `bySide: { left, right }`, next to its general
// meaning `french`; the character's decomposition says which side applies.

export const RADICAL_SIDES = { left: 'à gauche', right: 'à droite' };

/**
 * 'left' or 'right' when the radical is the left or right part of a
 * left-right character (⿰阝完, ⿰者阝, ⿰⿹？？阝), '' otherwise.
 */
export function radicalSide(radical, decomposition = '') {
  const parts = Array.from(String(decomposition || ''));
  if (!radical || parts[0] !== '⿰') return '';
  if (parts[1] === radical) return 'left';
  if (parts[parts.length - 1] === radical) return 'right';
  return '';
}

/**
 * The meaning of `radical` inside a character whose structure is
 * `structure` ({ decomposition }): the meaning for its side when the
 * radical has one, its general meaning otherwise.
 */
export function radicalMeaningIn(entry, radical, structure) {
  const side = radicalSide(radical, structure?.decomposition);
  const sided = side ? String(entry?.bySide?.[side] || '').trim() : '';
  return sided || String(entry?.french || '');
}
