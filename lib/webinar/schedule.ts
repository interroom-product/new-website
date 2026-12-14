import { webinarConfig } from '@/config/webinar'

const { timeZone, stepMinutes, dailySlots, minimumLeadMinutes, maxDaysAhead } = webinarConfig.schedule
const STEP_MS = stepMinutes * 60_000
const MIN_LEAD_MS = minimumLeadMinutes * 60_000
const MAX_AHEAD_MS = maxDaysAhead * 86_400_000
const OFFERED_SESSION_COUNT = 4
const DAYS_TO_SCAN = 3

const zonedPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const sessionTimeFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
})

/** The configured time zone's wall-clock reading at a UTC instant, expressed as if it were UTC. */
function zonedWallClockMs(utcMs: number) {
  const parts = Object.fromEntries(zonedPartsFormatter.formatToParts(utcMs).map(({ type, value }) => [type, value]))
  return Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  )
}

/** Converts a configured-zone wall-clock time to a UTC instant, correcting for daylight saving time. */
function zonedWallClockToUtcMs(wallClockMs: number) {
  let utcMs = wallClockMs
  for (let pass = 0; pass < 2; pass++) {
    utcMs = wallClockMs - (zonedWallClockMs(utcMs) - utcMs)
  }
  return utcMs
}

/** UTC instant of local midnight in the configured time zone, `dayOffset` calendar days from the local day containing `nowMs`. */
export function getZonedDayStartMs(nowMs: number, dayOffset = 0) {
  const wall = new Date(zonedWallClockMs(nowMs))
  return zonedWallClockToUtcMs(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + dayOffset))
}

/** UTC instant of local midnight in the configured time zone for a `YYYY-MM-DD` date, shifted by `dayOffset` days. */
export function getZonedDateStartMs(date: string, dayOffset = 0) {
  const [year, month, day] = date.split('-').map(Number)
  return zonedWallClockToUtcMs(Date.UTC(year, month - 1, day + dayOffset))
}

/** Upcoming session start times in UTC milliseconds: the next 30-minute boundary plus the next daily Eastern slots. */
export function getUpcomingSessionStarts(nowMs: number): number[] {
  const earliestMs = nowMs + MIN_LEAD_MS
  const nextBoundaryMs = Math.ceil(earliestMs / STEP_MS) * STEP_MS
  const wallNow = new Date(zonedWallClockMs(nowMs))

  const dailyStartsMs: number[] = []
  for (let dayOffset = 0; dayOffset < DAYS_TO_SCAN; dayOffset++) {
    for (const { hour, minute } of dailySlots) {
      const wallClockMs = Date.UTC(
        wallNow.getUTCFullYear(),
        wallNow.getUTCMonth(),
        wallNow.getUTCDate() + dayOffset,
        hour,
        minute,
      )
      const startMs = zonedWallClockToUtcMs(wallClockMs)
      if (startMs >= earliestMs) dailyStartsMs.push(startMs)
    }
  }

  return [...new Set([nextBoundaryMs, ...dailyStartsMs])]
    .filter((startMs) => startMs - nowMs <= MAX_AHEAD_MS)
    .sort((a, b) => a - b)
    .slice(0, OFFERED_SESSION_COUNT)
}

/** A registration may only use a session that is still offered now; expired or invented times are rejected. */
export function isOfferedSessionStart(startMs: number, nowMs: number) {
  return getUpcomingSessionStarts(nowMs).includes(startMs)
}

export function formatSessionTime(startMs: number) {
  return sessionTimeFormatter.format(startMs)
}

export function formatStartsIn(startMs: number, nowMs: number) {
  const totalMinutes = Math.max(0, Math.round((startMs - nowMs) / 60_000))
  if (totalMinutes < 60) return `Starts in ${totalMinutes} min`

  const hours = Math.floor(totalMinutes / 60)
  if (hours < 24) {
    const minutes = totalMinutes % 60
    return `Starts in ${hours} hr${minutes ? ` ${minutes} min` : ''}`
  }

  const days = Math.floor(hours / 24)
  return `Starts in ${days} day${days === 1 ? '' : 's'}`
}
