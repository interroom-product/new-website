import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { webinarConfig } from '@/config/webinar'
import { WatchExperience } from '@/components/webinar/watch-experience'
import { WaitingRoom } from '@/components/webinar/waiting-room'
import { WebinarHeader } from '@/components/webinar/webinar-header'
import { getWebinarLead } from '@/lib/webinar/session'

export const metadata: Metadata = {
  title: { absolute: `Watch: ${webinarConfig.title} | InterRoom` },
  robots: { index: false, follow: false },
}

export default async function WatchPage() {
  const lead = await getWebinarLead()
  if (!lead) {
    redirect('/nextplay')
  }

  const serverNowMs = Date.now()
  const scheduledStartMs = lead.scheduledStartAt ? Date.parse(lead.scheduledStartAt) : null
  const isBeforeStart = scheduledStartMs !== null && scheduledStartMs > serverNowMs
  const { presenter, watchEyebrow, title } = webinarConfig

  return (
    <div className="min-h-dvh bg-[#0b0a1f] bg-gradient-to-b from-[#0b0a1f] via-[#140f33] to-[#0b0a1f] text-white">
      <WebinarHeader />
      <main className="mx-auto w-full max-w-6xl px-5 pt-2 pb-16 md:px-8 md:pt-6">
        <p className="text-sm font-semibold tracking-wider text-violet-300 uppercase">{watchEyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-balance text-white md:text-4xl">{title}</h1>
        <p className="mt-2 text-violet-200">
          Presented by {presenter.name}, {presenter.title}
        </p>
        <div className="mt-8">
          {isBeforeStart ? (
            <WaitingRoom scheduledStartMs={scheduledStartMs} serverNowMs={serverNowMs} />
          ) : (
            <WatchExperience
              scheduledStartMs={scheduledStartMs}
              serverNowMs={serverNowMs}
              initialWatchTimeSeconds={lead.watchTimeSeconds}
              initialLastWatchedSecond={lead.lastWatchedSecond}
              recordingVersion={lead.recordingVersion}
              answeredPollIds={lead.answeredPollIds}
            />
          )}
        </div>
      </main>
    </div>
  )
}
