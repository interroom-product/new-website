'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { webinarConfig } from '@/config/webinar'
import type { UtmParams } from '@/lib/webinar/utm'
import { trackWebinarEvent } from '@/lib/webinar/tracking'
import { formatSessionTime, formatStartsIn, getUpcomingSessionStarts } from '@/lib/webinar/schedule'

type RegistrationFormProps = {
  utm: UtmParams
}

const fieldClassName =
  'h-11 border-white/15 bg-white/5 text-white placeholder:text-violet-200/50 focus-visible:ring-violet-400'

export function RegistrationForm({ utm }: RegistrationFormProps) {
  const router = useRouter()
  const { landing } = webinarConfig
  const [startedAt] = useState(() => Date.now())
  const [marketingConsent, setMarketingConsent] = useState(false)
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [sessionStarts, setSessionStarts] = useState<number[]>([])
  const [selectedStart, setSelectedStart] = useState<number | null>(null)

  useEffect(() => {
    const refreshSessions = () => setSessionStarts(getUpcomingSessionStarts(Date.now()))
    refreshSessions()
    const intervalId = window.setInterval(refreshSessions, 60_000)
    return () => window.clearInterval(intervalId)
  }, [])

  const effectiveStart =
    selectedStart !== null && sessionStarts.includes(selectedStart) ? selectedStart : (sessionStarts[0] ?? null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (effectiveStart === null) {
      setStatus('error')
      setErrorMessage('Please choose a session time.')
      return
    }
    setStatus('submitting')
    setErrorMessage('')

    const response = await fetch('/api/webinar/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: String(form.get('firstName') ?? ''),
        lastName: String(form.get('lastName') ?? ''),
        email: String(form.get('email') ?? ''),
        marketingConsent,
        startedAt,
        scheduledStartAt: effectiveStart,
        website: String(form.get('website') ?? ''),
        referrer: document.referrer,
        utm,
      }),
    }).catch(() => null)

    if (!response?.ok) {
      const body = await response?.json().catch(() => null)
      setStatus('error')
      setErrorMessage(body?.error ?? 'We could not reach the server. Check your connection and try again.')
      return
    }

    trackWebinarEvent('registration_completed')
    router.push('/nextplay/watch')
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#151133]/80 p-6 shadow-2xl shadow-violet-950/50 md:p-8">
      <h2 className="text-2xl font-semibold tracking-tight text-white">{landing.formHeadline}</h2>
      <p className="mt-2 leading-relaxed text-violet-200/85">{landing.formDescription}</p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate={false}>
        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-medium text-violet-100">Choose your session</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {sessionStarts.map((startMs) => {
              const isSelected = effectiveStart === startMs
              return (
                <label
                  key={startMs}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-lg border px-4 py-3 focus-within:ring-2 focus-within:ring-violet-300 ${
                    isSelected ? 'border-violet-400 bg-violet-500/20' : 'border-white/15 bg-white/5'
                  }`}
                >
                  <input
                    type="radio"
                    name="scheduledStart"
                    value={startMs}
                    checked={isSelected}
                    onChange={() => setSelectedStart(startMs)}
                    className="sr-only"
                  />
                  <span className="font-semibold text-white">{formatSessionTime(startMs)}</span>
                  <span className="text-sm text-violet-200/80">{formatStartsIn(startMs, Date.now())}</span>
                </label>
              )
            })}
          </div>
          <p className="text-sm leading-relaxed text-violet-200/75">
            Times are shown in your local time zone.
          </p>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="firstName" className="text-violet-100">
              First name
            </Label>
            <Input id="firstName" name="firstName" autoComplete="given-name" required maxLength={100} className={fieldClassName} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="lastName" className="text-violet-100">
              Last name
            </Label>
            <Input id="lastName" name="lastName" autoComplete="family-name" required maxLength={100} className={fieldClassName} />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-violet-100">
            Email address
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            maxLength={320}
            className={fieldClassName}
          />
        </div>

        <div className="sr-only" aria-hidden="true">
          <label htmlFor="website">Website</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="flex items-start gap-3">
          <Checkbox
            id="marketingConsent"
            checked={marketingConsent}
            onCheckedChange={(checked) => setMarketingConsent(checked === true)}
            className="mt-0.5 border-white/40 data-[state=checked]:border-violet-500 data-[state=checked]:bg-violet-500"
          />
          <Label htmlFor="marketingConsent" className="text-sm leading-relaxed font-normal text-violet-100">
            {landing.marketingConsentLabel}
          </Label>
        </div>

        {status === 'error' && (
          <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex h-12 items-center justify-center rounded-lg bg-violet-600 px-6 text-base font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70"
        >
          {status === 'submitting' ? 'Saving your access…' : landing.formSubmitLabel}
        </button>
        <p className="text-center text-sm text-violet-200/75">{landing.formMicrocopy}</p>
      </form>
    </div>
  )
}
