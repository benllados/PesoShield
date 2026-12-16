/** Next makes a new one for each page, so each one fades in, except the first (see PageTransitions). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="arrive">{children}</div>
}
