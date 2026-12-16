'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { Button, ButtonLink } from '@/components/ui'
import { useLocale } from '@/lib/locale'
import type { Allowance, Depth, Me, ResearchSummary } from '@/lib/pulso/contract'

import { removeResearch, useMe } from './api'
import { comeBackTo } from './draft'
import { Empty, PageTop, PulsoPage, SectionHead } from './parts'
import { DEPTH_NAMES, countryName, problemWords } from './words'

export function HistoryPage() {
  const { t } = useLocale()
  const [me, setMe] = useMe()
  const signedIn = typeof me === 'object' && me.signedIn

  return (
    <PulsoPage title={['Mis consultas', 'My questions']} example={typeof me === 'object' && me.mode === 'fixture' && me.history.length > 0}>
      <PageTop title={t('Mis consultas', 'My questions')}>
        {signedIn ? t('Solo las ves vos, salvo las que elijas compartir.', 'Only you can see them, except the ones you choose to share.') : null}
      </PageTop>
      <div className="wrap min-h-[40vh] pb-20">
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
    <div className="max-w-[40rem] border-t-2 border-ink pt-5">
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
  return (
    <div className="grid gap-x-12 gap-y-12 lg:grid-cols-[4fr_8fr]">
      <section aria-labelledby="cupo">
        <SectionHead id="cupo" title={t('Este mes', 'This month')} />
        {me.allowance ? <Used allowance={me.allowance} /> : null}
        {me.service === 'ok' ? null : (
          <p className="mt-4 border-l-4 border-taxi pl-3 text-[0.9375rem]">
            {me.service === 'reduced'
              ? t('Quedan pocos créditos este mes, así que hay menos búsquedas por persona.', 'Credits are running low this month, so everyone has fewer searches.')
              : problemWords(me.service, t).text}
          </p>
        )}
      </section>
      <section aria-labelledby="historial">
        <div className="border-t-2 border-ink pt-3">
          <h2 ref={list} tabIndex={-1} id="historial" className="text-2xl leading-tight shadow-none outline-none">
            {t('Historial', 'History')}
          </h2>
        </div>
        {me.history.length ? (
          <ul className="mt-1">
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
        ) : (
          <p className="py-4 text-muted">
            {t('Todavía no hiciste ninguna pregunta.', 'You haven’t asked anything yet.')}{' '}
            <Link href="/pulso" className="link inline-block py-2.5 text-ink">
              {t('Hacer la primera', 'Ask your first')}
            </Link>
          </p>
        )}
      </section>
    </div>
  )
}

function Used({ allowance }: { allowance: Allowance }) {
  const { t, lang, f } = useLocale()
  return (
    <>
      <dl className="mt-1">
        {(['standard', 'deep'] as Depth[]).map((kind) => (
          <div key={kind} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
            <dt>{kind === 'standard' ? t('Estándar usadas', 'Standard used') : `${DEPTH_NAMES.deep[lang]}${t('s usadas', ' used')}`}</dt>
            <dd className="figure text-xl">
              {allowance[kind].used} {t('de', 'of')} {allowance[kind].limit}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">
        {t('Se renuevan el', 'They renew on')} {f.date(allowance.resets)}. {t('Leer lo publicado no gasta búsquedas.', 'Reading what’s published uses none.')}
      </p>
    </>
  )
}

function Past({ item, onRemove }: { item: ResearchSummary; onRemove: () => void }) {
  const { t, lang, f } = useLocale()
  const [step, setStep] = useState<'idle' | 'asking' | 'working' | 'failed'>('idle')
  const country = countryName(item.country, lang)

  async function remove() {
    setStep('working')
    if (await removeResearch(item.id)) onRemove()
    else setStep('failed')
  }

  return (
    <li className="border-b border-line py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 sm:flex-nowrap">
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
          <button type="button" onClick={() => setStep('asking')} aria-label={t(`Borrar: ${item.question}`, `Delete: ${item.question}`)} className="link min-h-11 shrink-0 text-[0.9375rem]">
            {t('Borrar', 'Delete')}
          </button>
        ) : null}
      </div>
      {step === 'idle' ? null : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p role="alert" className="w-full font-medium">
            {step === 'failed'
              ? t('No se pudo borrar. Probá de nuevo.', 'It couldn’t be deleted. Try again.')
              : t('Se borra de tu historial y, si la compartiste, el enlace deja de andar.', 'It goes from your history and, if you shared it, the link stops working.')}
          </p>
          <Button autoFocus tone="outline" disabled={step === 'working'} onClick={() => setStep('idle')}>
            {t('No borrar', 'Don’t delete')}
          </Button>
          <Button disabled={step === 'working'} onClick={() => void remove()} className="bg-red hover:bg-[#8f1813]">
            {t('Sí, borrar', 'Yes, delete')}
          </Button>
        </div>
      )}
    </li>
  )
}
