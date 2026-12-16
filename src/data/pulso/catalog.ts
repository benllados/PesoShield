/** What Pulso follows: countries, companies, supervisors, shared updates and example questions. */
import type { Bilingual, Category, Country } from '../../lib/pulso/contract.ts'
import type { Company, Example, Regulator, Topic } from './types.ts'

export const COUNTRY_NAMES: Record<Country, Bilingual> = {
  ar: { es: 'Argentina', en: 'Argentina' },
  mx: { es: 'México', en: 'Mexico' },
  br: { es: 'Brasil', en: 'Brazil' },
  co: { es: 'Colombia', en: 'Colombia' },
  cl: { es: 'Chile', en: 'Chile' },
}

export const CATEGORY_NAMES: Record<Category, Bilingual> = {
  fintech: { es: 'Fintech', en: 'Fintech' },
  banking: { es: 'Bancos', en: 'Banking' },
  payments: { es: 'Pagos y remesas', en: 'Payments and remittances' },
  'digital-assets': { es: 'Activos digitales', en: 'Digital assets' },
  regulation: { es: 'Regulación', en: 'Regulation' },
  funding: { es: 'Financiamiento', en: 'Funding' },
  expansion: { es: 'Expansión', en: 'Expansion' },
  macro: { es: 'Economía', en: 'Economy' },
}

/**
 * Public facts only, checked on the web on 2026-12-16. Being listed implies no link with Alcanza.
 * `markets` are the countries among our five where the firm serves clients today, not announced launches.
 */
