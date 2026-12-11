import { motion } from 'framer-motion'
import { AnimatedMoney } from './motion'

type Tone = 'ink' | 'red' | 'amber' | 'green'
const BADGE: Record<Tone, string> = { ink: 'bg-mist text-ink-2', red: 'bg-red-tint text-red', amber: 'bg-amber-tint text-amber-ink', green: 'bg-green-tint text-green' }

export function StatCard({ icon, label, cents, value, sub, tone = 'ink', to }: { icon: React.ReactNode; label: string; cents?: number; value?: string; sub?: string; tone?: Tone; to?: string }) {
  const c = tone === 'red' ? 'text-red' : tone === 'amber' ? 'text-amber-ink' : tone === 'green' ? 'text-green' : 'text-ink'
  const body = (
    <>
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-tint text-accent">{icon}</span>
        {sub && <span className={`rounded-full px-1 py-px text-xs font-medium ${BADGE[tone]}`}>{sub}</span>}
      </div>
      <p className="text-sm text-ink-3">{label}</p>
      <p className={`font-cond text-3xl font-semibold ${c}`}>{cents !== undefined ? <AnimatedMoney cents={cents} /> : value}</p>
    </>
  )
  const cls = 'card block p-2.5'
  return to
    ? <motion.a href={`#${to}`} className={cls} whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }}>{body}</motion.a>
    : <div className={cls}>{body}</div>
}
