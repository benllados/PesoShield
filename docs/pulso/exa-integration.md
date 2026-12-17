# Exa in Pulso

| Use | Request | List price |
|---|---|---|
| Standard question, shared topic | `POST /search`, `type: "auto"` | US$0.007 |
| Deep question, weekly report | `POST /search`, `type: "deep"` | US$0.012 |

Every request sends `systemPrompt`, `outputSchema` and `contents: { highlights: true }`. The code is in `src/lib/pulso/prompts.ts` (requests), `normalize.ts` (answers) and `server/exa-client.ts` (network).

## What we learned

- **Ten fields at most**, counting the outer list, and two levels. More returns a 400, which isn't charged. Regulation uses all ten, so the institution is read off the main source's address. Research uses nine.
- **Never ask for URLs.** Read them from `results`, and tie them to claims with `output.grounding`.
- **Name the language in every field.** Saying it once let Spanish answers about Brazil drift into Portuguese. Answers are checked afterwards too.
- **Don't let the model judge status.** Ask for the start date and compare it in code.
- **Regulators' pages often have no date**, so `startPublishedDate` hides them. Regulation names the months in the query instead.
- **Name the companies' own sites** in the prompt when fees or products are asked about.
- **A table is a list of strings.** `comparison` is "Aspecto | A | B" and one line per aspect, because a list of objects would pass the field limit. `normalize.ts` drops rows with the wrong number of cells. Exa grounds a list of strings as a whole (`comparison`, not `comparison[2]`), so the rows share the list's citations.
- **A deep search reads more pages than it returns**, and may credit one that isn't in `results`. The prompt forbids it, and `unlistedCredits` marks what slips through on the finding (`unlisted`). It can't tell whether a listed page really says what is credited to it.
- **Text can end in pieces of the model's own output** (`}}},top_results:[…`). `plain` cuts them off.
- **402 means no credits.** Pulso pauses new searches and keeps serving what it has.

## Changing it

Raise `PROMPT_VERSION` after changing a research prompt or schema in production: it is part of each saved answer's key, so people's questions are searched again. The example answers are matched by question instead and stay: to ask one again, set `featured` to false on its row and run `npm run pulso:feature`. Restart a running dev server first, as it can keep the old prompt in memory.

After changing a text or source check in `normalize.ts`, `node scripts/pulso/repair.mjs` lists the stored items it would change and `--write` applies it, for free. Then run `npm run pulso:snapshot`.

Example answers are reviewed by hand against the pages they cite. Unsupported claims are cut or marked as not in the sources, never added to or rewritten from elsewhere. Each cut is recorded in `scripts/pulso/cuts.mjs` and applied by `repair.mjs`.

Ordinary tests never call Exa; they use recorded answers in `tests/fixtures/pulso`. Anything that spends needs `PULSO_MODE=live` or, for the benchmark, `--pay`.