export const COMPANIES: Company[] = [
  {
    slug: 'arq',
    name: 'ARQ',
    domains: ['arqfinance.com', 'dolarapp.com'],
    founded: { es: '2021; en México desde 2022', en: '2021; in Mexico since 2022' },
    what: { es: 'App para tener dólares digitales, cambiarlos por moneda local y pagar con tarjeta; antes se llamaba DolarApp.', en: 'App for holding digital dollars, exchanging them for local currency and paying by card; formerly called DolarApp.' },
    markets: ['ar', 'mx', 'br', 'co'],
    disambiguation: 'ARQ, the Latin American finance app formerly called DolarApp',
  },
  {
    slug: 'nubank',
    name: 'Nubank',
    domains: ['nubank.com.br', 'nu.com', 'nu.com.mx', 'nubank.com.mx', 'nu.com.co', 'nubank.com'],
    founded: { es: '2013, Brasil', en: '2013, Brazil' },
    what: { es: 'Banco digital con cuentas, tarjetas y préstamos, llamado Nu en México y Colombia.', en: 'Digital bank with accounts, cards and loans, called Nu in Mexico and Colombia.' },
    markets: ['br', 'mx', 'co'],
    disambiguation: 'Nubank (Nu Holdings), the Brazilian digital bank known as Nu in Mexico and Colombia',
  },
  {
    slug: 'mercado-pago',
    name: 'Mercado Pago',
    domains: [
      'mercadopago.com', 'mercadopago.com.ar', 'mercadopago.com.mx', 'mercadopago.com.br', 'mercadopago.com.co', 'mercadopago.cl',
      'mercadolibre.com', 'mercadolibre.com.ar', 'mercadolibre.com.mx', 'mercadolivre.com.br',
    ],
    founded: { es: '2003, Argentina', en: '2003, Argentina' },
    what: { es: 'Servicio de pagos, cuenta digital y crédito de Mercado Libre.', en: 'Payments, digital account and credit business of Mercado Libre.' },
    markets: ['ar', 'mx', 'br', 'co', 'cl'],
    disambiguation: 'Mercado Pago, the financial services business of Mercado Libre (MercadoLibre)',
  },
  {
    slug: 'uala',
    name: 'Ualá',
    domains: ['uala.com.ar', 'uala.mx', 'uala.com.co', 'uala.com'],
    founded: { es: '2017, Argentina', en: '2017, Argentina' },
    what: { es: 'App financiera con cuenta, tarjeta, préstamos e inversiones.', en: 'Finance app with an account, card, loans and investments.' },
    markets: ['ar', 'mx', 'co'],
    disambiguation: 'Ualá, the finance app founded in Argentina by Pierpaolo Barbieri',
  },
  {
    slug: 'lemon',
    name: 'Lemon',
    domains: ['lemon.me'],
    founded: { es: '2019, Argentina', en: '2019, Argentina' },
    what: { es: 'Billetera para comprar, guardar y gastar pesos, dólares y criptomonedas.', en: 'Wallet for buying, holding and spending pesos, dollars and crypto.' },
    // Closed in Brazil in 2026, according to lemon.me/br
    markets: ['ar', 'co'],
    disambiguation: 'Lemon (Lemon Cash), the crypto wallet from Argentina',
  },
  {
    slug: 'global66',
    name: 'Global66',
    domains: ['global66.com'],
    founded: { es: '2018, Chile', en: '2018, Chile' },
    what: { es: 'Cuenta en varias monedas y transferencias internacionales para personas y empresas.', en: 'Multi-currency account and international transfers for people and businesses.' },
    markets: ['cl', 'co', 'mx', 'ar'],
    disambiguation: 'Global66, the Chilean multi-currency account and international transfer fintech',
  },
  {
    slug: 'wise',
    name: 'Wise',
    domains: ['wise.com'],
    founded: { es: '2011, Reino Unido', en: '2011, United Kingdom' },
    what: { es: 'Transferencias internacionales y cuenta en varias monedas.', en: 'International transfers and a multi-currency account.' },
    markets: ['br', 'mx'],
    disambiguation: 'Wise (formerly TransferWise), the international money transfer company, in Latin America',
  },
  {
    slug: 'revolut',
    name: 'Revolut',
    domains: ['revolut.com'],
    founded: { es: '2015, Reino Unido', en: '2015, United Kingdom' },
    what: { es: 'App financiera con cuenta, tarjeta y cambio de monedas.', en: 'Finance app with an account, card and currency exchange.' },
    // Licensed in Colombia and approved to buy a bank in Argentina in September 2026, not open to the public in either yet
    markets: ['br', 'mx'],
    disambiguation: 'Revolut, the finance app from the United Kingdom, in Latin America',
  },
  {
    slug: 'bitso',
    name: 'Bitso',
    domains: ['bitso.com'],
    founded: { es: '2014, México', en: '2014, Mexico' },
    what: { es: 'Plataforma para operar criptomonedas y hacer pagos internacionales de empresas.', en: 'Platform for trading crypto and making international business payments.' },
    // In Brazil only for businesses: retail clients were referred to Mercado Bitcoin in 2026
    markets: ['mx', 'ar', 'co', 'br'],
    disambiguation: 'Bitso, the Mexican crypto exchange and Bitso Business payments company',
  },
  {
    slug: 'dlocal',
    name: 'dLocal',
    domains: ['dlocal.com', 'dlocal.gcs-web.com'],
    founded: { es: '2016, Uruguay', en: '2016, Uruguay' },
    what: { es: 'Procesa cobros y pagos en monedas locales para empresas internacionales.', en: 'Processes local-currency payments and payouts for international companies.' },
    markets: ['ar', 'mx', 'br', 'co', 'cl'],
    disambiguation: 'dLocal, the Uruguayan cross-border payments company listed on Nasdaq',
  },
]

