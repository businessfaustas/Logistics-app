import { MIN, HOUR, hhmm, durHM } from './time'
import { euro, money } from './format'
import type { Calc, CalcLine, Rules, Stop } from './types'

/**
 * The one place where waiting time becomes money.
 *  - Clock starts at the later of actual arrival and booked slot.
 *  - Billable = waiting − free time, rounded UP to the billing step.
 *  - Arrival later than slot + grace: "review", never billed automatically.
 *  - No agreed rate: time is recorded, no charge is invented.
 *  - Daily cap applies per started 24 h of billable time.
 */
export function calcStop(stop: Stop, rules: Rules, now: number): Calc {
  const arrived = stop.arrived?.at ?? null
  const left = stop.left?.at ?? null
  const slot = stop.slot
  const base: Calc = {
    state: 'planned', running: false, slot, arrived, end: null, clockStart: null, lateMin: 0, earlyMin: 0, waitMin: 0,
    freeMin: rules.freeMin, billableRawMin: 0, billableMin: 0, stepMin: rules.stepMin, rate: rules.ratePerHour,
    rawCents: 0, capCents: null, cappedBy: false, cents: 0, freeEndsAt: null, nextStepAt: null, lines: [],
  }
  if (arrived === null) return base

  const running = left === null
  const end = left ?? Math.max(now, arrived)
  const clockStart = Math.max(arrived, slot)
  const lateMin = Math.max(0, Math.floor((arrived - slot) / MIN))
  const earlyMin = Math.max(0, Math.floor((slot - arrived) / MIN))
  const waitMin = end > clockStart ? Math.floor((end - clockStart) / MIN) : 0
  const rawMin = Math.max(0, waitMin - rules.freeMin)
  const billableMin = Math.ceil(rawMin / rules.stepMin) * rules.stepMin
  const rate = rules.ratePerHour
  const rawCents = rate === null ? 0 : Math.round((billableMin / 60) * rate * 100)
  const periods = Math.max(1, Math.ceil(rawMin / 1440))
  const capCents = rules.dailyCap === null ? null : Math.round(rules.dailyCap * 100) * periods
  const cappedBy = capCents !== null && rawCents > capCents
  const gross = cappedBy ? (capCents as number) : rawCents

  const late = arrived > slot + rules.graceMin * MIN
  let state: Calc['state']
  let cents = gross
  if (rate === null) { state = 'no_rate'; cents = 0 }
  else if (late && !stop.review) { state = 'review'; cents = 0 }
  else if (late && stop.review?.action === 'waive') { state = 'waived'; cents = 0 }
  else if (billableMin > 0) state = 'billable'
  else state = 'within_free'

  const freeEndsAt = clockStart + rules.freeMin * MIN
  const nextStepAt = running ? clockStart + (rules.freeMin + billableMin) * MIN + MIN : null

  const lines: CalcLine[] = []
  lines.push({ key: 'slot', value: hhmm(slot) })
  lines.push({ key: 'arrived', value: hhmm(arrived), formula: lateMin > 0 ? `+${durHM(lateMin)} vs ${hhmm(slot)}` : earlyMin > 0 ? `−${durHM(earlyMin)} vs ${hhmm(slot)}` : undefined })
  lines.push({ key: 'clock', value: hhmm(clockStart), formula: `max(${hhmm(arrived)}, ${hhmm(slot)})` })
  lines.push({ key: running ? 'now' : 'left', value: hhmm(end) })
  lines.push({ key: 'wait', value: durHM(waitMin), formula: `${hhmm(end)} − ${hhmm(clockStart)}` })
  lines.push({ key: 'free', value: `−${durHM(rules.freeMin)}`, formula: `${rules.freeMin} min` })
  lines.push({ key: 'over', value: durHM(rawMin), formula: `${durHM(waitMin)} − ${durHM(rules.freeMin)}` })
  lines.push({ key: 'step', value: durHM(billableMin), formula: `ceil(${rawMin} / ${rules.stepMin}) × ${rules.stepMin} min` })
  if (rate !== null) {
    lines.push({ key: 'rate', value: `${euro(rate)}/h` })
    lines.push({ key: 'raw', value: money(rawCents), formula: `${durHM(billableMin)} h × ${euro(rate)}` })
    if (capCents !== null) lines.push({ key: 'cap', value: cappedBy ? money(capCents) : '—', formula: `${euro(rules.dailyCap as number)} × ${periods}` })
  }
  lines.push({ key: 'total', value: state === 'billable' ? money(cents) : state === 'no_rate' ? '—' : state === 'review' ? '—' : money(cents) })

  return { ...base, state, running, arrived, end, clockStart, lateMin, earlyMin, waitMin, billableRawMin: rawMin, billableMin, rate, rawCents, capCents, cappedBy, cents, freeEndsAt, nextStepAt, lines }
}

export const isRunningBillable = (c: Calc) => c.running && c.state === 'billable'
export const hoursLabel = (min: number) => `${(min / 60).toFixed(1)} h`
export { HOUR }
