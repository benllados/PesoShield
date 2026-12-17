import { COUNTRY_NAMES } from '@/data/pulso/catalog'
import type { Lang, Translate } from '@/lib/locale'
import type {
  Bilingual, CompanyEvent, Country, Depth, LibraryItem, PulsoProblem, RegulationStatus, SourceTier,
} from '@/lib/pulso/contract'

/** Plain names for the codes the data uses. */

export const STATUS_NAMES: Record<RegulationStatus, Bilingual> = {
  in_force: { es: 'Vigente', en: 'In force' },
  approved: { es: 'Aprobada', en: 'Approved' },
  proposal: { es: 'Proyecto', en: 'Proposal' },
  consultation: { es: 'En consulta', en: 'In consultation' },
  announced: { es: 'Anunciada', en: 'Announced' },
  unclear: { es: 'Sin confirmar', en: 'Unconfirmed' },
}

export const TIER_NAMES: Record<SourceTier, Bilingual> = {
  official: { es: 'Oficial', en: 'Official' },
  company: { es: 'Empresa', en: 'Company' },
  press: { es: 'Prensa', en: 'Press' },
  other: { es: 'Otra', en: 'Other' },
}

export const EVENT_NAMES: Record<CompanyEvent, Bilingual> = {
  funding: { es: 'Inversión', en: 'Funding' },
  product: { es: 'Producto', en: 'Product' },
  expansion: { es: 'Expansión', en: 'Expansion' },
  pricing: { es: 'Precios', en: 'Pricing' },
  partnership: { es: 'Alianza', en: 'Partnership' },
  regulation: { es: 'Regulación', en: 'Regulation' },
  other: { es: 'Otra novedad', en: 'Other news' },
}

/** "Otra novedad" tells nobody anything, so it is left out. */
export const eventName = (event: CompanyEvent | null, lang: Lang) => (event && event !== 'other' ? EVENT_NAMES[event][lang] : null)

export const DEPTH_NAMES: Record<Depth, Bilingual> = {
  standard: { es: 'Estándar', en: 'Standard' },
  deep: { es: 'Profunda', en: 'Deep' },
}

export const countryName = (country: Country | null, lang: Lang) =>
  country ? (COUNTRY_NAMES[country]?.[lang] ?? null) : null

/** `lost` is ours: the connection dropped, so nobody knows whether the search finished. */
export type AskProblem = PulsoProblem | 'lost'

