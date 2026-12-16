import type { ReactNode } from 'react'

import { BackgroundVideo } from './BackgroundVideo'

export type Footage = 'cobrar' | 'mes' | 'patrimonio' | 'convertir' | 'ayuda' | 'cuenta'

/** Title block at the top of an inner page, over footage of Buenos Aires. */
export function PageHead({ title, footage, children }: { title: string; footage: Footage; children?: ReactNode }) {
  return (
    <header className="page-banner relative isolate flex min-h-60 flex-col justify-end text-white md:min-h-[24rem]">
      <BackgroundVideo name={footage} className="-z-20" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(11_14_20/.5),rgb(11_14_20/.5)_30%,rgb(11_14_20/.82))]" />
      <div className="wrap pb-8 pt-12 md:pb-12">
        <h1 className="display">{title}</h1>
        {children ? <div className="mt-4 max-w-[38rem] text-xl">{children}</div> : null}
      </div>
    </header>
  )
}