/** Each `url` was opened on 2026-12-16, except where noted. */
export const REGULATORS: Regulator[] = [
  {
    country: 'ar', short: 'BCRA', name: 'Banco Central de la República Argentina',
    domains: ['bcra.gob.ar'], url: 'https://www.bcra.gob.ar/noticias/',
    covers: { es: 'Bancos, billeteras, pagos y mercado de cambios', en: 'Banks, wallets, payments and foreign exchange' },
  },
  {
    country: 'ar', short: 'CNV', name: 'Comisión Nacional de Valores',
    domains: ['cnv.gov.ar', 'cnv.gob.ar', 'argentina.gob.ar'], url: 'https://www.argentina.gob.ar/cnv/noticias',
    covers: { es: 'Mercado de capitales, fondos comunes y registro de proveedores de activos virtuales', en: 'Capital markets, mutual funds and the register of virtual asset providers' },
  },
  {
    country: 'ar', short: 'UIF', name: 'Unidad de Información Financiera',
    domains: ['argentina.gob.ar'], url: 'https://www.argentina.gob.ar/uif/noticias',
    covers: { es: 'Prevención del lavado de activos', en: 'Anti-money laundering' },
  },
  {
    country: 'mx', short: 'Banxico', name: 'Banco de México',
    domains: ['banxico.org.mx'], url: 'https://www.banxico.org.mx/ConsultaRegulacionWeb/',
    covers: { es: 'Sistemas de pago, SPEI y mercado de cambios', en: 'Payment systems, SPEI and foreign exchange' },
  },
  {
    country: 'mx', short: 'CNBV', name: 'Comisión Nacional Bancaria y de Valores',
    domains: ['cnbv.gob.mx', 'gob.mx'], url: 'https://www.gob.mx/cnbv/archivo/prensa',
    covers: { es: 'Bancos, SOFIPO, mercado de valores e instituciones de tecnología financiera', en: 'Banks, SOFIPOs, securities markets and financial technology institutions' },
  },
  {
    country: 'mx', short: 'SHCP', name: 'Secretaría de Hacienda y Crédito Público',
    domains: ['hacienda.gob.mx', 'gob.mx'], url: 'https://www.gob.mx/shcp/archivo/prensa',
    covers: { es: 'Política financiera y prevención del lavado de dinero', en: 'Financial policy and anti-money laundering' },
  },
  {
    country: 'br', short: 'BCB', name: 'Banco Central do Brasil',
    domains: ['bcb.gov.br'], url: 'https://www.bcb.gov.br/estabilidadefinanceira/buscanormas',
    covers: { es: 'Bancos, Pix, instituciones de pago, cambios y proveedores de activos virtuales', en: 'Banks, Pix, payment institutions, foreign exchange and virtual asset providers' },
  },
  {
    country: 'br', short: 'CVM', name: 'Comissão de Valores Mobiliários',
    domains: ['cvm.gov.br', 'gov.br'], url: 'https://www.gov.br/cvm/pt-br/assuntos/noticias',
    covers: { es: 'Mercado de capitales y fondos', en: 'Capital markets and funds' },
  },
  {
    country: 'br', short: 'COAF', name: 'Conselho de Controle de Atividades Financeiras',
    domains: ['gov.br'], url: 'https://www.gov.br/coaf/pt-br/assuntos/noticias',
    covers: { es: 'Prevención del lavado de activos', en: 'Anti-money laundering' },
  },
  {
    country: 'br', short: 'Receita Federal', name: 'Receita Federal do Brasil',
    domains: ['receita.fazenda.gov.br', 'gov.br'], url: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias',
    covers: { es: 'Impuestos e información sobre criptoactivos', en: 'Taxes and crypto asset reporting' },
  },
  {
    // The site answers automated requests with a CAPTCHA. This page could be read; the news index could not.
    country: 'co', short: 'Banrep', name: 'Banco de la República',
    domains: ['banrep.gov.co', 'banrep.org'], url: 'https://www.banrep.gov.co/es/bre-b/que-es',
    covers: { es: 'Sistemas de pago, Bre-B y mercado de cambios', en: 'Payment systems, Bre-B and foreign exchange' },
  },
  {
    country: 'co', short: 'SFC', name: 'Superintendencia Financiera de Colombia',
    domains: ['superfinanciera.gov.co'], url: 'https://www.superfinanciera.gov.co/',
    covers: { es: 'Bancos, SEDPE, mercado de valores y finanzas abiertas', en: 'Banks, SEDPEs, securities markets and open finance' },
  },
  {
    country: 'co', short: 'URF', name: 'Unidad de Regulación Financiera',
    domains: ['urf.gov.co'], url: 'https://www.urf.gov.co/normativa',
    covers: { es: 'Proyectos de decreto sobre el sistema financiero', en: 'Draft decrees on the financial system' },
  },
  {
    country: 'co', short: 'UIAF', name: 'Unidad de Información y Análisis Financiero',
    domains: ['uiaf.gov.co'], url: 'https://www.uiaf.gov.co/',
    covers: { es: 'Prevención del lavado de activos', en: 'Anti-money laundering' },
  },
  {
    // The site blocks automated requests, so this address could not be checked.
    country: 'cl', short: 'BCCh', name: 'Banco Central de Chile',
    domains: ['bcentral.cl'], url: 'https://www.bcentral.cl/',
    covers: { es: 'Sistemas de pago, tarjetas y mercado de cambios', en: 'Payment systems, cards and foreign exchange' },
  },
  {
    country: 'cl', short: 'CMF', name: 'Comisión para el Mercado Financiero',
    domains: ['cmfchile.cl'], url: 'https://www.cmfchile.cl/cmf/prensa/Comunicados/',
    covers: { es: 'Bancos, mercado de valores, Ley Fintec y finanzas abiertas', en: 'Banks, securities markets, the Fintec Law and open finance' },
  },
  {
    country: 'cl', short: 'UAF', name: 'Unidad de Análisis Financiero',
    domains: ['uaf.cl'], url: 'https://www.uaf.cl/es-cl/normativa',
    covers: { es: 'Prevención del lavado de activos', en: 'Anti-money laundering' },
  },
]

