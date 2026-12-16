# Alcanza Pulso: case study

Pulso is a free, bilingual service for following fintech in Argentina, Mexico, Brazil, Colombia and Chile. You ask a question and get an answer with its sources, or read shared news, regulation, company pages and a weekly report. It is part of [Alcanza](https://alcanza.casa) and uses Exa for search.

Status on 16 December 2026: built and tested, running on a private preview. It has no users yet, so this document claims none.

## The problem

Anyone following Latin American fintech reads regulators in two languages, company sites that contradict review blogs, and press that repeats announcements. General chat assistants answer quickly, but two failures matter here: a rule described as in force when it isn't, and a link that doesn't support the sentence beside it.

## Who it is for

Analysts, founders, product and compliance people, and students who need a sourced starting point. They need to know three things about a claim: who says it, when, and whether it applies yet.

## What it does

| Page | What you get |
|---|---|
| Question | An answer in Spanish or English, findings with their own citations, and what the sources leave open |
| News and radar | Dated items by country and topic, and a page for each of ten companies |
| Regulation | Each measure's status, start date, source and possible impact, with the impact marked as interpretation |
| Weekly report | One report per week, written once and kept |
| My searches | Private history, and links you choose to share |

## Product decisions

**One search per question.** Retrieval, writing and citations happen in a single Exa request. That keeps cost predictable and removes a second model that could drift from the sources.

**Links never come from the model's text.** In the first live test the model misspelled a URL it had written itself. Links now come only from the pages the search returned.

**Dates decide whether a rule is in force.** In the first full run, Brazil's Resolução BCB 629 was labelled in force, while its own text starts on 1 January 2027. The model now reports the start date and code compares it with the calendar. Without a stated date, the measure shows as approved. I then checked seven start dates against the official texts, and all seven agreed.

**Weak sources are announced.** Every source is labelled official, company, press or other. If most of an answer's citations are in the last group, the page says so above the findings.

**Companies speak for themselves.** Review blogs rank well for company names. When a question names a company Pulso follows, the request names that company's own site. In one comparison of four companies this raised company pages from 2 of 10 sources to 7 of 10. That is one example, not a general result.

## How it works

```
Browser ── question ──> Next.js on Vercel ──> one locked Postgres function
                                               checks saved answer, identical search in
                                               progress, personal allowance, budget
                             <── saved answer ──┤
                                               └──> Exa /search ──> clean, check, store
Weekly schedule ──> 25 shared topics and one report ──> pages everyone reads
```

- **Stack:** Next.js 15, TypeScript, Supabase Postgres, Vercel. Pulso added no new dependencies and no second AI provider.
- **Separation:** Pulso's tables are apart from Alcanza's personal finance records. Nothing from those records is sent to Exa.
- **Access:** browsers can't reach Pulso's tables. Other people's searches look as if they don't exist.
- **Untrusted text:** web pages and model output are reduced to plain text, limited in length, and never used as instructions or addresses.
- **Resilience:** public pages have a saved copy in the repository, so they work without the database or the search service.

## Cost control

| Control | Default |
|---|---|
| Monthly limit, all uses | US$10 |
| Daily limit | US$1 |
| Kept back for shared updates | US$1.50 |
| Per person, per month | 10 standard and 2 deep searches |
| Saved answers reused for | 3 days (standard), 7 days (deep) |

The budget is reserved before each request inside the same database lock that checks it, so simultaneous searches can't pass the limit. As the month's budget is used, allowances and update frequency shrink. At the limit, new searches stop and everything already published stays open.

A standard search costs US$0.007 and a deep one US$0.012 at Exa's list prices. A weekly update of every topic plus the report costs about US$0.19, or roughly US$0.80 a month.

## Evaluating the search

I wrote 40 questions across the five countries, 29 of them with facts checked beforehand against a source, and ran three configurations: standard, deep and Exa's `/answer`. The method, questions and limitations are in [`bench/`](../../bench/README.md). The results are private until Exa confirms they can be published.

They led to three decisions: standard search as the default, deep search reserved for comparisons, and `/answer` ruled out because its citations aren't tied to individual claims.

## Metrics

Pulso counts visitors, searches, repeated use, sources opened, reused answers and cost, without third-party analytics, addresses or question text. `npm run pulso:metrics` prints them. There is no usage to report yet.

## Business model

Pulso is completely free. It has no payments, tiers, waitlist or billing code. Whether it could ever pay for itself is an open question to explore if people come back to it.

## Next

1. Launch with a low limit and watch whether people return and open sources.
2. Ask five people who work in Latin American fintech to use it for a week.
3. Cite regulators' own pages more often, starting with Brazil, where third-party compilers often rank first.
4. Add Portuguese. The interface and prompts are prepared for another language.
5. Have a person review a larger sample of claims.

## Why it may interest ARQ

It covers the markets ARQ works in and the questions its product raises: digital-dollar accounts, cross-border payments, published fees, and which rule starts when. It shows product judgement under a fixed cost, and bilingual work for the region.

## Why it may interest Exa

It is a complete use of structured search output with field-level citations in two languages, including what went wrong: language drift, misspelled URLs, the ten-field limit, and status errors that needed code and not a better prompt.

Pulso isn't affiliated with ARQ, Exa or any company it covers.
