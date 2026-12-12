'use client'

import { useEffect, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import MuxPlayer from '@mux/mux-player-react'
import { hasMuxPlaybackId, webinarConfig } from '@/config/webinar'

const SYNC_TOLERANCE_SECONDS = 2

type VideoPlayerProps = {
  onPlay: () => void
  onEnded: () => void
  onTimeUpdate: (seconds: number) => void
  scheduledStartMs: number | null
  serverNowMs: number
}

export function VideoPlayer({ onPlay, onEnded, onTimeUpdate, scheduledStartMs, serverNowMs }: VideoPlayerProps) {
  const playerRef = useRef<ComponentRef<typeof MuxPlayer>>(null)
  const [clockOffsetMs] = useState(() => serverNowMs - Date.now())
  const [needsJoin, setNeedsJoin] = useState(false)

  useEffect(() => {
    const player = playerRef.current
    if (!player || scheduledStartMs === null) return

    // Only the scheduled live position is playable, so late arrivals and refreshes resume where the session is.
    const livePositionSeconds = () => Math.max(0, (Date.now() + clockOffsetMs - scheduledStartMs) / 1000)
    const alignToLivePosition = () => {
      const expected = livePositionSeconds()
      if (Math.abs(player.currentTime - expected) > SYNC_TOLERANCE_SECONDS) player.currentTime = expected
    }
    const resumeAfterPause = () => {
      if (!player.ended) void player.play().catch(() => undefined)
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

    const listeners: [string, () => void][] = [
      ['loadedmetadata', startPlayback],
      ['play', alignToLivePosition],
      ['seeking', alignToLivePosition],
      ['pause', resumeAfterPause],
      ['ratechange', lockPlaybackRate],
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
        onPlay={onPlay}
        onEnded={onEnded}
        onTimeUpdate={(event) => onTimeUpdate((event.target as unknown as { currentTime: number }).currentTime)}
      />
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
