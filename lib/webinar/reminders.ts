import { createHash, randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { webinarConfig } from '@/config/webinar'

export type ReminderName = '15min' | 'starting-now'
export type ReminderStatus = 'pending' | 'scheduled' | 'skipped' | 'failed' | 'uncertain'

type ReminderEntry = {
  status: ReminderStatus
  emailId?: string
  idempotencyKey?: string
  requestedAt?: string
  errorCode?: string
}

export type ReminderScheduleState = {
  version: 1
  generationId: string
  scheduledStartAt: string
  reminders: Partial<Record<ReminderName, ReminderEntry>>
  pendingCancellationIds: string[]
}

type LeadForReminders = {
  id: string
  first_name: string
  email: string
  scheduled_start_at: string
  reminder_schedule_state: unknown
}

const RESEND_API = 'https://api.resend.com'
const RESEND_IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000
const REMINDER_TEMPLATES: Record<ReminderName, string> = {
  '15min': 'nextplay-reminder-15min',
  'starting-now': 'nextplay-starting-now',
}

export function emptyReminderState(scheduledStartAt: string): ReminderScheduleState {
  return {
    version: 1,
    generationId: randomUUID(),
    scheduledStartAt,
    reminders: {},
    pendingCancellationIds: [],
  }
}

export function readReminderState(value: unknown, scheduledStartAt: string): ReminderScheduleState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return emptyReminderState(scheduledStartAt)
  const raw = value as Partial<ReminderScheduleState>
  const reminders = raw.reminders && typeof raw.reminders === 'object' ? raw.reminders : {}
  const pendingCancellationIds = Array.isArray(raw.pendingCancellationIds)
    ? raw.pendingCancellationIds.filter((id): id is string => typeof id === 'string' && id.length <= 128)
    : []

  return {
    version: 1,
    generationId: typeof raw.generationId === 'string' && raw.generationId.length <= 64
      ? raw.generationId
      : randomUUID(),
    scheduledStartAt,
    reminders: {
      '15min': normalizeReminderEntry(reminders['15min']),
      'starting-now': normalizeReminderEntry(reminders['starting-now']),
    },
    pendingCancellationIds,
  }
}

function normalizeReminderEntry(value: unknown): ReminderEntry | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const entry = value as Partial<ReminderEntry>
  const statuses: ReminderStatus[] = ['pending', 'scheduled', 'skipped', 'failed', 'uncertain']
  if (!entry.status || !statuses.includes(entry.status)) return undefined
  return {
    status: entry.status,
    ...(typeof entry.emailId === 'string' ? { emailId: entry.emailId } : {}),
    ...(typeof entry.idempotencyKey === 'string' ? { idempotencyKey: entry.idempotencyKey } : {}),
    ...(typeof entry.requestedAt === 'string' ? { requestedAt: entry.requestedAt } : {}),
    ...(typeof entry.errorCode === 'string' ? { errorCode: entry.errorCode } : {}),
  }
}

export async function persistReminderState(
  supabase: SupabaseClient,
  leadId: string,
  state: ReminderScheduleState,
) {
  const { error } = await supabase
    .from('webinar_leads')
    .update({ reminder_schedule_state: state })
    .eq('id', leadId)
  if (error) {
    console.error('[webinar] reminder state update failed', error.code)
    return false
  }
  return true
}

export function getPersonalizedJoinUrl(lead: Pick<LeadForReminders, 'id' | 'scheduled_start_at'>, sessionToken: string) {
  const host = process.env.VERCEL_URL
  const origin = process.env.VERCEL_ENV === 'preview' && host
    ? `https://${host}`
    : 'https://www.interroom.me'
  const fragment = `${sessionToken}.${encodeURIComponent(lead.scheduled_start_at)}`
  return `${origin}/nextplay/access?lead=${encodeURIComponent(lead.id)}#${fragment}`
}

function stableIdempotencyKey(
  leadId: string,
  generationId: string,
  reminderName: ReminderName,
  scheduledStartAt: string,
) {
  const digest = createHash('sha256')
    .update(`${leadId}:${generationId}:${reminderName}:${scheduledStartAt}`)
    .digest('hex')
  return `nextplay-${digest}`
}

