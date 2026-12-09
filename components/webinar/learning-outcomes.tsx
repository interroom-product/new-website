import { Compass, Sparkles, Target, type LucideIcon } from 'lucide-react'
import { webinarConfig, type LearningOutcome } from '@/config/webinar'

const outcomeIcons: Record<LearningOutcome['icon'], LucideIcon> = {
  compass: Compass,
  target: Target,
  sparkles: Sparkles,
}

export function LearningOutcomes() {
  return (
    <section aria-labelledby="learning-outcomes-heading" className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
      <h2 id="learning-outcomes-heading" className="text-3xl font-bold tracking-tight text-balance text-white md:text-4xl">
        What You&apos;ll Learn
      </h2>
      <ul className="mt-10 grid gap-6 md:grid-cols-3">
        {webinarConfig.learningOutcomes.map((outcome) => {
          const Icon = outcomeIcons[outcome.icon]
          return (
            <li key={outcome.title} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#151133]/70 p-6">
              <span className="flex size-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="text-xl font-semibold text-balance text-white">{outcome.title}</h3>
              <p className="leading-relaxed text-pretty text-violet-200/85">{outcome.description}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
