import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Printer, Send, Bell, Check, AlertTriangle, Ban, Download, MessageSquareReply } from 'lucide-react'
import { evidencePackage } from '../lib/package'
import { download } from '../lib/csv'
import { useI18n, type Key } from '../lib/i18n'
import { useStore, renderMessage, useNow } from '../lib/store'
import { Link } from '../lib/router'
import { axisFor, TimeAxis, WaitBar } from '../components/WaitBar'
import { ClaimTag, Dialog, ErrorPanel, OverdueTag, PhotoThumb, StampBox } from '../components/ui'
import { distanceM } from '../components/Evidence'
import { calcFor, claimCents, clientOf, hasOverride, overdueDays, person, rulesOf, siteOf, stopOf, truckOf } from '../lib/selectors'
import { evidenceFor } from '../lib/evidence'
import { SignatureView } from '../components/EvidencePanel'
import { dateTime, DAY, durHM, hhmm, isoDate, MIN } from '../lib/time'
import { euro, money } from '../lib/format'

export function ClaimPreview({ id }: { id: string }) {
  const { t } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(30000)
  const claim = state.claims.find((c) => c.id === id)
  const [msg, setMsg] = useState('')
  const [dlg, setDlg] = useState<null | 'send' | 'remind' | 'paid' | 'dispute' | 'writeoff' | 'reply'>(null)
  const [reply, setReply] = useState('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const rendered = claim ? renderMessage(state, claim, now) : null
  useEffect(() => { if (claim) setMsg(claim.message || rendered!.body) }, [claim?.id, claim?.status]) // eslint-disable-line
  if (!claim || !rendered) return <ErrorPanel title={t('state.notFound')} action={<Link to="/claims" className="btn">{t('nav.claims')}</Link>} />

  const stop = stopOf(state, claim.stopId)
  const client = clientOf(state, claim.clientId), site = siteOf(state, stop.siteId), truck = truckOf(state, stop.truckId)
  const driver = person(state, stop.driverId)
  const calc = calcFor(state, stop, claim.sentAt ?? now)
  const cents = claimCents(state, claim, now)
  const r = rulesOf(state, stop)
  const ev = evidenceFor(stop, site)
  const issued = claim.sentAt ?? now
  const due = claim.dueAt ?? issued + r.paymentDays * DAY
  const overdue = overdueDays(claim, now)
  const draft = claim.status === 'draft'
  const sendable = draft && calc.state === 'billable' && cents > 0
  const axis = axisFor([stop.slot, stop.arrived?.at ?? stop.slot, calc.end ?? stop.slot, calc.clockStart ? calc.clockStart + (calc.freeMin + calc.billableMin) * MIN : stop.slot])
  const who = (pid: string) => (pid === 'system' ? t('rem.auto') : pid === 'client' ? t('claim.byClient') : person(state, pid)?.name ?? pid)
  const edits = stop.edits

  const openReply = () => {
    const evs = ev.items.filter((i) => i.ok).map((i) => t(`ev.item.${i.key}` as Key)).join('; ') || '—'
    setReply(t('assist.body', {
      contact: client.contact, no: claim.no, amount: money(cents), reason: claim.reason ?? '—', free: String(r.freeMin / 60), rate: r.ratePerHour === null ? '—' : euro(r.ratePerHour) + '/h', step: String(r.stepMin),
      basis: client.contractRef ?? t('doc.basis'), slot: hhmm(stop.slot), arrived: stop.arrived ? `${isoDate(stop.arrived.at)} ${hhmm(stop.arrived.at)}` : '—', left: stop.left ? hhmm(stop.left.at) : '—', cmr: stop.cmrNo,
      wait: durHM(calc.waitMin) + ' h', billable: durHM(calc.billableMin) + ' h', evidence: evs, company: state.company.name,
    }))
    setDlg('reply')
  }
  const close = () => { setDlg(null); setReason(''); setErr('') }
  const needReason = () => { if (reason.trim().length < 8) { setErr(t('edit.errReason')); return false } return true }

  return (
    <div>
      <div className="no-print">
        <Link to="/claims" className="mb-1 inline-flex items-center gap-0.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft size={16} />{t('nav.claims')}</Link>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div><h1>{claim.no}</h1><p className="mt-0.5 text-sm text-ink-3">{client.name} · {site.name}</p></div>
          <div className="flex items-center gap-1"><ClaimTag status={claim.status} />{overdue > 0 && <OverdueTag days={overdue} />}</div>
        </div>
      </div>

      <div className="print-root grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
        <FitA4>
          <article className="a4 border border-ink-2 bg-paper p-6 text-[13px] leading-5 text-ink" aria-label={t('doc.title')}>
            <header className="flex items-start justify-between gap-3 border-b-2 border-ink pb-2">
              <div>
                <p className="font-cond text-2xl font-semibold">{state.company.name}</p>
                <p className="text-xs text-ink-2">{state.company.address}<br />{t('doc.vat')} {state.company.vatId} · {t('doc.regNo')} {state.company.regNo}<br />{state.company.email} · {state.company.phone}</p>
              </div>
              <div className="text-right">
                <p className="font-cond text-xs font-semibold uppercase text-ink-3" style={{ letterSpacing: '.06em' }}>{t('doc.title')}</p>
                <p className="font-cond text-2xl font-semibold">{claim.no}</p>
                <p className="text-xs text-ink-2">{t('doc.issued')} {isoDate(issued)}{draft && <span className="no-print"> ({t('doc.draftDate')})</span>}</p>
              </div>
            </header>

            <div className="mt-2 grid grid-cols-2 gap-px bg-ink-2 [&>*]:bg-paper">
              <DocField no={1} label={t('doc.from')}><b>{state.company.name}</b><br />{state.company.address}</DocField>
              <DocField no={2} label={t('doc.to')}><b>{client.name}</b><br />{client.address}<br /><span className="text-xs text-ink-2">{t('doc.vat')} {client.vatId}</span></DocField>
              <DocField no={3} label={t('field.trip')}>{stop.tripNo}</DocField>
              <DocField no={4} label={t('field.cmr')}>{stop.cmrNo}</DocField>
              <DocField no={5} label={t('field.site')}>{site.name}<br />{site.address} · {t(`kind.${stop.kind}` as Key)}</DocField>
              <DocField no={6} label={t('doc.vehicle')}>{truck?.plate} · {driver?.name}</DocField>
            </div>

            <h2 className="mb-0.5 mt-3 flex items-baseline gap-1 border-b border-rule pb-0.5 text-md"><span className="font-cond text-xs text-ink-3">7</span>{t('stop.timeline')}</h2>
            <TimeAxis axis={axis} className="mb-0.5" />
            <WaitBar calc={calc} axis={axis} now={now} size="doc" />

            <div className="mt-1.5 flex flex-wrap gap-2">
              <StampBox label={t('bar.slot')} at={stop.slot} small />
              {stop.arrived && <StampBox label={t('bar.arrived')} at={stop.arrived.at} edited={edits.some((e) => e.field === 'arrived')} small />}
              {stop.left && <StampBox label={t('bar.left')} at={stop.left.at} edited={edits.some((e) => e.field === 'left')} small />}
            </div>

            <h2 className="mb-0.5 mt-3 flex items-baseline gap-1 border-b border-rule pb-0.5 text-md"><span className="font-cond text-xs text-ink-3">8</span>{t('stop.calculation')}</h2>
            <table className="w-full text-[12px]">
              <tbody>
                {calc.lines.map((l, i) => (
                  <tr key={l.key + i} className={`border-b border-rule ${l.key === 'total' ? 'border-t-2 border-ink font-semibold' : ''}`}>
                    <td className="w-[28px] py-0.5 font-cond text-ink-3">{i + 1}</td>
                    <td className="py-0.5">{t(`calc.line.${l.key}` as Key)}</td>
                    <td className="py-0.5 text-ink-3">{l.formula}</td>
                    <td className="py-0.5 text-right">{l.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-0.5 text-[11px] text-ink-2">{t('doc.terms', { free: durHM(r.freeMin), rate: r.ratePerHour === null ? '—' : `${euro(r.ratePerHour)}/h`, step: r.stepMin, cap: r.dailyCap === null ? t('calc.noCap') : euro(r.dailyCap), grace: durHM(r.graceMin), term: r.paymentDays })}</p>
            {(client.contractRef || hasOverride(site)) && <p className="text-[11px] text-ink-2">{t('doc.basis')}: {client.contractRef ?? '—'}{hasOverride(site) ? ` · ${t('terms.siteOwn', { site: site.name })}` : ''}</p>}

            <div className="mt-2 flex items-stretch justify-between border-2 border-ink">
              <div className="p-1.5"><p className="font-cond text-xs font-semibold uppercase text-ink-3">{t('doc.amountDue')}</p><p className="font-cond text-3xl font-semibold">{money(cents)}</p></div>
              <div className="border-l-2 border-ink p-1.5 text-right"><p className="font-cond text-xs font-semibold uppercase text-ink-3">{t('doc.dueDate')}</p><p className="font-cond text-xl font-semibold">{isoDate(due)}</p><p className="text-xs text-ink-2">{t('doc.term', { n: r.paymentDays })}</p></div>
            </div>

            <h2 className="mb-0.5 mt-3 flex items-baseline gap-1 border-b border-rule pb-0.5 text-md"><span className="font-cond text-xs text-ink-3">9</span>{t('stop.evidence')}</h2>
            <table className="mb-1 w-full text-[11px]">
              <thead><tr className="border-b border-ink text-left font-cond uppercase text-ink-3"><th className="py-0.5">{t('stamp.event')}</th><th>{t('stamp.time')}</th><th>{t('stamp.by')}</th><th>{t('stamp.place')}</th></tr></thead>
              <tbody>
                {(['arrived', 'left'] as const).map((f) => { const st = stop[f]; return st ? (
                  <tr key={f} className="border-b border-rule align-top">
                    <td className="py-0.5">{t(`bar.${f}` as Key)}</td><td>{dateTime(st.at)}</td><td>{who(st.by)}<br /><span className="text-ink-3">{st.device}</span></td>
                    <td>{st.lat !== undefined && st.lng !== undefined ? <>{st.lat.toFixed(4)}, {st.lng.toFixed(4)} · {distanceM({ lat: st.lat, lng: st.lng }, site).d} m<br /><span className="text-ink-3">{t('doc.recordedAt', { time: dateTime(st.recordedAt) })} · {st.simulatedGps ? t('stamp.simulated') : t('stamp.measured')}</span></> : '—'}</td>
                  </tr>) : null })}
              </tbody>
            </table>
            {stop.photos.length > 0 ? (
              <ul className="flex flex-wrap gap-2">{stop.photos.map((p) => (
                <li key={p.id} className="w-[72px]"><PhotoThumb photo={p} cmrNo={stop.cmrNo} /><p className="text-[10px] leading-3 text-ink-2">{t(p.kind === 'cmr' ? 'photo.cmr' : p.kind === 'doc' ? 'photo.doc' : 'photo.cargo')}<br />{hhmm(p.takenAt)}</p></li>
              ))}</ul>
            ) : <p className="text-xs text-ink-3">{t('stop.noPhotos')}</p>}
            {stop.signature && <div className="mt-1.5"><p className="font-cond text-[10px] font-semibold uppercase text-ink-3">{t('ev.item.signature')}</p><SignatureView sig={stop.signature} /></div>}
            <p className="mt-1.5 text-[11px] text-ink-2"><b>{t('doc.evidenceSummary')}:</b> {ev.items.filter((i) => !i.na).map((i) => `${t(`ev.item.${i.key}` as Key)} ${i.ok ? t('common.yes') : t('common.no')}`).join(' · ')}</p>
            {edits.length > 0 && (
              <div className="mt-1.5 border border-amber-ink p-1 text-[11px]">
                <p className="font-cond font-semibold uppercase text-amber-ink">{t('doc.corrections')}</p>
                {edits.map((e) => <p key={e.id}>{dateTime(e.at)} · {who(e.by)} · {t(`bar.${e.field}` as Key)} {e.from === null ? '—' : hhmm(e.from)} → {hhmm(e.to)} · {e.reason}</p>)}
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-px bg-ink-2 [&>*]:bg-paper">
              <DocField no={10} label={t('doc.payTo')}>{state.company.name}<br />IBAN {state.company.iban}<br />{state.company.bank}</DocField>
              <DocField no={11} label={t('doc.reference')}>{claim.no}<br /><span className="text-xs text-ink-2">{rendered.footer}</span></DocField>
            </div>
            <p className="mt-2 text-[10px] text-ink-3">{t('doc.demoNote')}</p>
          </article>
        </FitA4>

        <aside className="no-print min-w-0 space-y-2">
          {draft && !sendable && <ErrorPanel title={t('claim.notSendable')} detail={t('claim.notSendableBody')} />}
          <section className="border border-ink p-2">
            <h2 className="mb-1">{t('claim.message')}</h2>
            <p className="mb-0.5 text-xs text-ink-3">{t('claim.to')}: {client.contact} &lt;{client.email}&gt;</p>
            <p className="mb-1 text-sm font-medium">{rendered.subject}</p>
            <label className="sr-only" htmlFor="msg">{t('claim.message')}</label>
            <textarea id="msg" className="input font-sans" rows={11} value={msg} disabled={!draft} onChange={(e) => { setMsg(e.target.value); dispatch({ t: 'claim_msg', id: claim.id, message: e.target.value }) }} />
            {draft && <button className="mt-0.5 text-xs underline" onClick={() => { setMsg(rendered.body); dispatch({ t: 'claim_msg', id: claim.id, message: '' }) }}>{t('claim.resetMsg')}</button>}
          </section>
          <div className="grid gap-1">
            {draft && <button className="btn btn-primary" disabled={!sendable} onClick={() => setDlg('send')}><Send size={16} />{t('claim.send')}</button>}
            <button className="btn" onClick={() => window.print()}><Printer size={16} />{t('claim.exportPdf')}</button>
            <p className="text-xs text-ink-3">{t('claim.pdfHint')}</p>
            <button className="btn" onClick={() => download(`${claim.no}-evidence.json`, JSON.stringify(evidencePackage(state, claim, now), null, 2), 'application/json')}><Download size={16} />{t('pkg.download')}</button>
            <p className="text-xs text-ink-3">{t('pkg.hint')}</p>
            {claim.status === 'disputed' && <button className="btn btn-primary" onClick={openReply}><MessageSquareReply size={16} />{t('assist.draft')}</button>}
            {(claim.status === 'sent' || claim.status === 'disputed') && (
              <>
                <button className="btn" onClick={() => setDlg('remind')}><Bell size={16} />{t('claims.remind')}</button>
                <button className="btn" onClick={() => setDlg('paid')}><Check size={16} />{t('claim.markPaid')}</button>
                {claim.status === 'sent' && <button className="btn btn-danger" onClick={() => setDlg('dispute')}><AlertTriangle size={16} />{t('claim.markDisputed')}</button>}
                <button className="btn" onClick={() => setDlg('writeoff')}><Ban size={16} />{t('claim.writeOff')}</button>
              </>
            )}
          </div>
          {claim.reason && <div className="border border-red p-1.5 text-sm"><b className="text-red">{t(`status.${claim.status}` as Key)}</b>: {claim.reason}</div>}
          <section>
            <h2 className="mb-0.5 border-b border-rule pb-0.5 text-md">{t('claim.history')}</h2>
            <ol className="relative ml-1 border-l border-rule-strong text-sm">{claim.history.map((h, i) => <li key={i} className="relative pb-1.5 pl-2"><i className="absolute -left-[5px] top-[7px] h-[9px] w-[9px] rounded-full border-2 border-paper bg-accent" /><p className="font-medium">{t(`claim.ev.${h.text}` as Key)}</p><p className="text-xs text-ink-3">{dateTime(h.at)} · {who(h.by)}</p></li>)}</ol>
            {(claim.status === 'sent' || claim.status === 'disputed') && (
              <div className="mt-1"><p className="mb-0.5 text-xs font-medium text-ink-3">{t('claim.logEvent')}</p>
                <div className="flex flex-wrap gap-0.5">{(['received', 'evidence', 'approved'] as const).map((e) => <button key={e} className="btn btn-sm" onClick={() => { dispatch({ t: 'claim_event', id: claim.id, ev: e }); toast(t(`claim.ev.${e}` as Key)) }}>{t(`claim.evLog.${e}` as Key)}</button>)}</div></div>
            )}
            {claim.reminders.length > 0 && <p className="mt-0.5 text-xs text-ink-3">{t('claim.remindersSent', { n: claim.reminders.length })} · {t('proto.simulated')}</p>}
          </section>
        </aside>
      </div>

      {dlg === 'send' && (
        <Dialog title={t('claim.sendTitle')} onClose={close} wide
          footer={<><button className="btn" onClick={close}>{t('common.cancel')}</button>
            <button className="btn btn-primary" data-autofocus onClick={() => { dispatch({ t: 'claim_send', ids: [claim.id], message: msg }); toast(t('toast.sentSim', { no: claim.no })); close() }}><Send size={16} />{t('claim.sendConfirm')}</button></>}>
          <dl className="mb-1.5 grid grid-cols-[120px_1fr] gap-y-0.5 text-sm">
            <dt className="text-ink-3">{t('claim.to')}</dt><dd>{client.contact} &lt;{client.email}&gt;</dd>
            <dt className="text-ink-3">{t('doc.amountDue')}</dt><dd className="font-semibold">{money(cents)}</dd>
            <dt className="text-ink-3">{t('doc.dueDate')}</dt><dd>{isoDate(now + r.paymentDays * DAY)} ({t('doc.term', { n: r.paymentDays })})</dd>
            <dt className="text-ink-3">{t('claim.attach')}</dt><dd>{claim.no}.pdf · {stop.photos.length} {t('stop.photosShort')}</dd>
          </dl>
          <p className="mb-0.5 text-sm font-medium">{rendered.subject}</p>
          <pre className="max-h-[200px] overflow-auto whitespace-pre-wrap border border-rule bg-mist p-1 font-sans text-sm">{msg}</pre>
          <p className="mt-1.5 border border-ink-3 p-1 text-sm">{t('claim.sendSim')}</p>
        </Dialog>
      )}
      {dlg === 'reply' && (
        <Dialog title={t('assist.title')} onClose={close} wide
          footer={<><button className="btn" onClick={close}>{t('common.cancel')}</button><button className="btn btn-primary" onClick={() => { dispatch({ t: 'claim_event', id: claim.id, ev: 'reply', note: reply }); toast(t('assist.sent')); close() }}><Send size={16} />{t('assist.send')}</button></>}>
          <p className="mb-1 border border-ink-3 p-1 text-sm">{t('assist.note')}</p>
          <label className="sr-only" htmlFor="rep">{t('assist.title')}</label>
          <textarea id="rep" className="input font-sans" rows={14} value={reply} onChange={(e) => setReply(e.target.value)} />
        </Dialog>
      )}
      {dlg === 'remind' && (
        <Dialog title={t('claims.remindTitle', { n: 1 })} onClose={close}
          footer={<><button className="btn" onClick={close}>{t('common.cancel')}</button><button className="btn btn-primary" onClick={() => { dispatch({ t: 'claim_remind', ids: [claim.id] }); toast(t('toast.remindSim', { n: 1 })); close() }}>{t('claims.remindConfirm')}</button></>}>
          <p className="text-sm">{t('claims.remindBody', { client: client.name })}</p><p className="mt-1 text-sm text-ink-3">{t('claim.sendSim')}</p>
        </Dialog>
      )}
      {dlg === 'paid' && (
        <Dialog title={t('claim.markPaid')} onClose={close} footer={<><button className="btn" onClick={close}>{t('common.cancel')}</button><button className="btn btn-primary" onClick={() => { dispatch({ t: 'claim_paid', id: claim.id, cents }); toast(t('toast.paid')); close() }}>{t('claim.confirmPaid', { amount: money(cents) })}</button></>}>
          <p className="text-sm">{t('claim.paidBody', { amount: money(cents), client: client.name })}</p>
        </Dialog>
      )}
      {(dlg === 'dispute' || dlg === 'writeoff') && (
        <Dialog title={dlg === 'dispute' ? t('claim.markDisputed') : t('claim.writeOff')} onClose={close}
          footer={<><button className="btn" onClick={close}>{t('common.cancel')}</button><button className="btn btn-danger" onClick={() => { if (!needReason()) return; dispatch({ t: dlg === 'dispute' ? 'claim_dispute' : 'claim_writeoff', id: claim.id, reason: reason.trim() }); close() }}>{t('common.confirm')}</button></>}>
          <label className="label" htmlFor="cr">{t('edit.reason')} *</label>
          <textarea id="cr" className="input" rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} />
          {err && <p role="alert" className="mt-1 text-sm text-red">{err}</p>}
        </Dialog>
      )}
    </div>
  )
}

function DocField({ no, label, children }: { no: number; label: string; children: React.ReactNode }) {
  return (
    <div className="relative px-1.5 pb-1 pt-2.5">
      <span className="absolute left-0 top-0 flex h-2 min-w-[20px] items-center justify-center border-b border-r border-ink-2 bg-mist px-0.5 font-cond text-[10px] font-semibold text-ink-2">{no}</span>
      <span className="mb-0.5 block pl-3 font-cond text-[10px] uppercase text-ink-3" style={{ letterSpacing: '.04em' }}>{label}</span>
      <div className="pl-3">{children}</div>
    </div>
  )
}

/** Scales the 794 px sheet down to the column width on screen; full size in print. */
function FitA4({ children }: { children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(1)
  const [h, setH] = useState<number | undefined>()
  useLayoutEffect(() => {
    const f = () => {
      const w = wrap.current?.clientWidth ?? 794
      const s = Math.min(1, w / 794)
      setK(s); setH((inner.current?.offsetHeight ?? 1123) * s)
    }
    f()
    const ro = new ResizeObserver(f)
    if (wrap.current) ro.observe(wrap.current)
    if (inner.current) ro.observe(inner.current)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={wrap} className="fit-wrap min-w-0" style={{ height: h }}>
      <div ref={inner} className="fit-inner" style={{ width: 794, transform: `scale(${k})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  )
}
