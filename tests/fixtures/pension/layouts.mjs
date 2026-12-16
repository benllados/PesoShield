/**
 * Invented pension statements as HTML. The people do not exist and the ID
 * numbers are impossible on purpose (CUIL prefix 00, all zeros and nines).
 */

const MARK = 'EJEMPLO FICTICIO'

const page = (css, body) => `<!doctype html><html lang="es"><meta charset="utf-8"><style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
html, body { margin: 0; background: #fff; color: #111 }
.hoja { width: 794px; min-height: 1122px; padding: 48px; break-after: page }
.hoja:last-child { break-after: auto }
table { width: 100%; border-collapse: collapse }
.n { text-align: right; white-space: nowrap }
${css}</style>${body}</html>`

const ansesRow = ([code, concept, earning, deduction]) =>
  `<tr><td>${code}</td><td>${concept}</td><td class="n">${earning ?? ''}</td><td class="n">${deduction ?? ''}</td></tr>`

/** The classic ANSES receipt: one row per concept, two amount columns. */
export function anses(d) {
  const sheet = (rows, totals, number) => `<div class="hoja">
  <header><div><b class="logo">ANSES</b><br>Administración Nacional de la Seguridad Social</div><div class="n"><b>Recibo de haberes</b><br>${MARK}<br>Hoja ${number}</div></header>
  <table class="datos">
    <tr><td><i>Beneficiario</i>${d.name}</td><td><i>CUIL</i>00-99999999-0</td><td><i>Beneficio N°</i>15-0-0000000-0</td></tr>
    <tr><td><i>Banco</i>Banco de Ejemplo, Suc. 000</td><td><i>Documento</i>99.999.999</td><td><i>CBU</i>0000000000000000000000</td></tr>
  </table>
  <p class="pago">Período: <b>${d.period}</b><span>${d.payment}</span></p>
  <table class="filas"><tr><th>Código</th><th>Concepto</th><th class="n">Haberes</th><th class="n">Descuentos</th></tr>
  ${rows.map(ansesRow).join('')}</table>
  ${totals}
  <p class="pie">${d.next ?? ''}<br>Emitido el 02/01/2020. ${MARK}: no es un documento válido.</p></div>`

  const totals = `<table class="totales">${d.totals.map(([label, value]) => `<tr><td>${label}</td><td class="n">${value}</td></tr>`).join('')}</table>`
  const split = d.splitAt ?? d.rows.length
  const sheets =
    split < d.rows.length
      ? sheet(d.rows.slice(0, split), '<p class="n">Continúa en la hoja siguiente</p>', 1) + sheet(d.rows.slice(split), totals, 2)
      : sheet(d.rows, totals, 1)

  return page(
    `body { font: 14px ${d.font ?? 'Arial, sans-serif'} }
    header { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 12px }
    .logo { font-size: 26px }
    .datos { margin: 16px 0 } .datos td { border: 1px solid #999; padding: 6px 8px } i { display: block; font-style: normal; font-size: 10px; color: #444 }
    .pago { display: flex; justify-content: space-between }
    .filas th { text-align: left; border-bottom: 1px solid #111; padding: 6px 4px } .filas th.n { text-align: right }
    .filas td { padding: 6px 4px } .filas td.n { width: 150px }
    .totales { width: 380px; margin: 28px 0 28px auto; border-top: 1px solid #111 } .totales td { padding: 6px 4px } .totales tr:last-child { font-weight: bold }
    .pie { font-size: 12px }`,
    sheets,
  )
}

