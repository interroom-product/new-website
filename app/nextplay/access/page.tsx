'use client'

import { useEffect, useState } from 'react'

export default function WebinarAccessPage() {
  const [message, setMessage] = useState('Opening your webinar access…')

  useEffect(() => {
    const fragment = window.location.hash.slice(1)
    const separator = fragment.indexOf('.')
    const token = separator > 0 ? fragment.slice(0, separator) : ''
    const scheduledAt = separator > 0 ? decodeURIComponent(fragment.slice(separator + 1)) : ''
    const leadId = new URLSearchParams(window.location.search).get('lead') ?? ''

    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)

    if (!token || !scheduledAt || !leadId) {
      setMessage('This webinar link is incomplete. Please open the latest reminder email.')
      return
    }

    const controller = new AbortController()
    void fetch('/api/webinar/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
      body: JSON.stringify({ leadId, token, scheduledAt }),
    }).then(async (response) => {
      if (response.ok) {
        window.location.replace('/nextplay/watch')
        return
      }
      const result = await response.json().catch(() => null)
      setMessage(result?.error ?? 'This webinar link is invalid or expired. Please open the latest reminder email.')
    }).catch(() => {
      if (!controller.signal.aborted) setMessage('We could not verify your link. Please check your connection and try again.')
    })

    return () => controller.abort()
  }, [])

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0b0a1f] px-6 text-white">
      <section aria-live="polite" className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#151133]/90 p-8 text-center">
        <h1 className="text-2xl font-semibold">Your webinar access</h1>
        <p className="mt-3 leading-relaxed text-violet-200">{message}</p>
      </section>
    </main>
  )
}
