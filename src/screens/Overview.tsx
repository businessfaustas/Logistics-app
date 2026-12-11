import { Link } from '../lib/router'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { PageHeader, Section } from '../components/ui'
import { StatCard } from '../components/StatCard'
import { AlertTriangle, Clock, Truck, Wallet } from 'lucide-react'
import { claimCents, isOpen, overdueDays, readyToClaim, rows, unsynced } from '../lib/selectors'
import { monthKey } from '../lib/time'
import { money, monthLabel } from '../lib/format'

export function Overview() {
  const { t, tp } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(30000)
  const all = rows(state, now)
  const ready = readyToClaim(all)
  const readySum = ready.reduce((a, x) => a + x.calc.cents, 0)
  const drafts = state.claims.filter((c) => c.status === 'draft')
  const draftSum = drafts.reduce((a, c) => a + claimCents(state, c, now), 0)
  const waiting = readySum + draftSum
  const waitingStops = ready.length + drafts.length
  const overdue = state.claims.map((c) => ({ c, d: overdueDays(c, now), cents: claimCents(state, c, now) })).filter((x) => x.d > 0)
  const maxOver = overdue.reduce((a, x) => Math.max(a, x.d), 0)
  const disputed = state.claims.filter((c) => c.status === 'disputed')
  const review = all.filter((x) => x.calc.state === 'review')
  const noRate = all.filter((x) => x.calc.state === 'no_rate' && x.stop.arrived)
  const running = all.filter((x) => x.calc.running && x.calc.state === 'billable')
  const pending = unsynced(state)
  const noRateMin = noRate.reduce((a, x) => a + x.calc.billableRawMin, 0)

  type Item = { key: string; text: string; detail?: string; amount?: string; to: string; action: string; run?: () => void }
  const items: Item[] = []
  if (overdue.length) items.push({ key: 'od', text: t('ov.overdue', { n: overdue.length, claims: tp('claim', overdue.length), d: maxOver, days: tp('day', maxOver) }), amount: money(overdue.reduce((a, x) => a + x.cents, 0)), to: '/claims?overdue=1', action: t('ov.openRemind') })
  if (ready.length) items.push({ key: 'ready', text: t('ov.ready', { n: ready.length, stops: tp('stop', ready.length) }), amount: money(readySum), to: '/claims', action: t('claims.createDrafts'), run: () => { dispatch({ t: 'claim_create', stopIds: ready.map((x) => x.stop.id) }); toast(t('toast.draftsCreated', { n: ready.length })) } })
  if (drafts.length) items.push({ key: 'dr', text: t('ov.drafts', { n: drafts.length, claims: tp('claim', drafts.length) }), amount: money(draftSum), to: '/claims?status=draft', action: t('ov.reviewSend') })
  if (disputed.length) items.push({ key: 'di', text: t('ov.disputed', { n: disputed.length, claims: tp('claim', disputed.length) }), amount: money(disputed.reduce((a, c) => a + claimCents(state, c, now), 0)), to: '/claims?status=disputed', action: t('ov.reply') })
  if (review.length) items.push({ key: 'rv', text: t('ov.review', { n: review.length, stops: tp('stop', review.length) }), detail: t('ov.reviewHint'), to: '/stops?state=review', action: t('ov.decide') })
  if (noRate.length) items.push({ key: 'nr', text: t('ov.noRate', { n: noRate.length, stops: tp('stop', noRate.length), h: (noRateMin / 60).toFixed(1) }), detail: t('ov.noRateHint'), to: '/stops?state=no_rate', action: t('ov.setRate') })
  if (running.length) items.push({ key: 'run', text: t('ov.running', { n: running.length }), amount: money(running.reduce((a, x) => a + x.calc.cents, 0)), to: '/board', action: t('nav.board') })
  if (pending.length) items.push({ key: 'sy', text: t('ov.unsynced', { n: pending.length }), detail: t('ov.unsyncedHint'), to: '/driver', action: t('nav.driverApp') })

  // Cohorts by month the claim was sent: claimed = recovered + open + written off.
  const months = new Map<string, { n: number; claimed: number; paid: number; open: number; off: number }>()
  for (const c of state.claims) {
    if (!c.sentAt) continue
    const k = monthKey(c.sentAt)
    const m = months.get(k) ?? { n: 0, claimed: 0, paid: 0, open: 0, off: 0 }
    const v = c.amountCents ?? 0
    m.n++; m.claimed += v
    if (c.status === 'paid') m.paid += c.paidCents ?? v
    else if (c.status === 'written_off') m.off += v
    else if (isOpen(c)) m.open += v
    months.set(k, m)
  }
  const keys = [...months.keys()].sort()
  const sum = (f: (m: { n: number; claimed: number; paid: number; open: number; off: number }) => number) => keys.reduce((a, k) => a + f(months.get(k)!), 0)

  return (
    <div>
      <PageHeader title={t('nav.overview')} />
      <p className="mb-3 max-w-[820px] font-cond text-2xl font-semibold leading-snug">
        {waitingStops === 0 ? t('ov.nothing') : t('ov.sentence', { amount: money(waiting), n: waitingStops, stops: tp('stop', waitingStops), a: ready.length, b: drafts.length })}
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatCard icon={<Wallet size={18} />} label={t('ov.stat.waiting')} value={money(waiting)} sub={t('ov.stat.stops', { n: waitingStops })} to="/claims" />
        <StatCard icon={<Clock size={18} />} label={t('ov.stat.overdue')} value={money(overdue.reduce((a, x) => a + x.cents, 0))} sub={t('ov.stat.claims', { n: overdue.length })} tone={overdue.length ? 'red' : 'ink'} to="/claims?overdue=1" />
        <StatCard icon={<Truck size={18} />} label={t('ov.stat.running')} value={money(running.reduce((a, x) => a + x.calc.cents, 0))} sub={t('ov.stat.trucks', { n: running.length })} tone={running.length ? 'amber' : 'ink'} to="/board" />
        <StatCard icon={<AlertTriangle size={18} />} label={t('ov.stat.disputed')} value={money(disputed.reduce((a, c) => a + claimCents(state, c, now), 0))} sub={t('ov.stat.claims', { n: disputed.length })} tone={disputed.length ? 'red' : 'ink'} to="/claims?status=disputed" />
      </div>

      <Section title={t('ov.today')}>
        {items.length === 0 ? <p className="border border-dashed border-rule-strong p-2 text-sm text-ink-3">{t('ov.allClear')}</p> : (
          <ul>
            {items.map((it, i) => (
              <li key={it.key} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-rule py-1">
                <span className="w-3 font-cond text-xs font-semibold text-ink-3">{i + 1}</span>
                <div className="min-w-[200px] flex-1">
                  <p className={`text-sm font-medium ${it.key === 'od' || it.key === 'di' ? 'text-red' : ''}`}>{it.text}</p>
                  {it.detail && <p className="text-xs text-ink-3">{it.detail}</p>}
                </div>
                {it.amount && <span className={`w-[112px] text-right font-cond text-md font-semibold ${it.key === 'run' || it.key === 'ready' || it.key === 'dr' ? '' : ''}`}>{it.amount}</span>}
                {it.run ? <button className="btn btn-sm" onClick={it.run}>{it.action}</button> : <Link to={it.to} className="btn btn-sm">{it.action}</Link>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t('ov.months')} sub={t('ov.monthsSub')}>
        {keys.length === 0 ? <p className="text-sm text-ink-3">{t('ov.noClaims')}</p> : (
          <div className="overflow-x-auto">
            <table className="ledger min-w-[720px]">
              <thead><tr><th>{t('ov.month')}</th><th className="num">{t('ov.sent')}</th><th className="num">{t('ov.claimed')}</th><th className="num">{t('ov.recovered')}</th><th className="w-[160px]">{t('ov.recoveredShare')}</th><th className="num">{t('ov.stillOpen')}</th><th className="num">{t('ov.writtenOff')}</th></tr></thead>
              <tbody>
                {keys.map((k) => { const m = months.get(k)!; const share = m.claimed ? m.paid / m.claimed : 0; return (
                  <tr key={k}>
                    <td className="font-medium capitalize">{monthLabel(k)}</td><td className="num">{m.n}</td><td className="num">{money(m.claimed)}</td>
                    <td className="num font-semibold text-green">{money(m.paid)}</td>
                    <td><div className="flex items-center gap-1"><div className="h-1 flex-1 border border-ink-3"><div className="h-full bg-green" style={{ width: `${share * 100}%` }} /></div><span className="w-5 text-right text-xs">{Math.round(share * 100)}%</span></div></td>
                    <td className="num">{money(m.open)}</td><td className="num text-ink-3">{money(m.off)}</td>
                  </tr>) })}
              </tbody>
              <tfoot><tr className="font-semibold"><td className="border-t-2 border-ink px-1 py-1">{t('common.total')}</td><td className="num border-t-2 border-ink px-1 py-1">{sum((m) => m.n)}</td><td className="num border-t-2 border-ink px-1 py-1">{money(sum((m) => m.claimed))}</td><td className="num border-t-2 border-ink px-1 py-1 text-green">{money(sum((m) => m.paid))}</td><td className="border-t-2 border-ink" /><td className="num border-t-2 border-ink px-1 py-1">{money(sum((m) => m.open))}</td><td className="num border-t-2 border-ink px-1 py-1">{money(sum((m) => m.off))}</td></tr></tfoot>
            </table>
          </div>
        )}
        <p className="mt-1 text-xs text-ink-3">{t('ov.monthsNote')}</p>
      </Section>
    </div>
  )
}
