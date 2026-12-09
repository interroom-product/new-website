type MetricCardProps = {
  label: string
  value: number
}

export function MetricCard({ label, value }: MetricCardProps) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{value.toLocaleString('en-US')}</p>
    </div>
  )
}
