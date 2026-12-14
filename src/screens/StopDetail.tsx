import { useState } from 'react'
import { ArrowLeft, Pencil, Plus, FileText } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { go, Link } from '../lib/router'
import { axisFor, TimeAxis, WaitBar } from '../components/WaitBar'
import { CalcTag, ClaimTag, Dialog, EditedTag, ErrorPanel, Field, Pending, Section, StampBox } from '../components/ui'
import { PhotoGrid, SiteMap, distanceM } from '../components/Evidence'
import { EvidenceChecklist, SignatureView } from '../components/EvidencePanel'
import { TruckArt, toneOf } from '../components/TruckArt'
import { calcFor, claimOfStop, clientOf, hasOverride, person, rulesOf, siteOf, truckOf } from '../lib/selectors'
import { dateTime, durHM, fromLocalInput, hhmm, toLocalInput, MIN } from '../lib/time'
import { euro, money } from '../lib/format'
import type { Stamp, Stop } from '../lib/types'

export function StopDetail({ id }: { id: string }) {
  const { t, tp } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(1000)
  const [editing, setEditing] = useState<'arrived' | 'left' | 'slot' | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [note, setNote] = useState('')
  const stop = state.stops.find((s) => s.id === id)
  if (!stop) return <ErrorPanel title={t('state.notFound')} action={<Link to="/stops" className="btn">{t('nav.stops')}</Link>} />

  const client = clientOf(state, stop.clientId), site = siteOf(state, stop.siteId), truck = truckOf(state, stop.truckId)
  const driver = person(state, stop.driverId)
  const calc = calcFor(state, stop, now)
  const claim = claimOfStop(state, stop.id)
  const axis = axisFor([stop.slot, stop.arrived?.at ?? stop.slot, calc.end ?? stop.slot, calc.freeEndsAt ?? stop.slot, calc.clockStart ? calc.clockStart + (calc.freeMin + calc.billableMin) * MIN : stop.slot])
  const edited = (f: 'arrived' | 'left' | 'slot') => stop.edits.some((e) => e.field === f)
  const r = rulesOf(state, stop)
  const who = (pid: string) => person(state, pid)?.name ?? pid

  return (
    <div>
      <Link to="/stops" className="mb-1 inline-flex items-center gap-0.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft size={16} />{t('nav.stops')}</Link>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1>{t(`kind.${stop.kind}` as Key)} · {site.name}</h1>
          <p className="mt-0.5 text-sm text-ink-3">{client.name} · {truck?.plate} · {driver?.name}</p>
        </div>
        <div className="flex items-center gap-1"><CalcTag calc={calc} />{claim && <ClaimTag status={claim.status} />}</div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          <Section no={1} title={t('stop.timeline')} sub={t('stop.timelineSub')}>
            <div className="rounded-md border border-rule p-2">
              <TimeAxis axis={axis} className="mb-0.5" />
              <WaitBar calc={calc} axis={axis} now={now} size="detail" />
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-2">
                <li className="flex items-center gap-0.5"><i className="inline-block h-1 w-2 bg-rule-strong" />{t('bar.free')}</li>
                <li className="flex items-center gap-0.5"><i className="inline-block h-1 w-2 bg-amber" />{t('bar.over')}</li>
                <li className="flex items-center gap-0.5"><i className="inline-block h-1 w-2 border border-dashed border-amber bg-amber-tint" />{t('bar.rounded')}</li>
                <li className="flex items-center gap-0.5"><i className="inline-block h-1 w-2 border border-dashed border-ink-3" />{t('bar.early')}</li>
              </ul>
            </div>
          </Section>

          <Section no={2} title={t('stop.stamps')} sub={t('stop.stampsSub')}>
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              <StampBox label={t('bar.slot')} at={stop.slot} edited={edited('slot')} small />
              {stop.arrived ? <StampBox label={t('bar.arrived')} at={stop.arrived.at} edited={edited('arrived')} /> : <span className="stamp border-dashed text-ink-3"><span className="text-2xs uppercase">{t('bar.arrived')}</span><span className="text-xl">--:--</span></span>}
              {stop.left ? <StampBox label={t('bar.left')} at={stop.left.at} edited={edited('left')} /> : <span className="stamp border-dashed text-ink-3"><span className="text-2xs uppercase">{t('bar.left')}</span><span className="text-xl">--:--</span></span>}
            </div>
            <div className="overflow-x-auto">
              <table className="ledger min-w-[720px]">
                <thead><tr><th>{t('stamp.event')}</th><th>{t('stamp.time')}</th><th>{t('stamp.by')}</th><th>{t('stamp.recorded')}</th><th>{t('stamp.received')}</th><th>{t('stamp.place')}</th><th /></tr></thead>
                <tbody>
                  <tr>
                    <td>{t('bar.slot')}</td>
                    <td className="font-semibold">{hhmm(stop.slot)} {edited('slot') && <EditedTag />}</td>
                    <td>{t('stamp.bookedBy', { client: client.name })}</td><td colSpan={3} className="text-ink-3">{t('stamp.slotNote')}</td>
                    <td className="text-right"><button className="btn btn-sm" onClick={() => setEditing('slot')}><Pencil size={14} />{t('edit.edit')}</button></td>
                  </tr>
                  {(['arrived', 'left'] as const).map((f) => {
                    const st: Stamp | null = stop[f]
                    return (
                      <tr key={f}>
                        <td>{t(`bar.${f}` as Key)}</td>
                        {st ? (
                          <>
                            <td className="font-semibold">{hhmm(st.at)} {edited(f) && <EditedTag />}</td>
                            <td>{who(st.by)}<br /><span className="text-xs text-ink-3">{st.source === 'driver-app' ? st.device : t('stamp.dispatcherWeb')}</span></td>
                            <td>{dateTime(st.recordedAt)}</td>
                            <td>{st.receivedAt === null ? <Pending /> : <>{dateTime(st.receivedAt)}{st.receivedAt - st.recordedAt > 5 * MIN && <><br /><span className="text-xs text-ink-3">{t('stamp.offlineLater', { d: durHM(Math.round((st.receivedAt - st.recordedAt) / MIN)) })}</span></>}</>}</td>
                            <td>{st.lat !== undefined && st.lng !== undefined ? <>{st.lat.toFixed(4)}, {st.lng.toFixed(4)}<br /><span className="text-xs text-ink-3">{distanceM({ lat: st.lat, lng: st.lng }, site).d} m · ±{st.accuracyM} m · {st.simulatedGps ? t('stamp.simulated') : t('stamp.measured')}</span></> : <span className="text-ink-3">{t('stamp.noPlace')}</span>}</td>
                            <td className="text-right"><button className="btn btn-sm" onClick={() => setEditing(f)}><Pencil size={14} />{t('edit.edit')}</button></td>
                          </>
                        ) : (
                          <><td colSpan={5} className="text-ink-3">{t('stamp.none')}</td><td className="text-right"><button className="btn btn-sm" disabled={f === 'left' && !stop.arrived} onClick={() => setEditing(f)}><Plus size={14} />{t('edit.add')}</button></td></>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-1 text-xs text-ink-3">{t('stamp.privacy')}</p>
          </Section>

          <Section no={3} title={t('stop.calculation')} sub={t('stop.calculationSub')}>
            {calc.state === 'planned' ? <p className="text-sm text-ink-3">{t('stop.notArrived')}</p> : (
              <>
                {calc.state === 'no_rate' && <div className="mb-1.5 border border-ink-3 bg-mist p-1.5 text-sm"><b>{t('calc.state.no_rate')}.</b> {t('stop.noRateBody', { time: durHM(calc.billableRawMin) })} <Link to="/clients" className="underline">{t('stop.setRate')}</Link></div>}
                {calc.state === 'review' && (
                  <div className="mb-1.5 border border-dashed border-amber bg-amber-tint p-1.5 text-sm">
                    <b>{t('calc.state.review')}.</b> {t('stop.reviewBody', { late: durHM(calc.lateMin), grace: durHM(r.graceMin) })}
                    <div className="mt-1"><button className="btn btn-sm" onClick={() => setReviewing(true)}>{t('stop.decide')}</button></div>
                  </div>
                )}
                {stop.review && <div className="mb-1.5 border border-ink-3 p-1.5 text-sm"><b>{t(stop.review.action === 'bill' ? 'stop.reviewBill' : 'stop.reviewWaive')}</b> · {who(stop.review.by)} · {dateTime(stop.review.at)}<br /><span className="text-ink-2">{t('edit.reason')}: {stop.review.reason}</span></div>}
                <table className="ledger">
                  <thead><tr><th>{t('calc.step')}</th><th>{t('calc.how')}</th><th className="num">{t('calc.result')}</th></tr></thead>
                  <tbody>
                    {calc.lines.map((l, i) => (
                      <tr key={l.key + i} className={l.key === 'total' ? 'border-t-2 border-ink font-semibold' : ''}>
                        <td><span className="mr-1 font-cond text-xs text-ink-3">{i + 1}</span>{t(`calc.line.${l.key}` as Key)}</td>
                        <td className="text-ink-3">{l.formula}</td>
                        <td className={`num ${l.key === 'total' && calc.state === 'billable' ? 'text-amber-ink' : ''}`}>{l.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 text-xs text-ink-3">
                  {t('calc.rulesUsed', { free: durHM(r.freeMin), rate: r.ratePerHour === null ? t('calc.noRate') : `${euro(r.ratePerHour)}/h`, step: r.stepMin, cap: r.dailyCap === null ? t('calc.noCap') : euro(r.dailyCap), grace: durHM(r.graceMin), term: r.paymentDays })} <Link to="/clients" className="underline">{client.name}</Link>{hasOverride(site) && <> · <Link to="/sites" className="underline">{t('terms.siteOwn', { site: site.name })}</Link></>}{client.contractRef && <> · {client.contractRef}</>}
                </p>
                {calc.cappedBy && <p className="mt-0.5 text-xs text-ink-2">{t('calc.capped', { raw: money(calc.rawCents), cap: money(calc.capCents ?? 0) })}</p>}
              </>
            )}
          </Section>

          <Section no={4} title={t('stop.evidence')} sub={t('stop.evidenceSub', { n: stop.photos.length })}>
            <div className="mb-2"><EvidenceChecklist stop={stop} site={site} /></div>
            <PhotoGrid stop={stop} people={state.people} />
            {stop.signature && <div className="mt-1.5"><p className="label">{t('ev.item.signature')}</p><SignatureView sig={stop.signature} who={who(stop.signature.by)} /></div>}
            {stop.left && !stop.photos.some((p) => p.kind === 'cmr') && <p className="mt-1 border border-red bg-red-tint p-1 text-sm text-red">{t('stop.noCmr')}</p>}
          </Section>

          <Section no={5} title={t('stop.notes')}>
            {stop.delayReasons.length > 0 && <p className="mb-1 text-sm"><span className="text-ink-3">{t('stop.reasons')}: </span>{stop.delayReasons.map((k) => t(`reason.${k}` as Key)).join(', ')}</p>}
            {stop.notes.length === 0 && <p className="mb-1 text-sm text-ink-3">{t('stop.noNotes')}</p>}
            <ul className="mb-1">{stop.notes.map((n) => <li key={n.id} className="border-b border-rule py-1 text-sm"><span className="text-xs text-ink-3">{dateTime(n.at)} · {who(n.by)}</span><br />{n.text}</li>)}</ul>
            <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (note.trim()) { dispatch({ t: 'note', stopId: stop.id, text: note.trim(), by: state.currentUser }); setNote('') } }}>
              <label className="sr-only" htmlFor="note">{t('stop.addNote')}</label>
              <input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('stop.addNote')} />
              <button className="btn" type="submit" disabled={!note.trim()}>{t('common.add')}</button>
            </form>
          </Section>

          <Section no={6} title={t('stop.history')} sub={t('stop.historySub')}>
            {stop.edits.length === 0 ? <p className="text-sm text-ink-3">{t('stop.noEdits')}</p> : (
              <table className="ledger">
                <thead><tr><th>{t('edit.when')}</th><th>{t('stamp.by')}</th><th>{t('edit.field')}</th><th>{t('edit.change')}</th><th>{t('edit.reason')}</th></tr></thead>
                <tbody>{stop.edits.map((e) => (
                  <tr key={e.id}><td>{dateTime(e.at)}</td><td>{who(e.by)}</td><td>{t(`bar.${e.field === 'slot' ? 'slot' : e.field}` as Key)}</td>
                    <td className="whitespace-nowrap">{e.from === null ? '—' : <s className="text-ink-3">{hhmm(e.from)}</s>} → <b>{hhmm(e.to)}</b></td><td className="max-w-[360px]">{e.reason}</td></tr>
                ))}</tbody>
              </table>
            )}
          </Section>
        </div>

        <aside className="min-w-0 space-y-2">
          {calc.arrived !== null && (() => {
            const over = calc.state === 'billable'
            const pct = calc.freeMin > 0 && calc.clockStart !== null ? Math.max(0, Math.min(1, ((calc.end ?? now) - calc.clockStart) / (calc.freeMin * MIN))) : 1
            return (
              <div className="card p-2">
                <p className="mb-0.5 text-sm text-ink-3">{t('stop.hero')}</p>
                <TruckArt truckId={stop.truckId} className="" pct={over ? 1 : pct} tone={toneOf(calc.state)} label={over ? `+${durHM(calc.billableRawMin)}` : `${Math.round(pct * 100)}%`} sub={over ? t('board.overShort') : t('board.freeUsed')} />
                <p className="mt-0.5 font-cond text-lg font-semibold">{truck?.plate} <span className="text-sm font-normal text-ink-3">{truck?.model}</span></p>
              </div>
            )
          })()}
          <div className="card grid grid-cols-2 gap-px overflow-hidden bg-rule">
            <Field no={1} label={t('field.trip')} className="bg-paper">{stop.tripNo}</Field>
            <Field no={2} label={t('field.cmr')} className="bg-paper">{stop.cmrNo}</Field>
            <Field no={3} label={t('field.client')} className="col-span-2 bg-paper">{client.name}<br /><span className="text-xs text-ink-3">{client.address}</span></Field>
            <Field no={4} label={t('field.site')} className="col-span-2 bg-paper">{site.name}<br /><span className="text-xs text-ink-3">{site.address}</span></Field>
            <Field no={5} label={t('field.truck')} className="bg-paper">{truck?.plate}</Field>
            <Field no={6} label={t('field.driver')} className="bg-paper">{driver?.name}</Field>
          </div>
          <SiteMap site={site} arrived={stop.arrived ?? undefined} left={stop.left ?? undefined} />

          <div className="card p-2">
            <p className="font-cond text-xs font-semibold uppercase text-ink-3" style={{ letterSpacing: '.04em' }}>{t('stop.chargeLabel')}</p>
            <p className={`font-cond text-3xl font-semibold ${calc.state === 'billable' ? 'text-amber-ink' : 'text-ink'}`}>
              {calc.state === 'billable' || calc.state === 'within_free' || calc.state === 'waived' ? money(calc.cents) : calc.state === 'no_rate' ? t('calc.state.no_rate') : calc.state === 'review' ? t('calc.state.review') : '—'}
            </p>
            {calc.state === 'billable' && <p className="text-xs text-ink-3">{durHM(calc.billableMin)} h × {euro(r.ratePerHour ?? 0)}/h{calc.cappedBy ? ` · ${t('calc.capLabel')}` : ''}</p>}
            {calc.running && <p className="mt-0.5 text-xs text-ink-3">{t('stop.running')}</p>}
            <div className="mt-1.5">
              {claim ? <Link to={`/claims/${claim.id}`} className="btn w-full"><FileText size={16} />{claim.no}</Link>
                : <button className="btn btn-primary w-full" disabled={!stop.left || calc.state !== 'billable'}
                    onClick={() => { dispatch({ t: 'claim_create', stopIds: [stop.id] }); toast(t('toast.draftCreated')); setTimeout(() => go('/claims'), 0) }}>
                    <FileText size={16} />{t('stop.createClaim')}
                  </button>}
              {!claim && (!stop.left || calc.state !== 'billable') && <p className="mt-0.5 text-xs text-ink-3">{!stop.left ? t('stop.claimNeedsLeft') : t('stop.claimNeedsBillable')}</p>}
            </div>
          </div>
          <p className="text-xs text-ink-3">{t('stop.term', { n: r.paymentDays, days: tp('day', r.paymentDays) })}</p>
        </aside>
      </div>

      {editing && <EditDialog stop={stop} field={editing} onClose={() => setEditing(null)} />}
      {reviewing && <ReviewDialog stop={stop} onClose={() => setReviewing(false)} />}
    </div>
  )
}

function EditDialog({ stop, field, onClose }: { stop: Stop; field: 'arrived' | 'left' | 'slot'; onClose: () => void }) {
  const { t } = useI18n()
  const { state, dispatch, toast } = useStore()
  const cur = field === 'slot' ? stop.slot : stop[field]?.at ?? Date.now()
  const [val, setVal] = useState(toLocalInput(cur))
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const ms = fromLocalInput(val)
  const submit = () => {
    if (ms === null) return setErr(t('edit.errTime'))
    if (field === 'left' && stop.arrived && ms < stop.arrived.at) return setErr(t('edit.errOrder'))
    if (field === 'arrived' && stop.left && ms > stop.left.at) return setErr(t('edit.errOrder'))
    if (reason.trim().length < 8) return setErr(t('edit.errReason'))
    if (stop.arrived && stop.left && claimOfStop(state, stop.id)?.status && claimOfStop(state, stop.id)!.status !== 'draft') return setErr(t('edit.errSent'))
    dispatch({ t: 'edit', stopId: stop.id, field, to: ms, reason: reason.trim() })
    toast(t('edit.saved'))
    onClose()
  }
  const sent = claimOfStop(state, stop.id)
  return (
    <Dialog title={`${t('edit.title')}: ${t(`bar.${field}` as Key)}`} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary" onClick={submit} disabled={!!sent && sent.status !== 'draft'}>{t('edit.save')}</button></>}>
      <p className="mb-1.5 text-sm text-ink-2">{t('edit.intro')}</p>
      <label className="label" htmlFor="ed-time">{t('edit.newTime')}</label>
      <input id="ed-time" type="datetime-local" className="input mb-1.5" value={val} onChange={(e) => { setVal(e.target.value); setErr('') }} />
      <label className="label" htmlFor="ed-reason">{t('edit.reason')} *</label>
      <textarea id="ed-reason" className="input mb-1" rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} placeholder={t('edit.reasonHint')} />
      <p className="text-xs text-ink-3">{t('edit.logged', { who: person(state, state.currentUser)?.name ?? '' })}</p>
      {sent && sent.status !== 'draft' && <p className="mt-1 text-sm text-red">{t('edit.errSent')}</p>}
      {err && <p role="alert" className="mt-1 text-sm text-red">{err}</p>}
    </Dialog>
  )
}

function ReviewDialog({ stop, onClose }: { stop: Stop; onClose: () => void }) {
  const { t } = useI18n()
  const { dispatch, toast } = useStore()
  const [action, setAction] = useState<'bill' | 'waive'>('bill')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const save = () => {
    if (reason.trim().length < 8) return setErr(t('edit.errReason'))
    dispatch({ t: 'review', stopId: stop.id, action, reason: reason.trim() }); toast(t('edit.saved')); onClose()
  }
  return (
    <Dialog title={t('stop.decide')} onClose={onClose} footer={<><button className="btn" onClick={onClose}>{t('common.cancel')}</button><button className="btn btn-primary" onClick={save}>{t('edit.save')}</button></>}>
      <fieldset className="mb-1.5 space-y-0.5">
        <label className="flex min-h-[40px] items-center gap-1"><input type="radio" checked={action === 'bill'} onChange={() => setAction('bill')} />{t('stop.reviewBillOpt')}</label>
        <label className="flex min-h-[40px] items-center gap-1"><input type="radio" checked={action === 'waive'} onChange={() => setAction('waive')} />{t('stop.reviewWaiveOpt')}</label>
      </fieldset>
      <label className="label" htmlFor="rv-reason">{t('edit.reason')} *</label>
      <textarea id="rv-reason" className="input" rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} />
      {err && <p role="alert" className="mt-1 text-sm text-red">{err}</p>}
    </Dialog>
  )
}

