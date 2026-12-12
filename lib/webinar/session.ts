import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/service'

export const WEBINAR_SESSION_COOKIE = 'interroom_webinar_session'
export const WEBINAR_SESSION_EXPIRED_MESSAGE = 'Your viewing session has expired. Please register again.'

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

export function createSessionToken() {
  return randomBytes(32).toString('base64url')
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

export async function getWebinarLeadId(): Promise<string | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(WEBINAR_SESSION_COOKIE)?.value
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
}

export async function getWebinarLead(): Promise<WebinarLead | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(WEBINAR_SESSION_COOKIE)?.value
  if (!token) return null

  const { data, error } = await createServiceClient()
    .from('webinar_leads')
    .select('id, scheduled_start_at, watch_time_seconds, last_watched_second')
    .eq('session_token_hash', hashSessionToken(token))
    .maybeSingle()

  if (error) {
    console.error('[webinar] session lookup failed', error.code)
    return null
  }
  return data
    ? {
        id: data.id,
        scheduledStartAt: data.scheduled_start_at,
        watchTimeSeconds: data.watch_time_seconds ?? 0,
        lastWatchedSecond: data.last_watched_second ?? 0,
      }
    : null
}
