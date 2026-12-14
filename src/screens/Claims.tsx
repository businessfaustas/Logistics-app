import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Bell, Download, FileText } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { Link, setQuery, useQuery } from '../lib/router'
import { ClaimTag, Dialog, Empty, OverdueTag, PageHeader } from '../components/ui'
import { download, toCsv } from '../lib/csv'
import { claimCents, clientOf, isOpen, overdueDays, readyToClaim, rows, siteOf, stopOf } from '../lib/selectors'
import { isoDate } from '../lib/time'
import { money } from '../lib/format'
import type { Claim, ClaimStatus } from '../lib/types'

const STATUSES: ClaimStatus[] = ['draft', 'sent', 'disputed', 'paid', 'written_off']
type SortKey = 'no' | 'client' | 'site' | 'amount' | 'sent' | 'due' | 'over' | 'status'

export function Claims() {
  const { t, tp } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(30000)
  const q = useQuery()
  const status = (q.get('status') as ClaimStatus | null) ?? null
  const overdueOnly = q.get('overdue') === '1'
  const clientId = q.get('client') ?? ''
  const search = q.get('q') ?? ''
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'over', dir: -1 })
  const [sel, setSel] = useState<string[]>([])
  const [remind, setRemind] = useState(false)
  const set = (patch: Record<string, string | null>) => setQuery('/claims', { status, overdue: overdueOnly ? '1' : null, client: clientId || null, q: search || null, ...patch })

  const all = state.claims.map((c) => ({ c, cents: claimCents(state, c, now), over: overdueDays(c, now), client: clientOf(state, c.clientId), site: siteOf(state, stopOf(state, c.stopId).siteId) }))
  const sums = (st: ClaimStatus) => all.filter((x) => x.c.status === st).reduce((a, x) => a + x.cents, 0)
  const list = useMemo(() => {
    const s = search.trim().toLowerCase()
    const f = all.filter((x) => (!status || x.c.status === status) && (!overdueOnly || x.over > 0) && (!clientId || x.c.clientId === clientId) && (!s || `${x.c.no} ${x.client.name} ${x.site.name}`.toLowerCase().includes(s)))
    const val = (x: (typeof all)[number]) => ({ no: x.c.no, client: x.client.name, site: x.site.name, amount: x.cents, sent: x.c.sentAt ?? 0, due: x.c.dueAt ?? 0, over: x.over, status: STATUSES.indexOf(x.c.status) })[sort.k]
    return f.sort((a, b) => { const A = val(a), B = val(b); return (A < B ? -1 : A > B ? 1 : 0) * sort.dir })
  }, [state, now, status, overdueOnly, clientId, search, sort]) // eslint-disable-line
  const ready = readyToClaim(rows(state, now))
  const selClaims = list.filter((x) => sel.includes(x.c.id))
  const remindable = selClaims.filter((x) => isOpen(x.c))
  const total = list.reduce((a, x) => a + x.cents, 0)
  const th = (k: SortKey, label: string, num?: boolean) => (
    <th className={num ? 'num' : ''} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="inline-flex items-center gap-0.5 uppercase" onClick={() => setSort({ k, dir: sort.k === k ? (sort.dir === 1 ? -1 : 1) : 1 })}>{label}{sort.k === k && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button>
    </th>
  )

  return (
    <div>
      <PageHeader title={t('nav.claims')} sub={t('claims.sub', { n: state.claims.length, claims: tp('claim', state.claims.length) })}
        actions={<button className="btn" onClick={() => download('logisto-claims.csv', toCsv([['claim', 'status', 'client', 'amount_eur', 'sent', 'due', 'paid', 'overdue_days'], ...list.map((x) => [x.c.no, x.c.status, x.client.name, (x.cents / 100).toFixed(2), x.c.sentAt ? isoDate(x.c.sentAt) : '', x.c.dueAt ? isoDate(x.c.dueAt) : '', x.c.paidAt ? isoDate(x.c.paidAt) : '', x.over])]))}><Download size={16} />{t('export.csv')}</button>} />

      {ready.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1 border border-amber bg-amber-tint px-2 py-1">
          <p className="text-sm"><b>{t('claims.ready', { n: ready.length, stops: tp('stop', ready.length), amount: money(ready.reduce((a, x) => a + x.calc.cents, 0)) })}</b></p>
          <button className="btn btn-sm" onClick={() => { dispatch({ t: 'claim_create', stopIds: ready.map((x) => x.stop.id) }); toast(t('toast.draftsCreated', { n: ready.length })) }}><FileText size={14} />{t('claims.createDrafts')}</button>
        </div>
      )}

      <div role="tablist" aria-label={t('claims.status')} className="mb-1.5 flex flex-wrap border-b border-ink">
        <Tab on={!status} onClick={() => set({ status: null })} label={t('common.all')} n={state.claims.length} amount={all.reduce((a, x) => a + x.cents, 0)} />
        {STATUSES.map((s) => <Tab key={s} on={status === s} onClick={() => set({ status: s })} label={t(`status.${s}` as Key)} n={state.claims.filter((c) => c.status === s).length} amount={sums(s)} />)}
      </div>

      <div className="mb-1.5 flex flex-wrap items-end gap-1.5">
        <div className="w-full sm:w-35"><label className="label" htmlFor="cq">{t('common.search')}</label><input id="cq" className="input" value={search} onChange={(e) => set({ q: e.target.value || null })} placeholder={t('claims.searchHint')} /></div>
        <div className="w-full sm:w-35"><label className="label" htmlFor="cc">{t('field.client')}</label>
          <select id="cc" className="input" value={clientId} onChange={(e) => set({ client: e.target.value || null })}><option value="">{t('common.all')}</option>{state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <label className="flex min-h-[40px] items-center gap-1 text-sm"><input type="checkbox" checked={overdueOnly} onChange={(e) => set({ overdue: e.target.checked ? '1' : null })} />{t('claims.overdueOnly')}</label>
        <div className="ml-auto flex items-center gap-1">
          <span className="text-sm text-ink-3">{t('claims.selected', { n: sel.length })}</span>
          <button className="btn" disabled={remindable.length === 0} onClick={() => setRemind(true)}><Bell size={16} />{t('claims.remindSelected', { n: remindable.length })}</button>
        </div>
      </div>

      {list.length === 0 ? (
        <Empty title={t('claims.empty')} hint={t('claims.emptyHint')} action={<button className="btn" onClick={() => setQuery('/claims', {})}>{t('common.clearFilters')}</button>} />
      ) : (
        <div className="card overflow-x-auto p-1">
          <table className="ledger min-w-[920px]">
            <thead><tr>
              <th className="w-5"><input type="checkbox" aria-label={t('common.selectAll')} checked={sel.length > 0 && sel.length === list.length} onChange={(e) => setSel(e.target.checked ? list.map((x) => x.c.id) : [])} /></th>
              {th('no', t('claims.no'))}{th('client', t('field.client'))}{th('site', t('field.site'))}{th('amount', t('claims.amount'), true)}{th('sent', t('claims.sentOn'))}{th('due', t('claims.due'))}{th('over', t('claims.overdue'))}{th('status', t('claims.status'))}
            </tr></thead>
            <tbody>
              {list.map(({ c, cents, over, client, site }) => (
                <tr key={c.id} className={sel.includes(c.id) ? 'bg-mist' : ''}>
                  <td><input type="checkbox" aria-label={c.no} checked={sel.includes(c.id)} onChange={(e) => setSel(e.target.checked ? [...sel, c.id] : sel.filter((x) => x !== c.id))} /></td>
                  <td><Link to={`/claims/${c.id}`} className="font-semibold underline-offset-2 hover:underline">{c.no}</Link></td>
                  <td>{client.name}</td><td className="text-ink-2">{site.name}</td>
                  <td className="num font-semibold">{money(cents)}</td>
                  <td>{c.sentAt ? isoDate(c.sentAt) : '—'}</td><td>{c.dueAt ? isoDate(c.dueAt) : '—'}</td>
                  <td>{over > 0 ? <OverdueTag days={over} /> : c.status === 'paid' && c.paidAt ? <span className="text-green">{t('claims.paidOn', { date: isoDate(c.paidAt) })}</span> : ''}</td>
                  <td><ClaimTag status={c.status} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td /><td colSpan={3} className="border-t-2 border-ink px-1 py-1 font-semibold">{t('common.total')} · {list.length} {tp('claim', list.length)}</td><td className="num border-t-2 border-ink px-1 py-1 font-semibold">{money(total)}</td><td colSpan={4} className="border-t-2 border-ink" /></tr></tfoot>
          </table>
        </div>
      )}

      {remind && (
        <Dialog title={t('claims.remindTitle', { n: remindable.length })} onClose={() => setRemind(false)}
          footer={<><button className="btn" onClick={() => setRemind(false)}>{t('common.cancel')}</button>
            <button className="btn btn-primary" data-autofocus onClick={() => { dispatch({ t: 'claim_remind', ids: remindable.map((x: { c: Claim }) => x.c.id) }); toast(t('toast.remindSim', { n: remindable.length })); setRemind(false); setSel([]) }}>{t('claims.remindConfirm')}</button></>}>
          <ul className="mb-1.5 max-h-[240px] overflow-auto border border-rule text-sm">
            {remindable.map((x) => <li key={x.c.id} className="flex justify-between gap-1 border-b border-rule px-1 py-0.5 last:border-b-0"><span>{x.c.no} · {x.client.name}</span><span>{money(x.cents)}{x.over > 0 ? ` · ${t('claims.overdueBy', { n: x.over, days: tp('day', x.over) })}` : ''}</span></li>)}
          </ul>
          <p className="border border-ink-3 p-1 text-sm">{t('claim.sendSim')}</p>
        </Dialog>
      )}
    </div>
  )
}

function Tab({ on, onClick, label, n, amount }: { on: boolean; onClick: () => void; label: string; n: number; amount: number }) {
  return (
    <button role="tab" aria-selected={on} onClick={onClick} className={`-mb-px min-h-[48px] border-x border-t px-1.5 text-left ${on ? 'border-ink bg-paper' : 'border-transparent text-ink-2 hover:bg-mist'}`}>
      <span className="block font-cond text-sm font-semibold">{label} <span className="font-normal text-ink-3">{n}</span></span>
      <span className="block text-xs text-ink-3">{money(amount)}</span>
    </button>
  )
}
