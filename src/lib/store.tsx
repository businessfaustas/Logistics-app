import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { buildState, SCHEMA_VERSION } from './seed'
import { setLocale } from './format'
import { calcFor, stopOf, clientOf, siteOf, truckOf, rulesOf } from './selectors'
import { dueReminders } from './reminders'
import { DAY, MIN, isoDate } from './time'
import { durHM } from './time'
import { money } from './format'
import type { Claim, Client, Company, Lang, Photo, ReminderPolicy, Rules, Site, State, Stamp, Stop, Template, Truck, Person } from './types'

const KEY = 'logisto.v6'

export type Action =
  | { t: 'lang'; lang: Lang }
  | { t: 'clock'; min: number }
  | { t: 'offline'; on: boolean }
  | { t: 'driver'; id: string }
  | { t: 'reset'; state: State }
  | { t: 'arrive'; stopId: string; lat?: number; lng?: number; acc?: number; sim?: boolean }
  | { t: 'leave'; stopId: string; lat?: number; lng?: number; acc?: number; sim?: boolean }
  | { t: 'photo'; stopId: string; kind: Photo['kind']; dataUrl?: string }
  | { t: 'delay'; stopId: string; reasons: string[] }
  | { t: 'note'; stopId: string; text: string; by: string }
  | { t: 'sync' }
  | { t: 'edit'; stopId: string; field: 'arrived' | 'left' | 'slot'; to: number; reason: string }
  | { t: 'review'; stopId: string; action: 'bill' | 'waive'; reason: string }
  | { t: 'claim_create'; stopIds: string[]; auto?: boolean }
  | { t: 'claim_event'; id: string; ev: 'received' | 'evidence' | 'approved' | 'reply'; note?: string }
  | { t: 'settings'; patch: Partial<Pick<State, 'claimWindowDays' | 'autoDraft'>> }
  | { t: 'user'; id: string }
  | { t: 'claim_msg'; id: string; message: string }
  | { t: 'claim_send'; ids: string[]; message?: string }
  | { t: 'claim_paid'; id: string; cents: number }
  | { t: 'claim_dispute'; id: string; reason: string }
  | { t: 'claim_writeoff'; id: string; reason: string }
  | { t: 'claim_remind'; ids: string[] }
  | { t: 'client_rules'; id: string; rules: Rules }
  | { t: 'client_patch'; id: string; patch: Partial<Client> }
  | { t: 'company'; patch: Partial<Company> }
  | { t: 'template'; patch: Partial<Template> }
  | { t: 'truck_add'; truck: Truck }
  | { t: 'truck_update'; id: string; patch: Partial<Truck> }
  | { t: 'truck_remove'; id: string }
  | { t: 'person_add'; person: Person }
  | { t: 'signature'; stopId: string; name: string; dataUrl?: string }
  | { t: 'site_rules'; id: string; rules: Partial<Rules> | undefined }
  | { t: 'policy'; patch: Partial<ReminderPolicy> }
  | { t: 'reminders_run'; auto: boolean }
  | { t: 'stops_import'; stops: Stop[] }
  | { t: 'site_patch'; id: string; patch: Partial<Site> }

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const nowOf = (s: State) => Date.now() + s.clockOffsetMin * MIN

function stampFor(s: State, by: string, a: { lat?: number; lng?: number; acc?: number; sim?: boolean }): Stamp {
  const at = nowOf(s)
  return {
    at, by, source: 'driver-app', device: 'Driver app · this browser', lat: a.lat, lng: a.lng, accuracyM: a.acc,
    recordedAt: at, receivedAt: (s.phoneOffline || !navigator.onLine) ? null : at + 1500, simulatedGps: a.sim !== false,
  }
}

export function renderMessage(s: State, c: Claim, now: number) {
  const stop = stopOf(s, c.stopId), client = clientOf(s, c.clientId), site = siteOf(s, stop.siteId)
  const calc = calcFor(s, stop, now)
  const sent = c.sentAt ?? now
  const due = c.dueAt ?? sent + rulesOf(s, stop).paymentDays * DAY
  const cents = c.status === 'draft' ? calc.cents : c.amountCents ?? 0
  const vars: Record<string, string> = {
    claimNo: c.no, site: site.name, client: client.name, contact: client.contact, plate: truckOf(s, stop.truckId)?.plate ?? '',
    date: isoDate(stop.arrived?.at ?? stop.slot), cmr: stop.cmrNo, trip: stop.tripNo, billable: durHM(calc.billableMin) + ' h',
    amount: money(cents), dueDate: isoDate(due),
  }
  const fill = (x: string) => x.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m)
  return { subject: fill(s.template.subject), body: fill(s.template.body), footer: fill(s.template.footer) }
}

