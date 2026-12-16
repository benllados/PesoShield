/**
 * Node allows 250 ms per connection attempt by default. On a slow network that
 * fails every rate source at once, so give each attempt more time.
 */
export async function register() {
  // Wrapped rather than returned early, so the edge build drops the import.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { setDefaultAutoSelectFamilyAttemptTimeout } = await import('node:net')
    setDefaultAutoSelectFamilyAttemptTimeout(3000)
  }
}
