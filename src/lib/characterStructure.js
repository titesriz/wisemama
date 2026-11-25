// Structure data (radical, decomposition, etymology) of ~9 500 characters,
// from makemeahanzi: 2.1 MB, so it is its own chunk, loaded after the app
// has started (main.jsx) instead of before. Until it has arrived the
// lookups below find nothing; screens that show it use
// useCharacterStructure, which re-renders once it is there.
let structureData = null;
let loading = null;

export function loadCharacterStructure() {
  if (structureData) return Promise.resolve(structureData);
  if (!loading) {
    loading = import('../data/character-structure.json')
      .then((module) => {
        structureData = module.default || module;
        return structureData;
      })
      .catch((error) => {
        loading = null; // try again next time (e.g. offline at first)
        throw error;
      });
  }
  return loading;
}

export function isCharacterStructureLoaded() {
  return structureData !== null;
}

// The whole data ({ [hanzi]: structure }) once loaded, else null (the
// dictionary game needs every character, not one).
export function getCharacterStructureData() {
  return structureData;
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasItems(value) {
  return Array.isArray(value) && value.length > 0;
}

function hasObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0;
}

// A radical as shown: ⺼ (肉 in its flesh form, drawn like 月) displays as
// 月, its own glyph being deformed in the fonts; its meaning stays chair.
export function displayRadical(radical) {
  return radical === '⺼' ? '月' : radical || '';
}

export function findCharacterStructure(hanzi) {
  if (!hanzi || !structureData) return null;
  return structureData[hanzi] || null;
}

export function enrichCharacterRecord(hanzi, record = {}) {
  const structure = findCharacterStructure(hanzi);
  if (!structure) return { ...record };

  return {
    ...record,
    radical: hasText(record.radical) ? record.radical : structure.radical || '',
    decomposition: hasText(record.decomposition) ? record.decomposition : structure.decomposition || '',
    components: hasItems(record.components) ? record.components : structure.components || [],
    componentMatches: hasItems(record.componentMatches) ? record.componentMatches : structure.matches || [],
    etymology: hasObject(record.etymology) ? record.etymology : structure.etymology || null,
    metadataSource: hasText(record.metadataSource) ? record.metadataSource : 'makemeahanzi',
  };
}

export function enrichCharacterDatabase(database = {}) {
  if (!database || typeof database !== 'object') return {};
  return Object.fromEntries(
    Object.entries(database).map(([hanzi, record]) => [hanzi, enrichCharacterRecord(hanzi, record || {})]),
  );
}
