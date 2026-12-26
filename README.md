<p align="center">
  <img src="design/logo/parlon-lockup.svg" alt="Parlón" width="220" />
</p>

# Parlón

Parlón ([juanp-mrv.github.io/Parlon](https://juanp-mrv.github.io/Parlon/)) is a static vocabulary app for learning French and German. Entries use Spanish, English, French, and German text. Exams are typed. All data stays in the browser.

## Why Parlón exists

Parlón started as a paper dictionary. I write a word in Spanish, my language, and the translations next to it: English, which I know a bit of, French, which I know very little of, and German, which I am just starting. The notebook worked, but paper does not tell me which words are due today, and it does not make me type the answer. So I built the same idea as an app: my words, four languages, exams where I type every answer, accents included. No account, no server. Everything stays in my browser.

Parlón is named after the Spanish word for [someone who talks a lot](https://dle.rae.es/parl%C3%B3n). Fitting, I guess.

## What you can do with it

- Save words and phrases in Spanish, with English, French, and German beside them.
- Find any word by searching in any of the four languages. Case and accents are ignored, so you find it even if you are not sure how to spell it.
- Add, edit, and remove entries.
- Examine yourself by typing the answer. Mix the languages or pick one target, accents must match, and if you are not sure you really got it right, you say so honestly.
- Come back to the words that are due for review today.
- Use the interface in Spanish, English, French, or German.

## Your words stay yours

There is no account and no server. Your words live only in this browser.

I care about privacy, and I care about open source. I have learned a ton from people who publish their work: well-known creators, and anonymous people too who just put useful things out there. Parlón is open, and your words stay yours. That is me paying that forward, in my small way.

## Honest limits

- If you clear this site's data, your word list goes with it. It lives in this browser and nowhere else.
- There is no sync and no import or export yet.
- Deleting a word is final. There is no undo.

## What's next

- The interface works, but frontend is not my strongest side, so polishing it is on my list.
- Let you add a language of your own, not just the four I started with.
- Let you import and export your words as JSON, so your list is yours to move and keep.
- Possibility of recovering the recently deleted content, the typical undo.

## For developers

```bash
bun install
bun run dev
```

Open http://localhost:4321 in a browser.

- `bun run dev` - start the Astro development server.
- `bun run build` - build the static site into `dist/`.
- `bun run preview` - preview the production build locally.
- `bun run test` - run the Vitest test suite.
- `bun run lint` - run ESLint.
- `bun run typecheck` - run the TypeScript check.

`bun run build` emits plain static files in `dist/`, suitable for static hosts such as GitHub Pages. No environment variables are needed.

## License

MIT: https://opensource.org/licenses/MIT

## Status:

[![AI:R READ](https://img.shields.io/badge/AI-READ-grey?style=flat&logoSize=auto&labelColor=13171f)](https://0rwx.com)
[![CI](https://github.com/JuanP-MrV/Parlon/actions/workflows/ci.yml/badge.svg)](https://github.com/JuanP-MrV/Parlon/actions/workflows/ci.yml)
