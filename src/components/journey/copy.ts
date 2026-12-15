import type { Evidence, NoteId, Unranked } from '@/lib/payout'
import type { SavingsOption } from '@/lib/savings'

export type Lang = 'es' | 'en'

const es = {
  switchTo: 'English',
  title: 'De tu cobro a tus planes',
  intro:
    'Si cobrás del exterior y vivís en Argentina: cuántos pesos te llegan, cuánto valor conservan y cuántos meses te cubren.',
  step: (n: number) => `Paso ${n} de 3`,

  arrives: '¿Cuánto te llega?',
  amount: 'Monto que te pagan',
  method: '¿Cómo llega la plata?',
  ach: 'Un cliente de EE. UU. me transfiere (ACH)',
  balance: 'Ya está en mi saldo de Payoneer',
  payoneerFee: '¿Cuánto te cobra Payoneer por recibir?',
  payoneerFeeHint: 'Depende de tu cuenta, y puede cambiar el resultado. Revisalo en Payoneer.',
  best: (name: string) => `${name} es la que más paga con este monto`,
  close: 'Las primeras opciones están muy parejas',
  closeBody: 'La diferencia es menor al margen de error. Mirá la cotización final en cada app.',
  bestBody: 'Es una estimación. El orden cambia según el monto y la cotización del momento.',
  none: 'No hay suficientes opciones para comparar',
  noneBody: 'Probá con otro monto, o volvé en unos minutos si faltan cotizaciones.',
  use: 'Usar en los pasos 2 y 3',
  using: 'Elegida',
  between: (a: string, b: string) => `Entre ${a} y ${b}`,
  detail: 'Ver comisiones y fuentes',
  rateLine: (rate: string, time: string) => `Cotización: ${rate} por dólar · ${time}`,
  days: (n: number) => `Por los límites diarios, este monto lleva ${n} días.`,
  transfers: (n: number) => `Por el límite por retiro, hay que hacer ${n} retiros.`,
  kinds: { receive: 'Recibir', withdraw: 'Retirar', convert: 'Convertir a pesos' },
  free: 'Sin cargo',
  inRate: 'Incluido en la cotización',
  evidence: {
    published: 'Publicado',
    estimate: 'Estimado',
    verified: 'Verificado',
  } satisfies Record<Evidence, string>,
  evidenceHelp: {
    published: 'la empresa lo informa en su página.',
    estimate: 'lo calculamos nosotros o viene de un tercero.',
    verified: 'sale de una operación real ya completada.',
  } satisfies Record<Evidence, string>,
  verifiedCount: (n: number) =>
    n === 0
      ? 'Todavía no tenemos operaciones reales verificadas, así que todos los totales son estimados.'
      : `Operaciones reales verificadas: ${n}.`,
  notes: {
    arqReceive: 'US$ 3 por recibir una transferencia ACH. Enviar pesos a un banco no tiene costo.',
    arqConvert:
      'ARQ no publica su cotización. Usamos la que releva ComparaDólar y suponemos 1 dólar = 1 dólar digital.',
    payoneerReceive: '1% (mínimo US$ 1) por recibir dólares. Puede variar según tu cuenta.',
    payoneerReceiveWaived: 'No se cobra de nuevo: los dólares ya están en tu saldo.',
    payoneerReceiveFree: 'Elegiste 0% por recibir. Confirmalo en tu cuenta.',
    bitsoWithdraw: '2,9% por pasar de Payoneer a Bitso. Llegan como dólares digitales.',
    bitsoConvert:
      'La conversión a pesos va aparte del 2,9%. Tomamos el mercado de Bitso, con y sin su comisión de 0,6%.',
    prexWithdraw:
      'Prex informa 2% de comisión. Payoneer informa 3,8% de punta a punta. Mostramos ambos, sin sumarlos, sobre el dólar MEP.',
  } satisfies Record<NoteId, string>,
  readExcerpt: 'leído en un extracto del buscador',
  checked: (d: string) => `consultado el ${d}`,
  unrankedTitle: 'Opciones que no comparamos',
  unranked: {
    noRate: 'no pudimos obtener su cotización ahora.',
    feeUnconfirmed: 'no pudimos confirmar cuánto cuesta pasar dólares de Payoneer a ARQ.',
    belowMinimum: 'el monto es menor al mínimo.',
    aboveLimit: 'el monto supera el límite de 30 días.',
  } satisfies Record<Unranked['reason'], string>,
  paysDollars: 'entrega dólares, no pesos.',
  rateUnclear: 'no sabemos qué cotización incluye.',
  endToEnd: (p: string) => `${p} de punta a punta`,
  neutral:
    'PesoShield no tiene relación con estas empresas ni cobra por recomendarlas. El orden depende solo de los pesos que recibirías.',

  keeps: '¿Cuánto valor conserva?',
  keepsIntro: (amount: string) =>
    `Qué habría pasado con ${amount} guardados durante este período, descontando la inflación.`,
  from: 'Desde fines de',
  to: 'Hasta fines de',
  inflation: (p: string) => `Inflación del período: ${p}`,
  options: {
    cash: 'Pesos sin invertir',
    fund: 'Fondo en pesos',
    mep: 'Dólar MEP',
  } satisfies Record<SavingsOption, string>,
  kept: (p: string) => `Conservó el ${p} de su valor`,
  grew: (p: string) => `Le ganó a la inflación por ${p}`,
  missing: (name: string) => `${name}: no hay datos para una de estas fechas.`,
  badPeriod: 'Elegí una fecha final posterior a la inicial.',
  recordTitle: 'El ganador cambia según las fechas',
  record: (r: { periods: number; fund: number; fi: number; mi: number }) =>
    `En ${r.periods} períodos de 12 meses, el fondo superó al dólar en ${r.fund}. A la inflación le ganaron el fondo en ${r.fi} y el dólar en ${r.mi}. Los períodos se superponen y todos terminan en 2025 o 2026.`,
  savingsSource: (date: string) =>
    `Fondo: MEGAQM Pesos, Clase A. Fuente no oficial, datos al ${date}. No incluye impuestos ni comisiones. Resultados pasados, no una recomendación.`,

  buys: '¿Cuántos meses te cubre?',
  cost: 'Tus gastos por mes',
  costHint: 'Alquiler, comida, servicios: lo que necesitás para vivir un mes.',
  costEmpty: 'Escribí tus gastos mensuales para ver cuántos meses te cubre este cobro.',
  months: (n: string) => `${n} meses`,
  today: 'Con este cobro, hoy',
  after: (from: string, to: string) =>
    `Si se repitiera lo que pasó entre ${from} y ${to}, y tus gastos subieran con la inflación`,
  researchTitle: 'Por qué lo medimos en meses',
  research:
    'En una investigación sobre jóvenes en Argentina, las experiencias de quienes volvieron a 9 de Julio sugieren que conservar un trabajo en otro lugar puede hacer posible el regreso. La pregunta no es solo cuánto ganás, sino qué te permite elegir.',
  rent: (cash: string, mep: string) =>
    `Un ejemplo: 12 meses de alquiler de un monoambiente en Buenos Aires, ahorrados a fines de 2022, un año después alcanzaban para ${cash} meses en pesos sin invertir o ${mep} en dólar MEP.`,
  researchLimit: 'Se basa en cinco entrevistas y alquileres publicados. No representa a todo el país.',
  researchLink: 'Leer la investigación',
}

