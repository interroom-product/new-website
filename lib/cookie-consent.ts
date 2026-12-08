export type CookieConsent = 'accepted' | 'declined'

/** `pending` is the server and first-hydration value, so the banner never flashes before the stored choice is read. */
export type ConsentSnapshot = CookieConsent | 'unset' | 'pending'

export const COOKIE_CONSENT_NAME = 'interroom_cookie_consent'
const CONSENT_CHANGED_EVENT = 'interroom:cookie-consent-changed'
const PREFERENCES_REQUESTED_EVENT = 'interroom:cookie-preferences-requested'
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function getConsentSnapshot(): ConsentSnapshot {
  const entry = document.cookie.split('; ').find((cookie) => cookie.startsWith(`${COOKIE_CONSENT_NAME}=`))
  const value = entry?.slice(COOKIE_CONSENT_NAME.length + 1)
  return value === 'accepted' || value === 'declined' ? value : 'unset'
}

export function getServerConsentSnapshot(): ConsentSnapshot {
  return 'pending'
}

export function subscribeToConsent(onChange: () => void) {
  window.addEventListener(CONSENT_CHANGED_EVENT, onChange)
  return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange)
}

export function saveConsent(consent: CookieConsent) {
  const secureAttribute = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${COOKIE_CONSENT_NAME}=${consent}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secureAttribute}`
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT))
}

export function requestConsentPreferences() {
  window.dispatchEvent(new Event(PREFERENCES_REQUESTED_EVENT))
}

export function subscribeToPreferenceRequests(onRequest: () => void) {
  window.addEventListener(PREFERENCES_REQUESTED_EVENT, onRequest)
  return () => window.removeEventListener(PREFERENCES_REQUESTED_EVENT, onRequest)
}
