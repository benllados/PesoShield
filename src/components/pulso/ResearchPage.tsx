'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react'

import { Button, ButtonLink, cn } from '@/components/ui'
import { COMPANIES } from '@/data/pulso/catalog'
import { useAccount } from '@/lib/account'
import { useLocale } from '@/lib/locale'
import type { Comparison, Finding, Research, ResearchResult } from '@/lib/pulso/contract'

import { AskForm, type Preset } from './AskForm'
import { openResearch, setShared } from './api'
import { comeBackTo, forgetAsked, saveDraft, wasAsked, type Draft } from './draft'
import { CitedText, SourceList, anchor, type Numbered } from './References'
import { CopyLink, ExampleTag, PrintButton, PulsoPage, SectionHead } from './parts'
import { paragraphs } from './sentences'
import { track } from './track'
import { Waiting } from './Waiting'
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
    return late ? (
      <Notice title={research.question} text={t('Está tardando demasiado. Si termina, la vas a encontrar en Mis consultas.', 'It’s taking too long. If it finishes, you’ll find it under My questions.')}>
        <ButtonLink href="/pulso/mis-consultas">{t('Ver mis consultas', 'See my questions')}</ButtonLink>
      </Notice>
    ) : (
      <PulsoPage title={['Consulta', 'Research']}>
        <div className="wrap min-h-[60vh] pb-20 pt-10 md:pt-16">
          <Waiting question={research.question} depth={research.depth} tone="light" since={research.createdAt} />
        </div>
      </PulsoPage>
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
      <div className="appear wrap min-h-[60vh] pb-20 pt-8 md:pt-14">
        <h1 className="max-w-[48rem] text-[clamp(1.75rem,3.4vw,2.75rem)] leading-[1.08] wrap-anywhere">{title}</h1>
        <p role="status" className="mt-4 max-w-[38rem] text-lg text-muted">
          {text}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">{children}</div>
      </div>
    </PulsoPage>
  )
}

/** Copying, printing and sharing are links here: the answer is what the page is for. */
const QUIET =
  '[&_button]:min-h-11 [&_button]:text-ink [&_button]:border-0 [&_button]:px-0 [&_button]:font-normal [&_button]:underline [&_button]:decoration-1 [&_button]:underline-offset-4 [&_button:hover]:bg-transparent [&_button:hover]:text-ink [&_button:hover]:decoration-2'

