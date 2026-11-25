/**
 * Back office: lets the app, served by `npm run backoffice` on this
 * computer, write the published content files (src/data) and commit them.
 * Never pushes: pushing and merging to main stay manual.
 *
 *   GET  /__backoffice/status   branch and changed content files
 *   POST /__backoffice/save     { changeset }  -> writes the files
 *   POST /__backoffice/publish  { message }    -> git commit of src/data
 *
 * Only active with `vite --mode backoffice` (see vite.config.js). Requests
 * must come from this computer (localhost Host and Origin) and carry the
 * x-wisemama-backoffice header, which a page from another site cannot send
 * without a CORS preflight this server never answers.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { applyChangeset, serializeJson } from '../src/lib/backoffice/changeset.js';

const run = promisify(execFile);

export const BACKOFFICE_HEADER = 'x-wisemama-backoffice';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const MAX_BODY_BYTES = 5 * 1024 * 1024;
// How long after a write its file change is taken as our own.
const OWN_WRITE_MS = 5000;

const PACKS_DIR = 'src/data/packs';
const CHARACTERS_FILE = 'src/data/character-database.json';
const WORDS_FILE = 'src/data/vocabulary-database.json';
const RADICALS_FILE = 'src/data/radical-meanings.json';
const STROKES_FILE = 'src/data/strokes-content.json';
const DICTIONARY_HIDDEN_FILE = 'src/data/dictionary-hidden.json';
export const CONTENT_PATHS = [PACKS_DIR, CHARACTERS_FILE, WORDS_FILE, RADICALS_FILE, STROKES_FILE, DICTIONARY_HIDDEN_FILE];
// Module that reads the pack files (through a glob, so a new pack file
// changes it too).
const PUBLISHED_CONTENT_MODULE = 'src/utils/database/publishedContent.js';

// Paths as Vite keys them: forward slashes, and on Windows the casing on
// disk can differ from root's, so they are compared case-blind there.
function fileKey(file) {
  const key = path.resolve(file).replace(/\\/g, '/');
  return process.platform === 'win32' ? key.toLowerCase() : key;
}

function hostnameOf(value) {
  try {
    return new URL(`http://${value}`).hostname;
  } catch {
    return '';
  }
}

export function isTrustedRequest({ method, headers = {} }) {
  if (method !== 'GET' && method !== 'POST') return false;
  if (headers[BACKOFFICE_HEADER] !== '1') return false;
  if (!LOCAL_HOSTS.has(hostnameOf(headers.host))) return false;
  if (headers.origin) {
    let origin;
    try {
      origin = new URL(headers.origin);
    } catch {
      return false;
    }
    if (!LOCAL_HOSTS.has(origin.hostname) || origin.host !== headers.host) return false;
  }
  const site = headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return false;
  return true;
}

export function cleanCommitMessage(message) {
  const text = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return text || 'Contenu : mise à jour des packs';
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function eolOf(file) {
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, 'utf8').includes('\r\n') ? '\r\n' : '\n';
}

function readContent(root) {
  const manifest = readJson(path.join(root, PACKS_DIR, 'manifest.json'), []);
  const packs = {};
  manifest.forEach((pack) => {
    packs[pack.id] = readJson(path.join(root, PACKS_DIR, `${pack.id}.json`), []);
  });
  return {
    manifest,
    packs,
    characters: readJson(path.join(root, CHARACTERS_FILE), {}),
    words: readJson(path.join(root, WORDS_FILE), []),
    radicals: readJson(path.join(root, RADICALS_FILE), {}),
    strokes: readJson(path.join(root, STROKES_FILE), { strokes: [], rules: [] }),
    dictionaryHidden: readJson(path.join(root, DICTIONARY_HIDDEN_FILE), []),
  };
}

function writeTargets(root, touched) {
  return [
    ...touched.packIds.map((packId) => path.join(root, PACKS_DIR, `${packId}.json`)),
    ...(touched.manifest ? [path.join(root, PACKS_DIR, 'manifest.json')] : []),
    ...(touched.characters ? [path.join(root, CHARACTERS_FILE)] : []),
    ...(touched.words ? [path.join(root, WORDS_FILE)] : []),
    ...(touched.radicals ? [path.join(root, RADICALS_FILE)] : []),
    ...(touched.strokes ? [path.join(root, STROKES_FILE)] : []),
    ...(touched.dictionaryHidden ? [path.join(root, DICTIONARY_HIDDEN_FILE)] : []),
  ];
}

// Writes the touched files in the format they already have (2-space JSON,
// their own line endings; a new pack file copies the manifest's).
function writeContent(root, content, touched) {
  const manifestFile = path.join(root, PACKS_DIR, 'manifest.json');
  const defaultEol = eolOf(manifestFile) || '\n';
  const values = [
    ...touched.packIds.map((packId) => content.packs[packId] || []),
    ...(touched.manifest ? [content.manifest] : []),
    ...(touched.characters ? [content.characters] : []),
    ...(touched.words ? [content.words] : []),
    ...(touched.radicals ? [content.radicals] : []),
    ...(touched.strokes ? [content.strokes] : []),
    ...(touched.dictionaryHidden ? [content.dictionaryHidden] : []),
  ];
  const files = writeTargets(root, touched);
  files.forEach((file, index) => {
    fs.writeFileSync(file, serializeJson(values[index], eolOf(file) || defaultEol));
  });
  return files;
}

async function git(root, args) {
  const { stdout } = await run('git', args, { cwd: root, windowsHide: true });
  return stdout;
}

async function status(root) {
  const branch = (await git(root, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
  const lines = (await git(root, ['status', '--porcelain=v1', '--untracked-files=all', '--', ...CONTENT_PATHS]))
    .split('\n')
    .filter(Boolean);
  return {
    branch,
    changes: lines.map((line) => ({ status: line.slice(0, 2).trim(), path: line.slice(3) })),
  };
}

async function publish(root, message) {
  const { branch } = await status(root);
  if (branch === 'main' || branch === 'HEAD') {
    throw new Error(`Branche « ${branch} » : publie depuis cloud-dev (main est ce que Vercel met en ligne).`);
  }
  await git(root, ['add', '--', ...CONTENT_PATHS]);
  const staged = (await git(root, ['diff', '--cached', '--name-only', '--', ...CONTENT_PATHS])).trim();
  if (!staged) return { committed: false, branch };
  // Only the content paths are committed, even if something else is staged.
  await git(root, ['commit', '-m', cleanCommitMessage(message), '--', ...CONTENT_PATHS]);
  const commit = (await git(root, ['rev-parse', '--short', 'HEAD'])).trim();
  return { committed: true, branch, commit, files: staged.split('\n') };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Requête trop grosse.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Requête illisible (JSON attendu).'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, code, payload) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default function backofficePlugin() {
  let root = process.cwd();
  // Files this plugin just wrote -> time of the write.
  const ownWrites = new Map();
  const isOwnWrite = (file) => Date.now() - (ownWrites.get(fileKey(file)) || 0) < OWN_WRITE_MS;

  return {
    name: 'wisemama-backoffice',
    apply: 'serve',
    configResolved(config) {
      root = config.root;
    },
    // A save must not reload the page, which already shows the change: the
    // change event of a file written here is dropped (Vite has already
    // invalidated its module, so a manual reload gets the file as written).
    // Changes made elsewhere (git pull, an editor) reload as usual. A new
    // pack file is an "add", which Vite always answers with a reload.
    handleHotUpdate({ file }) {
      if (isOwnWrite(file)) return [];
      return undefined;
    },
    configureServer(server) {
      // Invalidates the modules of the written files right away, without
      // waiting for the watcher, so a reload in between is never stale.
      const forget = (files) => {
        const graph = server.moduleGraph;
        const wanted = new Set([...files, path.join(root, PUBLISHED_CONTENT_MODULE)].map(fileKey));
        graph.fileToModulesMap.forEach((mods, file) => {
          if (wanted.has(fileKey(file))) mods.forEach((mod) => graph.invalidateModule(mod));
        });
      };

      server.middlewares.use('/__backoffice', async (req, res) => {
        if (!isTrustedRequest(req)) {
          send(res, 403, { error: 'Back office réservé au serveur local de cet ordinateur.' });
          return;
        }
        try {
          if (req.method === 'GET' && req.url === '/status') {
            send(res, 200, await status(root));
            return;
          }
          if (req.method === 'POST' && req.url === '/save') {
            const { changeset } = await readBody(req);
            const { content, touched } = applyChangeset(readContent(root), changeset || {});
            const files = writeTargets(root, touched);
            files.forEach((file) => ownWrites.set(fileKey(file), Date.now()));
            const written = writeContent(root, content, touched);
            forget(written);
            send(res, 200, { written: written.map((file) => path.relative(root, file).replace(/\\/g, '/')) });
            return;
          }
          if (req.method === 'POST' && req.url === '/publish') {
            const { message } = await readBody(req);
            send(res, 200, await publish(root, message));
            return;
          }
          send(res, 404, { error: 'Action inconnue.' });
        } catch (error) {
          send(res, 400, { error: error?.message || String(error) });
        }
      });
    },
  };
}