/** Buenos Aires province: other wording, one amount column, totals side by side. */
export function ips(d) {
  return page(
    `body { font: 13px "Times New Roman", serif }
    h1 { font-size: 18px; margin: 0 } h2 { font-size: 13px; margin: 18px 0 4px; background: #e5e5e5; padding: 4px }
    td { padding: 4px } .caja td { border: 1px solid #333; text-align: center; width: 33% } .caja { margin-top: 24px } .caja tr:last-child { font-size: 16px; font-weight: bold }`,
    `<div class="hoja"><h1>Instituto de Previsión Social</h1>Provincia de Buenos Aires - ${MARK}
    <table style="margin-top:16px"><tr><td>Apellido y nombre: ${d.name}</td><td>C.U.I.L.: 00-99999999-0</td></tr>
    <tr><td>Nro. de beneficio: 0-00-0000000-9</td><td>Cuenta: 0000-999999/9</td></tr>
    <tr><td>Mes liquidado: ${d.period}</td><td>${d.payment}</td></tr></table>
    <h2>ASIGNACIONES</h2><table>${d.earnings.map(([c, v]) => `<tr><td>${c}</td><td class="n">${v}</td></tr>`).join('')}</table>
    <h2>RETENCIONES</h2><table>${d.deductions.map(([c, v]) => `<tr><td>${c}</td><td class="n">${v}</td></tr>`).join('')}</table>
    <table class="caja"><tr>${d.totals.map(([l]) => `<td>${l}</td>`).join('')}</tr><tr>${d.totals.map(([, v]) => `<td>${v}</td>`).join('')}</tr></table></div>`,
  )
}

/** A foreign pension: few lines, the currency written out. */
export function foreign(d) {
  return page(
    `body { font: 15px Georgia, serif } h1 { font-size: 22px } td { padding: 8px 0; border-bottom: 1px solid #ccc }`,
    `<div class="hoja"><h1>${d.issuer}</h1><p>${MARK}</p><p>Titular: ${d.name}<br>Referencia: ZZ-000-0000-99</p>
    <table>${d.lines.map(([l, v]) => `<tr><td>${l}</td><td class="n">${v}</td></tr>`).join('')}</table></div>`,
  )
}

/** The same figures as a phone shows them: each label above its value. */
export function phone(d) {
  return page(
    `body { font: 15px Helvetica, Arial, sans-serif; background: #eef1f5 } .top { background: #0b4f8a; color: #fff; padding: 18px 16px; font-size: 18px }
    .card { background: #fff; margin: 12px; padding: 14px; border-radius: 12px } small { display: block; color: #5b6570; font-size: 12px } .fila { display: flex; justify-content: space-between; padding: 7px 0 }
    .neto { font-size: 26px; font-weight: bold }`,
    `<div class="top">Mis cobros</div><div class="card"><small>${MARK}</small>${d.name}<br>CUIL 00-99999999-0</div>
    <div class="card"><div class="fila"><div><small>Período</small>${d.period}</div><div><small>Fecha de cobro</small>${d.date}</div></div>
    <small>Neto a cobrar</small><div class="neto">${d.net}</div></div>
    <div class="card"><b>Detalle del haber jubilatorio</b>${d.lines.map(([l, v]) => `<div class="fila"><span>${l}</span><span>${v}</span></div>`).join('')}</div>
    <div class="card"><small>Próximo cobro</small>${d.next}</div>`,
  )
}

export function ticket() {
  const items = [['Yerba 1 kg', '4.350,00'], ['Leche entera x2', '3.180,00'], ['Pan lactal', '2.790,50'], ['Queso cremoso', '6.415,20']]
  return page(
    `body { font: 15px "Courier New", monospace; width: 380px; padding: 16px } .fila { display: flex; justify-content: space-between } center { margin: 8px 0 }`,
    `<center><b>SUPERMERCADO INVENTADO S.A.</b><br>${MARK}<br>CUIT 00-99999999-0<br>TIQUE FACTURA B 0000-00000000<br>Fecha 14/11/2026 18:32</center>
    ${items.map(([l, v]) => `<div class="fila"><span>${l}</span><span>${v}</span></div>`).join('')}<hr>
    <div class="fila"><span>SUBTOTAL</span><span>16.735,70</span></div><div class="fila"><span>Dto. jubilados 10%</span><span>-1.673,57</span></div>
    <div class="fila"><b>TOTAL $</b><b>15.062,13</b></div><center>IVA contenido $ 2.614,09<br>Gracias por su compra</center>`,
  )
}

const NAME = 'Persona Inventada'

const regularRows = [
  ['001', 'Haber mensual', '598.214,60'],
  ['017', 'Reparación histórica', '122.335,75'],
  ['095', 'Complemento por zona', '38.449,65'],
  ['301', 'Obra social (INSSJP) Ley 19.032', undefined, '45.540,00'],
  ['342', 'Cuota centro de jubilados', undefined, '4.210,15'],
  ['370', 'Crédito ANSES cuota 08/24', undefined, '31.769,50'],
]
const regularTotals = [['Total haberes', '759.000,00'], ['Total descuentos', '81.519,65'], ['Neto a cobrar', '$ 677.480,35']]
const november = { name: NAME, period: '11/2026', payment: 'Cobro a partir del 10/11/2026', next: 'Próximo cobro: a partir del 10/12/2026', rows: regularRows, totals: regularTotals }

