import { useState } from 'react'
import { motion } from 'framer-motion'
import { Banknote, Clock, Download, HandCoins, Percent, Send } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { PageHeader, Section } from '../components/ui'
import { Rise, Stagger, AnimatedMoney, EASE } from '../components/motion'
import { Link } from '../lib/router'
import { analytics, avg, type Bucket, type Range } from '../lib/analytics'
import { download, toCsv } from '../lib/csv'
import { money, monthLabel } from '../lib/format'
import { clientOf, siteOf } from '../lib/selectors'
import { durHM } from '../lib/time'

const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(1)}%`)
const hrs = (min: number) => `${(min / 60).toFixed(1)} h`

export function Analytics() {
  const { t, tp } = useI18n()
  const { state } = useStore()
  const now = useNow(60000)
  const [range, setRange] = useState<Range>('all')
  const a = analytics(state, now, range)
  const T = a.total

  const kpi = (icon: React.ReactNode, label: string, value: React.ReactNode, sub: string, tone = 'text-ink') => (
    <Rise>
      <div className="card h-full p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-1"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-tint text-accent">{icon}</span></div>
        <p className="text-sm text-ink-3">{label}</p>
        <p className={`font-cond text-3xl font-semibold ${tone}`}>{value}</p>
        <p className="mt-0.5 text-xs text-ink-3">{sub}</p>
      </div>
    </Rise>
  )

  const maxMonth = Math.max(1, ...a.byMonth.map(([, b]) => b.potential))
  const exportCsv = () => download('logisto-analytics.csv', toCsv([
    ['client', 'stops', 'waiting_h', 'over_free_h', 'potential_eur', 'claimed_eur', 'recovered_eur', 'recovery_rate', 'avg_days_to_pay'],
    ...a.byClient.map(([id, b]) => [clientOf(state, id).name, b.n, (b.waitMin / 60).toFixed(1), (b.overMin / 60).toFixed(1), (b.potential / 100).toFixed(2), (b.claimed / 100).toFixed(2), (b.recovered / 100).toFixed(2), b.claimed ? (b.recovered / b.claimed).toFixed(3) : '', avg(b.days) ?? '']),
  ]))

  return (
    <div>
      <PageHeader title={t('nav.analytics')} sub={t('an.sub')}
        actions={<>
          <div role="group" aria-label={t('an.range')} className="inline-flex rounded-full border border-rule-strong bg-paper p-px">
            {(['30', '90', 'all'] as const).map((r) => (
              <button key={r} aria-pressed={range === r} onClick={() => setRange(r)} className={`min-h-[32px] rounded-full px-1.5 text-xs font-medium ${range === r ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-mist'}`}>{r === 'all' ? t('an.rangeAll') : t('an.rangeDays', { n: r })}</button>
            ))}
          </div>
          <button className="btn btn-sm" onClick={exportCsv}><Download size={14} />{t('export.csv')}</button>
        </>} />

      <Stagger className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-5" key={range}>
        {kpi(<Clock size={18} />, t('an.waiting'), hrs(T.waitMin), t('an.waitingSub', { over: hrs(T.overMin), n: T.n, stops: tp('stop', T.n) }))}
        {kpi(<Banknote size={18} />, t('an.potential'), <AnimatedMoney cents={T.potential} />, t('an.potentialSub', { amount: money(a.unclaimed) }), 'text-amber-ink')}
        {kpi(<Send size={18} />, t('an.claimed'), <AnimatedMoney cents={T.claimed} />, a.capture === null ? t('an.none') : t('an.claimedSub', { pct: pct(a.capture) }))}
        {kpi(<HandCoins size={18} />, t('an.recovered'), <AnimatedMoney cents={T.recovered} />, t('an.recoveredSub', { open: money(T.open) }), 'text-green')}
        {kpi(<Percent size={18} />, t('an.rate'), pct(a.rate), t('an.rateSub'))}
      </Stagger>

      <div className="grid gap-3 lg:grid-cols-2">
        <Section title={t('an.funnel')} sub={t('an.funnelSub')}>
          {T.potential === 0 ? <p className="text-sm text-ink-3">{t('an.none')}</p> : (
            <div className="space-y-1.5">
              {([
                [t('an.potential'), T.potential, 'bg-amber', ''],
                [t('an.claimed'), T.claimed, 'bg-accent', ''],
                [t('an.recovered'), T.recovered, 'bg-green', ''],
              ] as const).map(([label, v, c]) => (
                <div key={label}>
                  <div className="mb-0.5 flex justify-between text-sm"><span>{label}</span><b>{money(v)}</b></div>
                  <div className="h-2 overflow-hidden rounded-full bg-mist"><motion.div className={`h-full rounded-full ${c}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (v / T.potential) * 100)}%` }} transition={{ duration: 0.4, ease: EASE }} /></div>
                </div>
              ))}
              <p className="text-xs text-ink-3">{t('an.leak', { unclaimed: money(a.unclaimed), open: money(T.open), off: money(T.writtenOff) })}</p>
            </div>
          )}
          {a.unpricedMin > 0 && <p className="mt-1.5 rounded-lg border border-dashed border-rule-strong p-1 text-sm">{t('an.unpriced', { h: hrs(a.unpricedMin) })} <Link to="/stops?state=no_rate" className="underline">{t('ov.setRate')}</Link></p>}
          {a.reviewMin > 0 && <p className="mt-1 rounded-lg border border-dashed border-amber bg-amber-tint p-1 text-sm">{t('an.review', { h: hrs(a.reviewMin) })} <Link to="/stops?state=review" className="underline">{t('ov.decide')}</Link></p>}
        </Section>

        <Section title={t('an.monthly')} sub={t('an.monthlySub')}>
          {a.byMonth.length === 0 ? <p className="text-sm text-ink-3">{t('an.none')}</p> : (
            <>
              <svg viewBox={`0 0 ${a.byMonth.length * 96 + 16} 190`} className="w-full" role="img" aria-label={t('an.chartAlt')}>
                {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1="0" x2={a.byMonth.length * 96 + 16} y1={150 - g * 130} y2={150 - g * 130} stroke="#D3D9E1" strokeWidth="1" />)}
                {a.byMonth.map(([k, b], i) => {
                  const h = (v: number) => Math.max(v > 0 ? 2 : 0, (v / maxMonth) * 130)
                  const x = 12 + i * 96
                  return (
                    <g key={k}>
                      {([[b.potential, '#C77700'], [b.claimed, '#4F46E5'], [b.recovered, '#1F7A4D']] as const).map(([v, c], j) => (
                        <motion.rect key={j} x={x + j * 26} width="22" rx="3" fill={c} initial={{ y: 150, height: 0 }} animate={{ y: 150 - h(v), height: h(v) }} transition={{ duration: 0.35, ease: EASE, delay: j * 0.04 }} />
                      ))}
                      <text x={x + 36} y="170" textAnchor="middle" fontSize="11" fill="#3B475E" className="capitalize">{monthLabel(k).split(' ')[0].slice(0, 3)}</text>
                    </g>
                  )
                })}
              </svg>
              <ul className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-ink-2">
                <li className="flex items-center gap-0.5"><i className="h-1 w-1 rounded-sm bg-amber" />{t('an.potential')}</li>
                <li className="flex items-center gap-0.5"><i className="h-1 w-1 rounded-sm bg-accent" />{t('an.claimed')}</li>
                <li className="flex items-center gap-0.5"><i className="h-1 w-1 rounded-sm bg-green" />{t('an.recovered')}</li>
              </ul>
            </>
          )}
        </Section>
      </div>

      <Section title={t('an.byMonth')}>
        <Table head={[t('ov.month'), t('an.waiting'), t('an.overFree'), t('an.potential'), t('an.claimed'), t('an.recovered'), t('an.rate')]}
          rows={a.byMonth.map(([k, b]) => [<span className="capitalize" key="m">{monthLabel(k)}</span>, hrs(b.waitMin), hrs(b.overMin), money(b.potential), money(b.claimed), <b key="r" className="text-green">{money(b.recovered)}</b>, <Rate key="p" b={b} />])}
          foot={['', hrs(T.waitMin), hrs(T.overMin), money(T.potential), money(T.claimed), money(T.recovered), pct(a.rate)]} />
      </Section>

      <Section title={t('an.byClient')} sub={t('an.byClientSub')}>
        <Table head={[t('field.client'), t('an.waiting'), t('an.overFree'), t('an.potential'), t('an.claimed'), t('an.recovered'), t('an.rate'), t('clients.avgDays')]}
          rows={a.byClient.map(([id, b]) => [<b key="n">{clientOf(state, id).name}</b>, hrs(b.waitMin), hrs(b.overMin), clientOf(state, id).rules.ratePerHour === null && !b.potential ? <span key="x" className="text-ink-3">{t('calc.noRate')}</span> : money(b.potential), money(b.claimed), <b key="r" className="text-green">{money(b.recovered)}</b>, <Rate key="p" b={b} />, avg(b.days) === null ? '—' : `${avg(b.days)} ${tp('day', avg(b.days) as number)}`])} />
      </Section>

      <Section title={t('an.bySite')} sub={t('an.bySiteSub')}>
        <Table head={[t('field.site'), t('sites.stops'), t('sites.avgWait'), t('an.overFree'), t('an.potential')]}
          rows={a.bySite.slice(0, 6).map(([id, b]) => [<span key="s"><b>{siteOf(state, id).name}</b><br /><span className="text-xs text-ink-3">{clientOf(state, siteOf(state, id).clientId).name}</span></span>, b.n, durHM(Math.round(b.waitMin / Math.max(1, b.n))) + ' h', hrs(b.overMin), money(b.potential)])} />
        <p className="mt-1 text-xs"><Link to="/sites" className="underline">{t('an.allSites')}</Link></p>
      </Section>
      <p className="mb-2 max-w-[820px] text-xs text-ink-3">{t('an.def')}</p>
    </div>
  )
}

function Rate({ b }: { b: Bucket }) {
  const r = b.claimed > 0 ? b.recovered / b.claimed : null
  return (
    <div className="flex items-center justify-end gap-1">
      <div className="h-1 w-8 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-green" style={{ width: `${(r ?? 0) * 100}%` }} /></div>
      <span className="w-6 text-right text-xs">{pct(r)}</span>
    </div>
  )
}

function Table({ head, rows, foot }: { head: string[]; rows: React.ReactNode[][]; foot?: React.ReactNode[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="ledger min-w-[640px]">
        <thead><tr>{head.map((h, i) => <th key={h} className={i > 0 ? 'num' : ''}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j > 0 ? 'num' : ''}>{c}</td>)}</tr>)}</tbody>
        {foot && <tfoot><tr className="font-semibold">{foot.map((c, j) => <td key={j} className={`border-t-2 border-ink px-1 py-1 ${j > 0 ? 'num' : ''}`}>{j === 0 ? <TotalLabel /> : c}</td>)}</tr></tfoot>}
      </table>
    </div>
  )
}

function TotalLabel() { const { t } = useI18n(); return <>{t('common.total')}</> }