const WEEKLY = 7

/** One search each. The code that runs them adds the date, so no query carries one. */
export const TOPICS: Topic[] = [
  { id: 'news-ar', kind: 'news', country: 'ar', category: 'fintech', company: null, everyDays: WEEKLY, query: 'Noticias de fintech, billeteras virtuales y bancos digitales en Argentina' },
  { id: 'news-mx', kind: 'news', country: 'mx', category: 'fintech', company: null, everyDays: WEEKLY, query: 'Noticias de fintech, neobancos y pagos digitales en México' },
  { id: 'news-br', kind: 'news', country: 'br', category: 'fintech', company: null, everyDays: WEEKLY, query: 'Notícias sobre fintechs, bancos digitais e meios de pagamento no Brasil' },
  { id: 'news-co', kind: 'news', country: 'co', category: 'fintech', company: null, everyDays: WEEKLY, query: 'Noticias de fintech, billeteras digitales y neobancos en Colombia' },
  { id: 'news-cl', kind: 'news', country: 'cl', category: 'fintech', company: null, everyDays: WEEKLY, query: 'Noticias de fintech, medios de pago y banca digital en Chile' },

  { id: 'regulation-ar', kind: 'regulation', country: 'ar', category: 'regulation', company: null, everyDays: WEEKLY, query: 'Prefer a specific primary or official answer page. Nuevas normas del Banco Central de la República Argentina (BCRA), la Comisión Nacional de Valores (CNV) y la UIF sobre billeteras, pagos, bancos y activos virtuales' },
  { id: 'regulation-mx', kind: 'regulation', country: 'mx', category: 'regulation', company: null, everyDays: WEEKLY, query: 'Prefer a specific primary or official answer page. Nuevas circulares y disposiciones del Banco de México (Banxico), la CNBV y la Secretaría de Hacienda sobre fintech, SPEI, pagos y bancos' },
  { id: 'regulation-br', kind: 'regulation', country: 'br', category: 'regulation', company: null, everyDays: WEEKLY, query: 'Prefer a specific primary or official answer page. Novas resoluções do Banco Central do Brasil, do Conselho Monetário Nacional e da CVM sobre instituições de pagamento, Pix, câmbio e ativos virtuais' },
  { id: 'regulation-co', kind: 'regulation', country: 'co', category: 'regulation', company: null, everyDays: WEEKLY, query: 'Prefer a specific primary or official answer page. Nuevos decretos y circulares de la Superintendencia Financiera de Colombia, el Banco de la República y la URF sobre pagos, Bre-B, finanzas abiertas y fintech' },
  { id: 'regulation-cl', kind: 'regulation', country: 'cl', category: 'regulation', company: null, everyDays: WEEKLY, query: 'Prefer a specific primary or official answer page. Nuevas normas de la Comisión para el Mercado Financiero (CMF) y el Banco Central de Chile sobre Ley Fintec, finanzas abiertas y medios de pago' },

  { id: 'funding', kind: 'news', country: null, category: 'funding', company: null, everyDays: WEEKLY, query: 'Latin American fintech startup raises funding round, investors and amount' },
  { id: 'payments', kind: 'news', country: null, category: 'payments', company: null, everyDays: WEEKLY, query: 'Cross-border payments and remittances in Latin America: new services, corridors and partnerships' },
  { id: 'digital-assets', kind: 'news', country: null, category: 'digital-assets', company: null, everyDays: WEEKLY, query: 'Stablecoins and digital assets in Latin America: adoption, products and companies' },
  { id: 'expansion', kind: 'news', country: null, category: 'expansion', company: null, everyDays: WEEKLY, query: 'Fintech or digital bank expands to a new Latin American country, launch or banking licence' },
  { id: 'macro', kind: 'news', country: null, category: 'macro', company: null, everyDays: WEEKLY, query: 'Central bank interest rate decisions, inflation and exchange rates in Argentina, Brazil, Mexico, Colombia and Chile' },

  { id: 'company-arq', kind: 'company', country: null, category: 'payments', company: 'arq', everyDays: WEEKLY, query: 'Noticias de ARQ, la app financiera antes llamada DolarApp: productos, inversión y expansión' },
  { id: 'company-nubank', kind: 'company', country: null, category: 'banking', company: 'nubank', everyDays: WEEKLY, query: 'Nubank (Nu Holdings) news in Brazil, Mexico and Colombia: products, results and licences' },
  { id: 'company-mercado-pago', kind: 'company', country: null, category: 'payments', company: 'mercado-pago', everyDays: WEEKLY, query: 'Noticias de Mercado Pago, la fintech de Mercado Libre: productos, crédito y licencia bancaria' },
  { id: 'company-uala', kind: 'company', country: null, category: 'banking', company: 'uala', everyDays: WEEKLY, query: 'Noticias de Ualá en Argentina, México y Colombia: productos, inversión y banco' },
  { id: 'company-lemon', kind: 'company', country: null, category: 'digital-assets', company: 'lemon', everyDays: WEEKLY, query: 'Noticias de Lemon, la billetera cripto argentina: productos, inversión y países' },
  { id: 'company-global66', kind: 'company', country: null, category: 'payments', company: 'global66', everyDays: WEEKLY, query: 'Noticias de Global66, la fintech chilena de transferencias internacionales: productos y expansión' },
  { id: 'company-wise', kind: 'company', country: null, category: 'payments', company: 'wise', everyDays: WEEKLY, query: 'Wise, the international money transfer company, in Brazil, Mexico and Latin America: products, licences and partnerships' },
  { id: 'company-revolut', kind: 'company', country: null, category: 'banking', company: 'revolut', everyDays: WEEKLY, query: 'Revolut in Latin America: Mexico, Brazil, Colombia and Argentina launches and bank licences' },
  { id: 'company-bitso', kind: 'company', country: null, category: 'digital-assets', company: 'bitso', everyDays: WEEKLY, query: 'Bitso and Bitso Business news: crypto exchange, stablecoin payments and Latin American markets' },
  { id: 'company-dlocal', kind: 'company', country: null, category: 'payments', company: 'dlocal', everyDays: WEEKLY, query: 'dLocal, the Uruguayan emerging markets payments company: results, partnerships and licences' },
]

