'use client'

import { useMemo, useState } from 'react'
import type { WebinarLead } from '@/lib/webinar/admin-data'

type LeadsTableProps = {
  leads: WebinarLead[]
}

type LeadFilter = {
  value: string
  label: string
  matches: (lead: WebinarLead) => boolean
}

const leadFilters: LeadFilter[] = [
  { value: 'all', label: 'All registrations', matches: () => true },
  { value: 'started', label: 'Started webinar', matches: (lead) => lead.startedWebinar },
  { value: 'completed', label: 'Completed webinar', matches: (lead) => lead.completedWebinar },
  { value: 'reached', label: 'Reached CTA (inferred)', matches: (lead) => lead.ctaReached },
  { value: 'clicked', label: 'Clicked CTA', matches: (lead) => lead.clickedCta },
  { value: 'consent', label: 'Marketing consent', matches: (lead) => lead.marketingConsent },
]

const csvHeaders = [
  'First name',
  'Last name',
  'Email',
  'Registered',
  'Source',
  'Campaign',
  'Started webinar',
  'Completed webinar',
  'Percent watched',
  'Watch time (seconds)',
  'Last watched second',
  'Device type',
  'Reached CTA (inferred from playback)',
  'Clicked CTA',
  'Marketing consent',
  'Poll answers',
]

export function LeadsTable({ leads }: LeadsTableProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<LeadFilter>(leadFilters[0])

  const visibleLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return leads.filter((lead) => {
      if (!filter.matches(lead)) return false
      if (!normalizedQuery) return true
      return [lead.firstName, lead.lastName, lead.email, lead.source, lead.campaign].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      )
    })
  }, [leads, query, filter])

  function exportCsv() {
    const rows = visibleLeads.map((lead) => [
      lead.firstName,
      lead.lastName,
      lead.email,
      lead.createdAt.slice(0, 10),
      lead.source,
      lead.campaign,
      yesNo(lead.startedWebinar),
      yesNo(lead.completedWebinar),
      String(lead.percentWatched),
      String(lead.watchTimeSeconds),
      String(lead.lastWatchedSecond),
      lead.deviceType,
      yesNo(lead.ctaReached),
      yesNo(lead.clickedCta),
      yesNo(lead.marketingConsent),
      lead.pollAnswers,
    ])
    const csv = [csvHeaders, ...rows].map((row) => row.map(escapeCsvValue).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `webinar-leads-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section aria-labelledby="leads-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <h2 id="leads-heading" className="text-xl font-semibold text-slate-900">
          Registrations
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="lead-search">
            Search registrations
          </label>
          <input
            id="lead-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, source"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 md:w-72 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
          />
          <label className="sr-only" htmlFor="lead-filter">
            Filter registrations
          </label>
          <select
            id="lead-filter"
            value={filter.value}
            onChange={(event) => {
              const next = leadFilters.find((option) => option.value === event.target.value)
              if (next) setFilter(next)
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
          >
            {leadFilters.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCsv}
            disabled={visibleLeads.length === 0}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-violet-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-600 focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:outline-none disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      <p className="text-sm text-slate-600">
        Showing {visibleLeads.length.toLocaleString('en-US')} of {leads.length.toLocaleString('en-US')} registrations
      </p>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[1100px] text-left text-xs leading-tight">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Name</th>
              <th scope="col" className="px-3 py-2 font-semibold">Email</th>
              <th scope="col" className="px-3 py-2 font-semibold">Registered</th>
              <th scope="col" className="px-3 py-2 font-semibold">% watched</th>
              <th scope="col" className="px-3 py-2 font-semibold">CTA reached</th>
              <th scope="col" className="px-3 py-2 font-semibold">CTA clicked</th>
              <th scope="col" className="px-3 py-2 font-semibold">Started</th>
              <th scope="col" className="px-3 py-2 font-semibold">Completed</th>
              <th scope="col" className="px-3 py-2 font-semibold">Watch time</th>
              <th scope="col" className="px-3 py-2 font-semibold">Device</th>
              <th scope="col" className="px-3 py-2 font-semibold">Source / campaign</th>
              <th scope="col" className="px-3 py-2 font-semibold">Consent</th>
              <th scope="col" className="px-3 py-2 font-semibold">Poll answers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleLeads.length === 0 ? (
              <tr>
                <td colSpan={13} className="px-3 py-6 text-center text-slate-500">
                  No registrations match your search or filter.
                </td>
              </tr>
            ) : (
              visibleLeads.map((lead) => (
                <tr key={lead.id} className="text-slate-800">
                  <td className="px-3 py-1.5 font-medium">{lead.firstName} {lead.lastName}</td>
                  <td className="px-3 py-1.5">{lead.email}</td>
                  <td className="px-3 py-1.5 tabular-nums">{lead.createdAt.slice(0, 10)}</td>
                  <td className="px-3 py-1.5 font-medium tabular-nums">{lead.percentWatched}%</td>
                  <td className="px-3 py-1.5">{yesNo(lead.ctaReached)}</td>
                  <td className="px-3 py-1.5">{yesNo(lead.clickedCta)}</td>
                  <td className="px-3 py-1.5">{yesNo(lead.startedWebinar)}</td>
                  <td className="px-3 py-1.5">{yesNo(lead.completedWebinar)}</td>
                  <td className="px-3 py-1.5 tabular-nums">{formatWatchDuration(lead.watchTimeSeconds)}</td>
                  <td className="px-3 py-1.5">{lead.deviceType}</td>
                  <td className="px-3 py-1.5">{[lead.source, lead.campaign].filter(Boolean).join(' / ') || '—'}</td>
                  <td className="px-3 py-1.5">{yesNo(lead.marketingConsent)}</td>
                  <td className="px-3 py-1.5">{lead.pollAnswers || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function formatWatchDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`
}

function yesNo(value: boolean) {
  return value ? 'Yes' : 'No'
}

function escapeCsvValue(value: string) {
  // Prefixing formula characters stops spreadsheet apps from running user-entered text as formulas.
  const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safeValue.replace(/"/g, '""')}"`
}