const en: typeof es = {
  switchTo: 'Español',
  title: 'From payday to your plans',
  intro:
    'For people in Argentina who are paid from abroad: how many pesos arrive, how well they hold their value, and how many months they cover.',
  step: (n) => `Step ${n} of 3`,

  arrives: 'How much arrives?',
  amount: 'Amount you are paid',
  method: 'How does the money arrive?',
  ach: 'A US client sends me a bank transfer (ACH)',
  balance: 'It is already in my Payoneer balance',
  payoneerFee: 'What does Payoneer charge you to receive?',
  payoneerFeeHint: 'It depends on your account, and it can change the result. Check in Payoneer.',
  best: (name) => `${name} pays the most for this amount`,
  close: 'The top options are too close to call',
  closeBody: 'The gap is smaller than our margin of error. Check the final quote in each app.',
  bestBody: 'This is an estimate. The order changes with the amount and the current rate.',
  none: 'Not enough options to compare',
  noneBody: 'Try another amount, or come back in a few minutes if rates are missing.',
  use: 'Use in steps 2 and 3',
  using: 'Selected',
  between: (a, b) => `Between ${a} and ${b}`,
  detail: 'See fees and sources',
  rateLine: (rate, time) => `Rate: ${rate} per dollar · ${time}`,
  days: (n) => `Daily limits mean this amount takes ${n} days.`,
  transfers: (n) => `The per-withdrawal limit means ${n} withdrawals.`,
  kinds: { receive: 'Receive', withdraw: 'Withdraw', convert: 'Convert to pesos' },
  free: 'No charge',
  inRate: 'Included in the rate',
  evidence: { published: 'Published', estimate: 'Estimated', verified: 'Verified' },
  evidenceHelp: {
    published: 'the company states it on its own page.',
    estimate: 'we calculated it, or it comes from a third party.',
    verified: 'taken from a real, completed transaction.',
  },
  verifiedCount: (n) =>
    n === 0
      ? 'We have no verified real transactions yet, so every total is an estimate.'
      : `Verified real transactions: ${n}.`,
  notes: {
    arqReceive: 'US$3 to receive an ACH transfer. Sending pesos to a bank is free.',
    arqConvert:
      'ARQ does not publish its rate. We use ComparaDólar’s reading and assume 1 dollar = 1 digital dollar.',
    payoneerReceive: '1% (US$1 minimum) to receive dollars. It may vary by account.',
    payoneerReceiveWaived: 'Not charged again: the dollars are already in your balance.',
    payoneerReceiveFree: 'You chose 0% to receive. Confirm it in your account.',
    bitsoWithdraw: '2.9% to move money from Payoneer to Bitso. It arrives as digital dollars.',
    bitsoConvert:
      'Converting to pesos is separate from the 2.9%. We use Bitso’s market price, with and without its 0.6% fee.',
    prexWithdraw:
      'Prex states a 2% commission. Payoneer states 3.8% end to end. We show both, without adding them, at the MEP dollar rate.',
  },
  readExcerpt: 'read in a search-engine excerpt',
  checked: (d) => `checked ${d}`,
  unrankedTitle: 'Options we did not compare',
  unranked: {
    noRate: 'we could not get its rate right now.',
    feeUnconfirmed: 'we could not confirm the cost of moving dollars from Payoneer to ARQ.',
    belowMinimum: 'the amount is below the minimum.',
    aboveLimit: 'the amount is over the 30-day limit.',
  },
  paysDollars: 'pays out dollars, not pesos.',
  rateUnclear: 'we do not know which exchange rate it includes.',
  endToEnd: (p) => `${p} end to end`,
  neutral:
    'PesoShield is not affiliated with these companies and is not paid to recommend them. The order depends only on the pesos you would receive.',

  keeps: 'How well does it hold its value?',
  keepsIntro: (amount) =>
    `What would have happened to ${amount} saved over this period, after inflation.`,
  from: 'From the end of',
  to: 'To the end of',
  inflation: (p) => `Inflation over the period: ${p}`,
  options: { cash: 'Uninvested pesos', fund: 'Peso fund', mep: 'MEP dollars' },
  kept: (p) => `Kept ${p} of its value`,
  grew: (p) => `Beat inflation by ${p}`,
  missing: (name) => `${name}: no data for one of these dates.`,
  badPeriod: 'Choose an end date after the start date.',
  recordTitle: 'The winner depends on the dates',
  record: (r) =>
    `Across ${r.periods} 12-month periods, the fund beat dollars in ${r.fund}. The fund beat inflation in ${r.fi} and dollars did in ${r.mi}. The periods overlap and all end in 2025 or 2026.`,
  savingsSource: (date) =>
    `Fund: MEGAQM Pesos, Class A. Unofficial source, data as of ${date}. Excludes taxes and fees. Past results, not a recommendation.`,

  buys: 'How many months does it cover?',
  cost: 'Your monthly costs',
  costHint: 'Rent, food, bills: what you need to live for a month.',
  costEmpty: 'Enter your monthly costs to see how many months this payment covers.',
  months: (n) => `${n} months`,
  today: 'With this payment, today',
  after: (from, to) =>
    `If ${from} to ${to} repeated itself, and your costs rose with inflation`,
  researchTitle: 'Why we measure in months',
  research:
    'In a study of young people in Argentina, the experiences of people who returned to the town of 9 de Julio suggest that keeping a job elsewhere can make going back possible. The question is not only what you earn, but what it lets you choose.',
  rent: (cash, mep) =>
    `An example: 12 months of rent for a Buenos Aires studio, saved in late 2022, covered ${cash} months a year later in uninvested pesos, or ${mep} in MEP dollars.`,
  researchLimit: 'Based on five interviewees and advertised rents. It does not represent the whole country.',
  researchLink: 'Read the research',
}

export const COPY: Record<Lang, typeof es> = { es, en }
export type Copy = typeof es
