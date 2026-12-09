'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { getConsentSnapshot, getServerConsentSnapshot, subscribeToConsent } from '@/lib/cookie-consent'

/** Renders nonessential scripts only after the visitor accepts cookies. */
export function ConsentGate({ children }: { children: ReactNode }) {
  const consent = useSyncExternalStore(subscribeToConsent, getConsentSnapshot, getServerConsentSnapshot)
  return consent === 'accepted' ? <>{children}</> : null
}
