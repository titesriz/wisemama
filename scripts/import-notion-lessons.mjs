/**
 * Imports lessons Anna wrote in Notion (database « Leçons — contenu à
 * revoir ») into a pack file of the app (src/data/packs/<pack>.json), and
 * adds the pack to the manifest. Words and characters the shared
 * dictionaries don't have yet are added with Anna's pinyin and meaning,
 * and where her meaning differs, hers replaces the dictionary's
 * (decided by Anna, 2026-12-10: Notion wins, everywhere in the app).
 *
 *   node scripts/import-notion-lessons.mjs --pack eli --name "Leçons de Eli" --lessons 1,2,3,4
 *   node scripts/import-notion-lessons.mjs --source hsk --pack hsk1-lessons
 *
 * --lessons: the « Ordre » of the Notion rows to import (default: every row
 * whose Statut is « Prête pour l'app »). --source hsk reads the database
 * « Leçons HSK 1 — contenu à revoir » instead: its rows carry « Id app »,
 * the id of the lesson already in the app, kept with its order. Reads
 * NOTION_API_KEY from .env. Writes files only; review them with git diff,
 * then commit.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { convert } from 'pinyin-pro';
import { buildLesson, dictionaryGaps, parseLessonPage } from '../src/lib/notionLessonImport.js';

const DATABASES = {
  // eli: « Id app » there is the lesson of another pack it came from
  // (core): never reused, the ids are lesson-eli-<Ordre>.
  eli: { id: '4313ae1f-2a6d-812d-b48a-c72d2e3f7412', orderBase: 100, keepAppId: false },
  hsk: { id: '4323ae1f-2a6d-817a-98b9-fecb5a6f3d58', orderBase: 200, keepAppId: true },
};
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const file = (relative) => path.join(ROOT, relative);

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function notionKey() {
  const env = fs.readFileSync(file('.env'), 'utf8');
  const match = env.match(/^NOTION_API_KEY=(.*)$/m);
  if (!match) throw new Error('NOTION_API_KEY missing from .env');
  return match[1].trim().replace(/^['"]|['"]$/g, '');
}

const KEY = notionKey();
async function notion(method, route, body) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(`https://api.notion.com/v1/${route}`, {
      method,
      headers: { Authorization: `Bearer ${KEY}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    if (response.status === 429 || response.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      continue;
    }
    const json = await response.json();
    if (!response.ok) throw new Error(`${method} ${route}: ${json.message}`);
    return json;
  }
  throw new Error(`${method} ${route}: Notion kept refusing`);
}

const plain = (richText = []) => richText.map((part) => part.plain_text).join('');
const BLOCK_TYPES = { heading_1: 'heading', heading_2: 'heading', heading_3: 'heading', paragraph: 'paragraph', bulleted_list_item: 'bullet' };

async function pageBlocks(pageId) {
  const blocks = [];
  let cursor;
  do {
    const page = await notion('GET', `blocks/${pageId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    for (const block of page.results) {
      const type = BLOCK_TYPES[block.type];
      if (type) blocks.push({ type, text: plain(block[block.type].rich_text) });
    }
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return blocks;
}

// A uuid derived from the lesson id, so a re-import keeps the same one.
function stableUuid(seed) {
  const hex = crypto.createHash('sha1').update(seed).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const readJson = (relative) => JSON.parse(fs.readFileSync(file(relative), 'utf8'));
const writeJson = (relative, value) => fs.writeFileSync(file(relative), `${JSON.stringify(value, null, 2)}\n`);

const packId = arg('pack');
const packName = arg('name');
if (!packId) throw new Error('--pack is required');
const wanted = arg('lessons') ? arg('lessons').split(',').map(Number) : null;
const source = DATABASES[arg('source', 'eli')];
if (!source) throw new Error(`--source: ${Object.keys(DATABASES).join(' or ')}`);

const rows = (await notion('POST', `databases/${source.id}/query`, { sorts: [{ property: 'Ordre', direction: 'ascending' }] })).results
  .filter((row) => (wanted ? wanted.includes(row.properties.Ordre.number) : row.properties.Statut.select?.name === "Prête pour l'app"));
if (!rows.length) throw new Error('No Notion lesson to import');

const characters = readJson('src/data/character-database.json');
const words = readJson('src/data/vocabulary-database.json');
const wordsByHanzi = new Map(words.map((word) => [word.hanzi, word]));
const packFile = `src/data/packs/${packId}.json`;
const existing = fs.existsSync(file(packFile)) ? readJson(packFile) : [];
const now = new Date().toISOString();
const lessons = [...existing];
const report = [];
let dictionariesChanged = false;

for (const row of rows) {
  const ordre = row.properties.Ordre.number;
  const title = plain(row.properties['Leçon'].title);
  // The lesson already in the app keeps its id and order (« Id app »).
  const id = (source.keepAppId && plain(row.properties['Id app']?.rich_text)) || `lesson-${packId}-${ordre}`;
  const parsed = parseLessonPage(await pageBlocks(row.id));
  const previous = existing.find((lesson) => lesson.id === id);
  const lesson = buildLesson(parsed, {
    id,
    globalLessonId: previous?.globalLessonId || stableUuid(id),
    order: previous?.order ?? source.orderBase + ordre,
    title,
    packId,
    now: previous?.createdDate || now,
  });
  lesson.lastUpdated = now;
  const index = lessons.findIndex((item) => item.id === id);
  if (index >= 0) lessons[index] = lesson; else lessons.push(lesson);

  const gaps = dictionaryGaps(parsed.entries, characters, wordsByHanzi);
  if (gaps.missingCharacters.length || gaps.missingWords.length || gaps.differentMeanings.length) dictionariesChanged = true;
  for (const diff of gaps.differentMeanings) {
    const target = characters[diff.hanzi] || wordsByHanzi.get(diff.hanzi);
    target.french = diff.notion;
    if (target.translation && typeof target.translation === 'object') target.translation.fr = diff.notion;
  }
  for (const entry of gaps.missingCharacters) {
    characters[entry.hanzi] = { hanzi: entry.hanzi, pinyin: convert(entry.pinyin, { format: 'symbolToNum' }).replace(/\s+/g, ''), french: entry.french, english: '' };
  }
  for (const entry of gaps.missingWords) {
    const word = { id: entry.hanzi, hanzi: entry.hanzi, pinyin: entry.pinyin, traditional: '', french: entry.french, english: '', appearsInLessons: [id], sources: [`lesson:${id}`] };
    words.push(word);
    wordsByHanzi.set(entry.hanzi, word);
  }
  report.push(`${title} → ${id}: ${lesson.characterRefs.length} caractères, ${lesson.vocabularyRefs.length} mots, ${lesson.oralVocabulary.length} à l'oral`);
  if (gaps.missingCharacters.length) report.push(`  caractères ajoutés au dictionnaire : ${gaps.missingCharacters.map((entry) => entry.hanzi).join(' ')}`);
  if (gaps.missingWords.length) report.push(`  mots ajoutés au dictionnaire : ${gaps.missingWords.map((entry) => entry.hanzi).join(' ')}`);
  for (const diff of gaps.differentMeanings) report.push(`  sens remplacé ${diff.hanzi} : « ${diff.dictionary} » → « ${diff.notion} »`);
}

lessons.sort((a, b) => a.order - b.order);
writeJson(packFile, lessons);
if (dictionariesChanged) {
  writeJson('src/data/character-database.json', characters);
  writeJson('src/data/vocabulary-database.json', words);
}
const manifest = readJson('src/data/packs/manifest.json');
if (!manifest.some((pack) => pack.id === packId)) {
  manifest.push({ id: packId, name: packName || packId, description: 'Leçons écrites par Anna dans Notion.' });
  writeJson('src/data/packs/manifest.json', manifest);
}
console.log(report.join('\n'));
