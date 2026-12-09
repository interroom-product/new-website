export type WebinarEngagementEvent = 'started' | 'completed' | 'cta_clicked'

export function recordEngagement(event: WebinarEngagementEvent) {
  return fetch('/api/webinar/engagement', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => undefined)
}
