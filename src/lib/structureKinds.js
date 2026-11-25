/**
 * Character structure (module 14): how a character is built, in the five
 * kinds a child learns (côte à côte, haut-bas, englobant, mixte, seul),
 * from the makemeahanzi decomposition (⿰女子). Pure functions only
 * (randomness from Math.random), tested with `node --test`. The screens
 * are StructuresPage.jsx (fiche) and StructureQuizSession.jsx (évaluation).
 *
 * structureOf(hanzi) -> { decomposition, components, matches } | null
 */
import { parseDecompositionTree } from './characterDecomposition.js';

export const STRUCTURE_KINDS = [
  {
    id: 'side',
    label: 'Côte à côte',
    text: 'Les parties sont l’une à côté de l’autre, de gauche à droite.',
  },
  {
    id: 'stack',
    label: 'Haut-bas',
    text: 'Les parties sont l’une au-dessus de l’autre, de haut en bas.',
  },
  {
    id: 'enclose',
    label: 'Englobant',
    text: 'Une partie en entoure une autre, en entier ou en partie.',
  },
  {
    id: 'mixed',
    label: 'Mixte',
    text: 'Une des parties se coupe encore, dans l’autre sens.',
  },
  {
    id: 'single',
    label: 'Seul',
    text: 'Le caractère ne se coupe pas en parties.',
  },
];

const SIDE = ['⿰', '⿲'];
const STACK = ['⿱', '⿳'];
// Enclosures, with how they are open (shown as examples, not as answers).
export const ENCLOSURE_VARIANTS = {
  '⿴': 'fermé de tous les côtés',
  '⿵': 'ouvert en bas',
  '⿶': 'ouvert en haut',
  '⿷': 'ouvert à droite',
  '⿸': 'ouvert en bas à droite',
  '⿹': 'ouvert en bas à gauche',
  '⿺': 'ouvert en haut à droite',
};

function directionOf(operator) {
  if (SIDE.includes(operator)) return 'side';
  if (STACK.includes(operator)) return 'stack';
  if (ENCLOSURE_VARIANTS[operator]) return 'enclose';
  return '';
}

function flatten(node, output = []) {
  if (!node) return output;
  if (node.type === 'char') output.push(node.value);
  else (node.children || []).forEach((child) => flatten(child, output));
  return output;
}

function strokesOf(node, structureOf) {
  return flatten(node).reduce((sum, piece) => sum + (structureOf(piece)?.strokes || 2), 0);
}

// The data splits even the simplest shapes (口 = 冂 + 一, 三 = 一 + 二,
// 月 = 冂 + 二). A split counts for a child only when no piece is unknown
// and every piece has at least minStrokes strokes (side by side, a 1-stroke
// piece next to a larger one is fine: 礼 = 礻 + 乚); an enclosure also needs
// an outer part of 3 strokes or more (冂 does not make 月 or 见 enclosed),
// except the open frames 匚 / 凵 (医, 凶).
export function isClearSplit(node, structureOf, minStrokes = 2) {
  if (node?.type !== 'compound' || !directionOf(node.operator)) return false;
  const children = node.children || [];
  if (children.length < 2 || flatten(node).includes('？')) return false;
  const strokes = children.map((child) => strokesOf(child, structureOf));
  const sideWithThin = directionOf(node.operator) === 'side' && strokes.some((count) => count >= 3);
  if (!strokes.every((count) => count >= minStrokes || (sideWithThin && count >= 1))) return false;
  if (directionOf(node.operator) === 'enclose' && !['⿶', '⿷'].includes(node.operator)) {
    return strokesOf(children[0], structureOf) >= 3;
  }
  return true;
}

// The split of one part: from the tree itself (⿱⿰木目心), else from the
// part's own decomposition when it is a character of the data. Pieces of
// a part must have 3 strokes or more (尔 = ⺈ + 小 is not shown as split).
function partSplit(node, structureOf) {
  const own = node?.type === 'compound' ? node : parseDecompositionTree(structureOf(node?.value)?.decomposition || '');
  return isClearSplit(own, structureOf, 3) ? own : null;
}

