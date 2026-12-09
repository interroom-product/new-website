'use client'

import { useEffect } from 'react'
import { trackWebinarEvent } from '@/lib/webinar/tracking'

export function LandingViewTracker() {
  useEffect(() => {
    trackWebinarEvent('landing_viewed')
  }, [])

  return null
}
