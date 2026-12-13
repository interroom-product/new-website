'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { getConsentSnapshot, getServerConsentSnapshot, subscribeToConsent } from '@/lib/cookie-consent'

/** Renders nonessential scripts only after the visitor accepts cookies. */
export function ConsentGate({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const consent = useSyncExternalStore(subscribeToConsent, getConsentSnapshot, getServerConsentSnapshot)
  const isEmailAccessExchange = pathname === '/nextplay/access'
  return consent === 'accepted' && !isEmailAccessExchange ? <>{children}</> : null
}
