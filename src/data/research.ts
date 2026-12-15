/**
 * Figures from "Education, Work, and Migration: Youth Opportunities in
 * Argentina" (Llados, December 2026), section 5.4 and table B4. Asking rent for
 * a used 30 m² studio in the city of Buenos Aires, quarterly.
 *
 * The MEP averages are ours: the mean daily selling price in 2022 Q4 and buying
 * price in 2023 Q4, from argentinadatos.com.
 */
export const RESEARCH = {
  pageUrl: 'https://www.benllados.com/writing/geography-of-opportunity-argentina',
  rent2022Q4: 60_222,
  rent2023Q4: 228_139,
  mepSell2022Q4: 308.0,
  mepBuy2023Q4: 892.6,
} as const

const saved = 12 * RESEARCH.rent2022Q4

export const RENT_EXAMPLE = {
  cashMonths: saved / RESEARCH.rent2023Q4,
  mepMonths:
    ((saved / RESEARCH.mepSell2022Q4) * RESEARCH.mepBuy2023Q4) / RESEARCH.rent2023Q4,
}
