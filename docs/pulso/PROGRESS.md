# Alcanza Pulso: working notes

Resume here. Branch `feature/alcanza-pulso`, in the worktree `pesoshield-pulso` (the main checkout runs Ben's dev server; leave it alone). Never push, merge or deploy to production without Ben's approval: the GitHub repo is public and pushes to `main` go live.

## Decisions
- **Completely free.** No tiers, waitlist, payments or billing code (Ben, 2026-12-16; replaces the first brief).
- **One Exa call per question**: `POST /search` with `outputSchema`, `systemPrompt` and highlights. Standard is `type: "auto"` ($0.007), deep is `type: "deep"` ($0.012). `/answer` is $0.002 cheaper but has no per-claim citations.
- **Links come only from `results` and `output.grounding`.** In the first live test the model misspelled a URL it wrote itself.
- **Language is checked.** In the same test the standard search drifted into Portuguese for a Spanish question about Brazil.
- Exa accepts at most 10 schema properties and 2 levels. Regulation uses exactly 10: items, date, status, effective_date, headline/summary/impact in es and en.
- **Code decides whether a rule is in force**, from the start date a source states (`regulationStatus`). No date means approved. The first live run called a rule in force two weeks early.
- Nothing goes public before Exa agrees in writing: its terms restrict publishing results and benchmarks. Numbers and drafts stay in the git-ignored `docs/pulso/private/`.
- The budget is counted per database, so local spending isn't seen by production.
- Budget, quota, dedupe and cache checks happen in one locked database function (`pulso_begin`).
- The server reaches Pulso's tables with `SUPABASE_SECRET_KEY`; browsers and people's sessions can't reach them at all.
- Public pages read the database and fall back to `src/data/pulso/snapshot.json`, so they survive an outage.

## Files
| Area | Owner | Paths |
|---|---|---|
| Contract, limits, database | lead | `src/lib/pulso/{contract,limits}.ts`, `src/data/pulso/types.ts`, `supabase/migrations/*pulso*` |
| Exa, backend | backend | `src/lib/pulso/server/**`, `src/lib/pulso/{question,normalize,prompts}.ts`, `src/app/api/pulso/**`, `scripts/pulso/**`, `tests/pulso-*.test.ts` |
| Catalog, benchmark questions | research | `src/data/pulso/{catalog,sources}.ts`, `bench/**`, `tests/pulso-catalog.test.ts` |
| Interface | frontend | `src/app/pulso/**`, `src/components/pulso/**`, `Header.tsx`, `Footer.tsx` |

## Server functions the pages use (`src/lib/pulso/server/read.ts`)
```ts
listBriefs(filter?: { kind?, country?, category?, company?, limit? }): Promise<{ briefs: Brief[]; updatedAt: string | null }>
listReports(): Promise<ReportSummary[]>
getReport(slug: string): Promise<Report | null>
/** Only research marked shared or featured. */
getPublicResearch(id: string): Promise<Research | null>
listFeatured(): Promise<ResearchSummary[]>
```

## Routes
| Route | Does |
|---|---|
| `GET /api/pulso/me` | `Me` |
| `POST /api/pulso/research` | `ResearchRequest` to `ResearchReply`; 202 while someone else's identical search runs |
| `GET /api/pulso/research/[id]` | `{ research, mine }` for its asker, or anyone if shared or featured; otherwise 404 |
| `PATCH /api/pulso/research/[id]` | `{ shared: boolean }`, asker only |
| `DELETE /api/pulso/research/[id]` | removes it from that person's history |
| `POST /api/pulso/event` | `{ name, detail? }`, always 204 |
| `GET /api/pulso/refresh` | scheduled update, needs `Authorization: Bearer $CRON_SECRET` |

## Status, 16 December 2026
Built, filled with live content and deployed as a private Vercel preview from the saved snapshot, with searching off there. Not pushed, merged or live.

Passing: 176 unit tests, types, lint, production build, `check:pulso` 17 of 17, `check:accounts` 9 of 9.
Not tested: searching against the hosted database (its access rules are checked), the schedule on Vercel, a real "no credits" reply, Safari, Firefox, real phones, screen readers.

## To go live (needs Ben's approval)
1. Exa's permission: Ben reported it on 2026-12-17. A new Exa key is still needed, because the current one was pasted in chat.
2. Done 2026-12-17: `supabase/migrations/20261216000000_pulso.sql` is applied to the hosted project (`alcanza`). The tables are empty. Change them with a new migration, never by editing that file.
3. Ben runs `scripts/pulso/set-production.sh`, which saves `EXA_API_KEY`, `SUPABASE_SECRET_KEY`, `PULSO_HASH_SECRET`, `CRON_SECRET` and `PULSO_MONTHLY_BUDGET_USD=8` in Vercel, production only.
4. Merge into `main`, which deploys. Start the first update with `vercel crons run /api/pulso/refresh`, which costs about US$0.19. Until it runs, pages show the saved snapshot.
5. Choose a contact address for corrections and add it to the method page.

To undo: `vercel rollback`. Setting `PULSO_MODE=off` in Vercel and redeploying stops all searching.

## Local use
`npm run dev -- --port 3030` is free: `.env.development.local` sets `PULSO_MODE=fixture`. Add `PULSO_MODE=live` in front to spend credits. `next start` ignores that file, so set the mode yourself.
