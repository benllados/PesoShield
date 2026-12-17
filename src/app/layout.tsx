import type { Metadata, Viewport } from 'next'
import { Host_Grotesk } from 'next/font/google'

import './globals.css'
import { AccountStart } from '@/components/account/AccountStart'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { PageTransitions } from '@/components/PageTransitions'
import { LocaleProvider } from '@/lib/locale'

const host = Host_Grotesk({ subsets: ['latin'], display: 'swap', variable: '--font-host' })

export const metadata: Metadata = {
  title: { default: 'Alcanza', template: '%s | Alcanza' },
  description:
    'Compará formas de cobrar del exterior en Argentina, armá el presupuesto del mes y leé noticias fintech con sus fuentes.',
}

export const viewport: Viewport = { themeColor: '#0b0e14' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={host.variable}>
      <body className="flex min-h-screen flex-col">
        <LocaleProvider>
          <AccountStart />
          <PageTransitions />
          <a
            href="#contenido"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-taxi focus:p-3 focus:text-ink"
          >
            Saltar al contenido / Skip to content
          </a>
          <Header />
          <main id="contenido" className="flex-grow">
            {children}
          </main>
          <Footer />
        </LocaleProvider>
      </body>
    </html>
  )
}
