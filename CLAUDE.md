# WenGarden (repo: wisemama) — Project Context for Claude Code

## What is WenGarden?

WenGarden is the product's official name since December 2026; the repo and many identifiers still say WiseMama / wisemama. It is a React app (Vite) designed to help young children learn Chinese (Mandarin) through structured lessons. It's built for a bilingual family context — with a parent ("Maman") and child (Eli) in mind. The app blends reading, listening, flashcard, writing, and radical discovery exercises around curated lesson texts.

## Tech Stack

- **React 18** with JSX, no TypeScript
- **Vite** for bundling/dev server
- **hanzi-writer** for animated Chinese character stroke tracing
- **pinyin-pro** for pinyin generation
- **tesseract.js** for OCR (lesson builder from photos)
- Bundled data files (no backend): lesson packs, character DB, vocabulary DB, character structure
- `node --test` for the pure modules (`npm test`)

## Project Structure

```
src/
  App.jsx                  — main router / app shell
  main.jsx
  components/              — all UI pages and panels
  context/                 — React context providers
  data/                    — bundled JSON (lessons, character DB, cedict, structure)
  hooks/                   — custom React hooks
  lib/                     — pure helper modules (quiz engine, lesson checks, levels, back office changeset...)
  styles/                  — CSS files per component
  utils/                   — utility functions
scripts/
  build-character-structure.mjs  — builds character-structure.json from makemeahanzi dictionary.txt
  build-hsk1-deck.mjs            — builds the HSK1 pack from complete-hsk-vocabulary
  backofficePlugin.js            — dev-server plugin of `npm run backoffice` (writes src/data, commits)
public/licenses/                 — third-party notices and license texts (shipped with the app)
```

## Key Data Files

- `src/data/packs/manifest.json` + `src/data/packs/<packId>.json` — published lessons, one file per pack (source of truth for published content; read by `publishedContent.js`). A lesson's level 1 text is `sourceText`; levels 2-3 are `extraLevels`.
- `src/data/character-database.json` — character metadata (pinyin, french/english meaning, `firstSeenLesson`, `appearsInLessons`, `relatedWords`)
- `src/data/vocabulary-database.json` — multi-character words
- `src/data/character-structure.json` — radical / decomposition / etymology (makemeahanzi, LGPL); loaded after start-up as its own chunk (`useCharacterStructure`)
- `src/data/cedict-mini.json`, `src/data/lessons-v2.json` — old inputs of `scripts/unify-character-data.mjs` only, not read by the app

What families create (personal lessons, packs, recordings, progress) stays in their browser's localStorage, layered on top of the published content (`contentLayers.js`). Results (quiz answers, writing attempts, flashcard marks) go to one journal, `src/lib/quizLog.js`.

Published packs (Dec 2026): `core` (the main lessons, Leçon 1 to 15 with the "bis" lessons; Leçon 14 is still in the old `cards` format), `hsk1` (the 150 HSK 1 words by category) and `hsk1-lessons` (HSK 2025 level 1 in 25 lessons, draft texts still to be reviewed by Anna).

Parent recordings are listed on their character as `indexeddb://parent-model/<lessonId>:<cardId>` labels; the audio itself lives in the browser's IndexedDB (`lib/audioStore.js`). A label is not a URL: `lib/audioUrl.js` keeps it away from `<audio src>` (it used to log ERR_UNKNOWN_URL_SCHEME), and the players that know recordings load the blob with `getParentModel`. A family moves all its data, recordings included, with the backup file of the parent space (`lib/localDataExport.js`, `lib/localDataImport.js`, `FamilyBackupPanel.jsx`).

## Main User Flows

1. **Landing page** (`LandingPage.jsx`) — lesson selection cards for Eli and Maman profiles
2. **Lesson text view** (`LessonTextView.jsx`) — reads lesson text with character tap-to-inspect
3. **Flashcards** (`ModuleFrame.jsx` via the `*WordPage.jsx` pages) — "Je connais" / "Pas sûr"
4. **Writing practice** (`LessonWritingSetupPage.jsx`, `WritingOnlyPage.jsx`, `WritingPractice.jsx`) — hanzi-writer stroke tracing; the selection opens on the "Pas sûr" words
5. **Quizzes** (`*QuizPage.jsx` → `QuizSession.jsx`, decks in `lib/quizDecks.js`, engine in `lib/quizEngine.js`)
6. **Parent space** (`ParentSpacePage.jsx`, gate code client-side) — packs, pack workshop (dev mode), settings, credits
7. **Lesson editor** (`LessonEditorBeta.jsx`) — levels, quality checks, child preview; in `npm run backoffice` it edits the published packs in the repo
8. **FTUE flow** (`FTUEFlow.jsx`) — first-time user experience / onboarding

Old screens still in the code but no longer linked from the landing page: `FlashcardOnlyPage`, `AudioOnlyPage`, `UnifiedLearningFlow` (the writing screen can still route to them through `onSwitchModule`; check before deleting).

## Branches and environments

- `main` = production: Vercel deploys it to the site shared with Eli and the test families (https://wisemama-deployed.vercel.app). Never push or merge to `main` without Anna's explicit go.
- `cloud-dev` = the working branch and the private preview: each push makes a Vercel Preview (Vercel login required); production does not move. Commit here; push only when Anna asks (usually at the end of a session).
- Local: `npm run dev:share` (port 5183, Anna's server: never stop or restart it) and `npm run backoffice` (the only mode that writes the published pack files).
- Browser data is per address: production and preview do not share a family's data (move it with the backup file).

## Where things are decided and tracked (Notion, page "WenGarden")

- **Features** base: what to do, its status (Terminé = done in the code; the "En production" box = on `main`), phase, order (`Ordre`) and dependencies (`Dépend de` / `Bloque`).
- **Journal des décisions**: what was decided, when and why. Record new decisions there.
- **WenGarden — Vision & Cadrage produit**: the why and the method (stable).
- **Documentation · <domain>** pages; "Documentation · Plateforme et Données" holds the environments, the technical stack, the credits and the architecture diagram.
- Rule: the Vision for the why, the Features for the what, the code for what really exists; flag any conflict to Anna rather than picking one.

## Conventions

- Component files are `.jsx`, no TypeScript
- CSS is per-component in `src/styles/`
- Tests: `npm test` (`node --test`, pure modules only; files that import JSON or `import.meta` do not load under node)
- Screens: `npm run screens -- --base <url>` screenshots the main screens at 5 sizes (iPhone SE, iPhone 13, iPad portrait and landscape, PC) and reports overflow (`screens-out/report.md`); the `screens` GitHub workflow runs it on every push of `cloud-dev` (summary + « screens » artifact). Add a screen to `SCREENS` in `scripts/screens.mjs` when one is reworked
- Data is bundled at build time; no API calls to a backend
- The pack files in `src/data/packs/` are the source of truth for published lessons; edit them with `npm run backoffice` (writes the files, "Publier" commits on the current branch, never pushes, refuses `main`)
- Third-party data, artwork and fonts: keep `public/licenses/THIRD_PARTY_NOTICES.txt` and the credits in `ParentSpacePage.jsx` up to date when adding one