/**
 * { kind, operator, parts: [label], subParts: [[label] | null], variant,
 * uncertain } for a character, or null when the data does not know it.
 * uncertain: the data has unknown pieces (那 = ？？ + 阝), so the screens
 * leave the character out. A part that
 * splits again in the same direction (谢 = 讠 + 身寸) keeps the kind
 * (three parts side by side); in the other direction it is 'mixed'
 * (想 = 相 + 心, 相 = 木 + 目). Enclosures and overlaps (⿻) are not
 * looked into.
 */
export function classifyStructure(hanzi, structureOf) {
  const structure = structureOf(hanzi);
  if (!structure) return null;
  const tree = parseDecompositionTree(structure.decomposition || '');
  if (!isClearSplit(tree, structureOf)) {
    return {
      kind: 'single',
      operator: tree?.operator || '',
      parts: [hanzi],
      subParts: [null],
      variant: '',
      uncertain: tree?.type === 'compound' && flatten(tree).includes('？'),
    };
  }
  const direction = directionOf(tree.operator);
  const children = tree.children || [];
  const labelOf = (node) => (node.type === 'char' ? node.value : flatten(node).join(''));
  const parts = children.map(labelOf);
  let mixed = false;
  const subParts = children.map((child) => {
    if (direction === 'enclose') return null;
    const split = partSplit(child, structureOf);
    const childDirection = split ? directionOf(split.operator) : '';
    if (!childDirection || childDirection === 'enclose') return null;
    if (childDirection !== direction) mixed = true;
    return (split.children || []).map(labelOf);
  });
  return {
    kind: mixed ? 'mixed' : direction,
    operator: tree.operator,
    parts,
    subParts,
    variant: direction === 'enclose' ? ENCLOSURE_VARIANTS[tree.operator] : '',
    uncertain: false,
  };
}

/**
 * Which top-level part each stroke belongs to (from the data's matches),
 * -1 when unknown: to colour the parts of the character.
 */
export function strokeParts(structure) {
  return (structure?.matches || []).map((match) => (Array.isArray(match) && Number.isInteger(match[0]) ? match[0] : -1));
}

/**
 * The single characters of the lessons, once each, in lesson order:
 * [{ hanzi, pinyin, french }].
 */
export function lessonCharacters(lessons = []) {
  const seen = new Map();
  lessons.forEach((lesson) => {
    (lesson?.cards || []).forEach((card) => {
      const hanzi = String(card?.hanzi || '');
      if (Array.from(hanzi).length !== 1 || seen.has(hanzi)) return;
      seen.set(hanzi, { hanzi, pinyin: card.pinyin || '', french: card.french || card.translation?.fr || '' });
    });
  });
  return [...seen.values()];
}

/** { [kind]: [{ hanzi, pinyin, french, structure: classifyStructure() }] } */
export function groupByKind(characters = [], structureOf) {
  const groups = Object.fromEntries(STRUCTURE_KINDS.map((kind) => [kind.id, []]));
  characters.forEach((character) => {
    const structure = classifyStructure(character.hanzi, structureOf);
    if (structure && !structure.uncertain) groups[structure.kind].push({ ...character, structure });
  });
  return groups;
}

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/**
 * "Quelle structure ?" for the single characters of a lesson: up to count
 * questions [{ hanzi, kind, structure }], the kinds as mixed as the lesson
 * allows (one character per kind in turn, then again).
 */
export function buildStructureQuiz({ cards = [], structureOf, count = 10 }) {
  const groups = groupByKind(lessonCharacters([{ cards }]), structureOf);
  const queues = STRUCTURE_KINDS.map((kind) => shuffle(groups[kind.id]));
  const picked = [];
  while (picked.length < count && queues.some((queue) => queue.length)) {
    queues.forEach((queue) => {
      if (queue.length && picked.length < count) picked.push(queue.shift());
    });
  }
  return shuffle(picked).map((item) => ({ hanzi: item.hanzi, kind: item.structure.kind, structure: item.structure }));
}
