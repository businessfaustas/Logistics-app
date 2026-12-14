import { useState } from 'react'
import { LayoutGrid, Rows3 } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { Link } from '../lib/router'
import { TimeAxis, WaitBar, axisFor } from '../components/WaitBar'
import { TruckArt, toneOf } from '../components/TruckArt'
import { Rise, Stagger } from '../components/motion'
import { CalcTag, Empty, PageHeader, Section } from '../components/ui'
import { calcFor, clientOf, person, siteOf, stopsOnSite, truckOf } from '../lib/selectors'
import { MIN, durClock, durHM, hhmm } from '../lib/time'
import { money } from '../lib/format'
import type { Calc } from '../lib/types'

export function Board() {
  const { t, tp } = useI18n()
  const { state } = useStore()
  const now = useNow(1000)
  const [view, setView] = useState<'cards' | 'timeline'>('cards')
  const on = stopsOnSite(state).map((s) => ({ s, c: calcFor(state, s, now) }))
  const rank = (x: (typeof on)[number]) => (x.c.state === 'billable' ? 0 : x.c.state === 'review' ? 1 : x.c.state === 'no_rate' ? 2 : 3)
  on.sort((a, b) => rank(a) - rank(b) || b.c.cents - a.c.cents)
  const planned = state.stops.filter((s) => !s.arrived).sort((a, b) => a.slot - b.slot)
  const times = on.flatMap(({ s, c }) => [s.slot, s.arrived!.at, c.freeEndsAt ?? now])
  const axis = axisFor([...times, now + 90 * MIN], 30, 6)
  const running = on.filter((x) => x.c.state === 'billable')
  const total = running.reduce((a, x) => a + x.c.cents, 0)

  const charge = (c: Calc, card = false) => {
    const freeLeft = c.freeEndsAt !== null ? c.freeEndsAt - now : 0
    if (c.state === 'billable') return (
      <>
        <p className="font-cond text-2xl font-semibold text-amber-ink" aria-label={t('board.chargeNow')}>{money(c.cents)}</p>
        <p className="text-xs text-ink-3">{durHM(c.billableMin)} h · {t('board.nextStep', { time: durClock(Math.max(0, (c.nextStepAt ?? now) - now)) })}</p>
      </>)
    if (c.state === 'within_free') return (
      <><p className="font-cond text-lg font-semibold">{t('board.freeLeft', { time: durClock(freeLeft) })}</p><p className="text-xs text-ink-3">{t('board.freeEnds', { time: hhmm(c.freeEndsAt ?? now) })}</p></>)
    if (c.state === 'review') return <>{!card && <CalcTag calc={c} />}<p className="text-xs text-ink-3">{t('board.late', { time: durHM(c.lateMin) })}</p></>
    if (c.state === 'no_rate') return <>{!card && <CalcTag calc={c} />}<p className="mt-0.5 text-xs text-ink-3">{t('board.overFree', { time: durHM(c.billableRawMin) })}</p></>
    return card ? null : <CalcTag calc={c} />
  }

  return (
    <div>
      <PageHeader title={t('nav.board')}
        sub={on.length === 0 ? t('board.none') : t('board.summary', { n: on.length, trucks: tp('truck', on.length), m: running.length, amount: money(total) })}
        actions={
          <div role="group" aria-label={t('board.view')} className="inline-flex rounded-full border border-rule-strong bg-paper p-px">
            <button aria-pressed={view === 'cards'} onClick={() => setView('cards')} className={`flex min-h-[32px] items-center gap-0.5 rounded-full px-1.5 text-xs font-medium ${view === 'cards' ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-mist'}`}><LayoutGrid size={14} />{t('board.viewCards')}</button>
            <button aria-pressed={view === 'timeline'} onClick={() => setView('timeline')} className={`flex min-h-[32px] items-center gap-0.5 rounded-full px-1.5 text-xs font-medium ${view === 'timeline' ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-mist'}`}><Rows3 size={14} />{t('board.viewTimeline')}</button>
          </div>
        } />

      {on.length === 0 ? <Empty title={t('board.none')} hint={t('board.noneHint')} /> : view === 'cards' ? (
        <Stagger as="ul" className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {on.map(({ s, c }) => {
            const client = clientOf(state, s.clientId), site = siteOf(state, s.siteId)
            const pct = c.freeMin > 0 && c.clockStart !== null ? Math.max(0, Math.min(1, (now - c.clockStart) / (c.freeMin * MIN))) : 1
            const over = c.state === 'billable'
            return (
              <Rise as="li" key={s.id} layout className="card p-2">
                <div className="mb-1 flex items-center justify-between gap-1">
                  <CalcTag calc={c} />
                  <span className="text-xs text-ink-3">{t('board.since', { time: hhmm(s.arrived!.at) })}</span>
                </div>
                <TruckArt truckId={s.truckId} className="mb-1" height={150} cols={6} rows={2} pct={over ? 1 : pct} tone={toneOf(c.state)}
                  label={over ? `+${durHM(c.billableRawMin)}` : `${Math.round(pct * 100)}%`} sub={over ? t('board.overShort') : t('board.freeUsed')} />
                <div className="flex items-baseline justify-between gap-1">
                  <Link to={`/trucks/${s.truckId}`} className="font-cond text-xl font-semibold hover:underline">{truckOf(state, s.truckId)?.plate}</Link>
                  <span className="truncate text-sm text-ink-3">{person(state, s.driverId)?.name}</span>
                </div>
                <p className="truncate text-sm">{site.name}</p>
                <p className="mb-1.5 truncate text-xs text-ink-3">{client.name}</p>
                <TimeAxis axis={axis} className="mb-0.5" />
                <WaitBar calc={c} axis={axis} now={now} size="row" />
                <div className="mt-1.5 flex items-end justify-between gap-1 border-t border-rule pt-1.5"><div>{charge(c, true)}</div></div>
              </Rise>
            )
          })}
        </Stagger>
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden items-end border-b border-rule bg-mist px-2 py-0.5 md:grid md:grid-cols-[240px_1fr_176px] md:gap-2">
            <span className="font-cond text-xs font-semibold uppercase text-ink-3">{t('board.truck')}</span>
            <div><TimeAxis axis={axis} /></div>
            <span className="text-right font-cond text-xs font-semibold uppercase text-ink-3">{t('board.charge')}</span>
          </div>
          <Stagger as="ul">
            {on.map(({ s, c }) => {
              const client = clientOf(state, s.clientId), site = siteOf(state, s.siteId)
              return (
                <Rise as="li" key={s.id} layout className="border-b border-rule px-2 py-1.5 last:border-b-0 md:grid md:grid-cols-[240px_1fr_176px] md:items-center md:gap-2">
                  <div className="min-w-0">
                    <Link to={`/trucks/${s.truckId}`} className="font-cond text-md font-semibold underline-offset-2 hover:underline">{truckOf(state, s.truckId)?.plate}</Link>
                    <span className="ml-1 text-xs text-ink-3">{person(state, s.driverId)?.name}</span>
                    <p className="truncate text-sm">{site.name}</p>
                    <p className="truncate text-xs text-ink-3">{client.name}</p>
                    <p className="text-xs text-ink-3">{t('board.since', { time: hhmm(s.arrived!.at) })}</p>
                  </div>
                  <div className="my-1 md:my-0">
                    <div className="md:hidden"><TimeAxis axis={axis} className="mb-0.5" /></div>
                    <WaitBar calc={c} axis={axis} now={now} size="row" nowLine />
                  </div>
                  <div className="md:text-right">{charge(c)}</div>
                </Rise>
              )
            })}
          </Stagger>
        </div>
      )}
      <p className="mb-3 mt-1 text-xs text-ink-3">{t('board.legend')}</p>

      <Section title={t('board.planned')} sub={t('board.plannedSub')}>
        {planned.length === 0 ? <p className="text-sm text-ink-3">{t('board.noPlanned')}</p> : (
          <div className="overflow-x-auto"><table className="ledger min-w-[560px]">
            <thead><tr><th>{t('board.truck')}</th><th>{t('field.site')}</th><th>{t('field.client')}</th><th>{t('bar.slot')}</th><th /></tr></thead>
            <tbody>{planned.map((s) => {
              const dt = s.slot - now
              return (
                <tr key={s.id}>
                  <td className="font-semibold"><Link to={`/trucks/${s.truckId}`} className="hover:underline">{truckOf(state, s.truckId)?.plate}</Link></td>
                  <td>{siteOf(state, s.siteId).name}</td><td>{clientOf(state, s.clientId).name}</td>
                  <td>{hhmm(s.slot)}</td>
                  <td className="text-ink-3">{dt > 0 ? t('board.in', { time: durHM(Math.ceil(dt / MIN)) }) : t('board.overdueArrival', { time: durHM(Math.floor(-dt / MIN)) })}</td>
                </tr>
              )
            })}</tbody></table></div>
        )}
      </Section>
    </div>
  )
}
