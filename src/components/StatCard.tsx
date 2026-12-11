export function StatCard({ icon, label, value, sub, tone = 'ink', to }: { icon: React.ReactNode; label: string; value: string; sub?: string; tone?: 'ink' | 'red' | 'amber' | 'green'; to?: string }) {
  const c = tone === 'red' ? 'text-red' : tone === 'amber' ? 'text-amber-ink' : tone === 'green' ? 'text-green' : 'text-ink'
  const body = (
    <>
      <div className="mb-1 flex items-center gap-1 text-sm text-ink-3"><span className="flex h-4 w-4 items-center justify-center rounded-lg bg-mist text-ink-2">{icon}</span>{label}</div>
      <p className={`font-cond text-3xl font-semibold ${c}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}
    </>
  )
  return to ? <a href={`#${to}`} className="card block p-2 hover:bg-mist/60">{body}</a> : <div className="card p-2">{body}</div>
}