/** Fixture name to HTML. `generate.mjs` turns each one into its file. */
export const statements = {
  regular: anses(november),
  // Both the rows and the totals run on to a second sheet.
  twoPages: anses({ ...november, splitAt: 3 }),
  typewriter: anses({
    ...november,
    font: '"Courier New", monospace',
    period: 'Noviembre 2026',
    payment: 'Fecha de pago: 12/11/2026',
    rows: [
      ['001', 'HABER MENSUAL', '412.906,18'],
      ['010', 'SUPLEMENTO LEY 27.609', '57.318,42'],
      ['301', 'OBRA SOCIAL PAMI', undefined, '14.106,74'],
      ['315', 'AFILIACION SINDICAL', undefined, '4.702,25'],
    ],
    totals: [['TOTAL BRUTO', '470.224,60'], ['TOTAL DESCUENTOS', '18.808,99'], ['LIQUIDO A COBRAR', '$ 451.415,61']],
  }),
  june: anses({
    ...november,
    period: 'Junio 2026',
    payment: 'Fecha de pago: 09/06/2026',
    next: 'Próxima fecha de pago: 08/07/2026',
    rows: [
      ['001', 'Haber mensual', '398.750,40'],
      ['040', 'Sueldo anual complementario', '199.375,20'],
      ['088', 'Bono extraordinario previsional', '70.000,00'],
      ['301', 'Obra social (INSSJP) Ley 19.032', undefined, '11.962,51'],
      ['302', 'Obra social s/ aguinaldo', undefined, '5.981,26'],
    ],
    totals: [['Total haberes', '668.125,60'], ['Total descuentos', '17.943,77'], ['Neto a cobrar', '$ 650.181,83']],
  }),
  withoutNet: anses({ ...november, totals: regularTotals.slice(0, 2) }),
  doesNotAddUp: anses({ ...november, totals: [regularTotals[0], regularTotals[1], ['Neto a cobrar', '$ 667.480,35']] }),
  ips: ips({
    name: NAME,
    period: 'NOV/26',
    payment: 'Acreditación en cuenta: 30/11/2026',
    earnings: [['Haber básico jubilatorio', '801.336,90'], ['Bonificación por antigüedad', '264.441,18']],
    deductions: [['IOMA', '51.157,35'], ['Seguro de vida', '1.984,00']],
    totals: [['Total asignaciones', '$ 1.065.778,08'], ['Total retenciones', '$ 53.141,35'], ['Líquido a percibir', '$ 1.012.636,73']],
  }),
  dollars: foreign({
    issuer: 'Caja de Retiro del Exterior Imaginaria',
    name: NAME,
    lines: [['Período', 'Noviembre de 2026'], ['Fecha de pago', '3 de noviembre de 2026'], ['Pensión bruta', 'US$ 1.284,00'], ['Total retenciones', 'US$ 192,60'], ['Importe neto', 'US$ 1.091,40'], ['Equivalente en pesos (tipo de cambio de referencia)', '$ 1.582.530,00']],
  }),
  euros: foreign({
    issuer: 'Instituto Imaginario de Pensiones',
    name: NAME,
    lines: [['Mes de la pensión', 'Noviembre 2026'], ['Fecha de pago', '25/11/2026'], ['Importe íntegro', '934,18 €'], ['Total deducciones', '37,37 €'], ['Líquido a percibir', '896,81 €']],
  }),
  phone: phone({
    name: NAME,
    period: 'Noviembre 2026',
    date: '10/11/2026',
    net: '$ 677.480,35',
    lines: [['Haber mensual', '$ 720.550,35'], ['Complemento por zona', '$ 38.449,65'], ['Total haberes', '$ 759.000,00'], ['Obra social', '-$ 81.519,65'], ['Total descuentos', '-$ 81.519,65']],
    next: '10/12/2026',
  }),
  ticket: ticket(),
}
