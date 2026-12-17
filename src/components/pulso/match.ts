import { COUNTRY_NAMES } from '../../data/pulso/catalog.ts'
import type { LibraryItem, PulsoLang } from '../../lib/pulso/contract.ts'
import { normalizeQuestion } from '../../lib/pulso/question.ts'

/** Words every question has. They say nothing about what it is about. */
const COMMON = new Set(
  ('a al como con cual cuales cuando cuanto cuanta de del desde donde el en entre es esta este ha hay la las lo los mas me mi o para pero por que quien se segun ser si sin sobre son su sus un una y ya '
    + 'an and are at be been by can did do does for from has have how i in is it its my of on or that the their this to vs was were what when where which who why will with').split(' '),
)

const KIND_ORDER: Record<LibraryItem['kind'], number> = { answer: 0, company: 1, regulation: 2, news: 3 }

/** What people call each kind of thing. Already without accents. */
const KIND_WORDS: Record<LibraryItem['kind'], Record<PulsoLang, string>> = {
  answer: { es: 'respuesta', en: 'answer' },
  news: { es: 'novedad noticia', en: 'news' },
  regulation: { es: 'regulacion norma regla ley leyes', en: 'regulation rule law' },
  company: { es: 'empresa', en: 'company companies' },
}

/** Long enough to share a root: "billetera" and "billeteras", but not "pa" and "pagos". */
const ROOT = 5

function closeness(word: string, token: string): number {
  if (token === word) return 3
  if (token.startsWith(word)) return 2
  return token.length >= ROOT && word.startsWith(token) ? 2 : 0
}

/**
 * Looks through what is published while someone types. Words count in any order
 * and without accents. One or two words must all be there; in a longer
 * question, most of them.
 */
export function searchLibrary(items: LibraryItem[], query: string, lang: PulsoLang, most = 6): LibraryItem[] {
  const words = [...new Set(normalizeQuestion(query).split(' '))].filter((word) => word && !COMMON.has(word))
  if (!words.length) return []
  const needed = words.length < 3 ? words.length : Math.ceil(words.length * 0.6)

  return items
    .flatMap((item) => {
      if (!item.title[lang]) return []
      const title = normalizeQuestion(item.title[lang]).split(' ')
      // "regulación méxico" names a kind and a place. Neither has to be in the title.
      const about = normalizeQuestion(`${KIND_WORDS[item.kind][lang]} ${item.country ? COUNTRY_NAMES[item.country][lang] : ''}`).split(' ').filter(Boolean)
      let found = 0
      let score = 0
      for (const word of words) {
        const near = Math.max(...title.map((token) => closeness(word, token)), ...about.map((token) => closeness(word, token) / 2), 0)
        if (near) found += 1
        score += near
      }
      // A title that is only what was typed ("Ualá") comes before one that mentions it.
      return found >= needed ? [{ item, found, score: score + (title.length === words.length ? 2 : 0) }] : []
    })
    .sort((a, b) => b.found - a.found || b.score - a.score || KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || (b.item.date ?? '').localeCompare(a.item.date ?? ''))
    .slice(0, most)
    .map(({ item }) => item)
}

/** Something to open before typing anything. */
export const firstAnswers = (items: LibraryItem[], lang: PulsoLang, most = 3) =>
  items.filter((item) => item.kind === 'answer' && item.title[lang]).slice(0, most)
