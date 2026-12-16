/** How much weight a page carries, judged only by who publishes it. */
import type { SourceTier } from '../../lib/pulso/contract.ts'
import { COMPANIES, REGULATORS } from './catalog.ts'

/** Each entry covers itself and its subdomains, nothing else. */
const GOVERNMENT = [
  // Government suffixes. Only public bodies can register under them.
  'gob.ar', 'gov.ar', 'gob.mx', 'gov.br', 'gov.co', 'gob.cl',
  // Brazil's Congress and courts
  'camara.leg.br', 'senado.leg.br', 'stf.jus.br', 'stj.jus.br',
  // Regulators, legislatures and gazettes outside those suffixes
  'banxico.org.mx', 'banrep.org', 'bcentral.cl', 'cmfchile.cl', 'sii.cl', 'bcn.cl', 'leychile.cl',
  'senado.cl', 'camara.cl',
  // International bodies
  'imf.org', 'bis.org', 'worldbank.org', 'iadb.org', 'fatf-gafi.org', 'gafilat.org', 'cepal.org', 'oecd.org', 'fsb.org',
]

const PRESS = [
  // International
  'reuters.com', 'bloomberg.com', 'ft.com', 'wsj.com', 'economist.com', 'cnbc.com', 'apnews.com', 'forbes.com', 'fortune.com',
  'bnamericas.com', 'americasquarterly.org', 'restofworld.org', 'elpais.com', 'cnnespanol.cnn.com', 'techtimes.com', 'gestion.pe', 'diariolibre.com',
  // Argentina
  'lanacion.com.ar', 'clarin.com', 'infobae.com', 'cronista.com', 'ambito.com', 'iprofesional.com', 'iproup.com', 'perfil.com',
  'pagina12.com.ar', 'mercado.com.ar', 'lavoz.com.ar', 'forbesargentina.com', 'batimes.com.ar', 'buenosairesherald.com',
  // Mexico
  'eleconomista.com.mx', 'elfinanciero.com.mx', 'expansion.mx', 'reforma.com', 'eluniversal.com.mx', 'milenio.com',
  'jornada.com.mx', 'forbes.com.mx', 'excelsior.com.mx', 'mexiconewsdaily.com', 'elceo.com', 'reporteindigo.com', 'revistafortuna.com.mx',
  // Brazil
  'globo.com', 'folha.uol.com.br', 'estadao.com.br', 'infomoney.com.br', 'exame.com', 'valor.com.br', 'cnnbrasil.com.br',
  'braziljournal.com', 'neofeed.com.br', 'istoedinheiro.com.br', 'moneytimes.com.br', 'finsidersbrasil.com.br',
  'startups.com.br', 'mobiletime.com.br', 'mobiletime.la', 'ebc.com.br', 'poder360.com.br', 'jota.info', 'forbes.com.br',
  'convergenciadigital.com.br', 'tecnoblog.net',
  // Colombia
  'larepublica.co', 'portafolio.co', 'eltiempo.com', 'elespectador.com', 'semana.com', 'valoraanalitik.com',
  'bloomberglinea.com', 'bloomberglinea.com.br', 'forbes.co', 'las2orillas.co',
  // Chile
  'df.cl', 'latercera.com', 'emol.com', 'elmostrador.cl', 'biobiochile.cl', 'forbes.cl', 'theclinic.cl',
  // Fintech, payments and digital assets
  'techcrunch.com', 'finextra.com', 'pymnts.com', 'fintechfutures.com', 'iupana.com', 'latamlist.com', 'contxto.com',
  'latamfintech.co', 'fintechnexus.com', 'fintech.global', 'thepaypers.com', 'fintechnews.ch',
  'coindesk.com', 'cointelegraph.com', 'theblock.co', 'decrypt.co', 'criptonoticias.com', 'livecoins.com.br', 'portaldobitcoin.uol.com.br', 'crunchbase.com',
  // Company announcements carried as received. Not the firm's own site, so they count as press.
  'prnewswire.com', 'businesswire.com', 'globenewswire.com',
]

export const OFFICIAL_DOMAINS: string[] = [
  ...new Set([...GOVERNMENT, ...REGULATORS.flatMap(r => r.domains)]),
]
export const COMPANY_DOMAINS: string[] = [...new Set(COMPANIES.flatMap(c => c.domains))]
export const PRESS_DOMAINS: string[] = PRESS

/** Host in lowercase without "www.", or '' when the text is not a web address. */
export function domainOf(url: string): string {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return ''
    return clean(parsed.hostname)
  } catch {
    return ''
  }
}

const clean = (domain: string) => domain.trim().toLowerCase().replace(/\.$/, '').replace(/^www\./, '')

const OFFICIAL = new Set(OFFICIAL_DOMAINS)
const COMPANY = new Set(COMPANY_DOMAINS)
const NEWS = new Set(PRESS_DOMAINS)

/** True for a listed domain and its subdomains: compares whole labels, so "mybitso.com" is not "bitso.com". */
function listed(domain: string, list: Set<string>): boolean {
  const labels = domain.split('.')
  return labels.some((_, i) => list.has(labels.slice(i).join('.')))
}

export function tierOf(domain: string): SourceTier {
  const host = clean(domain)
  if (listed(host, OFFICIAL)) return 'official'
  if (listed(host, COMPANY)) return 'company'
  if (listed(host, NEWS)) return 'press'
  return 'other'
}
