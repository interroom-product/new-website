'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ConversionCta } from '@/components/webinar/conversion-cta'
import { PollCard } from '@/components/webinar/poll-card'
import { VideoPlayer } from '@/components/webinar/video-player'
import { getWebinarRelease, type WebinarRecordingVersion } from '@/config/webinar'
import { recordEngagement, recordWatchProgress } from '@/lib/webinar/engagement'
import { trackWebinarEvent } from '@/lib/webinar/tracking'

type WatchExperienceProps = {
  /** Null for registrations made before scheduling, which keep unrestricted on-demand playback. */
  scheduledStartMs: number | null
  serverNowMs: number
  initialWatchTimeSeconds: number
  initialLastWatchedSecond: number
  recordingVersion: WebinarRecordingVersion
  answeredPollIds: string[]
}

const WATCH_PROGRESS_INTERVAL_SECONDS = 30
const MAX_TIME_UPDATE_GAP_SECONDS = 2.5
const MAX_CLOCK_DRIFT_SECONDS = 1.25

export function WatchExperience({
  scheduledStartMs,
  serverNowMs,
  initialWatchTimeSeconds,
  initialLastWatchedSecond,
  recordingVersion,
  answeredPollIds: initialAnsweredPollIds,
}: WatchExperienceProps) {
  const release = useMemo(() => getWebinarRelease(recordingVersion), [recordingVersion])
  const [furthestSecond, setFurthestSecond] = useState(initialLastWatchedSecond)
  const [answeredPolls, setAnsweredPolls] = useState(() => new Set(initialAnsweredPollIds))
  const hasStartedRef = useRef(false)
  const hasCompletedRef = useRef(false)
  const lastMediaSampleRef = useRef<{ seconds: number; wallSeconds: number } | null>(null)
  const pendingCoverageStartRef = useRef<number | null>(null)
  const pendingCoverageEndRef = useRef<number | null>(null)
  const watchedSecondsRef = useRef(initialWatchTimeSeconds)
  const lastSubmittedWatchTimeRef = useRef(initialWatchTimeSeconds)
  const furthestMediaSecondRef = useRef(initialLastWatchedSecond)

  function flushWatchProgress() {
    const previousSubmittedWatchTime = lastSubmittedWatchTimeRef.current
    const totalWatchTime = Math.min(Math.floor(watchedSecondsRef.current), release.durationSeconds)
    const startSecond = pendingCoverageStartRef.current
    const endSecond = pendingCoverageEndRef.current
    if (totalWatchTime <= lastSubmittedWatchTimeRef.current && (startSecond === null || endSecond === null)) {
      return Promise.resolve(true)
    }

    lastSubmittedWatchTimeRef.current = Math.max(lastSubmittedWatchTimeRef.current, totalWatchTime)
    pendingCoverageStartRef.current = null
    pendingCoverageEndRef.current = null
    return recordWatchProgress(
      totalWatchTime,
      furthestMediaSecondRef.current,
      startSecond !== null && endSecond !== null && endSecond > startSecond
        ? { startSecond, endSecond }
        : undefined,
    ).then((saved) => {
      if (!saved) {
        pendingCoverageStartRef.current = startSecond
        pendingCoverageEndRef.current = endSecond
        lastSubmittedWatchTimeRef.current = previousSubmittedWatchTime
      }
      return saved
    })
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

  async function handleEnded(seconds: number) {
    if (hasCompletedRef.current || seconds < release.durationSeconds - 2) return
    hasCompletedRef.current = true
    const progressSaved = await flushWatchProgress()
    const completionSaved = progressSaved && await recordEngagement('completed')
    if (completionSaved) {
      trackWebinarEvent('webinar_completed')
      return
    }
    hasCompletedRef.current = false
  }

  function handleTimeUpdate(seconds: number, isActivePlayback: boolean) {
    const isVisible = document.visibilityState === 'visible'
    const nowSeconds = performance.now() / 1000
    const previous = lastMediaSampleRef.current
    if (!isActivePlayback || !isVisible) {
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

  function handlePollSaved(pollId: string) {
    setAnsweredPolls((current) => new Set(current).add(pollId))
  }

  const reachedPolls = release.polls.filter((poll) => furthestSecond >= poll.showAtSeconds)
  const activePoll = reachedPolls.at(-1)
  const isCtaVisible = furthestSecond >= release.cta.showAtSeconds

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(17rem,1fr)] lg:items-start xl:gap-5 2xl:gap-6">
      <VideoPlayer
        onPlay={handlePlay}
        onEnded={handleEnded}
        onTimeUpdate={handleTimeUpdate}
        release={release}
        initialPositionSeconds={initialLastWatchedSecond}
        scheduledStartMs={scheduledStartMs}
        serverNowMs={serverNowMs}
      />
      <aside
        aria-label="Interactive content"
        className="sticky bottom-0 z-10 flex flex-col gap-4 bg-background/95 py-3 backdrop-blur lg:sticky lg:top-4 lg:bg-transparent lg:py-0 lg:backdrop-blur-none xl:gap-5"
      >
        {isCtaVisible ? (
          <ConversionCta cta={release.cta} />
        ) : (
          activePoll && (
            <PollCard
              key={activePoll.id}
              poll={activePoll}
              hasAnswered={answeredPolls.has(activePoll.id)}
              onSaved={handlePollSaved}
            />
          )
        )}
      </aside>
    </div>
  )
}
