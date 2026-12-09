declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
    gtag?: (...args: unknown[]) => void
  }
}

const webinarEvents = {
  landing_viewed: { gtagEvent: 'webinar_landing_viewed', metaCall: ['track', 'ViewContent'] },
  registration_completed: { gtagEvent: 'webinar_registration_completed', metaCall: ['track', 'CompleteRegistration'] },
  webinar_started: { gtagEvent: 'webinar_started', metaCall: ['trackCustom', 'WebinarStarted'] },
  webinar_completed: { gtagEvent: 'webinar_completed', metaCall: ['trackCustom', 'WebinarCompleted'] },
  cta_clicked: { gtagEvent: 'webinar_cta_clicked', metaCall: ['trackCustom', 'WebinarCtaClicked'] },
} as const

export type WebinarTrackingEvent = keyof typeof webinarEvents

/** Call only after the server has confirmed the action, so conversions are not recorded for failed saves. */
export function trackWebinarEvent(event: WebinarTrackingEvent) {
  const { gtagEvent, metaCall } = webinarEvents[event]
  window.gtag?.('event', gtagEvent)
  window.fbq?.(metaCall[0], metaCall[1])
}
