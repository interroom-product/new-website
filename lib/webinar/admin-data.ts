import { webinarConfig } from '@/config/webinar'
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
        'id, first_name, last_name, email, created_at, utm_source, utm_campaign, marketing_consent, webinar_started_at, webinar_completed_at, cta_clicked_at',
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

  const pollRows = (pollsResult.data ?? []) as PollRow[]
  const answersByLeadId = new Map<string, string[]>()
  for (const row of pollRows) {
    answersByLeadId.set(row.lead_id, [...(answersByLeadId.get(row.lead_id) ?? []), row.selected_answer])
  }

  const leads: WebinarLead[] = ((leadsResult.data ?? []) as LeadRow[]).map((row) => ({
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

  const summary: WebinarAdminSummary = {
    registrations: leads.length,
    viewers: leads.filter((lead) => lead.startedWebinar).length,
    completions: leads.filter((lead) => lead.completedWebinar).length,
    pollRespondents: new Set(pollResponses.map((response) => response.leadId)).size,
    ctaClicks: leads.filter((lead) => lead.clickedCta).length,
  }

  return { leads, pollResponses, polls: webinarConfig.polls, summary }
}
