import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { Link } from '../lib/router'
import { analytics } from '../lib/analytics'
import { AnimatedMoney, EASE } from './motion'
import { money } from '../lib/format'

/** The one number a carrier buys this for: how much of the waiting time turned into money. */
export function RecoveryStrip() {
  const { t } = useI18n()
  const { state } = useStore()
  const now = useNow(60000)
  const a = analytics(state, now, '90')
  const T = a.total
  const rate = a.rate
  const cell = (label: string, value: React.ReactNode, sub: string, tone = 'text-ink') => (
    <div className="min-w-0"><p className="text-sm text-ink-3">{label}</p><p className={`font-cond text-2xl font-semibold ${tone}`}>{value}</p><p className="truncate text-xs text-ink-3">{sub}</p></div>
  )
  return (
    <section className="card mb-3 p-3" aria-label={t('rec.title')}>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1">
        <h2>{t('rec.title')} <span className="text-sm font-normal text-ink-3">· {t('an.rangeDays', { n: 90 })}</span></h2>
        <Link to="/analytics" className="flex items-center gap-0.5 text-sm font-medium text-accent hover:underline">{t('rec.more')}<ArrowRight size={14} /></Link>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 md:grid-cols-5">
        {cell(t('an.waiting'), `${(T.waitMin / 60).toFixed(0)} h`, t('an.overFreeShort', { h: (T.overMin / 60).toFixed(1) }))}
        {cell(t('an.potential'), <AnimatedMoney cents={T.potential} />, t('an.unclaimedShort', { amount: money(a.unclaimed) }), 'text-amber-ink')}
        {cell(t('an.claimed'), <AnimatedMoney cents={T.claimed} />, a.capture === null ? '—' : t('an.claimedSub', { pct: `${(a.capture * 100).toFixed(0)}%` }))}
        {cell(t('an.recovered'), <AnimatedMoney cents={T.recovered} />, t('an.recoveredSub', { open: money(T.open) }), 'text-green')}
        {cell(`${t('an.rate')} (${t('an.rateSub')})`, rate === null ? '—' : `${(rate * 100).toFixed(1)}%`, a.ofRecoverable === null ? t('an.rateSub') : t('an.ofRecoverable', { pct: `${(a.ofRecoverable * 100).toFixed(0)}%` }))}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-mist" role="img" aria-label={t('rec.bar', { pct: rate === null ? 0 : Math.round(rate * 100) })}>
        <motion.div className="h-full rounded-full bg-green" initial={{ width: 0 }} animate={{ width: `${(rate ?? 0) * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
      </div>
    </section>
  )
}
