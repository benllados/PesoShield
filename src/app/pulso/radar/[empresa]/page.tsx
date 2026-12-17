import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { CompanyPage } from '@/components/pulso/CompanyPage'
import { COMPANIES } from '@/data/pulso/catalog'
import { listBriefs, listFeatured } from '@/lib/pulso/server/read'

type Props = { params: Promise<{ empresa: string }> }

export const revalidate = 300

export const generateStaticParams = () => COMPANIES.map(({ slug }) => ({ empresa: slug }))

const find = async ({ params }: Props) => {
  const { empresa } = await params
  return COMPANIES.find(({ slug }) => slug === empresa)
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const company = await find(props)
  return company ? { title: `${company.name} | Pulso`, description: `Novedades de ${company.name} con fecha y fuente. ${company.what.es}` } : {}
}

export default async function EmpresaPage(props: Props) {
  const company = await find(props)
  if (!company) notFound()
  const [{ briefs }, answers] = await Promise.all([listBriefs({ company: company.slug, limit: 60 }), listFeatured()])
  return <CompanyPage company={company} briefs={briefs} answers={answers} />
}
