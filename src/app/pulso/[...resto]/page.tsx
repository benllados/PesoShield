import { notFound } from 'next/navigation'

/** Any other address under /pulso gets Pulso's own "not found" page. */
export default function Resto() {
  notFound()
}
