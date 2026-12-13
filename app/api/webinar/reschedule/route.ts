import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { isOfferedSessionStart } from '@/lib/webinar/schedule'
import { hashSessionToken, getWebinarSessionToken, WEBINAR_SESSION_EXPIRED_MESSAGE } from '@/lib/webinar/session'
import {
  cancelPendingReminders,
  emptyReminderState,
  readReminderState,
  recoverPendingReminderIds,
  scheduleRegistrationReminders,
} from '@/lib/webinar/reminders'

const MAX_REQUEST_BYTES = 1_000
const INVALID_MESSAGE = 'Please choose one of the currently available session times.'

export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: INVALID_MESSAGE }, { status: 413 })
  }

  const token = await getWebinarSessionToken()
  if (!token) return NextResponse.json({ error: WEBINAR_SESSION_EXPIRED_MESSAGE }, { status: 401 })

  const input = await request.json().catch(() => null)
  const startMs = input?.scheduledStartAt
  if (typeof startMs !== 'number' || !Number.isSafeInteger(startMs) || !isOfferedSessionStart(startMs, Date.now())) {
    return NextResponse.json({ error: INVALID_MESSAGE }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { data: lead, error: lookupError } = await supabase
    .from('webinar_leads')
    .select('id, first_name, email, scheduled_start_at, reminder_schedule_state')
    .eq('session_token_hash', hashSessionToken(token))
    .maybeSingle()

  if (lookupError) {
    console.error('[webinar] reschedule lookup failed', lookupError.code)
    return NextResponse.json({ error: 'We could not update your session. Please try again.' }, { status: 503 })
  }
  if (!lead) return NextResponse.json({ error: WEBINAR_SESSION_EXPIRED_MESSAGE }, { status: 401 })

  const scheduledStartAt = new Date(startMs).toISOString()
  let previousState = readReminderState(lead.reminder_schedule_state, lead.scheduled_start_at ?? '')
  if (lead.scheduled_start_at === scheduledStartAt) {
    try {
      await cancelPendingReminders(supabase, lead.id, previousState)
      await scheduleRegistrationReminders(
        supabase,
        {
          id: lead.id,
          first_name: lead.first_name,
          email: lead.email,
          scheduled_start_at: scheduledStartAt,
          reminder_schedule_state: previousState,
        },
        token,
        previousState,
      )
    } catch {
      console.error('[webinar] reminder recovery failed unexpectedly')
    }
    return NextResponse.json({ ok: true, unchanged: true })
  }

  if (lead.scheduled_start_at) {
    previousState = await recoverPendingReminderIds(
      supabase,
      {
        id: lead.id,
        first_name: lead.first_name,
        email: lead.email,
        scheduled_start_at: lead.scheduled_start_at,
        reminder_schedule_state: lead.reminder_schedule_state,
      },
      token,
      previousState,
    )
  }

  const scheduledIds = Object.values(previousState.reminders)
    .flatMap((entry) => entry?.emailId ? [entry.emailId] : [])
  const nextState = emptyReminderState(scheduledStartAt)
  nextState.pendingCancellationIds = [...new Set([...previousState.pendingCancellationIds, ...scheduledIds])]

  let update = supabase
    .from('webinar_leads')
    .update({ scheduled_start_at: scheduledStartAt, reminder_schedule_state: nextState })
    .eq('id', lead.id)
  update = lead.scheduled_start_at
    ? update.eq('scheduled_start_at', lead.scheduled_start_at)
    : update.is('scheduled_start_at', null)

  const { data: updated, error: updateError } = await update.select('id').maybeSingle()
  if (updateError || !updated) {
    if (updateError) console.error('[webinar] reschedule update failed', updateError.code)
    return NextResponse.json({ error: 'Your session changed before this update. Refresh and try again.' }, { status: 409 })
  }

  try {
    await cancelPendingReminders(supabase, lead.id, nextState)
    await scheduleRegistrationReminders(
      supabase,
      {
        id: lead.id,
        first_name: lead.first_name,
        email: lead.email,
        scheduled_start_at: scheduledStartAt,
        reminder_schedule_state: nextState,
      },
      token,
      nextState,
    )
  } catch {
    console.error('[webinar] reschedule reminders failed unexpectedly')
  }

  return NextResponse.json({ ok: true })
}
