'use client'

import { PageHead } from '@/components/PageHead'
import { ExternalLink } from '@/components/ui'
import { PHOTOS } from '@/data/photos'
import { useLocale, usePageTitle } from '@/lib/locale'

export function Help() {
  const { t } = useLocale()
  usePageTitle('Ayuda', 'Help')
  const questions = [
    [
      t('¿Por qué los montos son estimados?', 'Why are the amounts estimates?'),
      t(
        'Los calculamos con comisiones publicadas y cotizaciones públicas. No los comprobamos con operaciones reales. Antes de mover plata, mirá la cotización final en la app que elijas.',
        'We calculate them from published fees and public rates. We have not checked them against real transactions. Before moving money, look at the final quote in the app you choose.',
      ),
    ],
    [
      t('¿Cómo se ordenan las opciones?', 'How are the options ranked?'),
      t(
        'Solo por los pesos que recibirías. Si la diferencia es menor al 1% o los rangos se superponen, decimos que están muy parejas.',
        'Only by the pesos you would receive. If the gap is under 1% or the ranges overlap, we call them too close.',
      ),
    ],
    [
      t('¿Qué precio se usa al convertir?', 'Which price is used to convert?'),
      t(
        'Si vendés dólares, te pagan el precio de compra. Si los comprás, pagás el de venta, que es más alto.',
        'When you sell dollars, you are paid the buying price. When you buy them, you pay the selling price, which is higher.',
      ),
    ],
    [
      t('¿Qué son el dólar MEP y el blue?', 'What are the MEP and blue dollars?'),
      t(
        'El MEP se compra de forma legal con bonos, a través de un banco o bróker. El blue es el mercado informal: lo mostramos solo como referencia.',
        'The MEP dollar is bought legally through bonds, with a bank or broker. The blue dollar is the informal market, shown only for reference.',
      ),
    ],
    [
      t('¿Dónde se guardan mis datos?', 'Where is my data kept?'),
      t(
        'Sin cuenta, lo que cargás en Mi mes y en Patrimonio queda solo en este navegador: si borrás sus datos, se pierde. Con una cuenta gratis queda guardado y lo ves desde cualquier equipo. En Mi cuenta podés descargarlo o borrarlo.',
        'Without an account, what you add in My month and Property stays in this browser only: clearing its data deletes it. With a free account it is saved and you can see it on any device. You can download or delete it in Account.',
      ),
    ],
  ]

  return (
    <>
      <PageHead photo="ayuda" title={t('Ayuda', 'Help')} />
      <dl className="wrap pb-10 pt-10 [&>div:first-child]:border-t-0 md:pt-14">
        {questions.map(([question, answer]) => (
          <div key={question} className="grid gap-x-16 gap-y-3 border-t border-line py-8 md:grid-cols-[1fr_1.4fr]">
            <dt className="text-2xl leading-tight">{question}</dt>
            <dd className="max-w-[40rem] text-muted">{answer}</dd>
          </div>
        ))}
      </dl>
      <section id="fotos" className="wrap scroll-mt-24 border-t border-line pb-24 pt-8">
        <h2 className="text-2xl leading-tight">{t('Fotos de Buenos Aires', 'Photos of Buenos Aires')}</h2>
        <p className="mt-2 text-base text-muted">{t('Recortadas para cada página.', 'Cropped for each page.')}</p>
        <ul className="mt-5 grid gap-x-16 text-base md:grid-cols-2">
          {PHOTOS.map((photo) => (
            <li key={photo.url} className="py-2">
              <ExternalLink href={photo.url}>{photo.title}</ExternalLink>, {photo.author},{' '}
              {photo.licenceUrl ? (
                <ExternalLink href={photo.licenceUrl}>{photo.licence}</ExternalLink>
              ) : (
                t('dominio público', 'public domain')
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
