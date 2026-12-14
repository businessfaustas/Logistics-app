import { useState } from 'react'
import { Trash2, ShieldCheck } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useStore, renderMessage } from '../lib/store'
import { LangSwitch } from '../components/LangSwitch'
import { PageHeader, Section } from '../components/ui'
import type { Company, Person } from '../lib/types'

export function SettingsScreen() {
  const { t } = useI18n()
  const { state, dispatch, toast, resetDemo } = useStore()
  const [plate, setPlate] = useState(''), [model, setModel] = useState('')
  const [pn, setPn] = useState(''), [pr, setPr] = useState<Person['role']>('driver')
  const co = state.company
  const field = (k: keyof Company, label: string) => (
    <div key={k}><label className="label" htmlFor={`co-${k}`}>{label}</label><input id={`co-${k}`} className="input" value={co[k]} onChange={(e) => dispatch({ t: 'company', patch: { [k]: e.target.value } })} /></div>
  )
  const sample = state.claims[0] ? renderMessage(state, state.claims[0], Date.now()) : null
  const used = (id: string) => state.stops.some((s) => s.truckId === id)

  return (
    <div>
      <PageHeader title={t('nav.settings')} />
      <Section title={t('set.auto')}>
        <label className="flex min-h-[40px] items-center gap-1"><input type="checkbox" checked={state.autoDraft} onChange={(e) => dispatch({ t: 'settings', patch: { autoDraft: e.target.checked } })} />{t('set.auto')}</label>
        <p className="mb-1.5 text-xs text-ink-3">{t('set.autoHint')}</p>
        <label className="label" htmlFor="win">{t('set.window')}</label>
        <input id="win" type="number" min={7} max={365} className="input w-12" value={state.claimWindowDays} onChange={(e) => dispatch({ t: 'settings', patch: { claimWindowDays: Math.max(7, Math.min(365, Number(e.target.value) || 60)) } })} />
        <p className="mt-0.5 text-xs text-ink-3">{t('set.windowHint')}</p>
      </Section>
      <Section title={t('settings.company')}>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {field('name', t('settings.coName'))}{field('address', t('settings.coAddress'))}{field('vatId', t('doc.vat'))}{field('regNo', t('doc.regNo'))}
          {field('iban', 'IBAN')}{field('bank', t('settings.bank'))}{field('email', t('settings.email'))}{field('phone', t('settings.phone'))}
        </div>
        <p className="mt-0.5 text-xs text-ink-3">{t('settings.coNote')}</p>
      </Section>

      <Section title={t('settings.language')}>
        <LangSwitch />
        <p className="mt-0.5 text-xs text-ink-3">{t('settings.langNote')}</p>
      </Section>

      <Section title={t('settings.users')}>
        <div className="overflow-x-auto"><table className="ledger min-w-[520px]">
          <thead><tr><th>{t('settings.name')}</th><th>{t('settings.role')}</th><th>{t('field.truck')}</th><th>{t('settings.phone')}</th></tr></thead>
          <tbody>{state.people.map((p) => <tr key={p.id}><td className="font-medium">{p.name}</td><td>{t(`role.${p.role}` as Key)}</td><td>{state.trucks.find((x) => x.id === p.truckId)?.plate ?? '—'}</td><td>{p.phone ?? '—'}</td></tr>)}</tbody>
        </table></div>
        <form className="mt-1 flex flex-wrap items-end gap-1" onSubmit={(e) => { e.preventDefault(); if (!pn.trim()) return; dispatch({ t: 'person_add', person: { id: `u${Date.now()}`, name: pn.trim(), role: pr, lang: state.lang } }); setPn(''); toast(t('settings.added')) }}>
          <div className="w-full sm:w-35"><label className="label" htmlFor="pn">{t('settings.name')}</label><input id="pn" className="input" value={pn} onChange={(e) => setPn(e.target.value)} /></div>
          <div><label className="label" htmlFor="pr">{t('settings.role')}</label><select id="pr" className="input" value={pr} onChange={(e) => setPr(e.target.value as Person['role'])}>{(['driver', 'dispatcher', 'accountant', 'owner'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}` as Key)}</option>)}</select></div>
          <button className="btn" type="submit" disabled={!pn.trim()}>{t('common.add')}</button>
        </form>
      </Section>

      <Section title={t('settings.trucks')}>
        <div className="overflow-x-auto"><table className="ledger min-w-[480px]">
          <thead><tr><th>{t('settings.plate')}</th><th>{t('settings.model')}</th><th /></tr></thead>
          <tbody>{state.trucks.map((x) => (
            <tr key={x.id}>
              <td><input aria-label={t('settings.plate')} className="input w-[140px]" value={x.plate} onChange={(e) => dispatch({ t: 'truck_update', id: x.id, patch: { plate: e.target.value } })} /></td>
              <td><input aria-label={t('settings.model')} className="input" value={x.model} onChange={(e) => dispatch({ t: 'truck_update', id: x.id, patch: { model: e.target.value } })} /></td>
              <td className="text-right"><button className="btn btn-sm" disabled={used(x.id)} title={used(x.id) ? t('settings.truckUsed') : ''} onClick={() => dispatch({ t: 'truck_remove', id: x.id })}><Trash2 size={14} />{t('common.remove')}</button></td>
            </tr>))}</tbody>
        </table></div>
        <form className="mt-1 flex flex-wrap items-end gap-1" onSubmit={(e) => { e.preventDefault(); if (!plate.trim()) return; dispatch({ t: 'truck_add', truck: { id: `t${Date.now()}`, plate: plate.trim().toUpperCase(), model: model.trim() } }); setPlate(''); setModel('') }}>
          <div><label className="label" htmlFor="tp">{t('settings.plate')}</label><input id="tp" className="input w-[140px]" value={plate} onChange={(e) => setPlate(e.target.value)} /></div>
          <div className="w-full sm:w-30"><label className="label" htmlFor="tm">{t('settings.model')}</label><input id="tm" className="input" value={model} onChange={(e) => setModel(e.target.value)} /></div>
          <button className="btn" type="submit" disabled={!plate.trim()}>{t('common.add')}</button>
        </form>
      </Section>

      <Section title={t('settings.template')} sub={t('settings.templateSub')}>
        <div className="grid gap-1.5 lg:grid-cols-2">
          <div className="space-y-1.5">
            <div><label className="label" htmlFor="ts">{t('settings.subject')}</label><input id="ts" className="input" value={state.template.subject} onChange={(e) => dispatch({ t: 'template', patch: { subject: e.target.value } })} /></div>
            <div><label className="label" htmlFor="tb">{t('settings.body')}</label><textarea id="tb" rows={9} className="input" value={state.template.body} onChange={(e) => dispatch({ t: 'template', patch: { body: e.target.value } })} /></div>
            <div><label className="label" htmlFor="tf">{t('settings.footer')}</label><input id="tf" className="input" value={state.template.footer} onChange={(e) => dispatch({ t: 'template', patch: { footer: e.target.value } })} /></div>
            <p className="text-xs text-ink-3">{t('settings.placeholders')}: {['claimNo', 'client', 'contact', 'site', 'plate', 'date', 'cmr', 'trip', 'billable', 'amount', 'dueDate'].map((k) => `{${k}}`).join(' ')}</p>
          </div>
          <div>
            <p className="label">{t('settings.preview')}</p>
            {sample && <div className="border border-rule bg-mist p-1.5 text-sm"><p className="mb-1 font-medium">{sample.subject}</p><p className="whitespace-pre-wrap">{sample.body}</p><p className="mt-1 text-xs text-ink-3">{sample.footer}</p></div>}
          </div>
        </div>
      </Section>

      <Section title={t('about.title')} sub={t('about.sub')}>
        <div className="grid gap-3 md:grid-cols-2">
          <div><p className="label">{t('about.real')}</p><ul className="list-disc space-y-0.5 pl-2 text-sm">{(['a1', 'a2', 'a3', 'a4'] as const).map((k) => <li key={k}>{t(`about.real.${k}` as Key)}</li>)}</ul></div>
          <div><p className="label">{t('about.sim')}</p><ul className="list-disc space-y-0.5 pl-2 text-sm">{(['b1', 'b2', 'b3', 'b4', 'b5'] as const).map((k) => <li key={k}>{t(`about.sim.${k}` as Key)}</li>)}</ul></div>
        </div>
        <p className="mt-1.5 max-w-[720px] text-sm text-ink-2">{t('about.next')}</p>
      </Section>

      <Section title={t('settings.privacy')}>
        <p className="flex max-w-[640px] gap-1 text-sm"><ShieldCheck size={20} className="mt-0.5 shrink-0" />{t('privacy.full')}</p>
      </Section>

      <Section title={t('settings.data')}>
        <p className="mb-1 max-w-[640px] text-sm text-ink-2">{t('settings.dataNote')}</p>
        <button className="btn btn-danger" onClick={() => { if (window.confirm(t('proto.resetConfirm'))) { resetDemo(); toast(t('proto.resetDone')) } }}>{t('proto.reset')}</button>
      </Section>
    </div>
  )
}
