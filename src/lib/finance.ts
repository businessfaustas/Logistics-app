import { DAY, monthKey } from './time'
import { rows } from './selectors'
import type { State } from './types'

/** Days before the claim window closes at which an unclaimed stop counts as "at risk". */
export const RISK_DAYS = 14

export interface AtRiskItem { stopId: string; cents: number; daysLeft: number }

export interface Finance {
  recoveredThisMonth: number
  recoveredThisMonthN: number
  recoveredLastMonth: number
  atRisk: number               // billable, not yet sent, window closes within RISK_DAYS
  atRiskItems: AtRiskItem[]
  lost: number                 // missed (window passed, never sent) + written off
  lostMissed: number
  lostWrittenOff: number
  lostItems: AtRiskItem[]
}

/**
 * Money definitions, shared by every screen:
 *  recovered this month = amounts of claims marked paid, paid date in the current calendar month
 *  at risk              = billable stops with no sent claim whose claim window closes within RISK_DAYS days
 *  lost (estimate)      = billable stops with no sent claim after the window closed + claims written off
 *  window               = State.claimWindowDays after departure (an assumption; check contract and country)
 */
export function finance(s: State, now: number): Finance {
  const mk = monthKey(now)
  const prev = monthKey(now - 31 * DAY)
  let recoveredThisMonth = 0, recoveredThisMonthN = 0, recoveredLastMonth = 0, lostWrittenOff = 0
  for (const c of s.claims) {
    if (c.status === 'paid' && c.paidAt) {
      const v = c.paidCents ?? c.amountCents ?? 0
      if (monthKey(c.paidAt) === mk) { recoveredThisMonth += v; recoveredThisMonthN++ }
      else if (monthKey(c.paidAt) === prev) recoveredLastMonth += v
    }
    if (c.status === 'written_off') lostWrittenOff += c.amountCents ?? 0
  }
  const atRiskItems: AtRiskItem[] = [], lostItems: AtRiskItem[] = []
  for (const r of rows(s, now)) {
    if (!r.stop.left || r.calc.state !== 'billable' || (r.claim && r.claim.status !== 'draft')) continue
    const daysLeft = Math.ceil((r.stop.left.at + s.claimWindowDays * DAY - now) / DAY)
    const item = { stopId: r.stop.id, cents: r.calc.cents, daysLeft }
    if (daysLeft < 0) lostItems.push(item)
    else if (daysLeft <= RISK_DAYS) atRiskItems.push(item)
  }
  atRiskItems.sort((a, b) => a.daysLeft - b.daysLeft)
  const sum = (a: AtRiskItem[]) => a.reduce((x, i) => x + i.cents, 0)
  const lostMissed = sum(lostItems)
  return {
    recoveredThisMonth, recoveredThisMonthN, recoveredLastMonth,
    atRisk: sum(atRiskItems), atRiskItems, lost: lostMissed + lostWrittenOff, lostMissed, lostWrittenOff, lostItems,
  }
}

/** The one recovery-rate definition: recovered ÷ claimed. `ofRecoverable` is recovered ÷ everything the terms say is owed. */
export function rates(b: { claimed: number; recovered: number; potential: number }) {
  return {
    rate: b.claimed > 0 ? b.recovered / b.claimed : null,
    ofRecoverable: b.potential > 0 ? b.recovered / b.potential : null,
    capture: b.potential > 0 ? b.claimed / b.potential : null,
  }
}