export const EXAMPLES: Example[] = [
  {
    id: 'usd-accounts-ar', depth: 'standard', country: 'ar', category: 'fintech',
    question: {
      es: '¿Qué fintech ofrecen cuentas en dólares en Argentina y en qué se diferencian?',
      en: 'Which fintechs offer US dollar accounts in Argentina, and how do they differ?',
    },
  },
  {
    id: 'arq-global66-lemon-mercado-pago', depth: 'deep', country: null, category: 'payments',
    question: {
      es: '¿Cómo se comparan ARQ (antes DolarApp), Global66, Lemon y Mercado Pago en productos, costos publicados y países?',
      en: 'How do ARQ (formerly DolarApp), Global66, Lemon and Mercado Pago compare on products, published fees and countries?',
    },
  },
  {
    id: 'stablecoins-br', depth: 'standard', country: 'br', category: 'regulation',
    question: {
      es: '¿Qué normas se aplican a las stablecoins en Brasil y desde cuándo rigen?',
      en: 'Which rules apply to stablecoins in Brazil, and when did they take effect?',
    },
  },
  {
    id: 'funding-latam', depth: 'standard', country: null, category: 'funding',
    question: {
      es: '¿Qué fintech de América Latina anunciaron rondas de inversión en los últimos meses?',
      en: 'Which Latin American fintechs announced funding rounds in recent months?',
    },
  },
  {
    id: 'cross-border-markets', depth: 'standard', country: null, category: 'expansion',
    question: {
      es: '¿Qué países de América Latina ofrecen mejores condiciones para una empresa de pagos internacionales, según sus volúmenes, sistemas de pago y regulación?',
      en: 'Which Latin American countries offer the best conditions for a cross-border payments company, judging by volumes, payment systems and regulation?',
    },
  },
  {
    id: 'instant-payments', depth: 'standard', country: null, category: 'payments',
    question: {
      es: '¿En qué se diferencian Pix, SPEI y Bre-B en costos, límites y participación de las fintech?',
      en: 'How do Pix, SPEI and Bre-B differ on costs, limits and access for fintechs?',
    },
  },
]
