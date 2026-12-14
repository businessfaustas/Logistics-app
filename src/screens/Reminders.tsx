import { useState } from 'react'
import { BellRing, Mail } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { Link } from '../lib/router'
import { Empty, PageHeader, Section } from '../components/ui'
import { Rise, Stagger } from '../components/motion'
import { dueReminders, sentLog, toneKey, upcoming } from '../lib/reminders'
import { claimCents, clientOf, overdueDays, person } from '../lib/selectors'
import { dateTime, isoDate } from '../lib/time'
import { money } from '../lib/format'

const dayLabel = (d: number, t: ReturnType<typeof useI18n>['t']) => (d < 0 ? t('rem.before', { n: -d }) : d === 0 ? t('rem.onDue') : t('rem.after', { n: d }))

export function Reminders() {
  const { t, tp } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(30000)
  const p = state.reminderPolicy
  const [step, setStep] = useState('')
  const due = dueReminders(state, now)
  const next = upcoming(state, now)
  const log = sentLog(state)
  const addStep = () => {
    const n = Math.round(Number(step))
    if (!Number.isFinite(n) || n < -30 || n > 90 || p.steps.includes(n)) return toast(t('rem.invalidStep'))
    dispatch({ t: 'policy', patch: { steps: [...p.steps, n].sort((a, b) => a - b) } }); setStep('')
  }
  const send = () => { dispatch({ t: 'reminders_run', auto: false }); toast(t('toast.remindSim', { n: due.length })) }

  return (
    <div>
      <PageHeader title={t('nav.reminders')} sub={t('rem.sub')} />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,420px)_1fr]">
        <Section title={t('rem.policy')} sub={t('rem.simulated')}>
          <label className="flex min-h-[40px] items-center gap-1 text-sm font-medium"><input type="checkbox" checked={p.enabled} onChange={(e) => dispatch({ t: 'policy', patch: { enabled: e.target.checked } })} />{t('rem.enabled')}</label>
          <fieldset className="mt-1.5" disabled={!p.enabled}>
            <legend className="label">{t('rem.mode')}</legend>
            {(['ask', 'auto'] as const).map((m) => (
              <label key={m} className="flex min-h-[40px] items-start gap-1 text-sm"><input type="radio" name="mode" className="mt-0.5" checked={p.mode === m} onChange={() => dispatch({ t: 'policy', patch: { mode: m } })} /><span><b>{t(`rem.mode.${m}` as Key)}</b><br /><span className="text-xs text-ink-3">{t(`rem.mode.${m}.hint` as Key)}</span></span></label>
            ))}
          </fieldset>
          <p className="label mt-1.5">{t('rem.steps')}</p>
          <ul className="mb-1 flex flex-wrap gap-1">
            {p.steps.map((d, i) => (
              <li key={d} className="chip gap-1">{dayLabel(d, t)} <span className="text-ink-3">· {t(`rem.tone.${toneKey(d, i)}` as Key)}</span>
                <button className="ml-0.5 text-ink-3 hover:text-ink" aria-label={t('common.remove')} onClick={() => dispatch({ t: 'policy', patch: { steps: p.steps.filter((x) => x !== d) } })}>×</button></li>
            ))}
          </ul>
          <div className="flex items-end gap-1">
            <div className="w-[140px]"><label className="label" htmlFor="rstep">{t('rem.addStep')}</label><input id="rstep" type="number" className="input" value={step} onChange={(e) => setStep(e.target.value)} placeholder="-3 / 7 / 14" /></div>
            <button className="btn" onClick={addStep} disabled={step.trim() === ''}>{t('common.add')}</button>
          </div>
          <p className="mt-1 text-xs text-ink-3">{t('rem.stepsHint')}</p>
        </Section>

        <div>
          <Section title={t('rem.due')} sub={due.length ? t('rem.dueSub', { n: due.length }) : undefined}
            actions={due.length > 0 ? <button className="btn btn-primary btn-sm" onClick={send}><BellRing size={14} />{t('rem.sendDue', { n: due.length })}</button> : undefined}>
            {due.length === 0 ? <Empty title={t('rem.noneDue')} hint={p.enabled ? t('rem.noneDueHint') : t('rem.disabledHint')} /> : (
              <Stagger as="ul" className="divide-y divide-rule/60">
                {due.map((d) => (
                  <Rise as="li" key={d.claim.id} className="flex flex-wrap items-center justify-between gap-1 py-1.5 text-sm">
                    <div><Link to={`/claims/${d.claim.id}`} className="font-semibold hover:underline">{d.claim.no}</Link> · {clientOf(state, d.claim.clientId).name}
                      <p className="text-xs text-ink-3">{t(`rem.tone.${toneKey(d.day, d.index)}` as Key)} · {dayLabel(d.day, t)}{overdueDays(d.claim, now) > 0 ? ` · ${t('claims.overdueBy', { n: overdueDays(d.claim, now), days: tp('day', overdueDays(d.claim, now)) })}` : ''}</p></div>
                    <b className="font-cond text-md">{money(claimCents(state, d.claim, now))}</b>
                  </Rise>
                ))}
              </Stagger>
            )}
          </Section>

          <Section title={t('rem.upcoming')} sub={t('rem.upcomingSub')}>
            {next.length === 0 ? <p className="text-sm text-ink-3">{t('rem.noneUpcoming')}</p> : (
              <ul className="divide-y divide-rule/60 text-sm">{next.slice(0, 8).map((d) => (
                <li key={`${d.claim.id}${d.index}`} className="flex justify-between gap-1 py-1"><span><Link to={`/claims/${d.claim.id}`} className="font-medium hover:underline">{d.claim.no}</Link> · {clientOf(state, d.claim.clientId).name}</span><span className="text-ink-3">{isoDate(d.at)} · {t(`rem.tone.${toneKey(d.day, d.index)}` as Key)}</span></li>
              ))}</ul>
            )}
          </Section>
        </div>
      </div>

      <Section title={t('rem.log')} sub={t('rem.logSub')}>
        {log.length === 0 ? <p className="text-sm text-ink-3">{t('rem.noneSent')}</p> : (
          <div className="overflow-x-auto"><table className="ledger min-w-[640px]">
            <thead><tr><th>{t('stamp.time')}</th><th>{t('nav.claims')}</th><th>{t('field.client')}</th><th>{t('rem.sentBy')}</th><th className="num">{t('claims.amount')}</th></tr></thead>
            <tbody>{log.slice(0, 14).map(({ claim, r, client }, i) => (
              <tr key={i}><td>{dateTime(r.at)}</td><td><Link to={`/claims/${claim.id}`} className="font-medium hover:underline">{claim.no}</Link></td><td>{client.name}</td>
                <td><span className="inline-flex items-center gap-0.5"><Mail size={13} aria-hidden />{r.auto ? t('rem.auto') : person(state, r.by)?.name ?? r.by}</span> <span className="text-xs text-ink-3">· {t('proto.simulated')}</span></td>
                <td className="num">{money(claim.amountCents ?? 0)}</td></tr>))}</tbody>
          </table></div>
        )}
      </Section>
    </div>
  )
}
