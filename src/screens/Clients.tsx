import { useState } from 'react'
import { Link } from '../lib/router'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { PageHeader, Section } from '../components/ui'
import { claimCents, daysToPay, isOpen, overdueDays, rows } from '../lib/selectors'
import { durHM } from '../lib/time'
import { euro, money } from '../lib/format'
import type { Rules } from '../lib/types'
import { RULE_PRESETS } from '../lib/presets'
import type { Key } from '../lib/i18n'

export function Clients() {
  const { t, tp } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(30000)
  const [sel, setSel] = useState(state.clients[0].id)
  const stats = state.clients.map((c) => {
    const cl = state.claims.filter((x) => x.clientId === c.id)
    const owed = cl.filter(isOpen).reduce((a, x) => a + claimCents(state, x, now), 0)
    const over = cl.filter((x) => overdueDays(x, now) > 0)
    const paid = cl.filter((x) => x.status === 'paid')
    const days = paid.map((x) => daysToPay(x) ?? 0)
    const late = paid.filter((x) => x.paidAt! > x.dueAt!).length
    return { c, owed, over, overSum: over.reduce((a, x) => a + claimCents(state, x, now), 0), paid: paid.length, avg: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null, late, disputes: cl.filter((x) => x.status === 'disputed' || x.history.some((h) => h.text === 'disputed')).length, n: cl.length }
  })
  const cur = stats.find((s) => s.c.id === sel)!
  const noRateStops = rows(state, now).filter((r) => r.stop.clientId === sel && r.calc.state === 'no_rate')
  const totalOwed = stats.reduce((a, s) => a + s.owed, 0)
  const [draft, setDraft] = useState<Rules>(cur.c.rules)
  const [rateText, setRateText] = useState(cur.c.rules.ratePerHour === null ? '' : String(cur.c.rules.ratePerHour))
  const [capText, setCapText] = useState(cur.c.rules.dailyCap === null ? '' : String(cur.c.rules.dailyCap))
  const pick = (id: string) => { setSel(id); const r = state.clients.find((c) => c.id === id)!.rules; setDraft(r); setRateText(r.ratePerHour === null ? '' : String(r.ratePerHour)); setCapText(r.dailyCap === null ? '' : String(r.dailyCap)) }
  const save = () => {
    const rate = rateText.trim() === '' ? null : Number(rateText.replace(',', '.'))
    const cap = capText.trim() === '' ? null : Number(capText.replace(',', '.'))
    if ((rate !== null && !(rate >= 0)) || (cap !== null && !(cap >= 0))) return toast(t('clients.invalid'))
    dispatch({ t: 'client_rules', id: sel, rules: { ...draft, ratePerHour: rate, dailyCap: cap } })
    toast(t('clients.saved'))
  }
  const num = (k: keyof Rules, v: string) => setDraft({ ...draft, [k]: Math.max(0, Number(v) || 0) })

  return (
    <div>
      <PageHeader title={t('nav.clients')} sub={t('clients.sub', { amount: money(totalOwed) })} />
      <div className="card overflow-x-auto p-1">
        <table className="ledger min-w-[880px]">
          <thead><tr><th>{t('field.client')}</th><th>{t('clients.contract')}</th><th className="num">{t('clients.owed')}</th><th className="num">{t('clients.overdue')}</th><th className="num">{t('clients.avgDays')}</th><th className="num">{t('clients.lateShare')}</th><th className="num">{t('clients.disputes')}</th></tr></thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.c.id} className={s.c.id === sel ? 'bg-mist' : ''}>
                <td><button className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => pick(s.c.id)} aria-pressed={s.c.id === sel}>{s.c.name}</button><br /><span className="text-xs text-ink-3">{s.c.country} · {s.c.contact}</span></td>
                <td className="text-xs text-ink-2">{t('clients.free')} {durHM(s.c.rules.freeMin)} · {s.c.rules.ratePerHour === null ? t('calc.noRate') : `${euro(s.c.rules.ratePerHour)}/h`} · {s.c.rules.stepMin} min · {s.c.rules.dailyCap === null ? t('calc.noCap') : `${t('clients.cap')} ${euro(s.c.rules.dailyCap)}`}</td>
                <td className="num font-semibold">{money(s.owed)}</td>
                <td className="num">{s.over.length ? <span className="text-red">{money(s.overSum)} · {s.over.length}</span> : '—'}</td>
                <td className="num">{s.avg === null ? '—' : `${s.avg} ${tp('day', s.avg)}`}<br /><span className="text-xs text-ink-3">{t('clients.term', { n: s.c.rules.paymentDays })}</span></td>
                <td className="num">{s.paid ? `${s.late}/${s.paid}` : '—'}</td>
                <td className="num">{s.disputes ? <span className="text-red">{s.disputes}</span> : '0'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td className="border-t-2 border-ink px-1 py-1 font-semibold" colSpan={2}>{t('common.total')}</td><td className="num border-t-2 border-ink px-1 py-1 font-semibold">{money(totalOwed)}</td><td colSpan={4} className="border-t-2 border-ink" /></tr></tfoot>
        </table>
      </div>
      <p className="mt-1 text-xs text-ink-3">{t('clients.note')}</p>

      <Section title={`${t('clients.rules')}: ${cur.c.name}`} sub={t('clients.rulesSub')}>
        <div className="mb-2 flex flex-wrap items-end gap-1.5">
          <div className="w-full sm:w-40"><label className="label" htmlFor="preset">{t('terms.preset')}</label>
            <select id="preset" className="input" value="" onChange={(e) => { const p = RULE_PRESETS.find((x) => x.id === e.target.value); if (!p) return; setDraft(p.rules); setRateText(p.rules.ratePerHour === null ? '' : String(p.rules.ratePerHour)); setCapText(p.rules.dailyCap === null ? '' : String(p.rules.dailyCap)) }}>
              <option value="">{t('terms.presetPick')}</option>{RULE_PRESETS.map((p) => <option key={p.id} value={p.id}>{t(`preset.${p.id}` as Key)}</option>)}</select></div>
          <div className="min-w-[240px] flex-1"><label className="label" htmlFor="cref">{t('terms.contractRef')}</label>
            <input id="cref" className="input" defaultValue={cur.c.contractRef ?? ''} key={cur.c.id} placeholder={t('terms.contractRefHint')} onBlur={(e) => dispatch({ t: 'client_patch', id: cur.c.id, patch: { contractRef: e.target.value.trim() || undefined } })} /></div>
        </div>
        <p className="mb-1.5 text-xs text-ink-3">{t('terms.legal')}</p>
        <div className="grid gap-x-3 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
          <Num id="r1" label={t('clients.freeMin')} value={draft.freeMin} onChange={(v) => num('freeMin', v)} unit="min" hint={durHM(draft.freeMin) + ' h'} />
          <div><label className="label" htmlFor="r2">{t('clients.rate')}</label><div className="flex items-center gap-1"><input id="r2" className="input" inputMode="decimal" value={rateText} placeholder={t('calc.noRate')} onChange={(e) => setRateText(e.target.value)} /><span className="text-sm text-ink-3">€/h</span></div><p className="mt-0.5 text-xs text-ink-3">{t('clients.rateHint')}</p></div>
          <div><label className="label" htmlFor="r3">{t('clients.step')}</label><select id="r3" className="input" value={draft.stepMin} onChange={(e) => setDraft({ ...draft, stepMin: Number(e.target.value) as 15 | 30 | 60 })}>{[15, 30, 60].map((m) => <option key={m} value={m}>{m} min</option>)}</select></div>
          <div><label className="label" htmlFor="r4">{t('clients.capLabel')}</label><div className="flex items-center gap-1"><input id="r4" className="input" inputMode="decimal" value={capText} placeholder={t('calc.noCap')} onChange={(e) => setCapText(e.target.value)} /><span className="text-sm text-ink-3">€</span></div></div>
          <Num id="r5" label={t('clients.grace')} value={draft.graceMin} onChange={(v) => num('graceMin', v)} unit="min" />
          <Num id="r6" label={t('clients.payDays')} value={draft.paymentDays} onChange={(v) => num('paymentDays', v)} unit={t('common.days')} />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5"><button className="btn btn-primary" onClick={save}>{t('common.save')}</button><span className="text-xs text-ink-3">{t('clients.applies')}</span></div>
        {noRateStops.length > 0 && <p className="mt-1 text-sm">{t('clients.noRateStops', { n: noRateStops.length })} <Link to="/stops?state=no_rate" className="underline">{t('nav.stops')}</Link></p>}
      </Section>
    </div>
  )
}

function Num({ id, label, value, onChange, unit, hint }: { id: string; label: string; value: number; onChange: (v: string) => void; unit: string; hint?: string }) {
  return (
    <div><label className="label" htmlFor={id}>{label}</label><div className="flex items-center gap-1"><input id={id} type="number" min={0} className="input" value={value} onChange={(e) => onChange(e.target.value)} /><span className="text-sm text-ink-3">{unit}</span></div>{hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}</div>
  )
}
