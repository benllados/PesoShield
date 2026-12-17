/**
 * What a person removed from the site's own example answers after opening the pages they
 * cite. Reviews only cut, or say that the sources don't give it: they never add a fact.
 * Keyed by answer, so a new answer starts without cuts and needs its own review.
 * `text` is [exact words, what is left]; `cells` is [row, column, what is left].
 */
const ES = 'Sin dato en las fuentes'
const EN = 'Not in the sources'

export const CUTS = {
  // ARQ, Global66, Lemon and Mercado Pago, in Spanish. Reviewed 2026-12-17.
  'adaccb1a-456e-4cfd-8c63-7febc469eee9': {
    text: [
      ['Las cuatro fintech compiten en dólares digitales y pagos internacionales, pero difieren en', 'Las cuatro fintech difieren en'],
      ['Mercado Pago es pasarela y billetera con Melidólar.', 'Mercado Pago es pasarela y billetera.'],
      ['Global66 en 7, Lemon en 4-8 y Mercado Pago en 7.', 'Global66 en 7 y Mercado Pago en 7.'],
      ['transferencias ACH/Wire/SEPA e inversión', 'transferencias e inversión'],
      ['Lemon: billetera cripto, cuenta en pesos y tarjeta Visa', 'Lemon: billetera cripto, cuenta remunerada y tarjeta Visa'],
      ['Lemon (empresa argentina, fundada en 2019) combina cuenta en pesos con CVU, billetera de más de 30 criptos, cuenta remunerada en pesos (tasa variable, tope de saldo del orden de 2.000.000 ARS) y tarjeta Visa prepago sin costo de mantenimiento. Comisiones publicadas: 0,5% por comprar/vender cripto, 0,3% por swap, 1% o 1,5% en P2P y 0,5% por operación de acciones. La tarjeta está disponible en Argentina, Perú, Colombia y Brasil (digital).', 'Lemon combina billetera de pesos, dólares digitales y criptomonedas, cuenta remunerada y tarjeta Visa.'],
      [' Lemon Lite (funcionalidades acotadas) está disponible en Uruguay, Chile, Ecuador, México y El Salvador.', ''],
      ['fundado en 2003/2004', 'fundado en 2003'],
      [' En cripto cobra 1,5% con IVA por compra y venta de BTC/ETH, mientras que Melidólar (MUSD) no cobra comisión.', ''],
      ['versiones contradictorias sobre impuestos y costos de tarjeta', 'versiones contradictorias sobre costos de tarjeta'],
      ['cambian con frecuencia y algunas páginas de tarifas no muestran los porcentuales sin JavaScript.', 'cambian con frecuencia.'],
      [' Algunas comparaciones (por ejemplo, el costo efectivo de 0,3% de ARQ vs. 1,38%-2,38% de otras plataformas, o la ausencia de Meli Dólar en la base del Banco Central de Brasil) provienen de artículos del propio ARQ, competidor directo.', ''],
    ],
    rows: ['Rendimiento en USD'],
    cells: [
      ['Países', 'Lemon', '8 países para USDT'],
      ['Producto central', 'Mercado Pago', 'Pasarela y billetera'],
      ['Recibir de EE. UU.', 'ARQ', '3 USDs'],
      ['Recibir de EE. UU.', 'Global66', ES],
      ['Recibir de EE. UU.', 'Mercado Pago', ES],
      ['Costo de cuenta', 'Lemon', ES],
      ['Costo de cuenta', 'Mercado Pago', 'Comisión por transacción'],
      ['Tarjeta', 'Lemon', 'Visa'],
      ['Tarjeta', 'Mercado Pago', ES],
    ],
    related: ['¿Qué rendimientos publican actualmente Lemon Earn y la cuenta remunerada de Mercado Pago en pesos?'],
    companies: ['Paxos', 'Ripio', 'Pomelo', 'Oslo Capital DTVM', '100x Corp'],
  },
  // The same question in English. Reviewed 2026-12-17.
  '58e6ad3a-676d-48a5-9190-4582538cbcd1': {
    text: [
      ["Per ARQ's own site (rebranded from DolarApp on March 2, 2026), ARQ offers USDc/EURc balances, US", 'ARQ (rebranded from DolarApp on March 2, 2026) offers US'],
      ["Global66's Cuenta Global is free to open and maintain", "Global66's Cuenta Global is free to maintain"],
      [" Per Wise's guide (September 25, 2026), receiving USD via ACH costs 1.5%, Wire a fixed 12 USD, euros 1.5%, plus a 4 USDT annual virtual-account opening fee.", ''],
      ['2M+ Visa cards, and $lemontag transfers across Argentina, Colombia, Peru, Uruguay, Chile, Ecuador, El Salvador and Mexico, plus Pix to Brazil.', '2M+ Visa cards.'],
      ['Lemon lists 4M+ validated users, 2M+', 'Lemon lists 4M+ validated users and 2M+'],
      ['Lemon card and yield products', 'Lemon card'],
      [" Lemon's site advertises daily yields up to 10% TNA on up to 1,500 USD of digital dollars, QR payments in Argentina and Brazil, and fractional US stocks via Quaestus Advisory.", ''],
      ['Mexico 3.49% + MXN 4 instant to 2.95% + MXN 4 at 30 days', 'Mexico 3.49% instant to 2.95% at 30 days'],
      [' In Mexico, Point readers cost 3.50% + IVA per sale (September 2026).', ''],
      ['(card fees, Pro/Ultra plan pricing) come from third-party trackers (UCard Radar, Finflags, Cultivando Inversión)', '(card fees) come from third-party trackers (UCard Radar, Finflags)'],
      [" Lemon's country list comes from Wise's guide and lemon.me rather than a single Lemon help page; its 10% TNA yield is Lemon's own marketing claim.", ''],
      ['vary by country, tool and settlement speed, and its own pages sometimes disagree (e.g., Mexico cash-payment rates).', 'vary by country and settlement speed.'],
      [" ARQ's Prestige yield figures differ slightly between its December 2026 help page (4.9%/3.9%) and third-party summaries (4.5%/3.5%).", ''],
    ],
    rows: [],
    cells: [
      ['Countries', 'Lemon', 'AR, PE'],
      ['Account fee', 'Global66', 'No maintenance fee'],
      ['Account fee', 'Lemon', 'Fresh ARS 8,999/mo for physical card'],
      ['Account fee', 'Mercado Pago', 'Per-sale commission'],
      ['Key published fee', 'Lemon', '0.5% crypto trade; 0.3% swap'],
      ['Key published fee', 'Mercado Pago', 'AR 6.29% instant to 1.49% (35d); MX 3.49% instant; BR Pix 0.99%'],
      ['Card', 'Mercado Pago', EN],
      // arqfinance.com: 4.9% on the first 2,000 USDs and 3.9% after that.
      ['Yield/credit', 'ARQ', 'Prestige: up to 4.9%; up to 100,000 USD secured credit'],
      ['Yield/credit', 'Lemon', EN],
      ['Yield/credit', 'Mercado Pago', EN],
    ],
    related: ["How do ARQ's USDc/EURc virtual-asset balances differ legally from Global66's fiat multicurrency account?"],
    companies: ['Tether', 'Quaestus Advisory', '100x Corp', 'Manteca'],
  },
}

/** Applying it twice changes nothing. */
export function applyCuts(id, result) {
  const cuts = CUTS[id]
  if (!cuts) return result
  const trim = (text) => cuts.text.reduce((left, [wrong, right]) => left.replace(wrong, () => right), text)
  const { columns, rows } = result.comparison
  const cell = (label, at, now) => cuts.cells.find(([row, column]) => row === label && column === columns[at])?.[2] ?? now
  return {
    ...result,
    summary: trim(result.summary),
    uncertainty: trim(result.uncertainty),
    findings: result.findings.map((one) => ({ ...one, title: trim(one.title), detail: trim(one.detail) })),
    comparison: {
      columns,
      rows: rows.filter(({ label }) => !cuts.rows.includes(label))
        .map((row) => ({ ...row, cells: row.cells.map((now, at) => cell(row.label, at, now)) })),
    },
    related: result.related.filter((question) => !cuts.related.includes(question)),
    companies: result.companies.filter((name) => !cuts.companies.includes(name)),
  }
}