export async function isRegistrationEmailAllowed(email: string, supabase: SupabaseClient) {
  if (process.env.VERCEL_ENV !== 'preview') return process.env.NODE_ENV === 'production'
  const { data, error } = await supabase
    .from('webinar_admins')
    .select('email')
    .eq('email', email.toLowerCase())
    .maybeSingle()
  if (error) console.error('[webinar] preview recipient check failed', error.code)
  return !error && Boolean(data)
}

export async function recoverPendingReminderIds(
  supabase: SupabaseClient,
  lead: LeadForReminders,
  sessionToken: string,
  state: ReminderScheduleState,
) {
  const apiKey = process.env.NEXTPLAY_RESEND_API_KEY
  if (!apiKey) return state

  const scheduledStartMs = Date.parse(lead.scheduled_start_at)
  const nowMs = Date.now()
  for (const name of ['15min', 'starting-now'] as const) {
    const entry = state.reminders[name]
    if (entry?.status !== 'pending' || !entry.idempotencyKey || !entry.requestedAt) continue
    if (nowMs - Date.parse(entry.requestedAt) >= RESEND_IDEMPOTENCY_WINDOW_MS) {
      state.reminders[name] = { ...entry, status: 'uncertain', errorCode: 'idempotency_window_expired' }
      await persistReminderState(supabase, lead.id, state)
      continue
    }

    const sendAtMs = name === '15min' ? scheduledStartMs - 15 * 60_000 : scheduledStartMs
    if (sendAtMs <= nowMs) continue
    try {
      const response = await fetch(`${RESEND_API}/emails`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': entry.idempotencyKey,
        },
        body: JSON.stringify({
          from: 'Ash from InterRoom <webinar@notifications.interroom.me>',
          reply_to: 'ash@interroom.me',
          to: [lead.email],
          template: {
            id: REMINDER_TEMPLATES[name],
            variables: {
              REGISTRANT_NAME: lead.first_name,
              JOIN_URL: getPersonalizedJoinUrl(lead, sessionToken),
            },
          },
          scheduled_at: new Date(sendAtMs).toISOString(),
        }),
        signal: AbortSignal.timeout(10_000),
      })
      const result = await response.json().catch(() => null)
      if (response.ok && typeof result?.id === 'string') {
        state.reminders[name] = {
          status: 'scheduled',
          emailId: result.id,
          idempotencyKey: entry.idempotencyKey,
          requestedAt: entry.requestedAt,
        }
        await persistReminderState(supabase, lead.id, state)
      }
    } catch {
      console.error('[webinar] pending reminder reconciliation outcome uncertain')
    }
  }

  return state
}

