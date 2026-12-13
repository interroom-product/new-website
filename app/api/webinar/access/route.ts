import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import {
  WEBINAR_SESSION_COOKIE,
  hashSessionToken,
  webinarSessionCookieOptions,
  getWebinarRecordingVersionForToken,
} from '@/lib/webinar/session'
import { getWebinarRelease } from '@/config/webinar'

const MAX_REQUEST_BYTES = 1_000
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30
const LINK_GRACE_SECONDS = 60 * 60 * 24 * 7
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{40,60}$/

export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: 'This access link is invalid or expired.' }, { status: 413 })
  }

  const input = await request.json().catch(() => null)
  const leadId = typeof input?.leadId === 'string' ? input.leadId : ''
  const token = typeof input?.token === 'string' ? input.token : ''
  const scheduledAt = typeof input?.scheduledAt === 'string' ? input.scheduledAt : ''
  const scheduledMs = Date.parse(scheduledAt)
  if (!UUID_PATTERN.test(leadId) || !TOKEN_PATTERN.test(token) || !Number.isFinite(scheduledMs)) {
    return NextResponse.json({ error: 'This access link is invalid or expired.' }, { status: 400 })
  }

  const scheduledIso = new Date(scheduledMs).toISOString()
  if (scheduledIso !== scheduledAt) {
    return NextResponse.json({ error: 'This access link is invalid or expired.' }, { status: 400 })
  }

  const { data, error } = await createServiceClient()
    .from('webinar_leads')
    .select('id, created_at, scheduled_start_at')
    .eq('id', leadId)
    .eq('session_token_hash', hashSessionToken(token))
    .eq('scheduled_start_at', scheduledIso)
    .maybeSingle()

  if (error) {
    console.error('[webinar] email access lookup failed', error.code)
    return NextResponse.json({ error: 'We could not verify this access link. Please try again.' }, { status: 503 })
  }

  const createdAtMs = data?.created_at ? Date.parse(data.created_at) : Number.NaN
  const nowMs = Date.now()
  const sessionExpiresAt = createdAtMs + SESSION_MAX_AGE_SECONDS * 1000
  const release = getWebinarRelease(getWebinarRecordingVersionForToken(token))
  const sessionWindowEndsAt = scheduledMs + (release.durationSeconds + LINK_GRACE_SECONDS) * 1000
  if (
    !data ||
    !Number.isFinite(createdAtMs) ||
    nowMs >= sessionExpiresAt ||
    nowMs > sessionWindowEndsAt
  ) {
    return NextResponse.json({ error: 'This access link is invalid or expired. Please contact us for help.' }, { status: 410 })
  }

  const maxAge = Math.max(1, Math.min(SESSION_MAX_AGE_SECONDS, Math.floor((sessionExpiresAt - nowMs) / 1000)))
  const response = NextResponse.json({ ok: true })
  response.cookies.set(WEBINAR_SESSION_COOKIE, token, {
    ...webinarSessionCookieOptions(),
    maxAge,
  })
  response.headers.set('Cache-Control', 'no-store')
  return response
}
