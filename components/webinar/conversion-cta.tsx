'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { webinarConfig } from '@/config/webinar'
import { recordEngagement } from '@/lib/webinar/engagement'
import { trackWebinarEvent } from '@/lib/webinar/tracking'

type ConversionCtaProps = {
  cta: (typeof webinarConfig)['cta']
}

export function ConversionCta({ cta }: ConversionCtaProps) {
  const isExternal = /^https?:\/\//.test(cta.href)
  const hasTrackedClickRef = useRef(false)

  function handleClick() {
    if (hasTrackedClickRef.current) return
    hasTrackedClickRef.current = true
    trackWebinarEvent('cta_clicked')
    void recordEngagement('cta_clicked')
  }

  return (
    <section
      aria-labelledby="conversion-cta-heading"
      className="flex flex-col gap-4 rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-600/25 to-[#151133] p-6"
    >
      <h2 id="conversion-cta-heading" className="text-xl font-bold text-balance text-white">
        {cta.headline}
      </h2>
      <p className="leading-relaxed text-pretty text-violet-100/90">{cta.description}</p>
      <Link
        href={cta.href}
        onClick={handleClick}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="inline-flex h-11 items-center justify-center rounded-lg bg-violet-600 px-5 font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:outline-none"
      >
        {cta.buttonLabel}
      </Link>
    </section>
  )
}
