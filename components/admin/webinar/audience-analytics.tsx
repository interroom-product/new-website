'use client'

import {
  CartesianGrid,
  Line,
  LineChart,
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
  playbackTimeSeconds: number
  playbackTime: string
  viewerCount: number
  retentionRate: number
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
  retentionRate: { label: 'Viewers retained', color: 'var(--chart-1)' },
} satisfies ChartConfig

const deviceConfig = {
  viewerCount: { label: 'Viewers', color: 'var(--chart-1)' },
} satisfies ChartConfig

export function AudienceAnalytics({ retention, devices }: AudienceAnalyticsProps) {
  return (
    <section aria-labelledby="audience-analytics-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="audience-analytics-heading" className="text-xl font-semibold text-slate-900">
          Audience analytics
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Retention uses verified playback seconds for this recording. Older viewers without coverage are excluded.
        </p>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <article className="flex min-w-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="font-semibold text-slate-900">Audience retention</h3>
            <p className="text-sm text-slate-600">Viewers with verified activity at each playback timestamp</p>
          </div>
          <ChartContainer config={retentionConfig} className="h-64 w-full">
            <LineChart data={retention} margin={{ top: 8, right: 12, left: 16, bottom: 16 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="playbackTimeSeconds"
                domain={[0, retention.at(-1)?.playbackTimeSeconds ?? 0]}
                ticks={retention.map((point) => point.playbackTimeSeconds)}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10 }}
                tickFormatter={(value: number) => retention.find((point) => point.playbackTimeSeconds === value)?.playbackTime ?? ''}
                label={{ value: 'Webinar Playback Time', position: 'insideBottom', offset: -12 }}
                height={56}
              />
              <YAxis
                dataKey="retentionRate"
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => `${value}%`}
                width={48}
                label={{ value: 'Viewers Retained (%)', angle: -90, position: 'insideLeft' }}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(_value, _name, item) =>
                      `${Number(item.payload.viewerCount).toLocaleString('en-US')} viewers (${Number(item.payload.retentionRate).toLocaleString('en-US')}%)`
                    }
                    labelFormatter={(value) => retention.find((point) => point.playbackTimeSeconds === Number(value))?.playbackTime ?? ''}
                  />
                }
              />
              <Line
                type="monotone"
                dataKey="retentionRate"
                stroke="var(--color-retentionRate)"
                strokeWidth={3}
                dot={{ r: 3, fill: 'var(--color-retentionRate)' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ChartContainer>
          {retention.every((point) => point.viewerCount === 0) && (
            <p className="text-sm text-slate-500">Viewer retention will appear after playback begins.</p>
          )}
        </article>

        <article className="flex min-w-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h3 className="font-semibold text-slate-900">Viewer device types</h3>
            <p className="text-sm text-slate-600">Device category detected when playback progress is recorded</p>
          </div>
          <ChartContainer config={deviceConfig} className="h-64 w-full">
            <BarChart data={devices} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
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
