import type { Brief, Report } from '@/lib/pulso/contract'
import { dedupeBriefs } from '@/lib/pulso/normalize'
import { rankBriefs } from '@/lib/pulso/rank'

/** The week's three main developments, each story once. */
export const mainPoints = (report: Report): Brief[] =>
  dedupeBriefs(rankBriefs([...report.developments, ...report.funding, ...report.companies, ...report.regulation], report.to)).slice(0, 3)
