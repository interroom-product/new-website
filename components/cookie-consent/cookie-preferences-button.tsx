'use client'

import { requestConsentPreferences } from '@/lib/cookie-consent'

export function CookiePreferencesButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => requestConsentPreferences()} className={className}>
      Cookie preferences
    </button>
  )
}
