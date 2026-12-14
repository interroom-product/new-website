import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/service'
import { getWebinarRelease, type WebinarRecordingVersion } from '@/config/webinar'
import {
  getFurthestCoveredSecond,
  getPlaybackCoverageOffset,
  getPlaybackCoverageSeconds,
} from '@/lib/webinar/playback-coverage'

export const WEBINAR_SESSION_COOKIE = 'interroom_webinar_session'
export const WEBINAR_SESSION_EXPIRED_MESSAGE = 'Your viewing session has expired. Please register again.'

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30
const CURRENT_WEBINAR_SESSION_TOKEN_PREFIX = 'np22_'

export function getWebinarRecordingVersionForToken(token: string | null): WebinarRecordingVersion {
  return token?.startsWith(CURRENT_WEBINAR_SESSION_TOKEN_PREFIX) ? 'v2' : 'legacy'
}

export function createSessionToken() {
  return `${CURRENT_WEBINAR_SESSION_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`
}

/** Only the hash is stored, so a database read cannot reveal a usable session token. */
export function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function webinarSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  }
}

export async function getWebinarSessionToken(): Promise<string | null> {
  const cookieStore = await cookies()
  return cookieStore.get(WEBINAR_SESSION_COOKIE)?.value ?? null
}

export async function getWebinarLeadId(): Promise<string | null> {
  const token = await getWebinarSessionToken()
  if (!token) return null

  const { data, error } = await createServiceClient()
    .from('webinar_leads')
    .select('id')
    .eq('session_token_hash', hashSessionToken(token))
    .maybeSingle()

  if (error) {
    console.error('[webinar] session lookup failed', error.code)
    return null
  }
  return data?.id ?? null
}

export type WebinarLead = {
  id: string
  scheduledStartAt: string | null
  watchTimeSeconds: number
  lastWatchedSecond: number
  recordingVersion: WebinarRecordingVersion
  answeredPollIds: string[]
}

export async function getWebinarLead(): Promise<WebinarLead | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(WEBINAR_SESSION_COOKIE)?.value
  if (!token) return null

  const { data, error } = await createServiceClient()
    .from('webinar_leads')
    .select('id, scheduled_start_at, playback_coverage')
    .eq('session_token_hash', hashSessionToken(token))
    .maybeSingle()

  if (error) {
    console.error('[webinar] session lookup failed', error.code)
    return null
  }
  if (!data) return null

  const recordingVersion = getWebinarRecordingVersionForToken(token)
  const release = getWebinarRelease(recordingVersion)
  const coverageOffset = getPlaybackCoverageOffset(release.video.analyticsSlot, release.durationSeconds)
  const { data: pollResponses, error: pollError } = await createServiceClient()
    .from('webinar_poll_responses')
    .select('poll_id')
    .eq('lead_id', data.id)

  if (pollError) console.error('[webinar] poll status lookup failed', pollError.code)

  return {
    id: data.id,
    scheduledStartAt: data.scheduled_start_at,
    watchTimeSeconds: getPlaybackCoverageSeconds(data.playback_coverage, coverageOffset, release.durationSeconds),
    lastWatchedSecond: getFurthestCoveredSecond(data.playback_coverage, coverageOffset, release.durationSeconds),
    recordingVersion,
    answeredPollIds: (pollResponses ?? []).map((response) => response.poll_id),
  }
}
