import { webinarConfig } from '@/config/webinar'
import {
  createPlaybackTimeline,
  formatPlaybackTime,
  getPlaybackCoverageOffset,
  getPlaybackCoverageSeconds,
  getFirstCoveredPlaybackSecond,
  getFurthestCoveredSecond,
  hasPlaybackCoverage,
  isPlaybackCoverageComplete,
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
  eligibleViewerCount: number
  retentionRate: number | null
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
  cta_clicked_at: string | null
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
        'id, first_name, last_name, email, created_at, utm_source, utm_campaign, marketing_consent, cta_clicked_at, device_type, playback_coverage',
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

  const durationSeconds = webinarConfig.durationSeconds
  const coverageOffset = getPlaybackCoverageOffset(webinarConfig.video.analyticsSlot, durationSeconds)
  const leads: WebinarLead[] = leadRows.map((row) => {
    const coverageSeconds = getPlaybackCoverageSeconds(row.playback_coverage, coverageOffset, durationSeconds)
    const hasCurrentPlayback = coverageSeconds > 0
    return {
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      createdAt: row.created_at,
      source: row.utm_source ?? '',
      campaign: row.utm_campaign ?? '',
      marketingConsent: row.marketing_consent,
      startedWebinar: hasCurrentPlayback,
      completedWebinar: isPlaybackCoverageComplete(row.playback_coverage, coverageOffset, durationSeconds),
      clickedCta: row.cta_clicked_at !== null,
      watchTimeSeconds: coverageSeconds,
      lastWatchedSecond: getFurthestCoveredSecond(row.playback_coverage, coverageOffset, durationSeconds),
      deviceType: row.device_type ?? 'Not recorded',
      pollAnswers: (answersByLeadId.get(row.id) ?? []).join('; '),
    }
  })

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

  const viewerRows = leadRows.filter((row) => hasPlaybackCoverage(row.playback_coverage, coverageOffset, durationSeconds))
  const totalWatchTimeSeconds = viewerRows.reduce(
    (sum, row) => sum + getPlaybackCoverageSeconds(row.playback_coverage, coverageOffset, durationSeconds),
    0,
  )
  const retention: WebinarRetentionPoint[] = createPlaybackTimeline(durationSeconds).map((playbackTimeSeconds) => {
    const coverageSecond = playbackTimeSeconds === durationSeconds
      ? Math.max(0, durationSeconds - 1)
      : playbackTimeSeconds
    const eligibleViewers = viewerRows.filter((row) => {
      const firstWatchedSecond = getFirstCoveredPlaybackSecond(row.playback_coverage, coverageOffset, durationSeconds)
      return firstWatchedSecond !== null && firstWatchedSecond <= coverageSecond
    })
    const viewerCount = eligibleViewers.filter((row) =>
      isPlaybackSecondCovered(row.playback_coverage, coverageOffset, coverageSecond),
    ).length

    return {
      playbackTimeSeconds,
      playbackTime: formatPlaybackTime(playbackTimeSeconds),
      viewerCount,
      eligibleViewerCount: eligibleViewers.length,
      retentionRate: eligibleViewers.length === 0 ? null : Math.round((viewerCount / eligibleViewers.length) * 100),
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
