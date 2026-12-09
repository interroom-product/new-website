'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import {
  getConsentSnapshot,
  getServerConsentSnapshot,
  saveConsent,
  subscribeToConsent,
  subscribeToPreferenceRequests,
  type CookieConsent,
} from '@/lib/cookie-consent'

const choiceButtonBase =
  'inline-flex h-10 items-center justify-center rounded-lg px-5 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:outline-none'

export function CookieConsentBanner() {
  const consent = useSyncExternalStore(subscribeToConsent, getConsentSnapshot, getServerConsentSnapshot)
  const [preferencesRequested, setPreferencesRequested] = useState(false)

  useEffect(() => subscribeToPreferenceRequests(() => setPreferencesRequested(true)), [])

  if (consent === 'pending') return null
  if (consent !== 'unset' && !preferencesRequested) return null

  function chooseConsent(choice: CookieConsent) {
    saveConsent(choice)
    setPreferencesRequested(false)
  }

  return (
    <section aria-labelledby="cookie-consent-heading" className="fixed inset-x-0 bottom-0 z-50 p-4 md:p-6">
      <div className="mx-auto flex max-w-4xl flex-col gap-5 rounded-2xl border border-violet-400/30 bg-slate-900 p-5 text-white shadow-2xl shadow-slate-950/40 md:flex-row md:items-center md:justify-between md:p-6">
        <div className="max-w-2xl">
          <h2 id="cookie-consent-heading" className="text-base font-semibold">
            Your cookie choices
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">
            We always use essential cookies to run the site and keep your webinar access working. With your permission,
            we also use analytics and advertising cookies to measure and improve our content. You can change your choice
            at any time from the footer. Read our{' '}
            <Link href="/privacy" className="underline underline-offset-4 hover:text-white">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => chooseConsent('declined')}
            className={`${choiceButtonBase} border border-white/30 hover:bg-white/10`}
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => chooseConsent('accepted')}
            className={`${choiceButtonBase} bg-violet-600 hover:bg-violet-500`}
          >
            Accept
          </button>
        </div>
      </div>
    </section>
  )
}
