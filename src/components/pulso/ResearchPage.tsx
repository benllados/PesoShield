'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button, ButtonLink } from '@/components/ui'
import { useAccount } from '@/lib/account'
import { useLocale } from '@/lib/locale'
import type { Research, ResearchResult } from '@/lib/pulso/contract'

import { openResearch, setShared } from './api'
import { comeBackTo, forgetAsked, saveDraft, wasAsked, type Draft } from './draft'
import { Cites, SourceList, type Numbered } from './References'
import { CopyLink, ExampleTag, PrintButton, PulsoPage, SectionHead } from './parts'
import { track } from './track'
import { DEPTH_NAMES, countryName, problemWords } from './words'

const POLL_MS = 2_000
const POLL_FOR_MS = 120_000

type State = { research: Research; mine: boolean } | 'loading' | 'missing' | 'failed'

/**
 * `initial` is there when the answer is public and came with the page. Private
 * ones are fetched here, with the session of whoever asked.
 */
export function ResearchPage({ id, initial }: { id: string; initial: Research | null }) {
  const { t } = useLocale()
  const account = useAccount()
  const [state, setState] = useState<State>(initial ? { research: initial, mine: false } : 'loading')
  const [late, setLate] = useState(false)
  const [tries, setTries] = useState(0)
  const signedIn = Boolean(account.user)
  const waiting = typeof state === 'object' && state.research.state === 'pending'

  useEffect(() => {
    // A visitor reading a shared answer has nothing more to find out.
    if (initial && initial.state !== 'pending' && !signedIn) return
    let gone = false
    void openResearch(id).then((reply) => {
      if (gone) return
      if ('research' in reply) setState(reply)
      else if (!initial) setState(reply.problem === 'not-found' || reply.problem === 'signed-out' ? 'missing' : 'failed')
    })
    return () => {
      gone = true
    }
  }, [id, initial, signedIn, tries])

  useEffect(() => {
    if (!waiting || late) return
    const started = Date.now()
    const timer = setInterval(async () => {
      if (Date.now() - started > POLL_FOR_MS) return setLate(true)
      const reply = await openResearch(id)
      if ('research' in reply && reply.research.state !== 'pending') setState(reply)
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [id, waiting, late])

  if (state === 'loading') {
    return (
      <PulsoPage title={['Consulta', 'Research']}>
        <p role="status" className="wrap min-h-[60vh] pt-14 text-muted">
          {t('Abriendo la respuesta…', 'Opening the answer…')}
        </p>
      </PulsoPage>
    )
  }

  if (state === 'missing' || state === 'failed') {
    const words = problemWords('not-found', t)
    return (
      <Notice
        title={state === 'missing' ? words.title : t('No pudimos abrir esta consulta', 'We couldn’t open this research')}
        text={state === 'missing' ? (signedIn ? t('Revisá el enlace, o buscala en Mis consultas.', 'Check the link, or look for it under My questions.') : words.text) : t('Sigue guardada. Probá de nuevo en un momento.', 'It’s still saved. Try again in a moment.')}
      >
        {state === 'failed' ? (
          <Button
            onClick={() => {
              setState('loading')
              setTries(tries + 1)
            }}
          >
            {t('Probar de nuevo', 'Try again')}
          </Button>
        ) : signedIn ? (
          <ButtonLink href="/pulso/mis-consultas">{t('Ver mis consultas', 'See my questions')}</ButtonLink>
        ) : (
          <SignIn path={`/pulso/consulta/${encodeURIComponent(id)}`} />
        )}
        <ButtonLink href="/pulso" tone="outline">
          {t('Ir a la portada', 'Go to the front page')}
        </ButtonLink>
      </Notice>
    )
  }

  const { research, mine } = state
  if (research.state === 'failed' || (research.state === 'ready' && !research.result)) {
    const words = problemWords('unavailable', t)
    return (
      <Notice title={words.title} text={words.text}>
        <AskAgain draft={research}>{t('Volver a preguntar', 'Ask again')}</AskAgain>
      </Notice>
    )
  }
  if (research.state === 'pending' || !research.result) {
    return (
      <Notice
        title={research.question}
        text={
          late
            ? t('Está tardando demasiado. Si termina, la vas a encontrar en Mis consultas.', 'It’s taking too long. If it finishes, you’ll find it under My questions.')
            : t('Buscando y leyendo fuentes. Puede tardar hasta un minuto.', 'Searching and reading sources. It can take up to a minute.')
        }
      >
        {late ? <ButtonLink href="/pulso/mis-consultas">{t('Ver mis consultas', 'See my questions')}</ButtonLink> : null}
      </Notice>
    )
  }
  return (
    <Answer
      research={research}
      result={research.result}
      tools={mine ? <Sharing research={research} onChange={(shared) => setState({ mine, research: { ...research, shared } })} /> : <CopyLink path={`/pulso/consulta/${encodeURIComponent(id)}`} detail="research" />}
    />
  )
}

/** Carries the question in this tab, not in the address: addresses end up in server logs. */
function AskAgain({ draft, children }: { draft: Draft; children: ReactNode }) {
  const router = useRouter()
  return (
    <Button
      onClick={() => {
        saveDraft({ question: draft.question, depth: draft.depth, country: draft.country })
        router.push('/pulso')
      }}
    >
      {children}
    </Button>
  )
}

function SignIn({ path }: { path: string }) {
  const { t } = useLocale()
  useEffect(() => comeBackTo(path), [path])
  return <ButtonLink href="/cuenta">{t('Entrar', 'Sign in')}</ButtonLink>
}

function Notice({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <PulsoPage title={['Consulta', 'Research']}>
      <div className="wrap min-h-[60vh] pb-20 pt-8 md:pt-14">
        <h1 className="max-w-[48rem] text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.08] wrap-anywhere">{title}</h1>
        <p role="status" className="mt-4 max-w-[38rem] text-lg text-muted">
          {text}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">{children}</div>
      </div>
    </PulsoPage>
  )
}

function Answer({ research, result, tools }: { research: Research; result: ResearchResult; tools: ReactNode }) {
  const { t, f, lang } = useLocale()
  const heading = useRef<HTMLHeadingElement>(null)
  const { id, depth, question } = research

  useEffect(() => {
    track('result', depth)
    if (!wasAsked()) return
    heading.current?.focus()
    // After the focus, not before: React runs this twice in development.
    const timer = setTimeout(forgetAsked)
    return () => clearTimeout(timer)
  }, [id, depth])

  const exists = (index: number) => index >= 0 && index < result.sources.length
  const numbers = (citations: number[]) => citations.filter(exists).map((index) => index + 1)
  const cited = new Set([result.summaryCitations, ...result.findings.map((finding) => finding.citations)].flat().filter(exists))
  const all: Numbered[] = result.sources.map((source, index) => ({ number: index + 1, source }))
  const used = all.filter(({ number }) => cited.has(number - 1))
  const others = all.filter(({ number }) => !cited.has(number - 1))
  // "Other" covers blogs, vendors and social posts. When most of an answer rests on them, say so first.
  const thin = used.filter(({ source }) => source.tier === 'other').length * 2 > used.length
  const country = countryName(research.country, lang)
  const short = question.length > 70 ? `${question.slice(0, 67)}…` : question

  return (
    <PulsoPage title={[short, short]} example={research.mode === 'fixture'}>
      <article className="wrap pb-20 pt-8 md:pt-14">
        <header className="max-w-[60rem]">
          {/* Long questions get a smaller size, so the answer still starts on the first screen. */}
          <h1
            ref={heading}
            tabIndex={-1}
            lang={research.lang}
            className={`leading-[1.08] shadow-none outline-none wrap-anywhere ${question.length > 110 ? 'text-[clamp(1.5rem,2.6vw,2.25rem)]' : 'text-[clamp(1.875rem,3.8vw,3.25rem)]'}`}
          >
            {question}
          </h1>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted">
            <ExampleTag mode={research.mode} />
            <span>
              {t('Búsqueda', 'Search:')} {DEPTH_NAMES[depth][lang].toLowerCase()}, <time dateTime={research.createdAt}>{f.dateTime(research.createdAt)}</time>
              {country ? `, ${country}` : ''}
            </span>
          </p>
        </header>

        <div className="mt-8 grid gap-x-14 gap-y-12 lg:grid-cols-[8fr_4fr] print:block">
          <div lang={research.lang}>
            <section aria-label={t('Resumen', 'Summary')} className="border-t-2 border-ink pt-5">
              <p className="max-w-[46rem] text-lg leading-relaxed md:text-xl">
                {result.summary}
                <Cites numbers={numbers(result.summaryCitations)} />
              </p>
              {result.summaryCitations.length ? null : (
                <p lang={lang} className="mt-3 text-[0.9375rem] text-muted">
                  {t('Este resumen no trae citas propias. Las fuentes están en cada hallazgo.', 'This summary has no citations of its own. The sources are with each finding.')}
                </p>
              )}
              {thin ? (
                <p lang={lang} className="mt-4 max-w-[46rem] border-l-4 border-taxi pl-3 text-[0.9375rem]">
                  {t(
                    'La mayoría de las fuentes citadas no son oficiales, de la empresa ni de medios conocidos. Leé esta respuesta con más cuidado.',
                    'Most of the sources cited aren’t official, from the company or from known news outlets. Read this answer with more care.',
                  )}
                </p>
              ) : null}
            </section>

            {result.findings.length ? (
              <section aria-labelledby="hallazgos" className="mt-10">
                <SectionHead id="hallazgos" title={t('Qué encontramos', 'What we found')} />
                <ul className="mt-1">
                  {result.findings.map((finding) => (
                    <li key={finding.title} className="border-b border-line py-5">
                      <h3 className="max-w-[46rem] text-xl leading-snug tracking-[-0.01em]">{finding.title}</h3>
                      <p className="mt-2 max-w-[46rem] leading-relaxed">
                        {finding.detail}
                        <Cites numbers={numbers(finding.citations)} />
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {result.uncertainty ? (
              <section aria-labelledby="dudas" className="mt-10 bg-mist p-5 md:p-7 print:border print:border-ink">
                <h2 id="dudas" className="text-2xl leading-tight">
                  {t('Lo que no está claro', 'What isn’t clear')}
                </h2>
                <p className="mt-3 max-w-[44rem] leading-relaxed">{result.uncertainty}</p>
              </section>
            ) : null}

            {result.companies.length || result.countries.length ? (
              <dl className="mt-10 grid gap-x-10 gap-y-4 border-t border-line pt-4 sm:grid-cols-2 [&_dt]:text-sm [&_dt]:text-muted">
                {result.companies.length ? (
                  <div>
                    <dt>{t('Empresas y organismos mencionados', 'Companies and institutions mentioned')}</dt>
                    <dd>{result.companies.join(', ')}</dd>
                  </div>
                ) : null}
                {result.countries.length ? (
                  <div>
                    <dt>{t('Países', 'Countries')}</dt>
                    <dd>{result.countries.join(', ')}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {result.related.length ? (
              <section aria-labelledby="seguir" className="mt-12 print:hidden">
                <SectionHead id="seguir" title={t('Para seguir preguntando', 'Questions to ask next')} />
                <ul>
                  {result.related.map((related) => (
                    <li key={related} className="border-b border-line">
                      <Link href="/pulso" onClick={() => saveDraft({ question: related, depth: 'standard', country: research.country })} className="flex min-h-12 items-center py-3 leading-snug underline-offset-4 hover:underline">
                        {related}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <div className="flex flex-col gap-10 print:mt-10">
            <div className="flex flex-wrap items-start gap-3 print:hidden">
              {tools}
              <PrintButton />
            </div>
            <section aria-labelledby="fuentes">
              <SectionHead id="fuentes" title={t('Fuentes', 'Sources')} />
              <SourceList items={used} />
              {others.length ? (
                <>
                  <h3 className="mt-8 text-sm text-muted">{t('Otras páginas que aparecieron, sin citar', 'Other pages found but not cited')}</h3>
                  <SourceList items={others} />
                </>
              ) : null}
            </section>
            <p className="text-sm text-muted">
              {t(
                'Respuesta generada a partir de estas páginas. Puede tener errores: abrí la fuente antes de usar un dato. No es asesoramiento financiero.',
                'Answer generated from these pages. It can contain mistakes: open the source before using a fact. This is not financial advice.',
              )}
            </p>
          </div>
        </div>
      </article>
    </PulsoPage>
  )
}

/** Private until its author says otherwise, and back to private whenever they like. */
function Sharing({ research, onChange }: { research: Research; onChange: (shared: boolean) => void }) {
  const { t } = useLocale()
  const words = useRef<HTMLParagraphElement>(null)
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle')

  async function change(shared: boolean) {
    setState('working')
    const done = await setShared(research.id, shared)
    setState(done ? 'idle' : 'failed')
    if (!done) return
    if (shared) track('share', 'research')
    onChange(shared)
    // The button just pressed is gone; what changed is the next thing to read.
    words.current?.focus()
  }

  return (
    <div className="flex basis-full flex-col items-start gap-3">
      <p ref={words} tabIndex={-1} role="status" className="text-[0.9375rem] shadow-none outline-none">
        {state === 'failed'
          ? t('No se pudo cambiar. Probá de nuevo.', 'It couldn’t be changed. Try again.')
          : research.shared
            ? t('Cualquiera que tenga el enlace puede leer esta consulta.', 'Anyone with the link can read this.')
            : t('Solo vos podés ver esta consulta.', 'Only you can see this.')}
      </p>
      {research.shared ? (
        <div className="flex flex-wrap items-start gap-3">
          <CopyLink path={`/pulso/consulta/${encodeURIComponent(research.id)}`} detail="research" />
          <button type="button" disabled={state === 'working'} onClick={() => void change(false)} className="link min-h-11 px-2">
            {t('Dejar de compartir', 'Stop sharing')}
          </button>
        </div>
      ) : (
        <Button tone="outline" disabled={state === 'working'} onClick={() => void change(true)}>
          {t('Crear enlace para compartir', 'Create a link to share')}
        </Button>
      )}
    </div>
  )
}