function Answer({ research, result, tools }: { research: Research; result: ResearchResult; tools: ReactNode }) {
  const { t, f, lang } = useLocale()
  const heading = useRef<HTMLHeadingElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [marked, setMarked] = useState<number | null>(null)
  const [preset, setPreset] = useState<Preset | null>(null)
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
  const numbers = (citations: number[]) => [...new Set(citations)].filter(exists).sort((a, b) => a - b).map((index) => index + 1)
  const comparison = result.comparison?.columns.length && result.comparison.rows.length ? result.comparison : null
  const cited = new Set([result.summaryCitations, ...result.findings.map((finding) => finding.citations), ...(comparison?.rows.map((row) => row.citations) ?? [])].flat().filter(exists))
  const all: Numbered[] = result.sources.map((source, index) => ({ number: index + 1, source }))
  const used = all.filter(({ number }) => cited.has(number - 1))
  const others = all.filter(({ number }) => !cited.has(number - 1))
  // "Other" covers blogs, vendors and social posts. When most of an answer rests on them, say so first.
  const thin = used.filter(({ source }) => source.tier === 'other').length * 2 > used.length
  const country = countryName(research.country, lang)
  const short = question.length > 70 ? `${question.slice(0, 67)}…` : question
  const [lead = '', ...rest] = paragraphs(result.summary, true)
  const summaryNumbers = numbers(result.summaryCitations)

  /** On wide screens the list is beside the text and scrolls on its own: brings a source into it. */
  function reveal(number: number) {
    const [list, item] = [panel.current, document.getElementById(anchor(number))]
    if (!list || !item?.offsetParent || list.scrollHeight <= list.clientHeight) return
    const [outer, inner] = [list.getBoundingClientRect(), item.getBoundingClientRect()]
    if (inner.top < outer.top || inner.bottom > outer.bottom) list.scrollBy({ top: inner.top - outer.top - 64 })
  }

  const citation = (event: SyntheticEvent) => Number((event.target as Element).closest?.('a[href^="#fuente-"]')?.getAttribute('href')?.slice(8)) || null
  const point = (event: SyntheticEvent) => {
    const number = citation(event)
    setMarked(number)
    if (number) reveal(number)
  }
  const jump = (event: MouseEvent) => {
    const number = citation(event)
    if (!number || event.metaKey || event.ctrlKey || !matchMedia('(min-width: 64rem)').matches) return
    // The list is already on screen, so the page itself stays where it is.
    event.preventDefault()
    reveal(number)
    document.getElementById(anchor(number))?.focus({ preventScroll: true })
  }

  return (
    <PulsoPage title={[short, short]} example={research.mode === 'fixture'}>
      <article className="appear wrap pb-20 pt-8 md:pt-12">
        <header className="max-w-[60rem]">
          {/* Long questions get a smaller size, so the answer still starts on the first screen. */}
          <h1
            ref={heading}
            tabIndex={-1}
            lang={research.lang}
            className={`leading-[1.1] shadow-none outline-none wrap-anywhere ${question.length > 90 ? 'text-[clamp(1.5rem,2.6vw,2.25rem)]' : 'text-[clamp(1.75rem,3.4vw,3rem)]'}`}
          >
            {question}
          </h1>
          <div className={cn('mt-3 flex flex-wrap items-start gap-x-6 text-sm text-muted', QUIET)}>
            <p className="py-3 max-sm:w-full max-sm:pb-0">
              <ExampleTag mode={research.mode} />
              {t('Búsqueda', 'Search:')} {DEPTH_NAMES[depth][lang].toLowerCase()}, <time dateTime={research.createdAt}>{f.dateTime(research.createdAt)}</time>
              {country ? `, ${country}` : ''}
            </p>
            {tools}
            <PrintButton />
          </div>
        </header>

        <div className="mt-5 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] print:block">
          <div lang={research.lang} onPointerOver={point} onFocus={point} onBlur={() => setMarked(null)} onPointerLeave={() => setMarked(null)} onClick={jump}>
            <section aria-label={t('Resumen', 'Summary')} className="border-t-2 border-ink pt-5">
              <p className="max-w-[46rem] text-[clamp(1.25rem,1.9vw,1.5rem)] leading-[1.4] tracking-[-0.01em]">
                <CitedText text={lead} numbers={rest.length ? [] : summaryNumbers} />
              </p>
              {rest.map((paragraph, index) => (
                <p key={index} className="mt-4 max-w-[44rem] text-[1.0625rem] leading-relaxed">
                  <CitedText text={paragraph} numbers={index === rest.length - 1 ? summaryNumbers : []} />
                </p>
              ))}
              {result.summaryCitations.length ? null : (
                <p lang={lang} className="mt-3 text-[0.9375rem] text-muted">
                  {t('Este resumen no trae citas propias. Las fuentes están en cada hallazgo.', 'This summary has no citations of its own. The sources are with each finding.')}
                </p>
              )}
              {thin ? (
                <p lang={lang} className="mt-5 max-w-[44rem] border-l-4 border-taxi pl-3 text-[0.9375rem]">
                  {t(
                    'La mayoría de las fuentes citadas no son oficiales, de la empresa ni de medios conocidos. Leé esta respuesta con más cuidado.',
                    'Most of the sources cited aren’t official, from the company or from known news outlets. Read this answer with more care.',
                  )}
                </p>
              ) : null}
            </section>

            {comparison ? <Compared comparison={comparison} numbers={numbers} /> : null}

            {result.findings.length ? (
              <section aria-labelledby="hallazgos" className="mt-12">
                <SectionHead id="hallazgos" title={t('Qué encontramos', 'What we found')} />
                <ul className="mt-1">
                  {result.findings.map((finding) => (
                    <Found key={finding.title} finding={finding} numbers={numbers(finding.citations)} />
                  ))}
                </ul>
              </section>
            ) : null}

            {result.uncertainty ? (
              <section aria-labelledby="dudas" className="mt-12 bg-mist p-5 md:p-7 print:border print:border-ink">
                <h2 id="dudas" className="text-2xl leading-tight">
                  {t('Lo que no está claro', 'What isn’t clear')}
                </h2>
                {paragraphs(result.uncertainty).map((paragraph) => (
                  <p key={paragraph} className="mt-3 max-w-[44rem] leading-relaxed">
                    {paragraph}
                  </p>
                ))}
              </section>
            ) : null}

            {result.companies.length ? <Mentioned names={result.companies} /> : null}
          </div>

          <div
            ref={panel}
            className="overscroll-contain lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto print:static print:mt-10 print:max-h-none print:overflow-visible"
          >
            <section aria-labelledby="fuentes">
              <SectionHead id="fuentes" title={t('Fuentes', 'Sources')} />
              <SourceList items={used} marked={marked} />
              {others.length ? (
                <>
                  <h3 className="mt-8 text-sm text-muted">{t('Otras páginas que aparecieron, sin citar', 'Other pages found but not cited')}</h3>
                  <SourceList items={others} />
                </>
              ) : null}
            </section>
            <p className="mt-6 text-sm text-muted">
              {t(
                'Respuesta generada a partir de estas páginas. Puede tener errores: abrí la fuente antes de usar un dato. No es asesoramiento financiero.',
                'Answer generated from these pages. It can contain mistakes: open the source before using a fact. This is not financial advice.',
              )}
            </p>
          </div>
        </div>

        <section aria-labelledby="seguir" className="mt-16 max-w-[56rem] print:hidden">
          <SectionHead id="seguir" title={t('Seguir preguntando', 'Keep asking')} />
          <div className="mt-4">
            <AskForm preset={preset} tone="light" restore={false} />
          </div>
          {result.related.length ? (
            <ul className="rows mt-5" lang={research.lang}>
              {result.related.map((related) => (
                <li key={related}>
                  <button
                    type="button"
                    onClick={() => setPreset({ question: related, country: research.country })}
                    className="flex min-h-12 w-full items-center py-3 text-left leading-snug underline-offset-4 hover:underline"
                  >
                    {related}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </article>
    </PulsoPage>
  )
}

function Found({ finding, numbers }: { finding: Finding; numbers: number[] }) {
  const { t, lang } = useLocale()
  const parts = paragraphs(finding.detail)
  const unlisted = finding.unlisted ?? []
  const names = new Intl.ListFormat(lang).format(unlisted)
  return (
    <li className="border-b border-line py-5">
      <h3 className="max-w-[44rem] text-xl leading-snug tracking-[-0.01em]">{finding.title}</h3>
      {parts.map((part, index) => (
        <p key={index} className="mt-2 max-w-[44rem] leading-relaxed">
          <CitedText text={part} numbers={index === parts.length - 1 ? numbers : []} />
        </p>
      ))}
      {unlisted.length ? (
        <p lang={lang} className="mt-2 text-sm text-muted">
          {unlisted.length === 1
            ? t(`Nombra a ${names}, que no está entre las fuentes.`, `It names ${names}, which isn’t among the sources.`)
            : t(`Nombra a ${names}, que no están entre las fuentes.`, `It names ${names}, which aren’t among the sources.`)}
        </p>
      ) : null}
    </li>
  )
}

/** A table on wide screens. On narrow ones each row stacks and every cell says what it belongs to. */
function Compared({ comparison: { columns, rows }, numbers }: { comparison: Comparison; numbers: (citations: number[]) => number[] }) {
  const { t, lang } = useLocale()
  const cited = rows.map((row) => numbers(row.citations))
  // Usually the sources back the comparison as a whole, so they are named once.
  const shared = cited.every((list) => String(list) === String(cited[0])) ? cited[0] : null
  return (
    <section aria-labelledby="comparacion" className="mt-12">
      <SectionHead id="comparacion" title={t('Lado a lado', 'Side by side')} />
      <div className="lg:overflow-x-auto">
        <table role="table" aria-labelledby="comparacion" className="pulso-table text-[0.9375rem] leading-snug" style={{ minWidth: columns.length > 4 ? `${(columns.length + 1) * 8.5}rem` : undefined }}>
          <thead role="rowgroup">
            <tr role="row">
              <td role="cell" />
              {columns.map((column, index) => (
                <th key={index} role="columnheader" scope="col" className="text-[0.9375rem] font-medium! text-ink">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row, at) => (
              <tr key={at} role="row">
                <th role="rowheader" scope="row" className="max-lg:mb-2 max-lg:text-lg! lg:text-muted">
                  <CitedText text={row.label} numbers={shared ? [] : cited[at]} />
                </th>
                {columns.map((column, index) => (
                  <td key={index} role="cell" className="max-lg:grid! max-lg:grid-cols-[7.5rem_1fr] max-lg:gap-x-4 wrap-break-word pr-4!">
                    <span aria-hidden="true" className="text-sm leading-[1.4rem] text-muted lg:hidden">
                      {column}
                    </span>
                    <Cell text={row.cells[index]?.trim() ?? ''} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shared?.length ? (
        <p lang={lang} className="mt-3 text-sm text-muted">
          <CitedText text={t('Según las fuentes', 'According to sources')} numbers={shared} />
        </p>
      ) : null}
    </section>
  )
}

/** What the answer writes when its sources don't say, in either language. */
const UNSTATED = /^(sin datos?|no (consta|data)|not( stated| available)?|n\/[ad]|[-–—]+)?( en las fuentes| in the sources)?\.?$/i

/** A gap is said more quietly than a fact, and always in the same words. */
function Cell({ text }: { text: string }) {
  const { t, lang } = useLocale()
  if (!UNSTATED.test(text)) return <span>{text}</span>
  return (
    <span lang={lang} className="text-sm text-muted">
      {t('Sin dato', 'Not stated')}
    </span>
  )
}

/** The ones on the radar open their page. */
function Mentioned({ names }: { names: string[] }) {
  const { t, lang } = useLocale()
  const known = (name: string) => COMPANIES.find((company) => company.name.toLowerCase() === name.toLowerCase())
  return (
    <p lang={lang} className="mt-8 max-w-[44rem] text-[0.9375rem] text-muted">
      {t('Empresas y organismos mencionados:', 'Companies and institutions mentioned:')}{' '}
      {names.map((name, index) => {
        const company = known(name)
        return (
          <span key={name}>
            {index ? ', ' : null}
            {company ? (
              <Link href={`/pulso/radar/${company.slug}`} className="link inline-block text-ink max-lg:py-2.5">
                {name}
              </Link>
            ) : (
              name
            )}
          </span>
        )
      })}
    </p>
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
    <div className="flex flex-wrap items-start gap-x-6 print:hidden">
      <p ref={words} tabIndex={-1} role="status" className="py-3 shadow-none outline-none">
        {state === 'failed'
          ? t('No se pudo cambiar. Probá de nuevo.', 'It couldn’t be changed. Try again.')
          : research.shared
            ? t('Cualquiera que tenga el enlace puede leerla.', 'Anyone with the link can read it.')
            : t('Solo vos podés verla.', 'Only you can see it.')}
      </p>
      {research.shared ? <CopyLink path={`/pulso/consulta/${encodeURIComponent(research.id)}`} detail="research" /> : null}
      <button type="button" disabled={state === 'working'} onClick={() => void change(!research.shared)} className="disabled:opacity-50">
        {research.shared ? t('Dejar de compartir', 'Stop sharing') : t('Crear enlace para compartir', 'Create a link to share')}
      </button>
    </div>
  )
}
