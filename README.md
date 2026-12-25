<p align="center">
  <img src="design/logo/parlon-lockup.svg" alt="Parlón" width="220" />
</p>

# Parlón

Parlón is a static vocabulary app for learning French and German. Entries use Spanish, English, French, and German text. Exams are typed. All data stays in the browser.

## Features

- Spanish is the source language. Every entry has Spanish text.
- English, French, and German are target languages. At most one target may be empty (null).
- Words and multiword expressions use the same text model. There is no separate phrase type.
- The home page has a visible search field. Search is a substring match across Spanish, English, French, and German. It ignores case and diacritics.
- `Ctrl+K` and `Cmd+K` move focus to the search field.
- A plus button opens the add and edit dialog.
- The dialog blocks a duplicate Spanish entry after normalization. It also enforces the rule that at most one target language is empty.
- The table is sorted by due date, then by creation date.
- Row checkboxes select entries. The header shows the selected count.
- Select-all acts on the visible rows only.
- Bulk delete asks for confirmation. There is no undo.
- Exams run at `/exam`. See "How exams work" below.
- The interface language defaults to English. It can switch to Spanish, French, or German from the flagged dropdown in the navbar. The choice is stored under the `jp-ui-lang` key.
- The About page text stays in English. It shows the name JP, a short closing note, and a paragraph on the origin of the name "Parlón", with a link to the RAE definition at https://dle.rae.es/parl%C3%B3n. GitHub and LinkedIn icons link to contact profiles.
- A light and dark theme toggle is stored under the `theme` key. The stored theme is applied before first paint.

## Quick start

```bash
bun install
bun run dev
```

Open http://localhost:4321 in a browser.

## Scripts

- `bun run dev` - start the Astro development server.
- `bun run build` - build the static site into `dist/`.
- `bun run preview` - preview the production build locally.
- `bun run test` - run the Vitest test suite (pure modules and i18n only, no component tests yet). If Vitest workers fail to start under Bun in your environment, run the same suite through Node: `node node_modules/vitest/vitest.mjs run`.

## How exams work

- Mixed mode picks a random present language as the prompt. You type each other present language in successive fields.
- Single-target mode lets you choose Spanish, English, French, or German as the target. Prompts show all other present languages. You type only the target language.
- Character boxes are shown per target language. English has none. Spanish, French, and German have character sets.
- The strict check trims whitespace and folds case. It respects diacritics, so accents must match.
- On a mismatch, the answer is revealed. You then self-grade with "I wrote it well" or "I failed".
- Scope is either due today (the Leitner queue) or general review (all words, shuffled).
- Grades update one shared box per entry, not one box per language. Box intervals are 1, 3, 7, and 30 days.
- A fail returns the entry to box 1, due tomorrow. A pass promotes the entry by one box. The top box stays at the top on a pass.

## Data and privacy

- There is no server and no account. All word data is in browser `localStorage`.
- Word data uses the key `jp-words-v1`.
- If stored data is corrupt, the raw payload is copied unchanged to `jp-words-v1-backup` before reseeding. The backup is evidence only. Version 1 has no restore UI for it.
- If a save fails, an inline message reports the failure.
- There is no sync, export, or import in version 1.
- Clearing site data in the browser deletes the word list. The backup key preserves corrupt raw data only; it does not protect a normal list.
- Fonts load from Google Fonts. Offline, the pages still work and fonts fall back to system fonts.

## Project structure

```text
astro.config.mjs
package.json
vitest.config.ts
design/logo/parlon-lockup.svg
public/logo/parlon-mark.svg
src/
  layouts/layout.astro
  pages/index.astro
  pages/exam.astro
  pages/about.astro
  components/words-board.tsx
  components/exam-session.tsx
  components/ui-lang-switcher.tsx
  components/header.astro
  components/footer.astro
  components/contact-buttons.astro
  features/words/words.schema.ts
  features/words/words.storage.ts
  features/words/srs.ts
  features/words/search.ts
  features/words/exam.ts
  lib/i18n.ts
  styles/global.css
tests/
  exam.test.ts
  i18n.test.ts
  search.test.ts
  srs.test.ts
  words.schema.test.ts
  words.storage.test.ts
```

## Development notes

- Stack: Astro with static output and React islands (`client:visible`), Tailwind CSS through the Vite plugin, TypeScript, and Zod schemas.
- Tests run under Vitest with the jsdom environment. See `vitest.config.ts`.
- Test files are limited to pure modules and i18n. Component behavior is not covered by automated tests yet.

## Deployment

- `bun run build` emits plain static files in `dist/`. There is no server directory.
- The output is suitable for static hosts such as GitHub Pages.
- No environment variables are needed.
- Data lives only in the visitor browser, so each browser and profile keeps its own word list.

## Limitations and roadmap

- No sync, export, or import in version 1.
- No restore UI for the `jp-words-v1-backup` key.
- No undo after deletion.
- Automated tests do not cover components yet.
- No roadmap items are promised beyond the limits above.

## License

MIT: 