'use client'

import { useEffect, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import MuxPlayer, { type MuxCSSProperties } from '@mux/mux-player-react'
import { webinarConfig, type WebinarRelease } from '@/config/webinar'

const SYNC_TOLERANCE_SECONDS = 2
const PLAYBACK_POLL_INTERVAL_MS = 500

type VideoPlayerProps = {
  onPlay: () => void
  onEnded: (seconds: number) => void
  onTimeUpdate: (seconds: number, isActivePlayback: boolean) => void
  release: WebinarRelease
  initialPositionSeconds: number
  scheduledStartMs: number | null
  serverNowMs: number
}

export function VideoPlayer({
  onPlay,
  onEnded,
  onTimeUpdate,
  release,
  initialPositionSeconds,
  scheduledStartMs,
  serverNowMs,
}: VideoPlayerProps) {
  const playerRef = useRef<ComponentRef<typeof MuxPlayer>>(null)
  const callbacksRef = useRef({ onPlay, onEnded, onTimeUpdate })
  callbacksRef.current = { onPlay, onEnded, onTimeUpdate }

  const [clockOffsetMs] = useState(() => serverNowMs - Date.now())
  const [needsJoin, setNeedsJoin] = useState(false)
  const [isBuffering, setIsBuffering] = useState(true)
  const [hasPlayerError, setHasPlayerError] = useState(false)
  const [playbackTime, setPlaybackTime] = useState(initialPositionSeconds)
  const [duration, setDuration] = useState(release.durationSeconds)
  const lastAllowedTimeRef = useRef(initialPositionSeconds)
  const startAttemptedRef = useRef(false)
  const hasPlayedRef = useRef(false)

  useEffect(() => {
    const player = playerRef.current
    if (!player) return

    let progressTimer: number | null = null
    let lastObservedTime = player.currentTime || 0

    const livePositionSeconds = () =>
      scheduledStartMs === null
        ? lastAllowedTimeRef.current
        : Math.max(0, (Date.now() + clockOffsetMs - scheduledStartMs) / 1000)

    const alignToLivePosition = () => {
      const expected = livePositionSeconds()
      const boundedExpected = Number.isFinite(player.duration)
        ? Math.min(expected, player.duration)
        : expected
      if (Math.abs(player.currentTime - boundedExpected) > SYNC_TOLERANCE_SECONDS) {
        player.currentTime = boundedExpected
      }
      lastObservedTime = player.currentTime || 0
    }

    const preventSeeking = () => {
      const expected = livePositionSeconds()
      const boundedExpected = Number.isFinite(player.duration)
        ? Math.min(expected, player.duration)
        : expected
      if (Math.abs(player.currentTime - boundedExpected) > SYNC_TOLERANCE_SECONDS) {
        player.currentTime = boundedExpected
      }
    }

    const updateProgress = () => {
      const currentTime = Math.max(0, Math.min(player.currentTime || 0, release.durationSeconds))
      setPlaybackTime(currentTime)
      if (scheduledStartMs === null) lastAllowedTimeRef.current = currentTime

      const isSeeking = Boolean((player as typeof player & { seeking?: boolean }).seeking)
      const isActivePlayback =
        !player.paused &&
        !player.ended &&
        !isSeeking &&
        player.readyState >= 2 &&
        player.playbackRate === 1

      if (isActivePlayback && currentTime > lastObservedTime + 0.01) {
        hasPlayedRef.current = true
        setIsBuffering(false)
        setHasPlayerError(false)
      }
      lastObservedTime = currentTime
      callbacksRef.current.onTimeUpdate(currentTime, isActivePlayback)
    }

    const startProgressPolling = () => {
      if (progressTimer !== null) return
      progressTimer = window.setInterval(updateProgress, PLAYBACK_POLL_INTERVAL_MS)
    }

    const stopProgressPolling = () => {
      if (progressTimer === null) return
      window.clearInterval(progressTimer)
      progressTimer = null
      updateProgress()
    }

    const handlePlayFailure = (error: unknown) => {
      const errorName = error instanceof Error ? error.name : ''
      if (errorName === 'NotAllowedError') {
        setNeedsJoin(true)
      } else {
        setHasPlayerError(true)
        setIsBuffering(false)
      }
    }

    const startPlayback = () => {
      if (startAttemptedRef.current) return
      startAttemptedRef.current = true
      alignToLivePosition()
      void player.play().then(
        () => setNeedsJoin(false),
        handlePlayFailure,
      )
    }

    const handlePlaying = () => {
      hasPlayedRef.current = true
      setNeedsJoin(false)
      setHasPlayerError(false)
      callbacksRef.current.onPlay()
      startProgressPolling()
      updateProgress()
    }

    const handleWaiting = () => {
      if (hasPlayedRef.current && !player.paused) setIsBuffering(true)
    }

    const handlePause = () => {
      stopProgressPolling()
      if (!player.ended) {
        void player.play().catch(handlePlayFailure)
      }
    }

    const handleEnded = () => {
      updateProgress()
      stopProgressPolling()
      callbacksRef.current.onEnded(player.currentTime || 0)
    }

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) alignToLivePosition()
      updateProgress()
    }

    const handleNativeFullscreenEnd = () => {
      alignToLivePosition()
      updateProgress()
    }

    const lockPlaybackRate = () => {
      if (player.playbackRate !== 1) player.playbackRate = 1
      updateProgress()
    }

    const updateDuration = () => {
      if (Number.isFinite(player.duration) && player.duration > 0) setDuration(player.duration)
    }

    const handleError = () => {
      setHasPlayerError(true)
      setIsBuffering(false)
      stopProgressPolling()
    }

    const listeners: [string, EventListener][] = [
      ['loadedmetadata', startPlayback],
      ['canplay', startPlayback],
      ['play', alignToLivePosition],
      ['playing', handlePlaying],
      ['waiting', handleWaiting],
      ['seeking', preventSeeking],
      ['pause', handlePause],
      ['ratechange', lockPlaybackRate],
      ['timeupdate', updateProgress],
      ['durationchange', updateDuration],
      ['ended', handleEnded],
      ['error', handleError],
      ['fullscreenchange', handleFullscreenChange],
      ['webkitbeginfullscreen', updateProgress],
      ['webkitendfullscreen', handleNativeFullscreenEnd],
    ]

    listeners.forEach(([eventName, handler]) => player.addEventListener(eventName, handler))
    updateDuration()
    if (player.readyState >= 1) startPlayback()

    return () => {
      if (progressTimer !== null) window.clearInterval(progressTimer)
      listeners.forEach(([eventName, handler]) => player.removeEventListener(eventName, handler))
    }
  }, [clockOffsetMs, release.durationSeconds, scheduledStartMs])

  function handleJoin() {
    const player = playerRef.current
    if (!player) return

    setHasPlayerError(false)
    void player.play().then(
      () => setNeedsJoin(false),
      (error: unknown) => {
        const errorName = error instanceof Error ? error.name : ''
        if (errorName === 'NotAllowedError') setNeedsJoin(true)
        else setHasPlayerError(true)
      },
    )
  }

  if (release.video.muxPlaybackId.startsWith('REPLACE_')) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-[#151133] p-6 text-center">
        <p className="text-lg text-violet-200">The recording will be available here shortly.</p>
      </div>
    )
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl shadow-violet-950/60">
      <MuxPlayer
        ref={playerRef}
        playbackId={release.video.muxPlaybackId}
        metadataVideoTitle={webinarConfig.title}
        streamType="on-demand"
        playsInline
        accentColor="#8b5cf6"
        className="h-full w-full"
        nohotkeys
        playbackRates={[1]}
        disablePictureInPicture
        style={{
          '--center-controls': 'none',
          '--play-button': 'none',
          '--seek-backward-button': 'none',
          '--seek-forward-button': 'none',
          '--pip-button': 'none',
          '--playback-rate-button': 'none',
          '--rendition-menu-button': 'none',
          '--time-range': 'none',
          '--loading-indicator': 'none',
        } satisfies MuxCSSProperties}
      />
      {isBuffering && !needsJoin && !hasPlayerError && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center" role="status" aria-live="polite">
          <span className="size-6 animate-spin rounded-full border-2 border-white/35 border-t-white" aria-hidden="true" />
          <span className="sr-only">Loading webinar</span>
        </div>
      )}
      {hasPlayerError && !needsJoin && (
        <p className="pointer-events-none absolute inset-x-4 top-4 z-10 text-center text-sm text-white" role="alert">
          The recording could not load. Refresh the page to try again.
        </p>
      )}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1 bg-white/25"
        role="progressbar"
        aria-label="Webinar playback progress"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-valuenow={Math.floor(playbackTime)}
      >
        <div className="h-full bg-violet-400" style={{ width: `${duration ? Math.min(100, (playbackTime / duration) * 100) : 0}%` }} />
      </div>
      {needsJoin && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 text-white">
          <button
            type="button"
            onClick={handleJoin}
            className="pointer-events-auto rounded-full bg-violet-600 px-6 py-3 text-base font-semibold focus-visible:ring-2 focus-visible:ring-violet-200 focus-visible:outline-none"
          >
            Join Webinar
          </button>
          <span className="text-sm text-violet-200">Starts with sound at the scheduled position</span>
        </div>
      )}
    </div>
  )
}
