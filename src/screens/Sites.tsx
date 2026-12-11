import { useState } from 'react'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { PageHeader } from '../components/ui'
import { rows } from '../lib/selectors'
import { durHM } from '../lib/time'
import { money } from '../lib/format'

type By = 'wait' | 'lost' | 'value'

export function Sites() {
  const { t } = useI18n()
  const { state } = useStore()
  const now = useNow(60000)
  const [by, setBy] = useState<By>('wait')
  const all = rows(state, now).filter((r) => r.stop.left)
  const data = state.sites.map((s) => {
    const r = all.filter((x) => x.stop.siteId === s.id)
    const n = r.length
    const wait = r.reduce((a, x) => a + x.calc.waitMin, 0)
    const over = r.filter((x) => x.calc.billableRawMin > 0).length
    const value = r.reduce((a, x) => a + x.calc.cents, 0)
    const paid = r.reduce((a, x) => a + (x.claim?.status === 'paid' ? x.claim.paidCents ?? 0 : 0), 0)
    const unpricedMin = r.filter((x) => x.calc.state === 'no_rate').reduce((a, x) => a + x.calc.billableRawMin, 0)
    const reviewMin = r.filter((x) => x.calc.state === 'review').reduce((a, x) => a + x.calc.billableRawMin, 0)
    return { s, client: state.clients.find((c) => c.id === s.clientId)!, n, avg: n ? Math.round(wait / n) : 0, over, value, paid, lost: value - paid, unpricedMin, reviewMin }
  }).filter((d) => d.n > 0)
  data.sort((a, b) => (by === 'wait' ? b.avg - a.avg : by === 'lost' ? b.lost - a.lost : b.value - a.value))
  const tot = data.reduce((a, d) => ({ n: a.n + d.n, value: a.value + d.value, paid: a.paid + d.paid, lost: a.lost + d.lost }), { n: 0, value: 0, paid: 0, lost: 0 })

  return (
    <div>
      <PageHeader title={t('nav.sites')} sub={t('sites.sub')}
        actions={<div role="group" aria-label={t('sites.rankBy')} className="inline-flex border border-ink">
          {(['wait', 'lost', 'value'] as const).map((k) => <button key={k} aria-pressed={by === k} onClick={() => setBy(k)} className={`min-h-[32px] px-1.5 font-cond text-xs font-semibold uppercase ${by === k ? 'bg-ink text-paper' : 'hover:bg-mist'}`}>{t(`sites.by.${k}`)}</button>)}
        </div>} />
      <div className="overflow-x-auto border-t border-ink">
        <table className="ledger min-w-[960px]">
          <thead><tr><th className="w-4">#</th><th>{t('field.site')}</th><th className="num">{t('sites.stops')}</th><th className="num">{t('sites.avgWait')}</th><th className="num">{t('sites.overShare')}</th><th className="num">{t('sites.value')}</th><th className="num">{t('sites.recovered')}</th><th className="num">{t('sites.lost')}</th><th className="num">{t('sites.unpriced')}</th></tr></thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={d.s.id}>
                <td className="font-cond text-ink-3">{i + 1}</td>
                <td><b>{d.s.name}</b><br /><span className="text-xs text-ink-3">{d.client.name} · {d.s.city}</span></td>
                <td className="num">{d.n}</td>
                <td className="num font-semibold">{durHM(d.avg)}</td>
                <td className="num">{d.over}/{d.n} · {Math.round((d.over / d.n) * 100)}%</td>
                <td className="num">{d.client.rules.ratePerHour === null ? '—' : money(d.value)}</td>
                <td className="num text-green">{money(d.paid)}</td>
                <td className="num font-semibold">{d.client.rules.ratePerHour === null ? '—' : money(d.lost)}</td>
                <td className="num">{d.unpricedMin ? `${durHM(d.unpricedMin)} h` : d.reviewMin ? <span className="text-xs text-ink-3">{durHM(d.reviewMin)} h {t('sites.inReview')}</span> : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="font-semibold"><td className="border-t-2 border-ink" colSpan={2}><span className="px-1">{t('common.total')}</span></td><td className="num border-t-2 border-ink px-1 py-1">{tot.n}</td><td colSpan={2} className="border-t-2 border-ink" /><td className="num border-t-2 border-ink px-1 py-1">{money(tot.value)}</td><td className="num border-t-2 border-ink px-1 py-1 text-green">{money(tot.paid)}</td><td className="num border-t-2 border-ink px-1 py-1">{money(tot.lost)}</td><td className="border-t-2 border-ink" /></tr></tfoot>
        </table>
      </div>
      <ul className="mt-1.5 space-y-0.5 text-xs text-ink-3">
        <li>{t('sites.def1')}</li><li>{t('sites.def2')}</li><li>{t('sites.def3')}</li>
      </ul>
    </div>
  )
}
