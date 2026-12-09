'use client'

import MuxPlayer from '@mux/mux-player-react'
import { hasMuxPlaybackId, webinarConfig } from '@/config/webinar'

type VideoPlayerProps = {
  onPlay: () => void
  onEnded: () => void
  onTimeUpdate: (seconds: number) => void
}

export function VideoPlayer({ onPlay, onEnded, onTimeUpdate }: VideoPlayerProps) {
  if (!hasMuxPlaybackId) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-[#151133] p-6 text-center">
        <p className="text-lg text-violet-200">The recording will be available here shortly.</p>
      </div>
    )
  }

  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl shadow-violet-950/60">
      <MuxPlayer
        playbackId={webinarConfig.video.muxPlaybackId}
        metadataVideoTitle={webinarConfig.title}
        streamType="on-demand"
        accentColor="#8b5cf6"
        className="h-full w-full"
        onPlay={onPlay}
        onEnded={onEnded}
        onTimeUpdate={(event) => onTimeUpdate((event.target as unknown as { currentTime: number }).currentTime)}
      />
    </div>
  )
}
