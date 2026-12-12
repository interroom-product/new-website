import Image from 'next/image'
import { webinarConfig } from '@/config/webinar'

export function PresenterSection() {
  const { presenter } = webinarConfig

  return (
    <section aria-labelledby="presenter-heading" className="mx-auto w-full max-w-6xl px-5 pb-20 md:px-8 md:pb-28">
      <div className="flex flex-col gap-8 rounded-3xl border border-white/10 bg-[#151133]/70 p-6 md:flex-row md:items-center md:gap-12 md:p-12">
        <div className="shrink-0">
          {presenter.headshotSrc ? (
            <Image
              src={presenter.headshotSrc}
              alt={presenter.headshotAlt}
              width={280}
              height={280}
              className="size-56 rounded-2xl object-cover md:size-[280px]"
            />
          ) : (
            <div
              role="img"
              aria-label="Headshot placeholder for Ash Sheikh"
              className="flex size-56 items-center justify-center rounded-2xl border border-dashed border-violet-400/50 bg-violet-500/10 text-center text-sm text-violet-200 md:size-[280px]"
            >
              Headshot placeholder
            </div>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold tracking-wider text-violet-300 uppercase">Hosted by</p>
          <h2 id="presenter-heading" className="text-3xl font-bold tracking-tight text-white md:text-4xl">
            {presenter.name}
          </h2>
          <p className="text-lg text-violet-200">{presenter.title}</p>
          <p className="leading-relaxed text-pretty text-violet-200/85">{presenter.biography}</p>
        </div>
      </div>
    </section>
  )
}
