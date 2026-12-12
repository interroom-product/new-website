export type WebinarEngagementEvent = 'started' | 'completed' | 'cta_clicked'

function sendEngagement(payload: Record<string, string | number>) {
  return fetch('/api/webinar/engagement', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined)
}

export function recordEngagement(event: WebinarEngagementEvent) {
  return sendEngagement({ event })
}

export function recordWatchProgress(watchTimeSeconds: number, lastWatchedSecond: number) {
  return sendEngagement({ event: 'watch_progress', watchTimeSeconds, lastWatchedSecond })
}
