'use client'

import { useEffect, useRef, useState } from 'react'
import { ConversionCta } from '@/components/webinar/conversion-cta'
import { PollCard } from '@/components/webinar/poll-card'
import { VideoPlayer } from '@/components/webinar/video-player'
import { webinarConfig } from '@/config/webinar'
import { recordEngagement, recordWatchProgress } from '@/lib/webinar/engagement'
import { trackWebinarEvent } from '@/lib/webinar/tracking'

type WatchExperienceProps = {
  /** Null for registrations made before scheduling, which keep unrestricted on-demand playback. */
  scheduledStartMs: number | null
  serverNowMs: number
  initialWatchTimeSeconds: number
  initialLastWatchedSecond: number
}

const WATCH_PROGRESS_INTERVAL_SECONDS = 10
const MAX_TIME_UPDATE_GAP_SECONDS = 2.5

export function WatchExperience({
  scheduledStartMs,
  serverNowMs,
  initialWatchTimeSeconds,
  initialLastWatchedSecond,
}: WatchExperienceProps) {
  const [furthestSecond, setFurthestSecond] = useState(initialLastWatchedSecond)
  const hasStartedRef = useRef(false)
  const hasCompletedRef = useRef(false)
  const lastMediaSecondRef = useRef<number | null>(null)
  const watchedSecondsRef = useRef(initialWatchTimeSeconds)
  const lastSubmittedWatchTimeRef = useRef(initialWatchTimeSeconds)
  const furthestMediaSecondRef = useRef(initialLastWatchedSecond)

  function flushWatchProgress() {
    const totalWatchTime = Math.floor(watchedSecondsRef.current)
    if (totalWatchTime <= lastSubmittedWatchTimeRef.current) return
    lastSubmittedWatchTimeRef.current = totalWatchTime
    void recordWatchProgress(totalWatchTime, furthestMediaSecondRef.current)
  }

  useEffect(() => {
    const flushWhenLeaving = () => flushWatchProgress()
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flushWatchProgress()
    }
    window.addEventListener('pagehide', flushWhenLeaving)
    document.addEventListener('visibilitychange', flushWhenHidden)
    return () => {
      window.removeEventListener('pagehide', flushWhenLeaving)
      document.removeEventListener('visibilitychange', flushWhenHidden)
    }
  }, [])

  function handlePlay() {
    if (hasStartedRef.current) return
    hasStartedRef.current = true
    trackWebinarEvent('webinar_started')
    void recordEngagement('started')
  }

  function handleEnded() {
    if (hasCompletedRef.current) return
    hasCompletedRef.current = true
    flushWatchProgress()
    trackWebinarEvent('webinar_completed')
    void recordEngagement('completed')
  }

  function handleTimeUpdate(seconds: number) {
    const previousSecond = lastMediaSecondRef.current
    if (previousSecond !== null) {
      const elapsedMediaSeconds = seconds - previousSecond
      if (elapsedMediaSeconds > 0 && elapsedMediaSeconds <= MAX_TIME_UPDATE_GAP_SECONDS) {
        watchedSecondsRef.current += elapsedMediaSeconds
      }
    }
    lastMediaSecondRef.current = seconds

    const wholeSeconds = Math.floor(seconds)
    if (wholeSeconds > furthestMediaSecondRef.current) {
      furthestMediaSecondRef.current = wholeSeconds
      setFurthestSecond(wholeSeconds)
    }

    if (watchedSecondsRef.current - lastSubmittedWatchTimeRef.current >= WATCH_PROGRESS_INTERVAL_SECONDS) {
      flushWatchProgress()
    }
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
