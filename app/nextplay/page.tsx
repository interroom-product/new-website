import type { Metadata } from 'next'
import { webinarConfig } from '@/config/webinar'
import { LandingHero } from '@/components/webinar/landing-hero'
import { LandingViewTracker } from '@/components/webinar/landing-view-tracker'
import { LearningOutcomes } from '@/components/webinar/learning-outcomes'
import { PresenterSection } from '@/components/webinar/presenter-section'
import { RegistrationForm } from '@/components/webinar/registration-form'
import { WebinarFooter } from '@/components/webinar/webinar-footer'
import { WebinarHeader } from '@/components/webinar/webinar-header'
import { pickUtmParams } from '@/lib/webinar/utm'

export const metadata: Metadata = {
    title: { absolute: `${webinarConfig.title} | Free Masterclass | InterRoom` },
  description: webinarConfig.landing.description,
}

type NextPlayPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function NextPlayPage({ searchParams }: NextPlayPageProps) {
  const utm = pickUtmParams(await searchParams)

  return (
    <div className="flex min-h-dvh flex-col bg-[#0b0a1f] bg-gradient-to-b from-[#0b0a1f] via-[#140f33] to-[#0b0a1f] text-white">
      <WebinarHeader />
      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-4 pb-16 md:grid-cols-2 md:items-start md:gap-16 md:px-8 md:pt-12">
          <LandingHero />
          <RegistrationForm utm={utm} />
        </section>
        <LearningOutcomes />
        <PresenterSection />
      </main>
      <WebinarFooter />
      <LandingViewTracker />
    </div>
  )
}