export async function cancelPendingReminders(
  supabase: SupabaseClient,
  leadId: string,
  state: ReminderScheduleState,
) {
  const apiKey = process.env.NEXTPLAY_RESEND_API_KEY
  if (!apiKey || state.pendingCancellationIds.length === 0) return state

  const remaining: string[] = []
  for (const emailId of state.pendingCancellationIds) {
    try {
      const response = await fetch(`${RESEND_API}/emails/${encodeURIComponent(emailId)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(10_000),
      })
      if (!response.ok) remaining.push(emailId)
    } catch {
      remaining.push(emailId)
    }
  }

  state.pendingCancellationIds = remaining
  await persistReminderState(supabase, leadId, state)
  return state
}

export async function scheduleRegistrationReminders(
  supabase: SupabaseClient,
  lead: LeadForReminders,
  sessionToken: string,
  state: ReminderScheduleState,
) {
  const nowMs = Date.now()
  const scheduledStartMs = Date.parse(lead.scheduled_start_at)
  const reminderPlan: { name: ReminderName; sendAtMs: number }[] = [
    { name: '15min', sendAtMs: scheduledStartMs - 15 * 60_000 },
    { name: 'starting-now', sendAtMs: scheduledStartMs },
  ]

  const allowedRecipient = await isRegistrationEmailAllowed(lead.email, supabase)
  const apiKey = process.env.NEXTPLAY_RESEND_API_KEY
  for (const item of reminderPlan) {
    const previous = state.reminders[item.name]
    if (previous && ['scheduled', 'skipped', 'uncertain'].includes(previous.status)) continue

    if (item.sendAtMs <= nowMs) {
      state.reminders[item.name] = { status: 'skipped', errorCode: 'send_time_passed' }
      await persistReminderState(supabase, lead.id, state)
      continue
    }

    if (previous?.requestedAt && nowMs - Date.parse(previous.requestedAt) >= RESEND_IDEMPOTENCY_WINDOW_MS) {
      state.reminders[item.name] = { ...previous, status: 'uncertain', errorCode: 'idempotency_window_expired' }
      await persistReminderState(supabase, lead.id, state)
      continue
    }

    if (!allowedRecipient) {
      state.reminders[item.name] = { status: 'skipped', errorCode: 'preview_recipient_not_allowlisted' }
      await persistReminderState(supabase, lead.id, state)
      continue
    }
    if (!apiKey) {
      state.reminders[item.name] = { status: 'failed', errorCode: 'resend_not_configured' }
      await persistReminderState(supabase, lead.id, state)
      continue
    }

    const idempotencyKey = previous?.idempotencyKey ?? stableIdempotencyKey(
      lead.id,
      state.generationId,
      item.name,
      lead.scheduled_start_at,
    )
    const requestedAt = previous?.requestedAt ?? new Date().toISOString()
    state.reminders[item.name] = { status: 'pending', idempotencyKey, requestedAt }
    if (!(await persistReminderState(supabase, lead.id, state))) {
      state.reminders[item.name] = { status: 'failed', errorCode: 'state_persist_failed' }
      continue
    }

    const payload = {
      from: 'Ash from InterRoom <webinar@notifications.interroom.me>',
      reply_to: 'ash@interroom.me',
      to: [lead.email],
      template: {
        id: REMINDER_TEMPLATES[item.name],
        variables: {
          REGISTRANT_NAME: lead.first_name,
          JOIN_URL: getPersonalizedJoinUrl(lead, sessionToken),
        },
      },
      scheduled_at: new Date(item.sendAtMs).toISOString(),
    }

    try {
      const response = await fetch(`${RESEND_API}/emails`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
      })
      const result = await response.json().catch(() => null)
      const emailId = typeof result?.id === 'string' ? result.id : null
      if (response.ok && emailId) {
        state.reminders[item.name] = { status: 'scheduled', emailId, idempotencyKey, requestedAt }
      } else {
        const status = response.status
        state.reminders[item.name] = {
          status: status >= 500 ? 'pending' : 'failed',
          idempotencyKey,
          requestedAt,
          errorCode: status >= 500 ? 'resend_outcome_uncertain' : `resend_http_${status || 'unknown'}`,
        }
        console.error('[webinar] reminder scheduling failed', status || 'network_error')
      }
    } catch {
      state.reminders[item.name] = {
        status: 'pending',
        idempotencyKey,
        requestedAt,
        errorCode: 'resend_request_uncertain',
      }
      console.error('[webinar] reminder scheduling request outcome uncertain')
    }
    await persistReminderState(supabase, lead.id, state)
  }

  return state
}

export async function cancelCurrentScheduledReminders(
  supabase: SupabaseClient,
  leadId: string,
  existingState: ReminderScheduleState,
) {
  const ids = Object.values(existingState.reminders)
    .filter((entry): entry is ReminderEntry => Boolean(entry?.emailId))
    .map((entry) => entry.emailId as string)
  existingState.pendingCancellationIds = [...new Set([...existingState.pendingCancellationIds, ...ids])]
  await persistReminderState(supabase, leadId, existingState)
  return cancelPendingReminders(supabase, leadId, existingState)
}

export function getRescheduledReminderState(
  scheduledStartAt: string,
  previousState: ReminderScheduleState,
): ReminderScheduleState {
  return {
    ...emptyReminderState(scheduledStartAt),
    pendingCancellationIds: previousState.pendingCancellationIds,
  }
}
