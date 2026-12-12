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

const WATCH_PROGRESS_INTERVAL_SECONDS = 30
const MAX_TIME_UPDATE_GAP_SECONDS = 2.5
const MAX_CLOCK_DRIFT_SECONDS = 1.25

export function WatchExperience({
  scheduledStartMs,
  serverNowMs,
  initialWatchTimeSeconds,
  initialLastWatchedSecond,
}: WatchExperienceProps) {
  const [furthestSecond, setFurthestSecond] = useState(initialLastWatchedSecond)
  const hasStartedRef = useRef(false)
  const hasCompletedRef = useRef(false)
  const lastMediaSampleRef = useRef<{ seconds: number; wallSeconds: number } | null>(null)
  const pendingCoverageStartRef = useRef<number | null>(null)
  const pendingCoverageEndRef = useRef<number | null>(null)
  const watchedSecondsRef = useRef(initialWatchTimeSeconds)
  const lastSubmittedWatchTimeRef = useRef(initialWatchTimeSeconds)
  const furthestMediaSecondRef = useRef(initialLastWatchedSecond)

  function flushWatchProgress() {
    const totalWatchTime = Math.floor(watchedSecondsRef.current)
    const startSecond = pendingCoverageStartRef.current
    const endSecond = pendingCoverageEndRef.current
    if (totalWatchTime <= lastSubmittedWatchTimeRef.current && (startSecond === null || endSecond === null)) return

    lastSubmittedWatchTimeRef.current = Math.max(lastSubmittedWatchTimeRef.current, totalWatchTime)
    pendingCoverageStartRef.current = null
    pendingCoverageEndRef.current = null
    void recordWatchProgress(
      totalWatchTime,
      furthestMediaSecondRef.current,
      startSecond !== null && endSecond !== null && endSecond > startSecond
        ? { startSecond, endSecond }
        : undefined,
    )
  }

  function addVerifiedInterval(startSecond: number, endSecond: number) {
    if (endSecond <= startSecond) return

    const pendingEnd = pendingCoverageEndRef.current
    if (pendingEnd !== null && startSecond > pendingEnd) flushWatchProgress()

    if (pendingCoverageStartRef.current === null) pendingCoverageStartRef.current = startSecond
    pendingCoverageEndRef.current = Math.max(pendingCoverageEndRef.current ?? endSecond, endSecond)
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

  function handleTimeUpdate(seconds: number, isActivePlayback: boolean) {
    const nowSeconds = performance.now() / 1000
    const previous = lastMediaSampleRef.current
    if (!isActivePlayback) {
      lastMediaSampleRef.current = null
      flushWatchProgress()
    } else if (previous) {
      const mediaDelta = seconds - previous.seconds
      const wallDelta = nowSeconds - previous.wallSeconds
      const verified =
        mediaDelta > 0 &&
        mediaDelta <= MAX_TIME_UPDATE_GAP_SECONDS &&
        wallDelta > 0 &&
        wallDelta <= MAX_TIME_UPDATE_GAP_SECONDS &&
        Math.abs(mediaDelta - wallDelta) <= MAX_CLOCK_DRIFT_SECONDS

      if (verified) {
        watchedSecondsRef.current += mediaDelta
        addVerifiedInterval(Math.floor(previous.seconds), Math.ceil(seconds))
      } else {
        flushWatchProgress()
      }
      lastMediaSampleRef.current = { seconds, wallSeconds: nowSeconds }
    } else {
      lastMediaSampleRef.current = { seconds, wallSeconds: nowSeconds }
    }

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