export function problemWords(problem: AskProblem, t: Translate, depth?: Depth): { title: string; text: string } {
  switch (problem) {
    case 'invalid':
      return {
        title: t('Contanos un poco más', 'Tell us a little more'),
        text: t('Escribí una pregunta de entre 12 y 300 caracteres.', 'Write a question between 12 and 300 characters long.'),
      }
    case 'personal':
      return {
        title: t('Sacá los datos personales', 'Take out the personal data'),
        text: t(
          'La pregunta parece tener un email, un teléfono, un CBU, un CUIT o una tarjeta. No la mandamos al buscador. Borrá ese dato y probá de nuevo.',
          'The question seems to include an email, phone, bank account, tax ID or card number. We didn’t send it to the search engine. Remove it and try again.',
        ),
      }
    case 'signed-out':
      return {
        title: t('Para una pregunta nueva necesitás una cuenta', 'You need an account to ask a new question'),
        text: t(
          'Es gratis y no pide tarjeta. La usamos para repartir las búsquedas del mes entre todos. Guardamos tu pregunta: cuando entres, volvés acá.',
          'It’s free and needs no card. We use it to share out each month’s searches fairly. Your question is saved: once you sign in, you’ll come back here.',
        ),
      }
    case 'quota':
      return {
        title:
          depth === 'deep'
            ? t('Ya usaste tus búsquedas profundas de este mes', 'You’ve used this month’s deep searches')
            : t('Ya usaste tus búsquedas estándar de este mes', 'You’ve used this month’s standard searches'),
        text: t(
          'Se renuevan el primer día del mes que viene. Mientras tanto podés abrir tus consultas y leer todo lo publicado.',
          'They renew on the first day of next month. Until then you can open your past questions and read everything published.',
        ),
      }
    case 'rate':
      return {
        title: t('Esperá un momento', 'Wait a moment'),
        text: t('Hiciste varias búsquedas seguidas. Probá de nuevo en un minuto.', 'You’ve searched several times in a row. Try again in a minute.'),
      }
    case 'daily':
      return {
        title: t('Por hoy no hay más búsquedas', 'No more searches today'),
        text: t(
          'Hay un tope diario para que el presupuesto alcance para todos, y hoy se llenó. Probá mañana. Todo lo publicado sigue disponible.',
          'There’s a daily cap so the budget lasts for everyone, and today’s is full. Try tomorrow. Everything published is still available.',
        ),
      }
    case 'paused':
      return {
        title: t('No hay más búsquedas por este mes', 'No more searches this month'),
        text: t(
          'Se terminó el presupuesto de búsquedas de este mes. Todo lo publicado sigue disponible.',
          'This month’s search budget has run out. Everything published is still available.',
        ),
      }
    case 'off':
      return {
        title: t('Las búsquedas no están disponibles', 'Searches aren’t available'),
        text: t(
          'Por ahora no se pueden hacer preguntas nuevas. Las novedades, la regulación y los informes se leen igual.',
          'New questions can’t be asked for now. News, regulation and reports are all still open to read.',
        ),
      }
    case 'not-found':
      return {
        title: t('Esta consulta no existe o es privada', 'This research doesn’t exist or is private'),
        text: t('Si es tuya, entrá a tu cuenta para verla.', 'If it’s yours, sign in to see it.'),
      }
    case 'lost':
      return {
        title: t('Se cortó la conexión', 'The connection dropped'),
        text: t(
          'Si la búsqueda llegó a terminar, la vas a encontrar en Mis consultas. Si no está ahí, probá de nuevo.',
          'If the search did finish, you’ll find it under My questions. If it isn’t there, try again.',
        ),
      }
    default:
      return {
        title: t('No pudimos completar la búsqueda', 'We couldn’t complete the search'),
        text: t('No se descontó de tus búsquedas. Probá de nuevo en unos minutos.', 'It wasn’t counted against your searches. Try again in a few minutes.'),
      }
  }
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/

/** The calendar day, or null when the text isn't a real date: pages can say anything. */
export function realDay(value: string | null | undefined): string | null {
  const day = value?.match(ISO_DAY)?.[0]
  return day && !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) ? day : null
}

/** "14 al 20 de diciembre de 2026" / "December 14 to 20, 2026". */
export function weekWords(from: string, to: string, lang: Lang): string {
  const a = realDay(from)
  const b = realDay(to)
  if (!a || !b) return ''
  const part = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(lang === 'es' ? 'es-AR' : 'en-US', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))
  const month = (day: string) => part(day, { month: 'long' })
  const number = (day: string) => String(Number(day.slice(8)))
  const sameMonth = a.slice(0, 7) === b.slice(0, 7)
  const [yearA, yearB] = [a.slice(0, 4), b.slice(0, 4)]
  if (lang === 'es') {
    const start = sameMonth ? number(a) : `${number(a)} de ${month(a)}${yearA === yearB ? '' : ` de ${yearA}`}`
    return `${start} al ${number(b)} de ${month(b)} de ${yearB}`
  }
  const end = sameMonth ? number(b) : `${month(b)} ${number(b)}`
  return `${month(a)} ${number(a)}${yearA === yearB ? '' : `, ${yearA}`} to ${end}, ${yearB}`
}

export const KIND_NAMES: Record<LibraryItem['kind'], Bilingual> = {
  answer: { es: 'Respuesta', en: 'Answer' },
  news: { es: 'Novedad', en: 'News' },
  regulation: { es: 'Regulación', en: 'Regulation' },
  company: { es: 'Empresa', en: 'Company' },
}
