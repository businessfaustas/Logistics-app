import { DAY, monthKey } from './time'
import { rows } from './selectors'
import type { State } from './types'

export type Range = '30' | '90' | 'all'

export interface Bucket { n: number; waitMin: number; overMin: number; potential: number; claimed: number; recovered: number; open: number; writtenOff: number; days: number[] }
const empty = (): Bucket => ({ n: 0, waitMin: 0, overMin: 0, potential: 0, claimed: 0, recovered: 0, open: 0, writtenOff: 0, days: [] })

export interface Analytics {
  total: Bucket
  unclaimed: number          // billable value with no claim sent yet (drafts included)
  unpricedMin: number        // time over free time at clients with no agreed rate
  reviewMin: number          // time waiting for a decision on late arrival
  byMonth: [string, Bucket][]
  byClient: [string, Bucket][]
  bySite: [string, Bucket][]
  rate: number | null        // recovered / claimed
  capture: number | null     // claimed / potential
}

/**
 * Definitions, used the same way on every screen:
 *  waiting     = time from the start of the clock to departure, completed stops only
 *  over free   = waiting beyond the free time agreed for that client and site
 *  potential   = money that the terms say is owed for those stops (billable stops only)
 *  claimed     = amounts of claims that were sent (sent, disputed, paid, written off)
 *  recovered   = amounts actually paid
 *  rate        = recovered / claimed
 */
export function analytics(s: State, now: number, range: Range): Analytics {
  const from = range === 'all' ? -Infinity : now - Number(range) * DAY
  const r = rows(s, now).filter((x) => x.stop.left && x.stop.arrived && x.stop.arrived.at >= from)
  const total = empty()
  const m = new Map<string, Bucket>(), c = new Map<string, Bucket>(), si = new Map<string, Bucket>()
  const get = (map: Map<string, Bucket>, k: string) => { let b = map.get(k); if (!b) { b = empty(); map.set(k, b) } return b }
  let unclaimed = 0, unpricedMin = 0, reviewMin = 0

  for (const x of r) {
    const buckets = [total, get(m, monthKey(x.stop.left!.at)), get(c, x.stop.clientId), get(si, x.stop.siteId)]
    const billable = x.calc.state === 'billable'
    const cl = x.claim
    const sent = !!cl && cl.status !== 'draft'
    const claimed = sent ? cl!.amountCents ?? 0 : 0
    const paid = cl?.status === 'paid' ? cl.paidCents ?? claimed : 0
    for (const b of buckets) {
      b.n++; b.waitMin += x.calc.waitMin; b.overMin += x.calc.billableRawMin
      if (billable) b.potential += x.calc.cents
      b.claimed += claimed; b.recovered += paid
      if (cl && (cl.status === 'sent' || cl.status === 'disputed')) b.open += claimed
      if (cl?.status === 'written_off') b.writtenOff += claimed
      if (cl?.status === 'paid' && cl.paidAt && cl.sentAt) b.days.push(Math.round((cl.paidAt - cl.sentAt) / DAY))
    }
    if (billable && !sent) unclaimed += x.calc.cents
    if (x.calc.state === 'no_rate') unpricedMin += x.calc.billableRawMin
    if (x.calc.state === 'review') reviewMin += x.calc.billableRawMin
  }
  const sorted = (map: Map<string, Bucket>, f: (a: [string, Bucket]) => number) => [...map.entries()].sort((a, b) => f(b) - f(a))
  return {
    total, unclaimed, unpricedMin, reviewMin,
    byMonth: [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    byClient: sorted(c, (e) => e[1].potential),
    bySite: sorted(si, (e) => e[1].overMin),
    rate: total.claimed > 0 ? total.recovered / total.claimed : null,
    capture: total.potential > 0 ? total.claimed / total.potential : null,
  }
}

export const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null)
