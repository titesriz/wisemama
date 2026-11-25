import StrokeFigure from './StrokeFigure.jsx';
import { strokeParts } from '../lib/structureKinds.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';

/**
 * A character with each of its parts in its own colour (from the strokes'
 * matches), and how it splits written below: 好 = 女 + 子, 想 = 相 + 心
 * (相 = 木 + 目). `structure` is classifyStructure()'s result.
 */
export function describeParts(hanzi, structure) {
  if (!structure || structure.kind === 'single') return `${hanzi} ne se coupe pas`;
  const main = `${hanzi} = ${structure.parts.join(' + ')}`;
  const nested = structure.parts
    .map((part, index) => (structure.subParts[index] ? `${part} = ${structure.subParts[index].join(' + ')}` : ''))
    .filter(Boolean);
  return nested.length ? `${main} (${nested.join(', ')})` : main;
}

// " · pinyin · sens" for the line under a character, the missing pieces left out.
export function cardLine(card) {
  if (!card) return '';
  return [formatPinyinDisplay(card.pinyin || ''), card.french || card.translation?.fr || '']
    .filter(Boolean)
    .map((piece) => ` · ${piece}`)
    .join('');
}

export default function StructurePartsFigure({ hanzi, data, structure, size = 96 }) {
  const parts = structure?.kind === 'single' ? [] : strokeParts(findCharacterStructure(hanzi));
  return (
    <StrokeFigure
      data={data}
      size={size}
      label={describeParts(hanzi, structure)}
      styleOf={(index) => (parts[index] >= 0 && parts[index] <= 2 ? `part${parts[index]}` : 'on')}
    />
  );
}
