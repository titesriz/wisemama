// What a French or English meaning should sound like when read aloud.
// Meanings list senses with « ; » (« I; me »), which voices read badly,
// and some English voices read a lone « I » as « capital I »: the
// pronoun is written in lower case for them (same sound, /aɪ/).

export function speechTextFor(text, lang = 'fr') {
  let value = String(text || '').trim();
  if (!value) return '';
  value = value.replace(/\s*;\s*/g, ', ');
  if (lang === 'en') value = value.replace(/\bI\b/g, 'i');
  return value;
}
