# WiseMama — Project Context for Claude Code

## What is WiseMama?

WiseMama is a React app (Vite) designed to help young children learn Chinese (Mandarin) through structured lessons. It's built for a bilingual family context — with a parent ("Maman") and child (Eli) in mind. The app blends reading, listening, flashcard, writing, and radical discovery exercises around curated lesson texts.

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

Published packs (Nov 2026): `core` (14 numbered lessons) and `hsk1` (15 HSK1 vocabulary lessons).

Audio recordings use `indexeddb://` URLs — they live in the browser's IndexedDB, not on disk (so they are missing, and log a console error, on any other device).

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

## Recent Work (as of April 2026)

- Added writing worksheet layout (printable/practice sheet)
- Refined lesson selection UI and radical preview
- Added character metadata and radical tracing flow
- Writing practice uses parent-recorded audio
- Bundled default profiles for Eli and Maman
- Switched to v2 character database
- Added lesson 9 (family text)
- OCR-based lesson builder (`OcrLessonBuilder.jsx`)
- Unified lesson editor (`UnifiedLessonEditor.jsx`)
- Daily ritual flow (`DailyRituelFlow.jsx`)
- Emotional duo avatar system (`EmotionalDuoSystem.jsx`, `AvatarEditor.jsx`)

## Conventions

- Component files are `.jsx`, no TypeScript
- CSS is per-component in `src/styles/`
- Tests: `npm test` (`node --test`, pure modules only; files that import JSON or `import.meta` do not load under node)
- Data is bundled at build time; no API calls to a backend
- The pack files in `src/data/packs/` are the source of truth for published lessons; edit them with `npm run backoffice` (writes the files, "Publier" commits on the current branch, never pushes, refuses `main`)
- Third-party data, artwork and fonts: keep `public/licenses/THIRD_PARTY_NOTICES.txt` and the credits in `ParentSpacePage.jsx` up to date when adding one
