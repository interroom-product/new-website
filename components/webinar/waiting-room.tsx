'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { webinarConfig } from '@/config/webinar'
import { formatSessionTime } from '@/lib/webinar/schedule'

type WaitingRoomProps = {
  scheduledStartMs: number
  serverNowMs: number
}

function formatRemaining(remainingMs: number) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
  return `${minutes}:${seconds}`
}

export function WaitingRoom({ scheduledStartMs, serverNowMs }: WaitingRoomProps) {
  const router = useRouter()
  const [clockOffsetMs] = useState(() => serverNowMs - Date.now())
  const [remainingMs, setRemainingMs] = useState(() => scheduledStartMs - serverNowMs)

  useEffect(() => {
    const tick = () => {
      const remaining = scheduledStartMs - (Date.now() + clockOffsetMs)
      setRemainingMs(remaining)
      if (remaining <= 0) {
        window.clearInterval(intervalId)
        router.refresh()
      }
    }
    const intervalId = window.setInterval(tick, 1000)
    tick()
    return () => window.clearInterval(intervalId)
  }, [clockOffsetMs, router, scheduledStartMs])

  return (
    <section
      aria-labelledby="waiting-room-heading"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 rounded-2xl border border-white/10 bg-[#151133]/80 p-6 text-center shadow-2xl shadow-violet-950/50 md:p-10"
    >
      <h2 id="waiting-room-heading" className="text-2xl font-semibold text-balance text-white">
        You&apos;re registered for this session
      </h2>
      <p className="text-violet-200">
        {webinarConfig.title} with {webinarConfig.presenter.name}, {webinarConfig.presenter.title}
      </p>
      <p suppressHydrationWarning className="text-lg font-medium text-white">
        {formatSessionTime(scheduledStartMs)}
      </p>
      <p
        role="timer"
        aria-label="Time until the webinar starts"
        className="font-mono text-5xl font-bold tabular-nums text-white"
      >
        {formatRemaining(remainingMs)}
      </p>
      <p className="leading-relaxed text-violet-200/85">
        You&apos;re all set! Your webinar will begin at the scheduled time. Keep this page open or return when your
        session begins.
      </p>
      <Link
        href="/nextplay/reschedule"
        className="rounded-lg px-4 py-2 text-sm font-semibold text-violet-200 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
      >
        Change session time
      </Link>
    </section>
  )
}