function reducer(s: State, a: Action): State {
  const now = nowOf(s)
  const mapStop = (id: string, f: (x: State['stops'][number]) => State['stops'][number]) => ({ ...s, stops: s.stops.map((x) => (x.id === id ? f(x) : x)) })
  const mapClaim = (id: string, f: (x: Claim) => Claim) => ({ ...s, claims: s.claims.map((x) => (x.id === id ? f(x) : x)) })
  const hist = (c: Claim, text: string): Claim => ({ ...c, history: [...c.history, { at: now, by: s.currentUser, text }] })

  switch (a.t) {
    case 'lang': return { ...s, lang: a.lang }
    case 'clock': return { ...s, clockOffsetMin: s.clockOffsetMin + a.min }
    case 'offline': return { ...s, phoneOffline: a.on }
    case 'driver': return { ...s, driverId: a.id }
    case 'reset': return a.state
    case 'arrive': return mapStop(a.stopId, (x) => (x.arrived ? x : { ...x, arrived: stampFor(s, x.driverId, a) }))
    case 'leave': return mapStop(a.stopId, (x) => (x.left || !x.arrived ? x : { ...x, left: stampFor(s, x.driverId, a) }))
    case 'photo': return mapStop(a.stopId, (x) => ({ ...x, photos: [...x.photos, { id: uid('ph'), kind: a.kind, takenAt: now, by: x.driverId, dataUrl: a.dataUrl, receivedAt: (s.phoneOffline || !navigator.onLine) ? null : now + 1500 }] }))
    case 'delay': return mapStop(a.stopId, (x) => ({ ...x, delayReasons: a.reasons }))
    case 'note': return mapStop(a.stopId, (x) => ({ ...x, notes: [...x.notes, { id: uid('n'), at: now, by: a.by, text: a.text }] }))
    case 'sync':
      return {
        ...s, stops: s.stops.map((x) => ({
          ...x,
          arrived: x.arrived && x.arrived.receivedAt === null ? { ...x.arrived, receivedAt: now } : x.arrived,
          left: x.left && x.left.receivedAt === null ? { ...x.left, receivedAt: now } : x.left,
          photos: x.photos.map((p) => (p.receivedAt === null ? { ...p, receivedAt: now } : p)),
          signature: x.signature && x.signature.receivedAt === null ? { ...x.signature, receivedAt: now } : x.signature,
        })),
      }
    case 'edit':
      return mapStop(a.stopId, (x) => {
        const cur = a.field === 'slot' ? x.slot : x[a.field]?.at ?? null
        const edits = [...x.edits, { id: uid('e'), at: now, by: s.currentUser, field: a.field, from: cur, to: a.to, reason: a.reason }]
        if (a.field === 'slot') return { ...x, slot: a.to, edits }
        const st = x[a.field]
        const stamp: Stamp = st ? { ...st, at: a.to } : { at: a.to, by: s.currentUser, source: 'dispatcher', device: 'Dispatcher · web', recordedAt: now, receivedAt: now, simulatedGps: false }
        return { ...x, [a.field]: stamp, edits }
      })
    case 'review': return mapStop(a.stopId, (x) => ({ ...x, review: { action: a.action, by: s.currentUser, at: now, reason: a.reason } }))
    case 'claim_create': {
      let claims = s.claims
      const y = new Date(now).getUTCFullYear()
      for (const id of a.stopIds) {
        if (claims.some((c) => c.stopId === id)) continue
        const st = stopOf(s, id)
        const next = claims.reduce((m, c) => Math.max(m, Number(c.no.split('-')[2]) || 0), 0) + 1
        claims = [...claims, { id: uid('cl'), no: `LG-${y}-${String(next).padStart(4, '0')}`, stopId: id, clientId: st.clientId, status: 'draft', createdAt: now, message: '', reminders: [], history: [{ at: now, by: a.auto ? 'system' : s.currentUser, text: 'created' }] }]
      }
      return { ...s, claims }
    }
    case 'claim_event': return mapClaim(a.id, (c) => ({ ...c, history: [...c.history, { at: now, by: s.currentUser, text: a.ev, ...(a.note ? { note: a.note } : {}) }], ...(a.ev === 'approved' && c.status === 'disputed' ? { status: 'sent' as const, reason: undefined } : {}) }))
    case 'settings': return { ...s, ...a.patch }
    case 'user': { const p = s.people.find((x) => x.id === a.id); return p ? { ...s, currentUser: a.id, driverId: p.role === 'driver' ? a.id : s.driverId } : s }
    case 'claim_msg': return mapClaim(a.id, (c) => ({ ...c, message: a.message }))
    case 'claim_send': {
      let next = s
      for (const id of a.ids) {
        const c = next.claims.find((x) => x.id === id)
        if (!c || c.status !== 'draft') continue
        const calc = calcFor(next, stopOf(next, c.stopId), now)
        if (calc.state !== 'billable' || calc.cents <= 0) continue
        const rules = rulesOf(next, stopOf(next, c.stopId))
        const message = a.message ?? (c.message || '')
        next = { ...next, claims: next.claims.map((x) => (x.id === id ? { ...hist(x, 'sent'), status: 'sent' as const, sentAt: now, dueAt: now + rules.paymentDays * DAY, amountCents: calc.cents, billableMin: calc.billableMin, message } : x)) }
      }
      return next
    }
    case 'claim_paid': return mapClaim(a.id, (c) => ({ ...hist(c, 'paid'), status: 'paid', paidAt: now, paidCents: a.cents }))
    case 'claim_dispute': return mapClaim(a.id, (c) => ({ ...hist(c, 'disputed'), status: 'disputed', reason: a.reason }))
    case 'claim_writeoff': return mapClaim(a.id, (c) => ({ ...hist(c, 'written_off'), status: 'written_off', reason: a.reason }))
    case 'claim_remind':
      return { ...s, claims: s.claims.map((c) => (a.ids.includes(c.id) && (c.status === 'sent' || c.status === 'disputed') ? { ...hist(c, 'reminder'), reminders: [...c.reminders, { at: now, by: s.currentUser, simulated: true as const }] } : c)) }
    case 'client_rules': return { ...s, clients: s.clients.map((c) => (c.id === a.id ? { ...c, rules: a.rules } : c)) }
    case 'client_patch': return { ...s, clients: s.clients.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) }
    case 'company': return { ...s, company: { ...s.company, ...a.patch } }
    case 'template': return { ...s, template: { ...s.template, ...a.patch } }
    case 'truck_add': return { ...s, trucks: [...s.trucks, a.truck] }
    case 'truck_update': return { ...s, trucks: s.trucks.map((t) => (t.id === a.id ? { ...t, ...a.patch } : t)) }
    case 'truck_remove': return s.stops.some((x) => x.truckId === a.id) ? s : { ...s, trucks: s.trucks.filter((t) => t.id !== a.id) }
    case 'person_add': return { ...s, people: [...s.people, a.person] }
    case 'signature': return mapStop(a.stopId, (x) => ({ ...x, signature: { name: a.name, at: now, by: x.driverId, dataUrl: a.dataUrl, receivedAt: (s.phoneOffline || !navigator.onLine) ? null : now + 1500 } }))
    case 'site_rules': return { ...s, sites: s.sites.map((x) => (x.id === a.id ? { ...x, rules: a.rules && Object.keys(a.rules).length ? a.rules : undefined } : x)) }
    case 'site_patch': return { ...s, sites: s.sites.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) }
    case 'policy': return { ...s, reminderPolicy: { ...s.reminderPolicy, ...a.patch } }
    case 'stops_import': return { ...s, stops: [...s.stops, ...a.stops] }
    case 'reminders_run': {
      const due = dueReminders(s, now)
      if (!due.length) return s
      const by = a.auto ? 'system' : s.currentUser
      return {
        ...s, claims: s.claims.map((c) => {
          const d = due.find((x) => x.claim.id === c.id)
          if (!d) return c
          return { ...hist(c, a.auto ? 'reminder_auto' : 'reminder'), reminders: [...c.reminders, { at: now, by, simulated: true as const, auto: a.auto, step: d.index }] }
        }),
      }
    }
  }
}

