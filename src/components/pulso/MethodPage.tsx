'use client'

import { CONTACT } from '@/data/pulso/contact'
import { useLocale } from '@/lib/locale'

import { PageTop, PulsoPage } from './parts'
import { Contents } from './reading'
import { TIER_NAMES } from './words'

export function MethodPage() {
  const { t, lang } = useLocale()
  const sections = [
    {
      id: 'fuentes',
      title: t('De dónde sale cada texto', 'Where each text comes from'),
      body: [
        t(
          'Buscamos páginas públicas con Exa, un buscador. Con lo que dicen esas páginas, un modelo de lenguaje escribe el resumen.',
          'We look for public pages with Exa, a search engine. A language model writes the summary from what those pages say.',
        ),
        t('Los enlaces salen siempre del buscador, nunca del modelo.', 'Links always come from the search engine, never from the model.'),
        t(
          'Si un hallazgo no tiene una fuente que lo respalde, no lo mostramos. Cada número entre corchetes lleva a la página de donde salió el dato.',
          'If a finding has no source behind it, we don’t show it. Each number in brackets leads to the page the fact came from.',
        ),
      ],
    },
    {
      id: 'orden',
      title: t('Qué fuentes valen más', 'Which sources weigh more'),
      body: [
        t('Cada fuente dice de qué tipo es. Le pedimos al buscador que prefiera las primeras de esta lista.', 'Every source says what kind it is. We ask the search engine to prefer the ones higher on this list.'),
        t(
          'No siempre las hay. Si la mayoría de las citas de una respuesta son del último tipo, te avisamos.',
          'They don’t always exist. If most of an answer’s citations are of the last kind, we say so.',
        ),
      ],
      list: [
        [TIER_NAMES.official[lang], t('Bancos centrales, reguladores, boletines oficiales y gobiernos.', 'Central banks, regulators, official gazettes and governments.')],
        [TIER_NAMES.company[lang], t('Lo que publica la propia empresa. Sirve para saber qué anunció, no para juzgarlo.', 'What the company itself publishes. Good for knowing what it announced, not for judging it.')],
        [TIER_NAMES.press[lang], t('Medios que conocemos.', 'News outlets we know.')],
        [TIER_NAMES.other[lang], t('Blogs, estudios y páginas que no clasificamos. Leelas con más cuidado.', 'Blogs, law firms and pages we haven’t classified. Read them with more care.')],
      ],
    },
    {
      id: 'generado',
      title: t('Qué escribe una máquina', 'What a machine writes'),
      body: [
        t(
          'Los titulares, los resúmenes, las traducciones, las respuestas y el “posible impacto” los escribe un modelo. Nadie los revisa uno por uno antes de publicarlos.',
          'Headlines, summaries, translations, answers and the “possible impact” are written by a model. Nobody checks them one by one before they’re published.',
        ),
        t(
          'Puede equivocarse: confundir una fecha, perder un matiz o tomar un proyecto por una norma. Lo que marcamos como interpretación no está en la fuente. Antes de decidir algo, abrí el original.',
          'It can be wrong: mix up a date, miss a nuance or take a bill for a law. What we mark as interpretation isn’t in the source. Before deciding anything, open the original.',
        ),
        t(
          'Una norma figura como vigente solo si una fuente dice desde cuándo rige y esa fecha ya pasó. Si no la encontramos, figura como aprobada.',
          'A rule shows as in force only if a source says when it starts and that date has passed. If we don’t find one, it shows as approved.',
        ),
      ],
    },
    {
      id: 'limites',
      title: t('Cuánto podés buscar', 'How much you can search'),
      body: [
        t('Pulso es gratis. Leer lo publicado nunca gasta tu cupo; para buscar necesitás una cuenta.', 'Pulso is free. Reading what’s published never uses your allowance; to search you need an account.'),
        t(
          'Cada búsqueda gasta créditos y hay un tope fijo por día y por mes. Si quedan pocos, el cupo se achica; si se terminan, las búsquedas paran hasta el mes siguiente.',
          'Each search uses up credits, and there’s a fixed cap per day and per month. If credits run low, the allowance shrinks; if they run out, searches stop until the next month.',
        ),
      ],
      list: [
        [t('Estándar', 'Standard'), t('Hasta 10 por mes', 'Up to 10 a month')],
        [t('Profundas', 'Deep'), t('Hasta 2 por mes', 'Up to 2 a month')],
        [t('Se renuevan', 'They renew'), t('El primer día de cada mes', 'On the first day of each month')],
      ],
    },
    {
      id: 'frecuencia',
      title: t('Cada cuánto se actualiza', 'How often it’s updated'),
      body: [
        t(
          'Las novedades, la regulación, el radar y el informe se actualizan una vez por semana, o cada dos si quedan pocos créditos. No es un servicio en tiempo real: puede faltar algo de los últimos días.',
          'News, regulation, the radar and the report are updated once a week, or every two when credits run low. This is not a real-time service: something from the last few days may be missing.',
        ),
      ],
    },
    {
      id: 'privacidad',
      title: t('Qué pasa con tu pregunta', 'What happens to your question'),
      body: [
        t(
          'Al buscador le mandamos solo tu pregunta, el país y el idioma que elegiste. Nunca tu nombre, tu email ni nada de lo que cargás en Alcanza.',
          'We send the search engine only your question and the country and language you chose. Never your name, your email or anything you keep in Alcanza.',
        ),
        t(
          'No escribas datos personales en la pregunta. Tu historial es privado y podés borrarlo. Si compartís una consulta, la lee cualquiera que tenga el enlace, hasta que dejes de compartirla.',
          'Don’t put personal data in a question. Your history is private and you can delete it. If you share a question, anyone with the link can read it until you stop sharing.',
        ),
        t(
          'Para saber qué sirve, contamos visitas, búsquedas y clics en las fuentes, sin guardar qué preguntó nadie en esa cuenta.',
          'To learn what’s useful, we count visits, searches and clicks on sources, without keeping what anyone asked in that count.',
        ),
      ],
    },
    {
      id: 'correcciones',
      title: t('Si algo está mal', 'If something is wrong'),
      body: [
        t(
          'Vale siempre lo que dice la fuente original. Cuando encontramos un error, sacamos el texto.',
          'What the original source says always stands. When we find a mistake, we remove the text.',
        ),
        t(
          'Alcanza no tiene relación con las empresas ni los organismos que aparecen acá. Nada de esto es asesoramiento financiero ni legal.',
          'Alcanza is not affiliated with the companies or institutions that appear here. None of this is financial or legal advice.',
        ),
      ],
    },
  ]

  return (
    <PulsoPage title={['Cómo funciona', 'How it works']}>
      <PageTop title={t('Cómo funciona Pulso', 'How Pulso works')} footage="cuenta">
        {t('De dónde sale la información, qué escribe una máquina y cuáles son los límites.', 'Where the information comes from, what a machine writes and what the limits are.')}
      </PageTop>
      <div className="wrap grid gap-x-16 pb-20 pt-2 lg:grid-cols-[15rem_1fr] lg:pt-10">
        <div className="max-lg:hidden">
          <div className="sticky top-24">
            <Contents label={t('En esta página', 'On this page')} items={sections} />
          </div>
        </div>
        <div className="min-w-0 max-w-[46rem]">
          {sections.map(({ id, title, body: [lead, ...rest], list }) => (
            <section key={id} aria-labelledby={id} className="border-t border-line py-7 first:border-t-0 lg:first:pt-0">
              <h2 id={id} className="scroll-mt-20 text-[1.75rem] leading-tight">
                {title}
              </h2>
              <p className="mt-3 text-lg leading-relaxed">{lead}</p>
              {id === 'correcciones' ? (
                <p className="mt-3 leading-relaxed">
                  {t('Mandanos el enlace y qué está mal a ', 'Send us the link and what’s wrong at ')}
                  <a href={`mailto:${CONTACT}?subject=Pulso`} className="link inline-block py-1">
                    {CONTACT}
                  </a>
                </p>
              ) : null}
              {list ? (
                <dl className="mt-4 border-t border-line">
                  {list.map(([name, text]) => (
                    <div key={name} className="grid gap-x-6 border-b border-line py-2.5 sm:grid-cols-[9rem_1fr]">
                      <dt className="font-medium">{name}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {rest.map((paragraph) => (
                <p key={paragraph} className="mt-3 leading-relaxed text-muted">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </PulsoPage>
  )
}
