type MetricCardProps = {
  label: string
  value: number | string
  note?: string
}

export function MetricCard({ label, value, note }: MetricCardProps) {
  const displayValue = typeof value === 'number' ? value.toLocaleString('en-US') : value

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{displayValue}</p>
      {note ? <p className="text-xs text-slate-500">{note}</p> : null}
    </div>
  )
}
