import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { engagementSchema } from '@/lib/webinar/schemas'
import { getWebinarRelease } from '@/config/webinar'
import {
  getPlaybackCoverageOffset,
  isPlaybackCoverageComplete,
} from '@/lib/webinar/playback-coverage'
import {
  WEBINAR_SESSION_EXPIRED_MESSAGE,
  getWebinarLeadId,
  getWebinarRecordingVersionForToken,
  getWebinarSessionToken,
} from '@/lib/webinar/session'

const MAX_REQUEST_BYTES = 2_000
const engagementColumns = {
  started: 'webinar_started_at',
  completed: 'webinar_completed_at',
  cta_clicked: 'cta_clicked_at',
} as const

export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: 'Invalid event.' }, { status: 413 })
  }

  const leadId = await getWebinarLeadId()
  if (!leadId) {
    return NextResponse.json({ error: WEBINAR_SESSION_EXPIRED_MESSAGE }, { status: 401 })
  }

  const parsed = engagementSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid event.' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const deviceType = classifyDevice(request.headers.get('user-agent') ?? '')

  if (parsed.data.event === 'watch_progress') {
    const { watchTimeSeconds, lastWatchedSecond, playbackInterval } = parsed.data
    const sessionToken = await getWebinarSessionToken()
    const release = getWebinarRelease(getWebinarRecordingVersionForToken(sessionToken))
    const durationSeconds = release.durationSeconds
    if (watchTimeSeconds > durationSeconds || lastWatchedSecond > durationSeconds) {
      return NextResponse.json({ error: 'Invalid event.' }, { status: 400 })
    }

    if (playbackInterval) {
      if (playbackInterval.endSecond > durationSeconds) {
        return NextResponse.json({ error: 'Invalid event.' }, { status: 400 })
      }
      const offset = getPlaybackCoverageOffset(release.video.analyticsSlot, durationSeconds)
      const { error: coverageError } = await supabase.rpc('merge_webinar_playback_coverage', {
        p_lead_id: leadId,
        p_start_second: offset + playbackInterval.startSecond,
        p_end_second: offset + playbackInterval.endSecond,
        p_duration_seconds: offset + durationSeconds,
      })

      if (coverageError) {
        console.error('[webinar] playback coverage merge failed', coverageError.code)
        return NextResponse.json({ error: 'Unable to save progress.' }, { status: 500 })
      }
    }

    const { error } = await supabase
      .from('webinar_leads')
      .update({ device_type: deviceType })
      .eq('id', leadId)

    if (error) {
      console.error('[webinar] watch progress update failed', error.code)
      return NextResponse.json({ error: 'Unable to save progress.' }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  const column = engagementColumns[parsed.data.event]
  if (parsed.data.event === 'completed') {
    const sessionToken = await getWebinarSessionToken()
    const release = getWebinarRelease(getWebinarRecordingVersionForToken(sessionToken))
    const offset = getPlaybackCoverageOffset(release.video.analyticsSlot, release.durationSeconds)
    const { data: lead, error: coverageError } = await supabase
      .from('webinar_leads')
      .select('playback_coverage')
      .eq('id', leadId)
      .maybeSingle()

    if (coverageError || !lead) {
      console.error('[webinar] completion coverage lookup failed', coverageError?.code)
      return NextResponse.json({ error: 'Unable to verify completion.' }, { status: 500 })
    }
    if (!isPlaybackCoverageComplete(lead.playback_coverage, offset, release.durationSeconds)) {
      return NextResponse.json({ error: 'Playback coverage is below the completion threshold.' }, { status: 409 })
    }
  }

  const update = parsed.data.event === 'started'
    ? { [column]: new Date().toISOString(), device_type: deviceType }
    : { [column]: new Date().toISOString() }
  const { error } = await supabase
    .from('webinar_leads')
    .update(update)
    .eq('id', leadId)
    .is(column, null)

  if (error) {
    console.error('[webinar] engagement update failed', error.code)
    return NextResponse.json({ error: 'Unable to save progress.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

function classifyDevice(userAgent: string) {
  if (!userAgent.trim()) return null
  if (/ipad|tablet|playbook|silk/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) {
    return 'tablet'
  }
  if (/mobile|iphone|ipod|android|windows phone/i.test(userAgent)) return 'mobile'
  return 'desktop'
}
