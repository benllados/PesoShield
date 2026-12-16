'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button, ButtonLink, cn } from '@/components/ui'
import { COUNTRY_NAMES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { COUNTRIES, QUESTION_MAX, QUESTION_MIN, type Allowance, type Country, type Depth, type ServiceState } from '@/lib/pulso/contract'

import { ask, useMe } from './api'
import { comeBackTo, forgetDraft, markAsked, readDraft, saveDraft } from './draft'
import { track } from './track'
import { DEPTH_NAMES, problemWords, type AskProblem } from './words'

export interface Preset {
  question: string
  depth?: Depth
  country?: Country | null
}

/** Explained before anyone asks. The form stays open when paused: an answer already saved still opens. */
const CLOSED: AskProblem[] = ['paused', 'off']
/** Fixed by editing the question, so they are explained right under it. */
const IN_TEXT: AskProblem[] = ['invalid', 'personal']

export function AskForm({ preset }: { preset: Preset | null }) {
  const { t, lang } = useLocale()
  const router = useRouter()
  const [me] = useMe()
  const box = useRef<HTMLTextAreaElement>(null)
  const [question, setQuestion] = useState('')
  const [depth, setDepth] = useState<Depth>('standard')
  const [country, setCountry] = useState<Country | null>(null)
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<AskProblem | null>(null)
  const [restored, setRestored] = useState(false)

  const account = typeof me === 'object' ? me : null
  const closed = account && CLOSED.includes(account.service as AskProblem) ? (account.service as AskProblem) : null
  const shown = problem ?? closed

  // A question can arrive from before signing in, or from a link (/pulso?q=…).
  useEffect(() => {
    const draft = readDraft()
    const linked = new URLSearchParams(location.search).get('q')
    if (linked) {
      setQuestion(linked.slice(0, QUESTION_MAX))
      // Questions don't belong in the address any longer than it takes to read them.
      history.replaceState(history.state, '', location.pathname)
    } else if (draft) {
      setQuestion(draft.question)
      setDepth(draft.depth)
      setCountry(draft.country)
      setRestored(true)
    } else return
    box.current?.focus()
  }, [])

  useEffect(() => {
    if (!preset) return
    setQuestion(preset.question)
    setDepth(preset.depth ?? 'standard')
    setCountry(preset.country ?? null)
    setProblem(null)
    box.current?.focus()
  }, [preset])

  async function submit(event?: React.FormEvent) {
    event?.preventDefault()
    if (working || closed === 'off') return
    const text = question.replace(/\s+/g, ' ').trim()
    setRestored(false)
    if (text.length < QUESTION_MIN) return setProblem('invalid')
    if (account && !account.signedIn) return setProblem('signed-out')

    setProblem(null)
    setWorking(true)
    track('search', depth)
    const reply = await ask({ question: text, lang, depth, country })
    if ('problem' in reply) {
      setWorking(false)
      return setProblem(reply.problem)
    }
    forgetDraft()
    markAsked()
    router.push(`/pulso/consulta/${encodeURIComponent(reply.research.id)}`)
  }

  // The fix is in the question, so the cursor goes back there.
  useEffect(() => {
    if (problem && IN_TEXT.includes(problem)) box.current?.focus()
  }, [problem])

  // Saved as soon as we ask them to sign in, so any way of getting there keeps the question.
  useEffect(() => {
    if (problem !== 'signed-out') return
    saveDraft({ question, depth, country })
    comeBackTo('/pulso')
  }, [problem, question, depth, country])

  if (working) return <Searching question={question} depth={depth} />

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="pulso-question" className="mb-2 flex justify-between gap-4">
          {t('Tu pregunta', 'Your question')}
          {question.length > QUESTION_MAX - 60 ? (
            <span className="text-sm tabular-nums text-white/75">
              {question.length}/{QUESTION_MAX}
            </span>
          ) : null}
        </label>
        <textarea
          ref={box}
          id="pulso-question"
          rows={3}
          maxLength={QUESTION_MAX}
          value={question}
          placeholder={t('¿Qué cambió este mes para las billeteras virtuales en Argentina?', 'What changed this month for digital wallets in Argentina?')}
          aria-invalid={(problem && IN_TEXT.includes(problem)) || undefined}
          aria-describedby="pulso-private"
          onChange={(event) => {
            setQuestion(event.target.value)
            if (restored) forgetDraft()
            if (problem && IN_TEXT.includes(problem)) setProblem(null)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            void submit()
          }}
          className="block w-full resize-none rounded-control border border-white bg-white px-4 py-3 text-lg leading-snug text-ink placeholder:text-muted"
        />
        {problem && IN_TEXT.includes(problem) ? (
          <div className="mt-3">
            <Problem problem={problem} quiet={false} />
          </div>
        ) : null}
        <p id="pulso-private" className="mt-2 text-sm text-white/75">
          {restored
            ? t('Guardamos tu pregunta. Cuando quieras, buscá.', 'We kept your question. Search whenever you’re ready.')
            : t('No escribas datos personales.', 'Don’t include personal data.')}
        </p>
      </div>

      <fieldset>
        <legend className="sr-only">{t('Tipo de búsqueda', 'Kind of search')}</legend>
        <div className="grid gap-x-8 sm:grid-cols-2">
          <DepthChoice value="standard" chosen={depth} onChoose={setDepth}>
            {t('De 4 a 10 segundos. Para una pregunta puntual.', '4 to 10 seconds. For a specific question.')}
          </DepthChoice>
          <DepthChoice value="deep" chosen={depth} onChoose={setDepth}>
            {t('Hasta un minuto. Para comparar o entender un tema.', 'Up to a minute. To compare or understand a topic.')}
          </DepthChoice>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 grow sm:max-w-64">
          <label htmlFor="pulso-country" className="mb-2 block text-sm text-white/75">
            {t('País (opcional)', 'Country (optional)')}
          </label>
          <select
            id="pulso-country"
            value={country ?? ''}
            onChange={(event) => setCountry((event.target.value || null) as Country | null)}
            className="select h-13 w-full rounded-control border border-white pl-3.5 text-ink"
          >
            <option value="">{t('Toda la región', 'Whole region')}</option>
            {COUNTRIES.map((code) => (
              <option key={code} value={code}>
                {COUNTRY_NAMES[code][lang]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" tone="yellow" disabled={closed === 'off'} className="grow sm:grow-0 sm:px-10">
          {t('Buscar', 'Search')}
        </Button>
      </div>

      {account?.allowance && !shown ? <Left allowance={account.allowance} service={account.service} /> : null}

      {shown && !IN_TEXT.includes(shown) ? (
        <Problem problem={shown} depth={depth} quiet={!problem}>
          {shown === 'signed-out' ? (
            <ButtonLink href="/cuenta" tone="yellow" className="mt-4">
              {t('Entrar o crear cuenta', 'Sign in or create an account')}
            </ButtonLink>
          ) : shown === 'quota' || shown === 'lost' ? (
            <Link href="/pulso/mis-consultas" className="link mt-2 inline-flex min-h-11 items-center">
              {t('Ver mis consultas', 'See my questions')}
            </Link>
          ) : null}
        </Problem>
      ) : null}
    </form>
  )
}

function DepthChoice({ value, chosen, onChoose, children }: { value: Depth; chosen: Depth; onChoose: (value: Depth) => void; children: ReactNode }) {
  const { lang } = useLocale()
  const on = value === chosen
  return (
    <label className={cn('flex min-h-11 cursor-pointer gap-3 border-t py-3', on ? 'border-taxi' : 'border-white/30')}>
      <input type="radio" name="pulso-depth" value={value} checked={on} onChange={() => onChoose(value)} className="mt-1 size-4 shrink-0 accent-taxi" />
      <span>
        <span className="block font-medium">{DEPTH_NAMES[value][lang]}</span>
        <span className="block text-[0.9375rem] leading-snug text-white/75">{children}</span>
      </span>
    </label>
  )
}

function Left({ allowance, service }: { allowance: Allowance; service: ServiceState }) {
  const { t } = useLocale()
  const left = (kind: Depth) => Math.max(0, allowance[kind].limit - allowance[kind].used)
  const [standard, deep] = [left('standard'), left('deep')]
  return (
    <p className="text-[0.9375rem] text-white/75">
      {service === 'reduced'
        ? t('Quedan pocos créditos este mes, así que hay menos búsquedas por persona. ', 'Credits are running low this month, so everyone has fewer searches. ')
        : null}
      {t(
        `Búsquedas que te quedan este mes: ${standard} estándar y ${deep} ${deep === 1 ? 'profunda' : 'profundas'}.`,
        `Searches you have left this month: ${standard} standard and ${deep} deep.`,
      )}
    </p>
  )
}

/** Takes the focus, so the reason is read out and is the next thing found. */
function Problem({ problem, depth, quiet, children }: { problem: AskProblem; depth?: Depth; quiet: boolean; children?: ReactNode }) {
  const { t } = useLocale()
  const ref = useRef<HTMLDivElement>(null)
  const { title, text } = problemWords(problem, t, depth)
  useEffect(() => {
    if (!quiet && !IN_TEXT.includes(problem)) ref.current?.focus()
  }, [problem, quiet])
  return (
    <div ref={ref} tabIndex={-1} role={quiet ? undefined : 'alert'} className="border-l-4 border-taxi pl-4 shadow-none outline-none">
      <p className="text-lg font-medium leading-snug">{title}</p>
      <p className="mt-1 max-w-[38rem] text-white/85">{text}</p>
      {children}
    </div>
  )
}

/** Says how long it has been and how long it usually takes. Nobody knows the percentage. */
function Searching({ question, depth }: { question: string; depth: Depth }) {
  const { t } = useLocale()
  const ref = useRef<HTMLHeadingElement>(null)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    ref.current?.focus()
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])

  const late = seconds >= (depth === 'deep' ? 60 : 12)
  return (
    <div className="flex min-h-72 flex-col justify-center gap-4 border-y border-white/30 py-8">
      <h2 ref={ref} tabIndex={-1} className="text-2xl leading-tight shadow-none outline-none">
        {t('Buscando y leyendo fuentes', 'Searching and reading sources')}
      </h2>
      <p className="max-w-[38rem] text-white/85 wrap-anywhere">{question}</p>
      <p role="status" className="text-white/75">
        {late
          ? t('Está tardando más de lo habitual. Seguimos esperando.', 'It’s taking longer than usual. Still waiting.')
          : depth === 'deep'
            ? t('Una búsqueda profunda puede tardar hasta un minuto.', 'A deep search can take up to a minute.')
            : t('Suele tardar entre 4 y 10 segundos.', 'It usually takes 4 to 10 seconds.')}
      </p>
      {/* Silent for screen readers: a number every second would drown out the rest. */}
      <p aria-hidden="true" className="tabular-nums text-white/75">
        {t(`Van ${seconds} s`, `${seconds} s so far`)}
      </p>
    </div>
  )
}
