import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Download, Upload } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { Link, setQuery, useQuery } from '../lib/router'
import { CalcTag, ClaimTag, Empty, PageHeader } from '../components/ui'
import { rows } from '../lib/selectors'
import { ImportDialog } from '../components/ImportDialog'
import { EvidenceBadge } from '../components/EvidencePanel'
import { evidenceFor } from '../lib/evidence'
import { download, toCsv } from '../lib/csv'
import { durHM, hhmm, isoDate } from '../lib/time'
import { money } from '../lib/format'
import type { CalcState } from '../lib/types'

const STATES: CalcState[] = ['planned', 'within_free', 'billable', 'review', 'waived', 'no_rate']
type K = 'date' | 'truck' | 'client' | 'site' | 'wait' | 'amount' | 'state'

export function Stops() {
  const { t, tp } = useI18n()
  const { state } = useStore()
  const now = useNow(30000)
  const q = useQuery()
  const st = q.get('state') as CalcState | null
  const clientId = q.get('client') ?? ''
  const search = q.get('q') ?? ''
  const [importing, setImporting] = useState(false)
  const [sort, setSort] = useState<{ k: K; dir: 1 | -1 }>({ k: 'date', dir: -1 })
  const set = (p: Record<string, string | null>) => setQuery('/stops', { state: st, client: clientId || null, q: search || null, ...p })
  const all = rows(state, now)
  const list = useMemo(() => {
    const s = search.trim().toLowerCase()
    const f = all.filter((r) => (!st || r.calc.state === st) && (!clientId || r.stop.clientId === clientId) && (!s || `${r.stop.tripNo} ${r.stop.cmrNo} ${r.site.name} ${r.client.name}`.toLowerCase().includes(s)))
    const plate = (id: string) => state.trucks.find((x) => x.id === id)?.plate ?? ''
    const val = (r: (typeof all)[number]) => ({ date: r.stop.slot, truck: plate(r.stop.truckId), client: r.client.name, site: r.site.name, wait: r.calc.waitMin, amount: r.calc.cents, state: STATES.indexOf(r.calc.state) })[sort.k]
    return f.sort((a, b) => { const A = val(a), B = val(b); return (A < B ? -1 : A > B ? 1 : 0) * sort.dir })
  }, [state, now, st, clientId, search, sort]) // eslint-disable-line
  const th = (k: K, label: string, num?: boolean) => (
    <th className={num ? 'num' : ''} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="inline-flex items-center gap-0.5 uppercase" onClick={() => setSort({ k, dir: sort.k === k ? (sort.dir === 1 ? -1 : 1) : 1 })}>{label}{sort.k === k && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button>
    </th>
  )
  return (
    <div>
      <PageHeader title={t('nav.stops')} sub={t('stops.sub', { n: all.length, stops: tp('stop', all.length) })}
        actions={<>
          <button className="btn" onClick={() => setImporting(true)}><Upload size={16} />{t('import.open')}</button>
          <button className="btn" onClick={() => download('logisto-stops.csv', toCsv([['trip', 'cmr', 'date', 'slot', 'arrived', 'left', 'client', 'site', 'truck', 'wait_min', 'billable_min', 'amount_eur', 'state', 'evidence'], ...list.map(({ stop, calc, client, site }) => { const ev = evidenceFor(stop, site); return [stop.tripNo, stop.cmrNo, isoDate(stop.slot), hhmm(stop.slot), stop.arrived ? hhmm(stop.arrived.at) : '', stop.left ? hhmm(stop.left.at) : '', client.name, site.name, state.trucks.find((x) => x.id === stop.truckId)?.plate ?? '', calc.waitMin, calc.billableMin, (calc.cents / 100).toFixed(2), calc.state, `${ev.score}/${ev.max}`] })]))}><Download size={16} />{t('export.csv')}</button>
        </>} />
      <div className="mb-1.5 flex flex-wrap items-end gap-1.5">
        <div className="w-full sm:w-35"><label className="label" htmlFor="sq">{t('common.search')}</label><input id="sq" className="input" value={search} onChange={(e) => set({ q: e.target.value || null })} placeholder={t('stops.searchHint')} /></div>
        <div className="w-full sm:w-30"><label className="label" htmlFor="ss">{t('claims.status')}</label>
          <select id="ss" className="input" value={st ?? ''} onChange={(e) => set({ state: e.target.value || null })}><option value="">{t('common.all')}</option>{STATES.map((s) => <option key={s} value={s}>{t(`calc.state.${s}` as Key)}</option>)}</select></div>
        <div className="w-full sm:w-35"><label className="label" htmlFor="sc">{t('field.client')}</label>
          <select id="sc" className="input" value={clientId} onChange={(e) => set({ client: e.target.value || null })}><option value="">{t('common.all')}</option>{state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      </div>
      {list.length === 0 ? <Empty title={t('stops.empty')} action={<button className="btn" onClick={() => setQuery('/stops', {})}>{t('common.clearFilters')}</button>} /> : (
        <div className="card overflow-x-auto p-1">
          <table className="ledger stops-table min-w-[960px]">
            <thead><tr>{th('date', t('stops.date'))}{th('truck', t('field.truck'))}{th('client', t('field.client'))}{th('site', t('field.site'))}<th>{t('stops.times')}</th>{th('wait', t('stops.wait'), true)}{th('amount', t('claims.amount'), true)}{th('state', t('stops.calc'))}<th>{t('nav.claims')}</th><th>{t('ev.col')}</th></tr></thead>
            <tbody>
              {list.map(({ stop, calc, claim, client, site }) => (
                <tr key={stop.id}>
                  <td><Link to={`/stops/${stop.id}`} className="font-semibold hover:underline">{isoDate(stop.slot)}</Link><br /><span className="text-xs text-ink-3">{stop.tripNo}</span></td>
                  <td>{state.trucks.find((x) => x.id === stop.truckId)?.plate}</td>
                  <td>{client.name}</td><td className="text-ink-2">{site.name}</td>
                  <td className="whitespace-nowrap">{hhmm(stop.slot)} · {stop.arrived ? hhmm(stop.arrived.at) : '--:--'}–{stop.left ? hhmm(stop.left.at) : '--:--'}</td>
                  <td className="num">{calc.arrived ? durHM(calc.waitMin) : '—'}</td>
                  <td className="num font-semibold">{calc.state === 'billable' || calc.state === 'within_free' ? money(calc.cents) : '—'}</td>
                  <td><CalcTag calc={calc} /></td>
                  <td>{claim ? <Link to={`/claims/${claim.id}`}><ClaimTag status={claim.status} /></Link> : <span className="text-ink-4">—</span>}</td>
                  <td>{stop.arrived ? <EvidenceBadge ev={evidenceFor(stop, site)} /> : <span className="text-ink-4">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </div>
  )
}
