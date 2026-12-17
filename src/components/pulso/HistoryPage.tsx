'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { Button, ButtonLink, cn } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Me, ResearchSummary } from '@/lib/pulso/contract'

import { AskForm } from './AskForm'
import { removeResearch, useMe } from './api'
import { comeBackTo } from './draft'
import { Empty, PageTop, PulsoPage } from './parts'
import { DEPTH_NAMES, countryName, problemWords } from './words'

export function HistoryPage() {
  const { t } = useLocale()
  const [me, setMe] = useMe()
  const signedIn = typeof me === 'object' && me.signedIn

  return (
    <PulsoPage title={['Mis consultas', 'My questions']} example={typeof me === 'object' && me.mode === 'fixture' && me.history.length > 0}>
      <PageTop footage="mes" title={t('Mis consultas', 'My questions')}>
        {signedIn ? t('Solo las ves vos, salvo las que elijas compartir.', 'Only you can see them, except the ones you choose to share.') : null}
      </PageTop>
      <div className="wrap min-h-[40vh] pb-20 pt-8 md:pt-10">
        {me === 'loading' ? (
          <p role="status" className="text-muted">{t('Abriendo tus consultas…', 'Opening your questions…')}</p>
        ) : me === 'failed' ? (
          <Empty title={t('No pudimos abrir tus consultas', 'We couldn’t open your questions')}>
            <p>{t('Siguen guardadas. Probá de nuevo en un momento.', 'They’re still saved. Try again in a moment.')}</p>
            <Button className="mt-5" onClick={() => location.reload()}>
              {t('Probar de nuevo', 'Try again')}
            </Button>
          </Empty>
        ) : me.signedIn ? (
          <Mine me={me} onRemove={(id) => setMe({ ...me, history: me.history.filter((item) => item.id !== id) })} />
        ) : (
          <SignedOut />
        )}
      </div>
    </PulsoPage>
  )
}

function SignedOut() {
  const { t } = useLocale()
  useEffect(() => comeBackTo('/pulso/mis-consultas'), [])
  return (
    <div className="appear max-w-[40rem]">
      <p className="text-xl leading-snug">
        {t(
          'Con una cuenta gratis podés hacer preguntas y volver a leer las respuestas cuando quieras.',
          'With a free account you can ask questions and read the answers again whenever you like.',
        )}
      </p>
      <p className="mt-3 text-muted">
        {t(
          'Cada búsqueda gasta créditos, y la cuenta permite repartirlos entre todos. Es la misma cuenta de Alcanza. Las novedades, la regulación y los informes se leen sin entrar.',
          'Each search uses up credits, and accounts let us share them out fairly. It’s the same account as Alcanza. News, regulation and reports need no account.',
        )}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/cuenta" tone="yellow">
          {t('Entrar o crear cuenta', 'Sign in or create an account')}
        </ButtonLink>
        <ButtonLink href="/pulso" tone="outline">
          {t('Ir a la portada', 'Go to the front page')}
        </ButtonLink>
      </div>
    </div>
  )
}

function Mine({ me, onRemove }: { me: Me; onRemove: (id: string) => void }) {
  const { t } = useLocale()
  const list = useRef<HTMLHeadingElement>(null)
  if (!me.history.length) {
    return (
      <section aria-labelledby="primera" className="max-w-[56rem]">
        <h2 id="primera" className="text-2xl leading-tight">
          {t('Todavía no hiciste ninguna pregunta', 'You haven’t asked anything yet')}
        </h2>
        <p className="mb-5 mt-2 max-w-[38rem] text-muted">
          {t('Hacé la primera acá. La respuesta queda guardada en esta página, con sus fuentes.', 'Ask your first one here. The answer is kept on this page, with its sources.')}
        </p>
        <AskForm tone="light" />
      </section>
    )
  }
  return (
    <>
      <Standing me={me} />
      <section aria-labelledby="historial" className="mt-6 max-w-[60rem]">
        <h2 ref={list} tabIndex={-1} id="historial" className="sr-only">
          {t('Historial', 'History')}
        </h2>
        <ul className="appear-each border-t-2 border-ink">
          {me.history.map((item) => (
            <Past
              key={item.id}
              item={item}
              onRemove={() => {
                onRemove(item.id)
                list.current?.focus()
              }}
            />
          ))}
        </ul>
      </section>
    </>
  )
}

