#!/usr/bin/env node
/**
 * Builds src/data/dictionary-fr.json, the French dictionary of Fiche ->
 * Dictionnaire -> Chercher dans le dictionnaire, from CFDICT
 * (https://chine.in/chinois/open/CFDICT/, Chine Informations, CC BY-SA
 * 3.0: the generated file stays under that licence and credits chine.in;
 * see public/licenses/THIRD_PARTY_NOTICES.txt).
 *
 *   node scripts/build-dictionary.mjs <path/to/cfdict.u8>
 *
 * The source file is not kept in the repo: download it from the page above.
 * For a children's app, the senses about sex, drugs, insults... are left
 * out (and an entry with no sense left is dropped); every removal is
 * written to scripts/dictionary-filter-report.txt for review. Words to
 * hide on top of that go in src/data/dictionary-hidden.json (back office).
 *
 * Output: [[simplified, traditional ('' when the same), pinyin (numbered,
 * as in CFDICT), senses joined by '/'], ...] in the source order.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'src/data/dictionary-fr.json');
const REPORT = path.join(ROOT, 'scripts/dictionary-filter-report.txt');

// "sexe" also means gender: these neutral phrases are taken out of a sense
// before it is tested.
const NEUTRAL = /sexe (masculin|féminin|opposé)|(de|du) même sexe|deux sexes|beau sexe|unisexe|sexe \(masculin ou féminin\)|orientation sexuelle/gi;
// Word starts (sexuel -> relation sexuelle, not homosexuel) and whole words.
const STEMS = [
  'sexuel', 'sexualit', 'porno', 'prostitu', 'proxénèt', 'obscén', 'érotique', 'orgasm', 'pénis', 'vagin',
  'testicul', 'masturb', 'coït', 'copul', 'fellation', 'sodom', 'connard', 'enculé', 'couille', 'nichon',
  'drogué', 'cocaïne', 'cannabis', 'marijuana', 'gigolo', 'strip-tease', 'levrette', 'faire l\'amour', 'coucher avec',
];
const WORDS = ['sexe', 'putain', 'pute', 'salope', 'bordel', 'conne', 'merde', 'bite', 'drogue', 'drogues', 'viol'];
const ADULT = new RegExp(
  `(?<!\\p{L})(${STEMS.join('|')})|(?<!\\p{L})(${WORDS.join('|')})(?!\\p{L})|\\((vulgaire|injur|insult|grossier)`,
  'iu',
);
const isAdult = (sense) => ADULT.test(sense.replace(NEUTRAL, ''));

const source = process.argv[2];
if (!source || !fs.existsSync(source)) {
  console.error('Usage: node scripts/build-dictionary.mjs <path/to/cfdict.u8>');
  process.exit(1);
}

const entries = [];
const removed = [];
let lines = 0;
fs.readFileSync(source, 'utf8').split(/\r?\n/).forEach((line) => {
  if (!line || line.startsWith('#')) return;
  const match = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/);
  if (!match) return;
  lines += 1;
  const [, traditional, simplified, pinyin, senses] = match;
  const all = senses.split('/').map((sense) => sense.trim()).filter(Boolean);
  const kept = all.filter((sense) => !isAdult(sense));
  if (kept.length !== all.length) {
    removed.push(`${simplified} [${pinyin}] ${kept.length ? 'sens retirés' : 'entrée retirée'} : ${all.filter(isAdult).join(' / ')}`);
  }
  if (!kept.length) return;
  entries.push([simplified, traditional === simplified ? '' : traditional, pinyin, kept.join('/')]);
});

fs.writeFileSync(OUTPUT, `${JSON.stringify(entries)}\n`);
fs.writeFileSync(REPORT, [
  `CFDICT -> src/data/dictionary-fr.json : ${lines} entrées lues, ${entries.length} gardées.`,
  `${removed.length} entrées touchées par le filtre pour enfants (sens retirés, ou l'entrée entière quand il ne reste rien) :`,
  '',
  ...removed,
  '',
].join('\n'));
console.log(`${entries.length} entries written to ${path.relative(ROOT, OUTPUT)}; ${removed.length} filtered (see ${path.relative(ROOT, REPORT)})`);
