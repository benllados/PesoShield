'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Button, ButtonLink, cn } from '@/components/ui'
import { COUNTRY_NAMES } from '@/data/pulso/catalog'
import { useLocale } from '@/lib/locale'
import { COUNTRIES, QUESTION_MAX, QUESTION_MIN, type Country, type Depth, type LibraryItem, type Me } from '@/lib/pulso/contract'

import { ask, readLibrary, useMe } from './api'
import { comeBackTo, forgetDraft, markAsked, readDraft, saveDraft } from './draft'
import { firstAnswers, searchLibrary } from './match'
import { Reveal } from './parts'
import { Results, optionId } from './Results'
import { track } from './track'
import { Waiting, type Tone } from './Waiting'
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

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function AskForm({
  preset = null,
  tone = 'dark',
  id = 'pulso-question',
  restore = true,
  inline = false,
  onLeave,
}: {
  /** Fills the field and moves the cursor there. A new object each time, even for the same question. */
  preset?: Preset | null
  /** What it sits on: film and night, or white. */
  tone?: Tone
  /** Of the field. Needed when two can be on the page at once. */
  id?: string
  /** Picks up the question kept while signing in, or one in the address (/pulso?q=…). Takes the focus when there is one. */
  restore?: boolean
  /** Results below the field as part of the page, always there, instead of over what follows. */
  inline?: boolean
  /** Another page is about to open from here. */
  onLeave?: () => void
}) {
  const { t, lang } = useLocale()
  const router = useRouter()
  const [me] = useMe()
  const list = useId()
  const box = useRef<HTMLTextAreaElement>(null)
  const here = useRef(true)
  const [question, setQuestion] = useState('')
  const [depth, setDepth] = useState<Depth>('standard')
  const [country, setCountry] = useState<Country | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [library, setLibrary] = useState<LibraryItem[] | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [working, setWorking] = useState(false)
  const [waited, setWaited] = useState(false)
  const [problem, setProblem] = useState<AskProblem | null>(null)
  const [restored, setRestored] = useState(false)

  const account = typeof me === 'object' ? me : null
  const closed = account && CLOSED.includes(account.service as AskProblem) ? (account.service as AskProblem) : null
  const shown = problem ?? closed
  const settings = `${t(`Búsqueda ${DEPTH_NAMES[depth].es.toLowerCase()}`, `${DEPTH_NAMES[depth].en} search`)}, ${country ? COUNTRY_NAMES[country][lang] : t('toda la región', 'whole region')}`

  const typed = question.trim()
  const items = useMemo(() => (library ? (typed ? searchLibrary(library, typed, lang) : firstAnswers(library, lang)) : []), [library, typed, lang])
  const rows = items.length + (typed ? 1 : 0)
  const listed = (inline || open) && rows > 0

  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])

  // A question can arrive from before signing in, or from a link (/pulso?q=…).
  useEffect(() => {
    if (!restore) return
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
  }, [restore])

  useEffect(() => {
    if (!preset) return
    setQuestion(preset.question)
    setDepth(preset.depth ?? 'standard')
    setCountry(preset.country ?? null)
    setProblem(null)
    box.current?.focus()
  }, [preset])

  // As tall as its text, for browsers that can't do it on their own.
  useBrowserLayoutEffect(() => {
    const field = box.current
    if (!field || CSS.supports('field-sizing', 'content')) return
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight}px`
  }, [question, lang, working])

  function load() {
    if (!library) void readLibrary().then(setLibrary)
  }

  function show() {
    load()
    setOpen(true)
  }

  function hide() {
    setOpen(false)
    setActive(-1)
  }

  function leave() {
    hide()
    onLeave?.()
  }

  function keep() {
    saveDraft({ question, depth, country })
    comeBackTo('/pulso')
  }

  async function submit(event?: React.SyntheticEvent) {
    event?.preventDefault()
    if (working || closed === 'off') return
    const text = question.replace(/\s+/g, ' ').trim()
    // "pix" is too short to research, but not to look up: the first thing published on it is marked, and Enter opens it.
    if (event && text.length < QUESTION_MIN && typed && items.length) {
      box.current?.focus()
      setOpen(true)
      return setActive(0)
    }
    hide()
    setRestored(false)
    if (text.length < QUESTION_MIN) return setProblem('invalid')
    if (account && !account.signedIn) return setProblem('signed-out')

    setProblem(null)
    setWorking(true)
    setWaited(true)
    track('search', depth)
    const reply = await ask({ question: text, lang, depth, country })
    // Whoever went elsewhere meanwhile isn't pulled back. The answer is in their history.
    if (!here.current) return
    if ('problem' in reply) {
      setWorking(false)
      return setProblem(reply.problem)
    }
    forgetDraft()
    const path = `/pulso/consulta/${encodeURIComponent(reply.research.id)}`
    if (location.pathname === path) {
      setWorking(false)
      scrollTo({ top: 0 })
    } else {
      markAsked()
      router.push(path)
    }
    onLeave?.()
  }

  function keys(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      const option = listed && active >= 0 && active < items.length ? document.getElementById(optionId(list, active)) : null
      if (option) option.click()
      else void submit(event)
    } else if (event.key === 'Escape' && listed && !inline) {
      event.preventDefault()
      hide()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // With several lines, the arrows first belong to the text.
      if (active < 0 && question.includes('\n')) return
      event.preventDefault()
      if (!inline && !open) return show()
      if (!rows) return
      const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? rows - 1 : active - 1
      setActive(next >= rows ? -1 : next)
      document.getElementById(optionId(list, next))?.scrollIntoView({ block: 'nearest' })
    }
  }

  // The fix is in the question, so the cursor goes back there.
  useEffect(() => {
    const field = box.current
    if (!problem || !IN_TEXT.includes(problem) || !field) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [problem])

  // Saved as soon as we ask them to sign in, so any way of getting there keeps the question.
  useEffect(() => {
    if (problem !== 'signed-out') return
    saveDraft({ question, depth, country })
    comeBackTo('/pulso')
  }, [problem, question, depth, country])

  if (working) return <Waiting question={question} depth={depth} tone={tone} />

  const quiet = tone === 'dark' ? 'text-white/90' : 'text-muted'
  const results = listed ? (
    <Results id={list} query={question} items={items} loaded={library !== null} active={active} settings={settings} inline={inline} onAsk={() => void submit()} onOpen={leave} />
  ) : null
  return (
    <form onSubmit={submit} noValidate role="search" aria-label={t('Buscar en Pulso', 'Search Pulso')} className={cn('min-w-0', waited && 'appear', tone === 'dark' ? 'text-white' : 'text-ink')}>
      <div
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) hide()
        }}
      >
        <label htmlFor={id} className="sr-only">
          {t('Tu pregunta', 'Your question')}
        </label>
        <div
          className={cn(
            'flex items-end gap-1 rounded-control border bg-white p-1.5 text-ink outline-offset-2 has-[textarea:focus-visible]:outline-2',
            tone === 'dark' ? 'border-white outline-white' : 'border-field outline-ink',
          )}
        >
          <textarea
            ref={box}
            id={id}
            data-pulso-field
            rows={1}
            maxLength={QUESTION_MAX}
            value={question}
            placeholder={t('Buscá o preguntá algo', 'Search or ask')}
            enterKeyHint="search"
            role="combobox"
            aria-expanded={listed}
            aria-controls={list}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            aria-activedescendant={listed && active >= 0 ? optionId(list, active) : undefined}
            aria-invalid={(problem && IN_TEXT.includes(problem)) || undefined}
            aria-describedby={`${list}-note`}
            onFocus={load}
            onClick={show}
            onChange={(event) => {
              setQuestion(event.target.value)
              setActive(-1)
              show()
              if (restored) forgetDraft()
              if (problem && IN_TEXT.includes(problem)) setProblem(null)
            }}
            onKeyDown={keys}
            className="block min-h-12 w-full min-w-0 resize-none overflow-hidden bg-transparent px-3 py-2.5 text-lg leading-7 shadow-none outline-none [field-sizing:content] placeholder:text-muted"
          />
          {question ? (
            <button
              type="button"
              aria-label={t('Vaciar el campo', 'Clear the field')}
              onClick={() => {
                setQuestion('')
                setProblem(null)
                setRestored(false)
                forgetDraft()
                setActive(-1)
                box.current?.focus()
                show()
              }}
              className="grid size-11 shrink-0 place-items-center self-center text-muted hover:text-ink max-[359px]:hidden"
            >
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m1 1 12 12M13 1 1 13" />
              </svg>
            </button>
          ) : null}
          <Button type="submit" tone="yellow" disabled={closed === 'off'} className="min-h-12! shrink-0 px-5! sm:px-8!">
            {t('Buscar', 'Search')}
          </Button>
        </div>
        {inline ? null : results}
        <p role="status" className="sr-only">
          {listed && typed && library ? (items.length === 1 ? t('1 resultado publicado', '1 published result') : t(`${items.length} resultados publicados`, `${items.length} published results`)) : null}
        </p>
      </div>

      <Reveal>
        {problem && IN_TEXT.includes(problem) ? (
          <div className="pb-2 pt-4">
            <Problem problem={problem} quiet={false} tone={tone} />
          </div>
        ) : null}
      </Reveal>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-8 text-[0.9375rem]">
        <p className="flex items-center gap-3">
          <span>{settings}</span>
          <button type="button" aria-expanded={choosing} aria-controls={`${list}-settings`} onClick={() => setChoosing(!choosing)} className={cn('link min-h-11', quiet)}>
            {choosing ? t('Listo', 'Done') : t('Cambiar', 'Change')}
            <span className="sr-only"> {t('tipo de búsqueda y país', 'kind of search and country')}</span>
          </button>
        </p>
        <p id={`${list}-note`} className={cn('py-1 text-sm', quiet)}>
          {restored ? (
            t('Guardamos tu pregunta. Cuando quieras, buscá.', 'We kept your question. Search whenever you’re ready.')
          ) : question.length > QUESTION_MAX - 60 ? (
            <span className="tabular-nums">
              {question.length}/{QUESTION_MAX}
            </span>
          ) : (
            <>
              {account && (!shown || IN_TEXT.includes(shown)) ? <Standing me={account} onSignIn={keep} /> : null}
              {t('No escribas datos personales.', 'Don’t include personal data.')}
            </>
          )}
        </p>
      </div>

      <div id={`${list}-settings`} className="fold" data-open={choosing}>
        {/* Room for the focus ring, which the fold would cut. */}
        <div className="@container -mx-1.5 px-1.5">
          <div className="grid gap-x-8 gap-y-4 pb-3 pt-2 @lg:grid-cols-2 @3xl:grid-cols-[1fr_1fr_14rem]">
            <fieldset className="contents">
              <legend className="sr-only">{t('Tipo de búsqueda', 'Kind of search')}</legend>
              <DepthChoice name={`${list}-depth`} value="standard" chosen={depth} tone={tone} onChoose={setDepth}>
                {t('De 4 a 10 segundos. Para una pregunta puntual.', '4 to 10 seconds. For a specific question.')}
              </DepthChoice>
              <DepthChoice name={`${list}-depth`} value="deep" chosen={depth} tone={tone} onChoose={setDepth}>
                {t('Hasta un minuto. Para comparar o entender un tema.', 'Up to a minute. To compare or understand a topic.')}
              </DepthChoice>
            </fieldset>
            <label className="block pb-1.5">
              <span className={cn('mb-1 block text-sm', quiet)}>{t('País', 'Country')}</span>
              <select
                value={country ?? ''}
                onChange={(event) => setCountry((event.target.value || null) as Country | null)}
                className={cn('select h-11 w-full rounded-control border pl-3 text-base text-ink', tone === 'dark' ? 'border-white' : 'border-field')}
              >
                <option value="">{t('Toda la región', 'Whole region')}</option>
                {COUNTRIES.map((code) => (
                  <option key={code} value={code}>
                    {COUNTRY_NAMES[code][lang]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <Reveal>
        {shown && !IN_TEXT.includes(shown) ? (
          <div className="pt-4">
            <Problem problem={shown} depth={depth} quiet={!problem} tone={tone}>
              {shown === 'signed-out' ? (
                <ButtonLink href="/cuenta" tone={tone === 'dark' ? 'yellow' : 'dark'} className="mt-4">
                  {t('Entrar o crear cuenta', 'Sign in or create an account')}
                </ButtonLink>
              ) : shown === 'quota' || shown === 'lost' ? (
                <Link href="/pulso/mis-consultas" onClick={onLeave} className="link mt-2 inline-flex min-h-11 items-center">
                  {t('Ver mis consultas', 'See my questions')}
                </Link>
              ) : null}
            </Problem>
          </div>
        ) : null}
      </Reveal>

      {inline ? results : null}
    </form>
  )
}

/** What a search costs this person, in one sentence. */
function Standing({ me, onSignIn }: { me: Me; onSignIn: () => void }) {
  const { t } = useLocale()
  if (!me.signedIn) {
    return (
      <>
        {t('Para una pregunta nueva necesitás una ', 'To ask a new question you need a ')}
        <span className="whitespace-nowrap">
          <Link href="/cuenta" onClick={onSignIn} className="link inline-block py-1">
            {t('cuenta gratis', 'free account')}
          </Link>
          .
        </span>{' '}
      </>
    )
  }
  if (!me.allowance) return null
  const [standard, deep] = [me.allowance.standard, me.allowance.deep].map(({ limit, used }) => Math.max(0, limit - used))
  return (
    <>
      {me.service === 'reduced'
        ? t('Quedan pocos créditos este mes, así que hay menos búsquedas por persona. ', 'Credits are running low this month, so everyone has fewer searches. ')
        : null}
      {t(
        `Te quedan ${standard} ${standard === 1 ? 'búsqueda' : 'búsquedas'} estándar y ${deep} ${deep === 1 ? 'profunda' : 'profundas'}. `,
        `You have ${standard} standard and ${deep} deep ${deep === 1 ? 'search' : 'searches'} left. `,
      )}
    </>
  )
}

function DepthChoice({ name, value, chosen, tone, onChoose, children }: { name: string; value: Depth; chosen: Depth; tone: Tone; onChoose: (value: Depth) => void; children: ReactNode }) {
  const { lang } = useLocale()
  return (
    <label className={cn('flex min-h-11 cursor-pointer gap-3 border-t pt-3', tone === 'dark' ? 'border-white/30' : 'border-line')}>
      <input type="radio" name={name} value={value} checked={value === chosen} onChange={() => onChoose(value)} className={cn('mt-1 size-4 shrink-0', tone === 'dark' ? 'accent-taxi' : 'accent-ink')} />
      <span>
        <span className="block font-medium">{DEPTH_NAMES[value][lang]}</span>
        <span className={cn('block text-sm leading-snug', tone === 'dark' ? 'text-white/90' : 'text-muted')}>{children}</span>
      </span>
    </label>
  )
}

/** Takes the focus, so the reason is read out and is the next thing found. */
function Problem({ problem, depth, quiet, tone, children }: { problem: AskProblem; depth?: Depth; quiet: boolean; tone: Tone; children?: ReactNode }) {
  const { t } = useLocale()
  const ref = useRef<HTMLDivElement>(null)
  const { title, text } = problemWords(problem, t, depth)
  useEffect(() => {
    if (!quiet && !IN_TEXT.includes(problem)) ref.current?.focus()
  }, [problem, quiet])
  return (
    <div ref={ref} tabIndex={-1} role={quiet ? undefined : 'alert'} className="border-l-4 border-taxi pl-4 shadow-none outline-none">
      <p className="text-lg font-medium leading-snug">{title}</p>
      <p className={cn('mt-1 max-w-[38rem]', tone === 'dark' ? 'text-white/85' : 'text-muted')}>{text}</p>
      {children}
    </div>
  )
}
