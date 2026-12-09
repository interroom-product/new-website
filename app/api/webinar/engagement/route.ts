import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { engagementSchema } from '@/lib/webinar/schemas'
import { WEBINAR_SESSION_EXPIRED_MESSAGE, getWebinarLeadId } from '@/lib/webinar/session'

const engagementColumns = {
  started: 'webinar_started_at',
  completed: 'webinar_completed_at',
  cta_clicked: 'cta_clicked_at',
} as const

export async function POST(request: Request) {
  const leadId = await getWebinarLeadId()
  if (!leadId) {
    return NextResponse.json({ error: WEBINAR_SESSION_EXPIRED_MESSAGE }, { status: 401 })
  }

  const parsed = engagementSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid event.' }, { status: 400 })
  }

  const column = engagementColumns[parsed.data.event]
  // Only the first timestamp is kept, so repeated events do not change the original time.
  const { error } = await createServiceClient()
    .from('webinar_leads')
    .update({ [column]: new Date().toISOString() })
    .eq('id', leadId)
    .is(column, null)

  if (error) {
    console.error('[webinar] engagement update failed', error.code)
    return NextResponse.json({ error: 'Unable to save progress.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
