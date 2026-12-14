import { useState } from 'react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { Dialog, PageHeader } from '../components/ui'
import { hasOverride } from '../lib/selectors'
import type { Rules, Site } from '../lib/types'
import { rows } from '../lib/selectors'
import { durHM } from '../lib/time'
import { euro, money } from '../lib/format'

type By = 'wait' | 'lost' | 'value'
const rate = (s: Site, c: { rules: Rules }) => (s.rules && 'ratePerHour' in s.rules ? s.rules.ratePerHour ?? null : c.rules.ratePerHour)

export function Sites() {
  const { t } = useI18n()
  const { state } = useStore()
  const now = useNow(60000)
  const [by, setBy] = useState<By>('wait')
  const [editing, setEditing] = useState<Site | null>(null)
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
      <div className="card overflow-x-auto p-1">
        <table className="ledger min-w-[960px]">
          <thead><tr><th className="w-4">#</th><th>{t('field.site')}</th><th className="num">{t('sites.stops')}</th><th className="num">{t('sites.avgWait')}</th><th className="num">{t('sites.overShare')}</th><th className="num">{t('sites.value')}</th><th className="num">{t('sites.recovered')}</th><th className="num">{t('sites.lost')}</th><th className="num">{t('sites.unpriced')}</th><th>{t('terms.col')}</th></tr></thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={d.s.id}>
                <td className="font-cond text-ink-3">{i + 1}</td>
                <td><b>{d.s.name}</b><br /><span className="text-xs text-ink-3">{d.client.name} · {d.s.city}</span></td>
                <td className="num">{d.n}</td>
                <td className="num font-semibold">{durHM(d.avg)}</td>
                <td className="num">{d.over}/{d.n} · {Math.round((d.over / d.n) * 100)}%</td>
                <td className="num">{rate(d.s, d.client) === null ? '—' : money(d.value)}</td>
                <td className="num text-green">{money(d.paid)}</td>
                <td className="num font-semibold">{rate(d.s, d.client) === null ? '—' : money(d.lost)}</td>
                <td className="num">{d.unpricedMin ? `${durHM(d.unpricedMin)} h` : d.reviewMin ? <span className="text-xs text-ink-3">{durHM(d.reviewMin)} h {t('sites.inReview')}</span> : '—'}</td>
                <td className="whitespace-nowrap text-xs">{hasOverride(d.s) ? <span className="chip border-accent bg-accent-tint text-accent">{t('terms.own')}</span> : <span className="text-ink-3">{t('terms.client')}</span>}<br /><button className="mt-0.5 underline" onClick={() => setEditing(d.s)}>{t('terms.edit')}</button></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="font-semibold"><td className="border-t-2 border-ink" colSpan={2}><span className="px-1">{t('common.total')}</span></td><td className="num border-t-2 border-ink px-1 py-1">{tot.n}</td><td colSpan={2} className="border-t-2 border-ink" /><td className="num border-t-2 border-ink px-1 py-1">{money(tot.value)}</td><td className="num border-t-2 border-ink px-1 py-1 text-green">{money(tot.paid)}</td><td className="num border-t-2 border-ink px-1 py-1">{money(tot.lost)}</td><td className="border-t-2 border-ink" /><td className="border-t-2 border-ink" /></tr></tfoot>
        </table>
      </div>
      {editing && <SiteTermsDialog site={editing} onClose={() => setEditing(null)} />}
      <ul className="mt-1.5 space-y-0.5 text-xs text-ink-3">
        <li>{t('sites.def1')}</li><li>{t('sites.def2')}</li><li>{t('sites.def3')}</li><li>{t('terms.note')}</li>
      </ul>
    </div>
  )
}

const FIELDS: { k: keyof Rules; unit: string; step?: string }[] = [
  { k: 'freeMin', unit: 'min' }, { k: 'ratePerHour', unit: '€/h', step: '0.5' }, { k: 'stepMin', unit: 'min' },
  { k: 'dailyCap', unit: '€' }, { k: 'graceMin', unit: 'min' }, { k: 'paymentDays', unit: 'd' },
]

function SiteTermsDialog({ site, onClose }: { site: Site; onClose: () => void }) {
  const { t } = useI18n()
  const { state, dispatch, toast } = useStore()
  const client = state.clients.find((c) => c.id === site.clientId)!
  const base = client.rules
  const [on, setOn] = useState<Partial<Record<keyof Rules, boolean>>>(() => Object.fromEntries(Object.keys(site.rules ?? {}).map((k) => [k, true])))
  const [val, setVal] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map(({ k }) => [k, String((site.rules?.[k] ?? base[k]) ?? '')])))
  const [radius, setRadius] = useState(String(site.radiusM ?? 250))
  const shown = (k: keyof Rules) => { const v = base[k]; return v === null ? t('calc.noRate') : k === 'ratePerHour' || k === 'dailyCap' ? euro(v as number) : String(v) }
  const save = () => {
    const rules: Partial<Rules> = {}
    for (const { k } of FIELDS) if (on[k]) {
      const raw = val[k].trim()
      ;(rules as Record<string, number | null>)[k] = raw === '' && (k === 'ratePerHour' || k === 'dailyCap') ? null : Math.max(0, Number(raw.replace(',', '.')) || 0)
    }
    dispatch({ t: 'site_rules', id: site.id, rules })
    const r = Math.round(Number(radius))
    dispatch({ t: 'site_patch', id: site.id, patch: { radiusM: r >= 50 && r <= 2000 ? r : undefined } })
    toast(t('terms.saved')); onClose()
  }
  return (
    <Dialog title={`${t('terms.title')}: ${site.name}`} onClose={onClose} wide
      footer={<><button className="btn" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary" onClick={save}>{t('common.save')}</button></>}>
      <p className="mb-1.5 text-sm text-ink-2">{t('terms.intro', { client: client.name })}</p>
      <table className="ledger">
        <thead><tr><th>{t('terms.override')}</th><th>{t('terms.field')}</th><th>{t('terms.clientValue')}</th><th>{t('terms.siteValue')}</th></tr></thead>
        <tbody>{FIELDS.map(({ k, unit, step }) => (
          <tr key={k}>
            <td><input type="checkbox" aria-label={`${t('terms.override')}: ${t(`terms.f.${k}` as Key)}`} checked={!!on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} /></td>
            <td>{t(`terms.f.${k}` as Key)}</td><td className="text-ink-3">{shown(k)}</td>
            <td><div className="flex items-center gap-1"><input className="input w-[110px]" inputMode="decimal" step={step} disabled={!on[k]} value={val[k]} onChange={(e) => setVal({ ...val, [k]: e.target.value })} /><span className="text-xs text-ink-3">{unit}</span></div></td>
          </tr>))}</tbody>
      </table>
      <div className="mt-1.5 flex items-center gap-1"><label className="label mb-0" htmlFor="rad">{t('terms.radius')}</label><input id="rad" className="input w-[90px]" type="number" min={50} max={2000} value={radius} onChange={(e) => setRadius(e.target.value)} /><span className="text-xs text-ink-3">m · {t('terms.radiusHint')}</span></div>
    </Dialog>
  )
}
