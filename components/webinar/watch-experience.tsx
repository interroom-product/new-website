'use client'

import { useRef, useState } from 'react'
import { ConversionCta } from '@/components/webinar/conversion-cta'
import { PollCard } from '@/components/webinar/poll-card'
import { VideoPlayer } from '@/components/webinar/video-player'
import { webinarConfig } from '@/config/webinar'
import { recordEngagement } from '@/lib/webinar/engagement'
import { trackWebinarEvent } from '@/lib/webinar/tracking'

type WatchExperienceProps = {
  /** Null for registrations made before scheduling, which keep unrestricted on-demand playback. */
  scheduledStartMs: number | null
  serverNowMs: number
}

export function WatchExperience({ scheduledStartMs, serverNowMs }: WatchExperienceProps) {
  // The furthest reached second keeps polls and the CTA visible after a viewer seeks backward.
  const [furthestSecond, setFurthestSecond] = useState(0)
  const hasStartedRef = useRef(false)
  const hasCompletedRef = useRef(false)

  function handlePlay() {
    if (hasStartedRef.current) return
    hasStartedRef.current = true
    trackWebinarEvent('webinar_started')
    void recordEngagement('started')
  }

  function handleEnded() {
    if (hasCompletedRef.current) return
    hasCompletedRef.current = true
    trackWebinarEvent('webinar_completed')
    void recordEngagement('completed')
  }

  function handleTimeUpdate(seconds: number) {
    const wholeSeconds = Math.floor(seconds)
    setFurthestSecond((previous) => (wholeSeconds > previous ? wholeSeconds : previous))
  }

  const reachedPolls = webinarConfig.polls.filter((poll) => furthestSecond >= poll.showAtSeconds)
  const activePoll = reachedPolls.at(-1)
  const isCtaVisible = furthestSecond >= webinarConfig.cta.showAtSeconds

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <VideoPlayer
        onPlay={handlePlay}
        onEnded={handleEnded}
        onTimeUpdate={handleTimeUpdate}
        scheduledStartMs={scheduledStartMs}
        serverNowMs={serverNowMs}
      />
      <aside
        aria-label="Interactive content"
        className="sticky bottom-0 z-10 flex flex-col gap-6 bg-background/95 py-3 backdrop-blur lg:static lg:bg-transparent lg:py-0 lg:backdrop-blur-none"
      >
        {isCtaVisible ? (
          <ConversionCta cta={webinarConfig.cta} />
        ) : (
          activePoll && <PollCard key={activePoll.id} poll={activePoll} />
        )}
      </aside>
    </div>
  )
}