type Load = { state: State; error: string | null }
function load(): Load {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as State
      if (parsed.version === SCHEMA_VERSION) return { state: parsed, error: null }
    }
    return { state: buildState(Date.now()), error: null }
  } catch (e) {
    return { state: buildState(Date.now()), error: String(e) }
  }
}

interface Ctx {
  state: State
  dispatch: React.Dispatch<Action>
  now: () => number
  toast: (msg: string) => void
  toasts: { id: number; msg: string }[]
  loadError: string | null
  storageFull: boolean
  resetDemo: () => void
}
const StoreCtx = createContext<Ctx>(null as unknown as Ctx)
export const useStore = () => useContext(StoreCtx)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(load, [])
  const [state, dispatch] = useReducer(reducer, initial.state)
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([])
  const [storageFull, setStorageFull] = useState(false)
  const ref = useRef(state)
  ref.current = state
  setLocale(state.lang)

  // Real connectivity: when the browser regains signal, send whatever the phone kept.
  useEffect(() => {
    const back = () => { if (!ref.current.phoneOffline) dispatch({ t: 'sync' }) }
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); setStorageFull(false) } catch { setStorageFull(true) }
  }, [state])

  const now = useCallback(() => Date.now() + ref.current.clockOffsetMin * MIN, [])
  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])
  const resetDemo = useCallback(() => dispatch({ t: 'reset', state: { ...buildState(Date.now()), lang: ref.current.lang } }), [])

  const value = useMemo(() => ({ state, dispatch, now, toast, toasts, loadError: initial.error, storageFull, resetDemo }), [state, now, toast, toasts, initial.error, storageFull, resetDemo])
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

/** Clock that ticks; includes the prototype clock offset. */
export function useNow(everyMs = 1000) {
  const { state } = useStore()
  const [, setT] = useState(0)
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), everyMs); return () => clearInterval(i) }, [everyMs])
  return Date.now() + state.clockOffsetMin * MIN
}

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const a = () => setOn(true), b = () => setOn(false)
    window.addEventListener('online', a); window.addEventListener('offline', b)
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b) }
  }, [])
  return on
}

