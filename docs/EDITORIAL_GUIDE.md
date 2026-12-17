# Alcanza editorial guide

Applies to every string a person can read: pages, forms, errors, empty and loading states, chart and accessibility labels, metadata, emails. Spanish and English.

## Principles

1. Give the information, not a comment about it. Numbers, dates and labels carry the page.
2. If a sentence can go without losing information, delete it. Do not swap filler for other filler.
3. A heading names its subject. Add a subtitle only for something the heading and the interface don't already say.
4. One idea per sentence, in the words people use. No full stop on headings.
5. Errors say what happened and what to do next.
6. Short never means less accurate. See "Always keep".

## Do not write

- Narration or suspense: "Then comes inflation", "Here's the catch".
- Artificial contrast: "It's not only what you earn, but what it lets you choose".
- Slogan pairs, triples and fragments: "One dollar, three prices."
- Rhetorical questions the page then answers. Form questions and FAQ headings are fine.
- Framing: "Why this matters", "In short", "The bigger picture".
- Subtitles that list the sections below, or explain an obvious control.
- Inspiration, empowerment, or claims the product can't show.
- Money, prices or companies acting like people: "the winner", "beat inflation", "was born in".
- Decorative eyebrow labels, filler adjectives and adverbs, em dashes used for drama.

Warning signs, not a ban: unlock, empower, seamless, robust, comprehensive, intuitive, effortless, journey, landscape, ecosystem, peace of mind, take control, and their Spanish equivalents.

## Always keep

Sources and attribution; methodology; dates and data freshness; estimate labels; assumptions and limitations; nominal versus real; currency and which dollar rate; risk, privacy and legal notices; accessibility text. Never add a figure, guarantee or recommendation. Flag a doubtful claim to the owner instead of quietly correcting it.

## Spanish

- Argentine Spanish with voseo: compará, elegí, podés. No forced slang.
- Write it, don't translate it. Both languages must say the same thing.
- Numbers, money and dates go through `useLocale().f`, never typed by hand when they come from data.

| Spanish | English |
| --- | --- |
| poder adquisitivo | purchasing power |
| después de la inflación | after inflation |
| cotización | rate |
| dólar MEP | MEP dollars |
| movimiento | transaction |
| gastos fijos | regular costs |
| jubilación / aguinaldo | pension / aguinaldo |
| consulta (Pulso) | question |

English uses American spelling.

## Before and after

| Before | After |
| --- | --- |
| Después viene la inflación. / Then comes inflation. | Después de la inflación / After inflation |
| Un dólar, tres precios. / One dollar, three prices. | Cotización del dólar / Dollar exchange rates |
| Y con eso, vivís el mes. / And that has to last the month. | Presupuesto del mes / Monthly budget |
| Le ganó a la inflación por 5% / Beat inflation by 5% | Ganó 5% de poder adquisitivo / Gained 5% in purchasing power |
| En pocas palabras / In short | Resumen / Summary |
| Qué escribe una máquina / What a machine writes | Qué se genera con IA / What is AI-generated |
| Lo más importante de cada semana, para leer, imprimir o compartir. | (deleted) |

## Before you finish

For each string: is it useful, accurate and the shortest natural version? Would a financial product say it? Does the interface already show it? Can it be deleted?
