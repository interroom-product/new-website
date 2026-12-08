'use client'

import { useMemo, useState } from 'react'
import type { WebinarLead } from '@/lib/webinar/admin-data'

type LeadsTableProps = {
  leads: WebinarLead[]
}

const csvHeaders = [
  'First name',
  'Last name',
  'Email',
  'Registered',
  'Source',
  'Campaign',
  'Started webinar',
  'Completed webinar',
  'Clicked CTA',
  'Marketing consent',
]

export function LeadsTable({ leads }: LeadsTableProps) {
  const [query, setQuery] = useState('')

  const visibleLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return leads
    return leads.filter((lead) =>
      [lead.firstName, lead.lastName, lead.email, lead.source, lead.campaign].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      ),
    )
  }, [leads, query])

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
      yesNo(lead.clickedCta),
      yesNo(lead.marketingConsent),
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
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">First name</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last name</th>
              <th scope="col" className="px-4 py-3 font-semibold">Email</th>
              <th scope="col" className="px-4 py-3 font-semibold">Registered</th>
              <th scope="col" className="px-4 py-3 font-semibold">Source</th>
              <th scope="col" className="px-4 py-3 font-semibold">Campaign</th>
              <th scope="col" className="px-4 py-3 font-semibold">Started</th>
              <th scope="col" className="px-4 py-3 font-semibold">Completed</th>
              <th scope="col" className="px-4 py-3 font-semibold">Clicked CTA</th>
              <th scope="col" className="px-4 py-3 font-semibold">Consent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleLeads.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                  No registrations match your search.
                </td>
              </tr>
            ) : (
              visibleLeads.map((lead) => (
                <tr key={lead.id} className="text-slate-800">
                  <td className="px-4 py-3">{lead.firstName}</td>
                  <td className="px-4 py-3">{lead.lastName}</td>
                  <td className="px-4 py-3">{lead.email}</td>
                  <td className="px-4 py-3 tabular-nums">{lead.createdAt.slice(0, 10)}</td>
                  <td className="px-4 py-3">{lead.source || '—'}</td>
                  <td className="px-4 py-3">{lead.campaign || '—'}</td>
                  <td className="px-4 py-3">{yesNo(lead.startedWebinar)}</td>
                  <td className="px-4 py-3">{yesNo(lead.completedWebinar)}</td>
                  <td className="px-4 py-3">{yesNo(lead.clickedCta)}</td>
                  <td className="px-4 py-3">{yesNo(lead.marketingConsent)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function yesNo(value: boolean) {
  return value ? 'Yes' : 'No'
}

function escapeCsvValue(value: string) {
  // Prefixing formula characters stops spreadsheet apps from running user-entered text as formulas.
  const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safeValue.replace(/"/g, '""')}"`
}
