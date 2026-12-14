'use client'

import {
  CartesianGrid,
  Bar,
  BarChart,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

type RetentionPoint = {
  intervalStartSeconds: number
  intervalEndSeconds: number
  intervalLabel: string
  viewerCount: number
  eligibleViewerCount: number
  retentionRate: number | null
}

type DevicePoint = {
  deviceType: string
  viewerCount: number
  percentage: number
}

type AudienceAnalyticsProps = {
  retention: RetentionPoint[]
  devices: DevicePoint[]
}

const retentionConfig = {
  retentionRate: { label: 'Unique viewers', color: 'var(--chart-1)' },
} satisfies ChartConfig

const deviceConfig = {
  viewerCount: { label: 'Viewers', color: 'var(--chart-1)' },
} satisfies ChartConfig

export function AudienceAnalytics({ retention, devices }: AudienceAnalyticsProps) {
  const activeDevices = devices.filter((device) => device.viewerCount > 0)
  const chartDevices = activeDevices.length > 0 ? activeDevices : devices
  const maxDeviceCount = Math.max(1, ...devices.map((device) => device.viewerCount))
  const uniqueViewerCount = Math.max(0, ...retention.map((point) => point.eligibleViewerCount))

  return (
    <section aria-labelledby="audience-analytics-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="audience-analytics-heading" className="text-xl font-semibold text-slate-900">
          Audience analytics
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Current-recording metrics use visible, verified playback coverage; skipped portions and late arrivals are handled separately.
        </p>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <article className="flex min-w-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="font-semibold text-slate-900">Audience Playback Coverage</h3>
            <p className="text-sm text-slate-600">
              Denominator: {uniqueViewerCount.toLocaleString('en-US')} unique registrants with verified playback of the current recording. Each bar is the share of them with at least one verified playback second in that five-minute interval (final interval ends at the recording length). Buffering, inactivity, hidden tabs, sync seeks, and duplicate simultaneous playback are excluded.
            </p>
          </div>
          <ChartContainer config={retentionConfig} className="h-72 w-full">
            <BarChart data={retention} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="intervalLabel"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10 }}
                interval={0}
                angle={-35}
                textAnchor="end"
                height={64}
              />
              <YAxis
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => `${value}%`}
                width={44}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, _name, item) =>
                      `${Number(item.payload.viewerCount).toLocaleString('en-US')} of ${Number(item.payload.eligibleViewerCount).toLocaleString('en-US')} unique viewers · ${value == null ? '—' : `${Number(value).toLocaleString('en-US')}%`}`
                    }
                  />
                }
              />
              <Bar dataKey="retentionRate" fill="var(--color-retentionRate)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
          {retention.every((point) => point.eligibleViewerCount === 0) && (
            <p className="text-sm text-slate-500">Viewer retention will appear after playback begins.</p>
          )}
        </article>

        <article className="flex min-w-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="font-semibold text-slate-900">Viewer device types</h3>
            <p className="text-sm text-slate-600">Device category detected when playback progress is recorded</p>
          </div>
          <ChartContainer config={deviceConfig} className="h-64 w-full">
            <BarChart data={chartDevices} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis type="number" domain={[0, maxDeviceCount]} allowDecimals={false} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="deviceType"
                tickLine={false}
                axisLine={false}
                width={88}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, _name, item) =>
                      `${Number(value).toLocaleString('en-US')} viewers (${Number(item.payload.percentage).toLocaleString('en-US')}%)`
                    }
                    hideLabel
                  />
                }
              />
              <Bar dataKey="viewerCount" fill="var(--color-viewerCount)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ChartContainer>
          {devices.every((device) => device.viewerCount === 0) && (
            <p className="text-sm text-slate-500">Device types will appear after playback begins.</p>
          )}
        </article>
      </div>
    </section>
  )
}
