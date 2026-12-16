/** You sell dollars at the provider's buying price, and buy them at its selling price. */
export type Have = 'USD' | 'ARS'

export function convert(amount: number, have: Have, rate: { buy: number; sell: number }): number {
  return have === 'USD' ? amount * rate.buy : amount / rate.sell
}
