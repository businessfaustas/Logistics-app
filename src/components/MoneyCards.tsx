import { CalendarCheck, Hourglass, TrendingDown } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { finance, RISK_DAYS } from '../lib/finance'
import { money } from '../lib/format'
import { Link } from '../lib/router'
import { StatCard } from './StatCard'
import { Rise, Stagger } from './motion'

/** The three money questions an owner asks first. Definitions live in lib/finance.ts. */
export function MoneyCards() {
  const { t } = useI18n()
  const { state } = useStore()
  const now = useNow(60000)
  const f = finance(state, now)
  const nearest = f.atRiskItems[0]?.daysLeft
  return (
    <section className="mb-3" aria-label={t('fin.recMonth')}>
      <Stagger className="grid gap-2 md:grid-cols-3">
        <Rise><StatCard icon={<CalendarCheck size={18} />} tone="green" label={t('fin.recMonth')} cents={f.recoveredThisMonth} sub={t('fin.recMonthSub', { n: f.recoveredThisMonthN, amount: money(f.recoveredLastMonth) })} to="/claims?status=paid" /></Rise>
        <Rise>
          <StatCard icon={<Hourglass size={18} />} tone={f.atRisk ? 'amber' : 'ink'} label={t('fin.risk')} cents={f.atRisk}
            sub={f.atRiskItems.length ? t('fin.riskSub', { n: f.atRiskItems.length, d: nearest! }) : t('fin.riskNone')} to="/claims" />
          {f.atRiskItems.length > 0 && <Link to="/claims?status=draft" className="btn btn-sm mt-0.5 w-full">{t('fin.riskAct')}</Link>}
        </Rise>
        <Rise><StatCard icon={<TrendingDown size={18} />} tone={f.lost ? 'red' : 'ink'} label={t('fin.lost')} cents={f.lost}
          sub={f.lost ? t('fin.lostSub', { missed: money(f.lostMissed), off: money(f.lostWrittenOff) }) : t('fin.lostNone')} to="/analytics" /></Rise>
      </Stagger>
      <p className="mt-1 text-xs text-ink-3">{t('fin.defs', { days: state.claimWindowDays, risk: RISK_DAYS })} <Link to="/settings" className="underline">{t('nav.settings')}</Link></p>
    </section>
  )
}
