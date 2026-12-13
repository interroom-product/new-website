import { webinarConfig } from '@/config/webinar'
import {
  createPlaybackTimeline,
  formatPlaybackTime,
  getPlaybackCoverageOffset,
  hasPlaybackCoverage,
  isPlaybackSecondCovered,
} from '@/lib/webinar/playback-coverage'
import { createServiceClient } from '@/lib/supabase/service'

export type WebinarLead = {
  id: string
  firstName: string
  lastName: string
  email: string
  createdAt: string
  source: string
  campaign: string
  marketingConsent: boolean
  startedWebinar: boolean
  completedWebinar: boolean
  clickedCta: boolean
  watchTimeSeconds: number
  lastWatchedSecond: number
  deviceType: string
  pollAnswers: string
}

export type WebinarPollResponse = {
  leadId: string
  leadName: string
  email: string
  pollId: string
  answer: string
  createdAt: string
}

export type WebinarAdminSummary = {
  registrations: number
  viewers: number
  completions: number
  pollRespondents: number
  ctaClicks: number
  totalWatchTimeSeconds: number
  averageWatchTimeSeconds: number
}

export type WebinarRetentionPoint = {
  playbackTimeSeconds: number
  playbackTime: string
  viewerCount: number
  retentionRate: number | null
  previousViewerCount: number
  previousRetentionRate: number | null
}

export type WebinarDevicePoint = {
  deviceType: string
  viewerCount: number
  percentage: number
}

type LeadRow = {
  id: string
  first_name: string
  last_name: string
  email: string
  created_at: string
  utm_source: string | null
  utm_campaign: string | null
  marketing_consent: boolean
  webinar_started_at: string | null
  webinar_completed_at: string | null
  cta_clicked_at: string | null
  watch_time_seconds: number | null
  last_watched_second: number | null
  device_type: string | null
  playback_coverage: string | null
}

type PollRow = {
  lead_id: string
  poll_id: string
  selected_answer: string
  created_at: string
}

export async function isWebinarAdmin(email: string) {
  const { data, error } = await createServiceClient()
    .from('webinar_admins')
    .select('email')
    .eq('email', email.toLowerCase())
    .maybeSingle()

  if (error) {
    console.error('[webinar] admin lookup failed', error.code)
    return false
  }
  return Boolean(data)
}

