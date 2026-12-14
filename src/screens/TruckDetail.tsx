import { useEffect, useState } from 'react'
import { ArrowLeft, FilePlus2, FileText, ExternalLink } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { go, Link, useQuery } from '../lib/router'
import { axisFor, TimeAxis, WaitBar } from '../components/WaitBar'
import { CalcTag, ClaimTag, ErrorPanel, Section } from '../components/ui'
import { EvidenceBadge, EvidenceChecklist } from '../components/EvidencePanel'
import { TruckArt, toneOf } from '../components/TruckArt'
import { calcFor, claimOfStop, clientOf, hasOverride, person, rulesOf, siteOf } from '../lib/selectors'
import { evidenceFor } from '../lib/evidence'
import { dateTime, durHM, MIN } from '../lib/time'
import { euro, money } from '../lib/format'

/** One page per truck: spot the problem, see why, and turn it into a claim without leaving. */
export function TruckDetail({ id }: { id: string }) {
  const { t } = useI18n()
  const { state, dispatch, toast } = useStore()
  const now = useNow(1000)
  const q = useQuery()
  const [pending, setPending] = useState<string | null>(null)
  const truck = state.trucks.find((x) => x.id === id)
  const stops = state.stops.filter((s) => s.truckId === id && s.arrived).sort((a, b) => b.arrived!.at - a.arrived!.at)
  const stop = stops.find((s) => s.id === q.get('stop')) ?? stops.find((s) => !s.left) ?? stops[0]
  const claim = stop ? claimOfStop(state, stop.id) : undefined
  useEffect(() => { if (pending && claim) { go(`/claims/${claim.id}`); setPending(null) } }, [pending, claim])
  if (!truck) return <ErrorPanel title={t('state.notFound')} action={<Link to="/board" className="btn">{t('nav.board')}</Link>} />
  if (!stop) return <div><Link to="/board" className="mb-1 inline-flex items-center gap-0.5 text-sm text-ink-2"><ArrowLeft size={16} />{t('truck.back')}</Link><h1>{truck.plate}</h1><p className="mt-2 text-sm text-ink-3">{t('truck.none')}</p></div>

  const client = clientOf(state, stop.clientId), site = siteOf(state, stop.siteId)
  const calc = calcFor(state, stop, now)
  const r = rulesOf(state, stop)
  const ev = evidenceFor(stop, site)
  const axis = axisFor([stop.slot, stop.arrived?.at ?? stop.slot, calc.end ?? stop.slot, calc.freeEndsAt ?? stop.slot, calc.clockStart ? calc.clockStart + (calc.freeMin + calc.billableMin) * MIN : stop.slot])
  const canCreate = !!stop.left && calc.state === 'billable' && !claim
  const onSite = !stop.left

  return (
    <div>
      <Link to="/board" className="mb-1 inline-flex items-center gap-0.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft size={16} />{t('truck.back')}</Link>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div><h1>{truck.plate} <span className="text-md font-normal text-ink-3">{truck.model}</span></h1>
          <p className="mt-0.5 text-sm text-ink-3">{t('truck.driver')}: {person(state, stop.driverId)?.name} · {onSite ? t('truck.current') : t('truck.latest')}: {site.name} · {client.name}</p></div>
        <div className="flex items-center gap-1"><CalcTag calc={calc} />{claim && <ClaimTag status={claim.status} />}</div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_360px]">
        <div className="grid min-w-0 gap-3">
          <Section title={t('truck.timeline')}>
            <TimeAxis axis={axis} className="mb-0.5" />
            <WaitBar calc={calc} axis={axis} now={now} size="detail" nowLine />
          </Section>
          <Section title={t('truck.evidence')} actions={<EvidenceBadge ev={ev} />}>
            <EvidenceChecklist stop={stop} site={site} />
          </Section>
          <Section title={t('truck.recent')}>
            <div className="overflow-x-auto"><table className="ledger min-w-[520px]">
              <thead><tr><th>{t('bar.arrived')}</th><th>{t('field.site')}</th><th className="num">{t('truck.potential')}</th><th /></tr></thead>
              <tbody>{stops.slice(0, 6).map((s) => { const c = calcFor(state, s, now); return (
                <tr key={s.id} className={s.id === stop.id ? 'bg-accent-tint' : ''}>
                  <td>{dateTime(s.arrived!.at)}</td><td>{siteOf(state, s.siteId).name}</td><td className="num">{c.state === 'billable' ? money(c.cents) : '—'}</td>
                  <td className="text-right"><Link to={`/trucks/${id}?stop=${s.id}`} className="text-sm text-accent underline">{t('truck.select')}</Link></td>
                </tr>) })}</tbody>
            </table></div>
          </Section>
        </div>

        <aside className="grid content-start gap-3">
          <div className="card p-2.5">
            <TruckArt truckId={stop.truckId} height={150} cols={6} rows={2} pct={calc.state === 'billable' ? 1 : Math.min(1, calc.freeMin > 0 && calc.clockStart ? (now - calc.clockStart) / (calc.freeMin * MIN) : 1)} tone={toneOf(calc.state)} label={calc.state === 'billable' ? `+${durHM(calc.billableRawMin)}` : undefined} />
          </div>
          <section className="card p-2.5" aria-label={t('truck.potential')}>
            <p className="text-sm text-ink-3">{t('truck.potential')}</p>
            <p className="font-cond text-3xl font-semibold text-amber-ink">{calc.state === 'billable' ? money(calc.cents) : '—'}</p>
            <p className="text-sm text-ink-2">{calc.state === 'billable' ? `${durHM(calc.billableMin)} h × ${r.ratePerHour === null ? '—' : euro(r.ratePerHour)}/h` : t(`calc.state.${calc.state}` as Key)}</p>
            <div className="mt-1.5 grid gap-1">
              {canCreate && <button className="btn btn-primary" onClick={() => { dispatch({ t: 'claim_create', stopIds: [stop.id] }); toast(t('toast.draftsCreated', { n: 1 })); setPending(stop.id) }}><FilePlus2 size={16} />{t('truck.createOpen')}</button>}
              {claim && <Link to={`/claims/${claim.id}`} className="btn btn-primary"><FileText size={16} />{t('truck.openClaim')} · {claim.no}</Link>}
              {!canCreate && !claim && <p className="text-sm text-ink-3">{onSite ? t('stop.claimNeedsLeft') : t('truck.noClaim')}</p>}
              <Link to={`/stops/${stop.id}`} className="btn"><ExternalLink size={16} />{t('truck.openStop')}</Link>
            </div>
          </section>
          <section className="card p-2.5">
            <h2 className="mb-0.5 text-md">{t('truck.rules')}</h2>
            <p className="text-sm text-ink-2">{t('calc.rulesUsed', { free: durHM(r.freeMin), rate: r.ratePerHour === null ? t('calc.noRate') : `${euro(r.ratePerHour)}/h`, step: r.stepMin, cap: r.dailyCap === null ? t('calc.noCap') : euro(r.dailyCap), grace: durHM(r.graceMin), term: r.paymentDays })}</p>
            <p className="mt-0.5 text-xs text-ink-3">{client.contractRef ?? '—'}{hasOverride(site) ? ` · ${t('terms.siteOwn', { site: site.name })}` : ''}</p>
          </section>
        </aside>
      </div>
    </div>
  )
}
