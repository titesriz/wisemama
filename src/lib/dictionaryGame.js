/**
 * The dictionary game (module 26): look a character up like in a paper
 * dictionary's radical index - its radical, the radical's strokes, the
 * radical in the table of radicals, the remaining strokes, then the
 * character on the radical's page. Pure functions only (randomness from
 * Math.random), tested with `node --test`. The screen is DictionarySession.jsx.
 *
 * structure: { [hanzi]: { radical, components, strokes } } (character-structure.json)
 */

function shuffle(list) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const byCodePoint = (a, b) => a.codePointAt(0) - b.codePointAt(0);

/**
 * The table of radicals: [{ strokes, radicals: [...] }] in increasing
 * strokes, every radical used by at least one character and whose own
 * stroke count is known.
 */
// Built once per structure object (9 500 entries), not once per search.
const tableCache = new WeakMap();

export function radicalTable(structure) {
  if (tableCache.has(structure)) return tableCache.get(structure);
  const groups = new Map();
  const seen = new Set();
  Object.values(structure).forEach((entry) => {
    const radical = entry?.radical;
    if (!radical || seen.has(radical)) return;
    seen.add(radical);
    const strokes = structure[radical]?.strokes;
    if (!strokes) return;
    if (!groups.has(strokes)) groups.set(strokes, []);
    groups.get(strokes).push(radical);
  });
  const table = [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([strokes, radicals]) => ({ strokes, radicals: radicals.sort(byCodePoint) }));
  tableCache.set(structure, table);
  return table;
}

// Whether a character can be looked up (its strokes and its radical's known).
export function canLookUp(structure, hanzi) {
  const entry = structure?.[hanzi];
  return Boolean(entry?.radical && entry.strokes && structure[entry.radical]?.strokes);
}

// The characters of a radical's page with that many strokes besides the radical.
export function dictionaryPage(structure, radical, remaining) {
  const radicalStrokes = structure[radical]?.strokes;
  if (!radicalStrokes) return [];
  return Object.entries(structure)
    .filter(([, entry]) => entry?.radical === radical && entry.strokes - radicalStrokes === remaining)
    .map(([hanzi]) => hanzi)
    .sort(byCodePoint);
}

// 4 numbers around the right one, never below min, in increasing order.
export function numberOptions(value, min = 1) {
  const near = shuffle([value - 1, value + 1, value - 2, value + 2, value + 3].filter((n) => n >= min));
  return [value, ...near.slice(0, 3)].sort((a, b) => a - b);
}

/**
 * The steps to look hanzi up, or null when the data is missing:
 * { hanzi, radical, totalStrokes, radicalStrokes, remaining,
 *   findOptions, radicalStrokeOptions, tableRow, remainingOptions, page }
 * page is capped at maxPage characters, always keeping hanzi.
 */
export function buildDictionarySearch(hanzi, structure, { maxPage = 40 } = {}) {
  const entry = structure[hanzi];
  const radical = entry?.radical;
  const totalStrokes = entry?.strokes;
  const radicalStrokes = radical ? structure[radical]?.strokes : 0;
  if (!radical || !totalStrokes || !radicalStrokes) return null;
  const remaining = totalStrokes - radicalStrokes;
  if (remaining < 0) return null;

  const table = radicalTable(structure);
  const tableRow = table.find((row) => row.strokes === radicalStrokes)?.radicals || [radical];
  const parts = (entry.components || []).filter((part) => part !== radical);
  const others = shuffle(tableRow.filter((other) => other !== radical));
  const findOptions = [radical];
  [...shuffle(parts), ...others, ...shuffle(table.flatMap((row) => row.radicals))].forEach((option) => {
    if (findOptions.length < 4 && !findOptions.includes(option)) findOptions.push(option);
  });

  let page = dictionaryPage(structure, radical, remaining);
  if (page.length > maxPage) {
    const others = page.filter((char) => char !== hanzi);
    page = [...shuffle(others).slice(0, maxPage - 1), hanzi].sort(byCodePoint);
  }

  return {
    hanzi,
    radical,
    totalStrokes,
    radicalStrokes,
    remaining,
    findOptions: shuffle(findOptions),
    radicalStrokeOptions: numberOptions(radicalStrokes, 1),
    tableRow,
    remainingOptions: numberOptions(remaining, 0),
    page,
  };
}
