import { NextResponse } from 'next/server'
import { findWebinarPoll } from '@/config/webinar'
import { createServiceClient } from '@/lib/supabase/service'
import { pollSubmissionSchema } from '@/lib/webinar/schemas'
import { WEBINAR_SESSION_EXPIRED_MESSAGE, getWebinarLeadId } from '@/lib/webinar/session'

const UNIQUE_VIOLATION = '23505'

export async function POST(request: Request) {
  const leadId = await getWebinarLeadId()
  if (!leadId) {
    return NextResponse.json({ error: WEBINAR_SESSION_EXPIRED_MESSAGE }, { status: 401 })
  }

  const parsed = pollSubmissionSchema.safeParse(await request.json().catch(() => null))
  const poll = parsed.success ? findWebinarPoll(parsed.data.pollId) : undefined
  if (!parsed.success || !poll || !poll.options.includes(parsed.data.answer)) {
    return NextResponse.json({ error: 'Please choose one of the listed answers.' }, { status: 400 })
  }

  const { error } = await createServiceClient()
    .from('webinar_poll_responses')
    .insert({ lead_id: leadId, poll_id: poll.id, selected_answer: parsed.data.answer })

  // A repeat submission for the same poll is already saved, so it counts as success.
  if (error && error.code !== UNIQUE_VIOLATION) {
    console.error('[webinar] poll insert failed', error.code)
    return NextResponse.json({ error: 'We could not save your answer. Please try again.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
