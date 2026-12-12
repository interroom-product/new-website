'use client'

import { useEffect, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import MuxPlayer, { type MuxCSSProperties } from '@mux/mux-player-react'
import { hasMuxPlaybackId, webinarConfig } from '@/config/webinar'

const SYNC_TOLERANCE_SECONDS = 2

type VideoPlayerProps = {
  onPlay: () => void
  onEnded: () => void
  onTimeUpdate: (seconds: number, isActivePlayback: boolean) => void
  scheduledStartMs: number | null
  serverNowMs: number
}

export function VideoPlayer({ onPlay, onEnded, onTimeUpdate, scheduledStartMs, serverNowMs }: VideoPlayerProps) {
  const playerRef = useRef<ComponentRef<typeof MuxPlayer>>(null)
  const [clockOffsetMs] = useState(() => serverNowMs - Date.now())
  const [needsJoin, setNeedsJoin] = useState(false)
  const [playbackTime, setPlaybackTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const lastAllowedTimeRef = useRef(0)

  useEffect(() => {
    const player = playerRef.current
    if (!player) return

    // Scheduled sessions stay aligned to the session clock, including late arrivals and refreshes.
    const livePositionSeconds = () =>
      scheduledStartMs === null ? lastAllowedTimeRef.current : Math.max(0, (Date.now() + clockOffsetMs - scheduledStartMs) / 1000)
    const alignToLivePosition = () => {
      const expected = livePositionSeconds()
      if (Math.abs(player.currentTime - expected) > SYNC_TOLERANCE_SECONDS) player.currentTime = expected
    }
    const preventSeeking = () => {
      const expected = livePositionSeconds()
      if (Math.abs(player.currentTime - expected) > SYNC_TOLERANCE_SECONDS) player.currentTime = expected
    }
    const resumeAfterPause = () => {
      if (!player.ended) void player.play().catch(() => setNeedsJoin(true))
    }
    const lockPlaybackRate = () => {
      if (player.playbackRate !== 1) player.playbackRate = 1
    }
    const startPlayback = () => {
      alignToLivePosition()
      player.play().then(
        () => setNeedsJoin(false),
        (error: DOMException) => {
          if (error.name === 'NotAllowedError') setNeedsJoin(true)
        },
      )
    }
    const updateProgress = () => {
      setPlaybackTime(player.currentTime)
      if (scheduledStartMs === null) lastAllowedTimeRef.current = player.currentTime
    }

    const listeners: [string, () => void][] = [
      ['loadedmetadata', startPlayback],
      ['play', alignToLivePosition],
      ['seeking', preventSeeking],
      ['pause', resumeAfterPause],
      ['ratechange', lockPlaybackRate],
      ['timeupdate', updateProgress],
      ['durationchange', () => setDuration(player.duration || 0)],
    ]
    listeners.forEach(([eventName, handler]) => player.addEventListener(eventName, handler))
    return () => listeners.forEach(([eventName, handler]) => player.removeEventListener(eventName, handler))
  }, [clockOffsetMs, scheduledStartMs])

  function handleJoin() {
    void playerRef.current?.play().then(
      () => setNeedsJoin(false),
      () => setNeedsJoin(true),
    )
  }

  if (!hasMuxPlaybackId) {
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
        playbackId={webinarConfig.video.muxPlaybackId}
        metadataVideoTitle={webinarConfig.title}
        streamType="on-demand"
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
        } satisfies MuxCSSProperties}
        onPlay={onPlay}
        onEnded={onEnded}
        onTimeUpdate={(event) => {
          const media = event.target as unknown as {
            currentTime: number
            paused: boolean
            seeking: boolean
            readyState: number
            playbackRate: number
          }
          onTimeUpdate(
            media.currentTime,
            !media.paused &&
              !media.seeking &&
              media.readyState >= 3 &&
              media.playbackRate === 1 &&
              document.visibilityState === 'visible',
          )
        }}
      />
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
        <button
          type="button"
          onClick={handleJoin}
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 text-white"
        >
          <span className="rounded-full bg-violet-600 px-6 py-3 text-base font-semibold">Join Webinar</span>
          <span className="text-sm text-violet-200">Starts with sound at the scheduled position</span>
        </button>
      )}
    </div>
  )
}