/** What is left this month, and why it may be less than usual. */
function Standing({ me: { allowance, service } }: { me: Me }) {
  const { t, f } = useLocale()
  if (service === 'paused' || service === 'off') return <p className="max-w-[44rem] border-l-4 border-taxi pl-3">{problemWords(service, t).text}</p>
  if (!allowance) return null
  const [standard, deep] = [allowance.standard, allowance.deep].map(({ limit, used }) => Math.max(0, limit - used))
  return (
    <p className="max-w-[44rem]">
      {service === 'reduced' ? t('Quedan pocos créditos este mes, así que hay menos búsquedas por persona. ', 'Credits are running low this month, so everyone has fewer searches. ') : null}
      {t(
        `Este mes te quedan ${standard} de ${allowance.standard.limit} búsquedas estándar y ${deep} de ${allowance.deep.limit} profundas. Se renuevan el ${f.date(allowance.resets)}.`,
        `This month you have ${standard} of ${allowance.standard.limit} standard searches and ${deep} of ${allowance.deep.limit} deep ones left. They renew on ${f.date(allowance.resets)}.`,
      )}
    </p>
  )
}

/** As long as `.fold` takes to close. */
const CLOSING_MS = 280

function Past({ item, onRemove }: { item: ResearchSummary; onRemove: () => void }) {
  const { t, lang, f } = useLocale()
  const [step, setStep] = useState<'idle' | 'asking' | 'working' | 'failed' | 'gone'>('idle')
  const country = countryName(item.country, lang)

  async function remove() {
    setStep('working')
    if (!(await removeResearch(item.id))) return setStep('failed')
    setStep('gone')
    setTimeout(onRemove, CLOSING_MS)
  }

  return (
    <li className="fold" data-open={step !== 'gone'}>
      {/* Cut only while it closes, so the focus ring shows whole the rest of the time. */}
      <div className={cn('border-b border-line', step !== 'gone' && 'overflow-visible')}>
        <div className="py-3.5">
          <div className="flex items-start justify-between gap-x-6">
            <div className="min-w-0">
              <Link href={`/pulso/consulta/${encodeURIComponent(item.id)}`} lang={item.lang} className="block py-1 text-lg leading-snug underline-offset-4 wrap-anywhere hover:underline">
                {item.question}
              </Link>
              <p className="text-sm text-muted">
                {DEPTH_NAMES[item.depth][lang]}, <time dateTime={item.createdAt}>{f.dateTime(item.createdAt)}</time>
                {country ? `, ${country}` : ''}
                {item.shared ? `, ${t('compartida', 'shared')}` : ''}
                {item.state === 'pending' ? `, ${t('en curso', 'in progress')}` : item.state === 'failed' ? `, ${t('no se completó', 'didn’t finish')}` : ''}
              </p>
            </div>
            {step === 'idle' ? (
              <button type="button" onClick={() => setStep('asking')} aria-label={t(`Borrar: ${item.question}`, `Delete: ${item.question}`)} className="link -mr-2 min-h-11 shrink-0 px-2 text-[0.9375rem] text-muted hover:text-ink">
                {t('Borrar', 'Delete')}
              </button>
            ) : null}
          </div>
          {step === 'idle' ? null : (
            <div className="appear mt-3 flex flex-wrap items-center gap-3">
              <p role="alert" className="w-full font-medium">
                {step === 'failed'
                  ? t('No se pudo borrar. Probá de nuevo.', 'It couldn’t be deleted. Try again.')
                  : t('Se borra de tu historial y, si la compartiste, el enlace deja de andar.', 'It goes from your history and, if you shared it, the link stops working.')}
              </p>
              <Button autoFocus tone="outline" disabled={step !== 'asking' && step !== 'failed'} onClick={() => setStep('idle')}>
                {t('No borrar', 'Don’t delete')}
              </Button>
              <Button disabled={step !== 'asking' && step !== 'failed'} onClick={() => void remove()} className="bg-red! hover:bg-[#8f1813]!">
                {t('Sí, borrar', 'Yes, delete')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
