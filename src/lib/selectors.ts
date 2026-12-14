import { calcStop } from './calc'
import { DAY, MIN } from './time'
import { mergeRules } from './presets'
import type { Calc, Claim, Client, Rules, Site, State, Stop } from './types'

export const clientOf = (s: State, id: string): Client => s.clients.find((c) => c.id === id)!
export const siteOf = (s: State, id: string): Site => s.sites.find((x) => x.id === id)!
export const stopOf = (s: State, id: string): Stop => s.stops.find((x) => x.id === id)!
export const person = (s: State, id: string) => s.people.find((p) => p.id === id)
export const truckOf = (s: State, id: string) => s.trucks.find((t) => t.id === id)
export const claimOfStop = (s: State, stopId: string): Claim | undefined => s.claims.find((c) => c.stopId === stopId)

/** Client terms, overridden by anything agreed for this specific site. */
export function rulesOf(s: State, stop: Stop): Rules {
  return mergeRules(clientOf(s, stop.clientId).rules, siteOf(s, stop.siteId).rules)
}
export const hasOverride = (site: Site) => !!site.rules && Object.keys(site.rules).length > 0

export function calcFor(s: State, stop: Stop, now: number): Calc {
  return calcStop(stop, rulesOf(s, stop), now)
}

/** Draft claims follow the live calculation; sent claims keep the figure that was sent. */
export function claimCents(s: State, c: Claim, now: number): number {
  if (c.status === 'draft') return calcFor(s, stopOf(s, c.stopId), now).cents
  return c.amountCents ?? 0
}
export const isOpen = (c: Claim) => c.status === 'sent' || c.status === 'disputed'
export function overdueDays(c: Claim, now: number): number {
  if (!isOpen(c) || !c.dueAt || now <= c.dueAt) return 0
  return Math.max(1, Math.floor((now - c.dueAt) / DAY))
}
export const daysToPay = (c: Claim) => (c.paidAt && c.sentAt ? Math.round((c.paidAt - c.sentAt) / DAY) : null)

export function stopsOnSite(s: State) { return s.stops.filter((x) => x.arrived && !x.left) }
export function unsynced(s: State) {
  const items: { stopId: string; what: 'arrived' | 'left' | 'photo' | 'signature'; at: number }[] = []
  for (const st of s.stops) {
    if (st.arrived && st.arrived.receivedAt === null) items.push({ stopId: st.id, what: 'arrived', at: st.arrived.recordedAt })
    if (st.left && st.left.receivedAt === null) items.push({ stopId: st.id, what: 'left', at: st.left.recordedAt })
    for (const p of st.photos) if (p.receivedAt === null) items.push({ stopId: st.id, what: 'photo', at: p.takenAt })
    if (st.signature && st.signature.receivedAt === null) items.push({ stopId: st.id, what: 'signature', at: st.signature.at })
  }
  return items
}

export interface Row { stop: Stop; calc: Calc; claim?: Claim; client: Client; site: Site }
export function rows(s: State, now: number): Row[] {
  return s.stops.map((stop) => ({ stop, calc: calcFor(s, stop, now), claim: claimOfStop(s, stop.id), client: clientOf(s, stop.clientId), site: siteOf(s, stop.siteId) }))
}

/** Completed stops that are billable and have no claim yet. */
export function readyToClaim(r: Row[]) { return r.filter((x) => x.stop.left && x.calc.state === 'billable' && !x.claim) }

export const nextStopFor = (s: State, driverId: string) =>
  s.stops.filter((x) => x.driverId === driverId && !x.left).sort((a, b) => a.slot - b.slot)[0]

export const minutesLabel = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
export { MIN }
