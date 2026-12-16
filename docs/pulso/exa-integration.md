# Exa in Pulso

| Use | Request | List price |
|---|---|---|
| Standard question, shared topic | `POST /search`, `type: "auto"` | US$0.007 |
| Deep question, weekly report | `POST /search`, `type: "deep"` | US$0.012 |

Every request sends `systemPrompt`, `outputSchema` and `contents: { highlights: true }`. The code is in `src/lib/pulso/prompts.ts` (requests), `normalize.ts` (answers) and `server/exa-client.ts` (network).

## What we learned

- **Ten fields at most**, counting the outer list, and two levels. More returns a 400, which isn't charged. Regulation uses all ten, so the institution is read off the main source's address.
- **Never ask for URLs.** Read them from `results`, and tie them to claims with `output.grounding`.
- **Name the language in every field.** Saying it once let Spanish answers about Brazil drift into Portuguese. Answers are checked afterwards too.
- **Don't let the model judge status.** Ask for the start date and compare it in code.
- **Regulators' pages often have no date**, so `startPublishedDate` hides them. Regulation names the months in the query instead.
- **Name the companies' own sites** in the prompt when fees or products are asked about.
- **402 means no credits.** Pulso pauses new searches and keeps serving what it has.

## Changing it

Raise `PROMPT_VERSION` after changing a research prompt or schema in production: it is part of each saved answer's key. Ordinary tests never call Exa; they use recorded answers in `tests/fixtures/pulso`. Anything that spends needs `PULSO_MODE=live` or, for the benchmark, `--pay`.
