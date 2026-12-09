import { webinarConfig } from '@/config/webinar'

export function LandingHero() {
  const { landing } = webinarConfig
  const [before, after] = splitAroundHighlight(landing.headline, landing.headlineHighlight)

  return (
    <div className="flex flex-col gap-6">
      <p className="inline-flex w-fit items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-4 py-1.5 text-sm font-medium tracking-wide text-violet-200 uppercase">
        {landing.eyebrow}
      </p>
      <h1 className="text-4xl font-bold tracking-tight text-balance text-white md:text-6xl md:leading-[1.05]">
        {before}
        <span className="text-violet-400">{landing.headlineHighlight}</span>
        {after}
      </h1>
      <p className="text-lg leading-relaxed text-pretty text-violet-100 md:text-xl">{landing.subheadline}</p>
      <p className="leading-relaxed text-pretty text-violet-200/85">{landing.description}</p>
    </div>
  )
}

function splitAroundHighlight(text: string, highlight: string): [string, string] {
  const index = text.indexOf(highlight)
  if (index === -1) return [text, '']
  return [text.slice(0, index), text.slice(index + highlight.length)]
}
