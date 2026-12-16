# Pulso benchmark

`questions.json` holds 40 questions for measuring how well Pulso answers. This file explains the method. It contains no results.

## The questions

They were written for this project with an AI assistant, to look like what a fintech analyst would ask. They do not come from real users.

- **Language:** 22 in Spanish, 14 in English, and 4 built around Portuguese terms (`"terminology": "pt"`, for example Pix Automático or Drex). Those 4 are asked in Spanish or English, two each, because Pulso answers only in those languages. So `lang` adds up to 24 `es` and 16 `en`.
- **Country:** Argentina, Mexico, Brazil, Colombia and Chile, plus region-wide questions (`"country": null`). Chile has the fewest.
- **Type:** `regulatory`, `terminology`, `company`, `time-sensitive` and `comparison`.

`expectedDomains` lists sites a good answer should cite at least one of. Subdomains count.

## References

29 questions have a `reference`: facts checked by the AI assistant, which opened `sourceUrl` and read the passage on `verifiedOn`. `quoteLocation` says where on the page the fact is. Questions without one had no single checkable answer, or no source that could be opened. They still count for every metric except completeness.

Most sources are primary: the rule, the regulator or the company. A few are press reports, where the primary page was blocked or did not exist. Brazilian rules link to the central bank's own text service, which returns JSON.

`mustInclude` is a list of groups, and each group is a list of accepted spellings. A fact is matched when **every** group has **at least one** spelling in the answer. Before comparing, lowercase both texts, remove accents and turn any run of spaces, including non-breaking ones, into one space. Match substrings: `elimin` is meant to match "eliminó" and "eliminated".

## Metrics

| Metric | How it is computed |
|---|---|
| Source relevance | Share of answers that cite at least one of the question's `expectedDomains` |
| Authority | Cited sources whose tier is `official`, `company` or `press`, over all cited sources. Tiers come from `src/data/pulso/sources.ts` |
| Citation validity | Share of citations whose URL is in the results the search returned **and** opens. A site that blocks automated requests (401, 403, 429 or a CAPTCHA) is counted apart as "could not check", not as valid or broken |
| Citation support | A person reads a labelled sample of claims next to the cited page and marks each one supported, partly supported or not supported. Report the sample size |
| Completeness | Reference facts matched, over all reference facts, for questions that have a reference |
| Language match | Share of answers written in the language of the question |
| Latency | Time from request to full answer: median and 95th percentile. Cached answers are excluded |
| Cost per successful answer | Total spent, failed calls included, over the answers that have a summary and at least one valid citation |

Report each metric with its number of cases, by depth (`standard` or `deep`), and with the date of the run. Failed requests stay in the denominator.

## Limitations

- **Small sample.** 40 questions can show large differences, not small ones. Splits by country or type have only a few cases each.
- **Author-written.** The same project wrote the questions, the expected sites and the search prompts, so results may look better than with real questions.
- **One date.** References were checked on 2026-12-16. Rules, licences and limits change, so check them again before any later run.
- **Strict text matching.** A correct answer in unexpected words counts as a miss. An answer can also contain the right words and still be wrong.
- **Rules, not people.** Answers are written by the search provider's model and scored by a script. Only the labelled citation sample is judged by a person.
- **Expected domains are a judgement.** A good answer can cite a solid source that is not on the list.
- **Tiers describe the publisher, not the page.** An official site can be outdated, and a site marked `other` can be right.
