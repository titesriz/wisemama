// Screenshots of the main screens at the target sizes, with a report of
// what does not fit (Notion feature « Adapter chaque écran au téléphone,
// à la tablette et au PC », step 4 - Anna, 2026-12-13).
//
//   node scripts/screens.mjs [--base http://localhost:4173] [--out screens-out]
//
// The app must already be served at --base (CI: `vite preview` of the
// share build). Each screen is reached by tapping through the app, from a
// fresh profile (FTUE done). For every screen and size:
//   - horizontal overflow: the page is wider than the screen (always a bug);
//   - vertical scroll, on exercise screens only: they must fit.
// Writes <out>/<size>/<screen>.png and <out>/report.md. Report only: the
// exit code is 0 unless the script itself fails.
// SCREENS_CHROME: a Chrome/Chromium to use instead of Playwright's own.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from 'playwright';

const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : fallback;
};
const BASE = arg('base', 'http://localhost:4173');
const OUT = arg('out', 'screens-out');

const strip = ({ defaultBrowserType, ...options }) => options;
export const SIZES = [
  { id: 'iphone-se', label: 'iPhone SE (320×568)', options: strip(devices['iPhone SE']) },
  { id: 'iphone-13', label: 'iPhone 13 (390×664)', options: strip(devices['iPhone 13']) },
  { id: 'ipad-portrait', label: 'iPad portrait (810×1080)', options: strip(devices['iPad (gen 7)']) },
  { id: 'ipad-landscape', label: 'iPad paysage (1080×810)', options: strip(devices['iPad (gen 7) landscape']) },
  { id: 'pc', label: 'PC (1440×900)', options: { viewport: { width: 1440, height: 900 } } },
];

const pause = (page, ms = 400) => page.waitForTimeout(ms);
const tap = async (page, selector) => {
  await page.locator(selector).first().click();
  await pause(page, 600);
};
const toPacks = (page) => tap(page, '.hub-pentagon-btn');
const toEliLessons = async (page) => {
  await toPacks(page);
  await page.locator('.pack-choice-card').filter({ has: page.locator('.pack-choice-name', { hasText: /^Leçons de Eli$/ }) }).click();
  await pause(page, 600);
};
const toTrackStep = (label) => async (page) => {
  await toEliLessons(page);
  await tap(page, '.pack-lesson-open');
  await tap(page, `.trackbar-step[aria-label="Texte 1, ${label}"]`);
};

// fit: an exercise screen, which must not scroll.
export const SCREENS = [
  { id: 'accueil', label: 'Accueil', go: async () => {} },
  { id: 'packs', label: 'Choix du pack', go: toPacks },
  { id: 'lecons', label: 'Leçons du pack Eli', go: toEliLessons },
  // A fresh profile's first lesson opens on its first step, Lire.
  { id: 'lire', label: 'Lire (texte 1)', go: async (page) => { await toEliLessons(page); await tap(page, '.pack-lesson-open'); } },
  { id: 'flashcards', label: 'Flashcards', go: toTrackStep('Flashcards'), fit: true },
  { id: 'reconnaitre', label: 'Reconnaître', go: toTrackStep('Reconnaître'), fit: true },
  { id: 'ecriture', label: 'Écriture (choix)', go: toTrackStep('Écriture') },
  { id: 'evaluation', label: 'Évaluation', go: toTrackStep('Évaluation'), fit: true },
  { id: 'jeux', label: 'Jeux', go: (page) => tap(page, '.landing-games-btn') },
];

// How far the page goes past the screen, in px: sideways, and down (the
// document or the shell's scrolling main area, whichever scrolls).
const measure = (page) => page.evaluate(() => {
  const doc = document.documentElement;
  const main = document.querySelector('.app-shell-main');
  return {
    wide: Math.max(0, doc.scrollWidth - window.innerWidth),
    tall: Math.max(0, doc.scrollHeight - window.innerHeight, main ? main.scrollHeight - main.clientHeight : 0),
  };
});

async function run() {
  const browser = await chromium.launch(process.env.SCREENS_CHROME ? { executablePath: process.env.SCREENS_CHROME } : {});
  const results = [];
  for (const size of SIZES) {
    mkdirSync(join(OUT, size.id), { recursive: true });
    for (const screen of SCREENS) {
      const context = await browser.newContext(size.options);
      await context.addInitScript(() => {
        localStorage.setItem('wisemama-ftue-v1', JSON.stringify({ completed: true, childName: 'Eli' }));
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const result = { size: size.id, screen: screen.id };
      try {
        await page.goto(BASE, { waitUntil: 'networkidle' });
        await pause(page, 500);
        await screen.go(page);
        await pause(page, 500);
        Object.assign(result, await measure(page));
        await page.screenshot({ path: join(OUT, size.id, `${screen.id}.png`) });
      } catch (error) {
        result.failed = error.message.split('\n')[0];
      }
      if (errors.length) result.errors = errors;
      results.push(result);
      await context.close();
    }
  }
  await browser.close();
  return results;
}

function cell(result, screen) {
  if (!result) return '—';
  if (result.failed) return '❌ non atteint';
  const problems = [];
  if (result.wide > 0) problems.push(`↔ ${result.wide} px`);
  if (screen.fit && result.tall > 0) problems.push(`↕ ${result.tall} px`);
  if (result.errors) problems.push('erreur JS');
  return problems.length ? `⚠️ ${problems.join(', ')}` : '✅';
}

export function report(results, { commit = '', date = new Date().toISOString().slice(0, 16).replace('T', ' ') } = {}) {
  const lines = [
    `# Écrans aux tailles cibles${commit ? ` · ${commit}` : ''}`,
    '',
    `${date} UTC. ✅ = rien ne dépasse. ↔ = la page est plus large que l'écran. ↕ = un écran d'exercice (*) défile.`,
    '',
    `| Écran | ${SIZES.map((size) => size.label).join(' | ')} |`,
    `|---|${SIZES.map(() => '---').join('|')}|`,
  ];
  SCREENS.forEach((screen) => {
    const cells = SIZES.map((size) => cell(results.find((r) => r.size === size.id && r.screen === screen.id), screen));
    lines.push(`| ${screen.label}${screen.fit ? ' *' : ''} | ${cells.join(' | ')} |`);
  });
  const details = results.filter((r) => r.failed || r.errors);
  if (details.length) {
    lines.push('', '## Détails');
    details.forEach((r) => lines.push(`- ${r.screen} / ${r.size} : ${r.failed || r.errors.join(' ; ')}`));
  }
  return `${lines.join('\n')}\n`;
}

const results = await run();
const markdown = report(results, { commit: (process.env.GITHUB_SHA || '').slice(0, 7) });
writeFileSync(join(OUT, 'report.md'), markdown);
writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 2));
process.stdout.write(markdown);
