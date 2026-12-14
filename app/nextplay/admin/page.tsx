import type { Metadata } from 'next'
import Image from 'next/image'
import { webinarConfig } from '@/config/webinar'
import { AdminSignInForm } from '@/components/admin/webinar/admin-sign-in-form'
import { AudienceAnalytics } from '@/components/admin/webinar/audience-analytics'
import { LeadsTable } from '@/components/admin/webinar/leads-table'
import { MetricCard } from '@/components/admin/webinar/metric-card'
import { PollResults } from '@/components/admin/webinar/poll-results'
import { SignOutButton } from '@/components/admin/webinar/sign-out-button'
import { getWebinarAdminData, isWebinarAdmin } from '@/lib/webinar/admin-data'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: { absolute: 'Webinar Admin | InterRoom' },
  robots: { index: false, follow: false },
}

const pct = (value: number | null) => (value === null ? 'N/A' : `${value}%`)

export default async function NextPlayAdminPage() {
  const supabaseConfig = {
    supabaseUrl: process.env.NEXTPLAY_SUPABASE_URL!,
    supabaseAnonKey: process.env.NEXTPLAY_SUPABASE_ANON_KEY!,
  }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.email) {
    return (
      <AdminShell>
        <AdminSignInForm {...supabaseConfig} />
      </AdminShell>
    )
  }

  if (!(await isWebinarAdmin(user.email))) {
    return (
      <AdminShell>
        <section className="mx-auto flex max-w-md flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Access not granted</h1>
          <p className="text-slate-600">This account does not have access to the webinar dashboard.</p>
          <div className="mx-auto">
            <SignOutButton {...supabaseConfig} />
          </div>
        </section>
      </AdminShell>
    )
  }

  const { leads, pollResponses, polls, summary, retention, devices } = await getWebinarAdminData()

  return (
    <AdminShell>
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Webinar dashboard</h1>
            <p className="mt-1 text-slate-600">{webinarConfig.title}</p>
          </div>
          <SignOutButton {...supabaseConfig} />
        </div>

        <section aria-labelledby="metrics-heading" className="flex flex-col gap-4">
          <h2 id="metrics-heading" className="sr-only">
            Summary
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            <MetricCard label="Total registrations" value={summary.registrations} />
            <MetricCard label="Unique viewers" value={summary.viewers} />
            <MetricCard label="Attendance rate" value={pct(summary.attendanceRate)} note="Viewers / registrations" />
            <MetricCard label="Average watch time" value={formatWatchDuration(summary.averageWatchTimeSeconds)} note="Verified seconds / viewers" />
            <MetricCard label="Average % watched" value={pct(summary.averagePercentWatched)} note="Verified seconds / (viewers x recording length)" />
            <MetricCard label="Verified completions" value={summary.completions} note="At least 90% unique verified coverage" />
            <MetricCard label="Completion rate" value={pct(summary.completionRate)} note="Completions / viewers" />
            <MetricCard label="CTA reached (inferred)" value={summary.ctaReached} note="Inferred from verified playback past CTA time; not a recorded impression" />
            <MetricCard label="CTA reach rate (inferred)" value={pct(summary.ctaReachRate)} note="Unique viewers who reached CTA / unique attendees" />
            <MetricCard label="CTA clicked" value={summary.ctaClicks} note="Unique clickers among viewers who reached the CTA" />
            <MetricCard label="CTA click-through rate" value={pct(summary.ctaConversionRate)} note="Unique CTA clickers / unique viewers who reached CTA. Not booked calls" />
            <MetricCard label="Total poll respondents" value={summary.pollRespondents} />
            <MetricCard label="Verified playback coverage" value={formatWatchDuration(summary.totalWatchTimeSeconds)} />
          </div>
        </section>

        <AudienceAnalytics retention={retention} devices={devices} />
        <LeadsTable leads={leads} />
        <PollResults polls={polls} responses={pollResponses} />
      </div>
    </AdminShell>
  )
}

function formatWatchDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 md:px-8">
          <Image src="/interroom-logo.png" alt="InterRoom" width={140} height={36} className="h-7 w-auto" />
          <span className="text-sm font-medium text-slate-500">Private admin</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-5 py-10 md:px-8">{children}</main>
    </div>
  )
}
