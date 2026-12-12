import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import {
  WEBINAR_SESSION_COOKIE,
  createSessionToken,
  hashSessionToken,
  webinarSessionCookieOptions,
} from '@/lib/webinar/session'
import { registrationSchema } from '@/lib/webinar/schemas'
import { isOfferedSessionStart } from '@/lib/webinar/schedule'

const MIN_FORM_COMPLETION_MS = 1500
const INVALID_REGISTRATION_MESSAGE = 'Please check your details and try again.'
const SESSION_UNAVAILABLE_MESSAGE = 'That session has already started or is no longer available. Please choose another time.'
const DUPLICATE_REGISTRATION_MESSAGE =
  'This email is already registered for the webinar. Please use the browser you registered with to continue.'
const MAX_REQUEST_BYTES = 10_000

export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: INVALID_REGISTRATION_MESSAGE }, { status: 413 })
  }

  const parsed = registrationSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_REGISTRATION_MESSAGE }, { status: 400 })
  }

  const input = parsed.data
  const looksAutomated = input.website.length > 0 || Date.now() - input.startedAt < MIN_FORM_COMPLETION_MS
  if (looksAutomated) {
    return NextResponse.json({ error: INVALID_REGISTRATION_MESSAGE }, { status: 400 })
  }

  if (!isOfferedSessionStart(input.scheduledStartAt, Date.now())) {
    return NextResponse.json({ error: SESSION_UNAVAILABLE_MESSAGE }, { status: 409 })
  }

  const sessionToken = createSessionToken()
  const { error } = await createServiceClient()
    .from('webinar_leads')
    .insert({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      session_token_hash: hashSessionToken(sessionToken),
      marketing_consent: input.marketingConsent,
      marketing_consent_at: input.marketingConsent ? new Date().toISOString() : null,
      utm_source: input.utm.source || null,
      utm_medium: input.utm.medium || null,
      utm_campaign: input.utm.campaign || null,
      utm_content: input.utm.content || null,
      utm_term: input.utm.term || null,
      referrer: input.referrer || null,
      scheduled_start_at: new Date(input.scheduledStartAt).toISOString(),
    })

  if (error?.code === '23505') {
    return NextResponse.json({ error: DUPLICATE_REGISTRATION_MESSAGE }, { status: 409 })
  }

  if (error) {
    console.error('[webinar] registration insert failed', error.code)
    return NextResponse.json(
      { error: 'We could not save your registration. Please try again.' },
      { status: 500 },
    )
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(WEBINAR_SESSION_COOKIE, sessionToken, webinarSessionCookieOptions())
  return response
}