export async function getWebinarAdminData() {
  const supabase = createServiceClient()

  const [leadsResult, pollsResult] = await Promise.all([
    supabase
      .from('webinar_leads')
      .select(
        'id, first_name, last_name, email, created_at, utm_source, utm_campaign, marketing_consent, webinar_started_at, webinar_completed_at, cta_clicked_at, watch_time_seconds, last_watched_second, device_type, playback_coverage',
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('webinar_poll_responses')
      .select('lead_id, poll_id, selected_answer, created_at')
      .order('created_at', { ascending: true }),
  ])

  if (leadsResult.error || pollsResult.error) {
    console.error('[webinar] admin data load failed', leadsResult.error?.code, pollsResult.error?.code)
    throw new Error('Unable to load webinar data.')
  }

  const leadRows = (leadsResult.data ?? []) as LeadRow[]
  const pollRows = (pollsResult.data ?? []) as PollRow[]
  const answersByLeadId = new Map<string, string[]>()
  for (const row of pollRows) {
    answersByLeadId.set(row.lead_id, [...(answersByLeadId.get(row.lead_id) ?? []), row.selected_answer])
  }

  const leads: WebinarLead[] = leadRows.map((row) => ({
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    createdAt: row.created_at,
    source: row.utm_source ?? '',
    campaign: row.utm_campaign ?? '',
    marketingConsent: row.marketing_consent,
    startedWebinar: row.webinar_started_at !== null,
    completedWebinar: row.webinar_completed_at !== null,
    clickedCta: row.cta_clicked_at !== null,
    watchTimeSeconds: row.watch_time_seconds ?? 0,
    lastWatchedSecond: row.last_watched_second ?? 0,
    deviceType: row.device_type ?? 'Not recorded',
    pollAnswers: (answersByLeadId.get(row.id) ?? []).join('; '),
  }))

  const leadById = new Map(leads.map((lead) => [lead.id, lead]))
  const pollResponses: WebinarPollResponse[] = pollRows.flatMap((row) => {
    const lead = leadById.get(row.lead_id)
    if (!lead) return []
    return [
      {
        leadId: row.lead_id,
        leadName: `${lead.firstName} ${lead.lastName}`,
        email: lead.email,
        pollId: row.poll_id,
        answer: row.selected_answer,
        createdAt: row.created_at,
      },
    ]
  })

  const viewerRows = leadRows.filter((row) => row.webinar_started_at !== null)
  const totalWatchTimeSeconds = viewerRows.reduce((sum, row) => sum + (row.watch_time_seconds ?? 0), 0)
  const durationSeconds = webinarConfig.durationSeconds
  const coverageOffset = getPlaybackCoverageOffset(webinarConfig.video.analyticsSlot, durationSeconds)
  const previousDurationSeconds = 60 * 60
  const previousCoverageOffset = getPlaybackCoverageOffset(0, previousDurationSeconds)
  const retentionViewerRows = leadRows.filter((row) =>
    hasPlaybackCoverage(row.playback_coverage, coverageOffset, durationSeconds),
  )
  const previousRetentionViewerRows = leadRows.filter((row) =>
    hasPlaybackCoverage(row.playback_coverage, previousCoverageOffset, previousDurationSeconds),
  )
  const timeline = [...new Set([
    ...createPlaybackTimeline(durationSeconds),
    ...createPlaybackTimeline(previousDurationSeconds),
  ])].sort((first, second) => first - second)
  const retention: WebinarRetentionPoint[] = timeline.map((playbackTimeSeconds) => {
    const coverageSecond = playbackTimeSeconds === durationSeconds
      ? Math.max(0, durationSeconds - 1)
      : playbackTimeSeconds
    const previousCoverageSecond = playbackTimeSeconds === previousDurationSeconds
      ? Math.max(0, previousDurationSeconds - 1)
      : playbackTimeSeconds
    const viewerCount = playbackTimeSeconds > durationSeconds ? 0 : retentionViewerRows.filter((row) =>
      isPlaybackSecondCovered(row.playback_coverage, coverageOffset, coverageSecond),
    ).length
    const previousViewerCount = playbackTimeSeconds > previousDurationSeconds ? 0 : previousRetentionViewerRows.filter((row) =>
      isPlaybackSecondCovered(row.playback_coverage, previousCoverageOffset, previousCoverageSecond),
    ).length

    return {
      playbackTimeSeconds,
      playbackTime: formatPlaybackTime(playbackTimeSeconds),
      viewerCount,
      retentionRate: playbackTimeSeconds > durationSeconds
        ? null
        : retentionViewerRows.length === 0 ? 0 : Math.round((viewerCount / retentionViewerRows.length) * 100),
      previousViewerCount,
      previousRetentionRate: playbackTimeSeconds > previousDurationSeconds
        ? null
        : previousRetentionViewerRows.length === 0
          ? 0
          : Math.round((previousViewerCount / previousRetentionViewerRows.length) * 100),
    }
  })

  const normalizeDeviceType = (value: string | null) => {
    const normalized = value?.trim().toLowerCase()
    return normalized === 'mobile' || normalized === 'tablet' || normalized === 'desktop'
      ? normalized
      : 'Not recorded'
  }
  const deviceCounts = new Map<string, number>()
  for (const row of viewerRows) {
    const deviceType = normalizeDeviceType(row.device_type)
    deviceCounts.set(deviceType, (deviceCounts.get(deviceType) ?? 0) + 1)
  }
  const devices: WebinarDevicePoint[] = ['mobile', 'tablet', 'desktop', 'Not recorded'].map((deviceType) => {
    const viewerCount = deviceCounts.get(deviceType) ?? 0
    return {
      deviceType: deviceType === 'Not recorded' ? 'Not Recorded' : `${deviceType[0].toUpperCase()}${deviceType.slice(1)}`,
      viewerCount,
      percentage: viewerRows.length === 0 ? 0 : Math.round((viewerCount / viewerRows.length) * 100),
    }
  })

  const summary: WebinarAdminSummary = {
    registrations: leads.length,
    viewers: viewerRows.length,
    completions: leads.filter((lead) => lead.completedWebinar).length,
    pollRespondents: new Set(pollResponses.map((response) => response.leadId)).size,
    ctaClicks: leads.filter((lead) => lead.clickedCta).length,
    totalWatchTimeSeconds,
    averageWatchTimeSeconds: viewerRows.length === 0 ? 0 : Math.round(totalWatchTimeSeconds / viewerRows.length),
  }

  return { leads, pollResponses, polls: webinarConfig.polls, summary, retention, devices }
}
