'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatSessionTime, getUpcomingSessionStarts } from '@/lib/webinar/schedule'

type RescheduleFormProps = { currentStartMs: number }

export function RescheduleForm({ currentStartMs }: RescheduleFormProps) {
  const router = useRouter()
  const [starts, setStarts] = useState<number[]>([])
  const [selectedStart, setSelectedStart] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const refresh = () => setStarts(getUpcomingSessionStarts(Date.now()))
    refresh()
    const timer = window.setInterval(refresh, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  async function submit() {
    if (selectedStart === null) return
    setIsSaving(true)
    setError('')
    const response = await fetch('/api/webinar/reschedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ scheduledStartAt: selectedStart }),
    }).catch(() => null)

    if (!response?.ok) {
      const body = await response?.json().catch(() => null)
      setError(body?.error ?? 'We could not update your session. Please try again.')
      setIsSaving(false)
      return
    }

    router.replace('/nextplay/watch')
    router.refresh()
  }

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-6 rounded-2xl border border-white/10 bg-[#151133]/90 p-6 md:p-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-violet-300">Your registration</p>
        <h1 className="mt-2 text-2xl font-semibold text-white">Change your session</h1>
        <p className="mt-2 leading-relaxed text-violet-200/85">
          Your current session is {formatSessionTime(currentStartMs)}. Choose another available time below.
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium text-violet-100">Available sessions</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {starts.map((startMs) => {
            const isSelected = selectedStart === startMs
            return (
              <label
                key={startMs}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 focus-within:ring-2 focus-within:ring-violet-300 ${
                  isSelected ? 'border-violet-400 bg-violet-500/20' : 'border-white/15 bg-white/5'
                }`}
              >
                <input
                  type="radio"
                  name="session-start"
                  value={startMs}
                  checked={isSelected}
                  onChange={() => setSelectedStart(startMs)}
                  className="accent-violet-400"
                />
                <span className="font-medium text-white">{formatSessionTime(startMs)}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {error && <p role="alert" className="text-sm text-red-200">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={selectedStart === null || isSaving}
          onClick={submit}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-violet-600 px-5 font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? 'Updating…' : 'Confirm new time'}
        </button>
        <button
          type="button"
          onClick={() => router.push('/nextplay/watch')}
          className="h-11 rounded-lg px-4 font-medium text-violet-200 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
        >
          Keep current time
        </button>
      </div>
    </section>
  )
}
