import { calcStop } from './calc'
import { DEFAULT_POLICY } from './reminders'
import { mergeRules } from './presets'
import { DAY, HOUR, MIN, startOfDay, vilnius, weekday, parts } from './time'
import type { Claim, Client, Company, Person, Photo, Site, Stamp, State, Stop, Template, Truck } from './types'

export const SCHEMA_VERSION = 6

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const company: Company = {
  name: 'Pajūrio Vežėjai UAB',
  address: 'Taikos pr. 61, LT-91184 Klaipėda, Lithuania',
  vatId: 'LT100000000001',
  regNo: '300000001',
  iban: 'LT00 0000 0000 0000 0000',
  bank: 'Sample Bank AB',
  email: 'buhalterija@pajurio-vezejai.example',
  phone: '+370 46 000 000',
}

export const people: Person[] = [
  { id: 'u1', name: 'Rasa Mikalauskienė', role: 'owner' },
  { id: 'u2', name: 'Gediminas Rimkus', role: 'dispatcher' },
  { id: 'u3', name: 'Ieva Vaitkutė', role: 'accountant' },
  { id: 'd1', name: 'Jonas Petrauskas', role: 'driver', phone: '+370 600 00001', truckId: 't1', lang: 'lt' },
  { id: 'd2', name: 'Tomas Kazlauskas', role: 'driver', phone: '+370 600 00002', truckId: 't2', lang: 'lt' },
  { id: 'd3', name: 'Andrius Stankevičius', role: 'driver', phone: '+370 600 00003', truckId: 't3', lang: 'lt' },
  { id: 'd4', name: 'Mindaugas Jankauskas', role: 'driver', phone: '+370 600 00004', truckId: 't4', lang: 'lt' },
  { id: 'd5', name: 'Vytautas Butkus', role: 'driver', phone: '+370 600 00005', truckId: 't5', lang: 'lt' },
  { id: 'd6', name: 'Darius Paulauskas', role: 'driver', phone: '+370 600 00006', truckId: 't6', lang: 'lt' },
  { id: 'd7', name: 'Oleksandr Kovalenko', role: 'driver', phone: '+370 600 00007', truckId: 't1', lang: 'en' },
  { id: 'd8', name: 'Rimas Grigas', role: 'driver', phone: '+370 600 00008', truckId: 't3', lang: 'lt' },
]

export const trucks: Truck[] = [
  { id: 't1', plate: 'KLN 214', model: 'Volvo FH 460' },
  { id: 't2', plate: 'KLN 318', model: 'Scania R 450' },
  { id: 't3', plate: 'KLR 407', model: 'DAF XF 480' },
  { id: 't4', plate: 'KLR 552', model: 'MAN TGX 18.470' },
  { id: 't5', plate: 'KMB 631', model: 'Volvo FH 500' },
  { id: 't6', plate: 'KMB 745', model: 'Mercedes Actros 1845' },
]

export const clients: Client[] = [
  { id: 'c1', name: 'Šilutės Baldai UAB', address: 'Lietuvininkų g. 40, LT-99138 Šilutė', vatId: 'LT100000000002', email: 'apskaita@silutes-baldai.example', contact: 'Ingrida Vaitkutė', country: 'LT', contractRef: 'Transport agreement 2025-03, clause 7.2',
    rules: { freeMin: 120, ratePerHour: 30, stepMin: 30, dailyCap: 240, graceMin: 30, paymentDays: 30 } },
  { id: 'c2', name: 'Nordkraft Foods GmbH', address: 'Billstraße 118, 20539 Hamburg', vatId: 'DE000000002', email: 'kreditoren@nordkraft-foods.example', contact: 'Jens Brandt', country: 'DE', contractRef: 'Framework agreement HH-2024-118, annex B',
    rules: { freeMin: 180, ratePerHour: 38, stepMin: 60, dailyCap: 300, graceMin: 15, paymentDays: 45 } },
  { id: 'c3', name: 'Kurzeme Pārtika SIA', address: 'Ostas iela 14, Liepāja, LV-3401', vatId: 'LV000000003', email: 'rekini@kurzeme-partika.example', contact: 'Laima Ozola', country: 'LV', contractRef: 'Rate sheet 2026, section 4',
    rules: { freeMin: 120, ratePerHour: 28, stepMin: 15, dailyCap: null, graceMin: 30, paymentDays: 30 } },
  { id: 'c4', name: 'Mazovia Metal Sp. z o.o.', address: 'ul. Przemysłowa 7, 09-400 Płock', vatId: 'PL0000000004', email: 'faktury@mazovia-metal.example', contact: 'Piotr Wiśniewski', country: 'PL', contractRef: 'Order terms PM-26, item 9',
    rules: { freeMin: 60, ratePerHour: 35, stepMin: 60, dailyCap: 200, graceMin: 15, paymentDays: 30 } },
  { id: 'c5', name: 'Tallinna Puit OÜ', address: 'Sauga tee 3, Pärnu 80042', vatId: 'EE000000005', email: 'arved@tallinna-puit.example', contact: 'Mart Tamm', country: 'EE',
    rules: { freeMin: 120, ratePerHour: null, stepMin: 30, dailyCap: null, graceMin: 30, paymentDays: 30 } },
]

export const sites: Site[] = [
  { id: 's1', clientId: 'c1', name: 'Šilutė factory, dock 2', address: 'Lietuvininkų g. 40, Šilutė', city: 'Šilutė', lat: 55.3505, lng: 21.4829 },
  { id: 's2', clientId: 'c1', name: 'Klaipėda terminal', address: 'Nemuno g. 8, Klaipėda', city: 'Klaipėda', lat: 55.6935, lng: 21.1487 },
  { id: 's3', clientId: 'c2', name: 'Hamburg-Billbrook cold store', address: 'Billstraße 118, Hamburg', city: 'Hamburg', lat: 53.5312, lng: 10.0703 },
  { id: 's4', clientId: 'c2', name: 'Bremen distribution centre', address: 'Hansestraße 30, Bremen', city: 'Bremen', lat: 53.0793, lng: 8.8017, rules: { freeMin: 240, ratePerHour: 42 } },
  { id: 's5', clientId: 'c3', name: 'Liepāja port depot', address: 'Ostas iela 14, Liepāja', city: 'Liepāja', lat: 56.5106, lng: 21.0111 },
  { id: 's6', clientId: 'c4', name: 'Płock steel yard', address: 'ul. Przemysłowa 7, Płock', city: 'Płock', lat: 52.5468, lng: 19.7064 },
  { id: 's7', clientId: 'c5', name: 'Pärnu sawmill', address: 'Sauga tee 3, Pärnu', city: 'Pärnu', lat: 58.3859, lng: 24.4971 },
]

export const template: Template = {
  subject: 'Waiting time claim {claimNo} – {site}',
  body: 'Dear {contact},\n\nOur truck {plate} waited at {site} on {date} (CMR {cmr}, trip {trip}). Waiting time beyond the free period agreed in our contract is {billable}, amount {amount}.\n\nThe attached claim shows the recorded times, the calculation and the photos taken on site. Payment is due by {dueDate}.\n\nIf you see a difference in the times, please reply with your own record and we will check it.',
  footer: 'Pajūrio Vežėjai UAB · Taikos pr. 61, LT-91184 Klaipėda',
}

const DELAYS = ['dock_busy', 'goods_not_ready', 'no_paperwork', 'no_staff', 'gate_queue', 'slow_loading']
const GPS_DEV = ['Driver app · Android 14', 'Driver app · iOS 18', 'Driver app · Android 13']
const SITE_WAIT: Record<string, [number, number]> = {
  s1: [70, 230], s2: [50, 170], s3: [170, 400], s4: [100, 230], s5: [80, 210], s6: [130, 350], s7: [110, 300],
}
const SITE_OF_CLIENT: Record<string, string[]> = { c1: ['s1', 's2'], c2: ['s3', 's4'], c3: ['s5'], c4: ['s6'], c5: ['s7'] }
const CLIENT_SEQ = [0, 1, 2, 0, 3, 1, 4, 2, 0, 3, 1, 0, 2, 4, 1, 3, 0, 1, 2, 3, 0, 4, 1, 2, 0, 3, 1, 0, 4, 2, 1, 3]
const SLOTS: [number, number][] = [[6, 0], [7, 0], [8, 0], [9, 30], [11, 0], [13, 0], [14, 30]]

export function buildState(now: number): State {
  const r = rng(20261211)
  const today = startOfDay(now)
  const days: number[] = []
  for (let k = 1; k <= 62; k++) { const d = startOfDay(today - k * DAY + 6 * HOUR); if (weekday(d) !== 0 && weekday(d) !== 6) days.push(d) }
  days.reverse()

  let pid = 1, tripSeq = 380, cmrSeq = 70412, eid = 1
  const driversOf = (truckId: string) => people.filter((p) => p.truckId === truckId).map((p) => p.id)

  const mkStamp = (at: number, by: string, site: Site, opts: Partial<Stamp> = {}): Stamp => ({
    at, by, source: 'driver-app', device: GPS_DEV[Math.floor(r() * GPS_DEV.length)],
    lat: site.lat + (r() - 0.5) * 0.0018, lng: site.lng + (r() - 0.5) * 0.0026, accuracyM: 6 + Math.round(r() * 16),
    recordedAt: at, receivedAt: at + 4000 + Math.round(r() * 20000), simulatedGps: true, ...opts,
  })
  const mkPhoto = (kind: Photo['kind'], at: number, by: string, receivedAt: number | null): Photo => ({ id: `ph${pid++}`, kind, takenAt: at, by, receivedAt })

  const stops: Stop[] = []
  const HIST = 32

  for (let i = 0; i < HIST; i++) {
    const day = days[Math.round((i * (days.length - 1)) / (HIST - 1))]
    const ci = CLIENT_SEQ[i % CLIENT_SEQ.length]
    const client = clients[ci]
    const siteIds = SITE_OF_CLIENT[client.id]
    const site = sites.find((s) => s.id === siteIds[i % siteIds.length])!
    const truck = trucks[i % 6]
    const drivers = driversOf(truck.id)
    const driverId = drivers[i % drivers.length]
    const [sh, sm] = SLOTS[(i * 3 + ci) % SLOTS.length]
    const p = parts(day)
    const slot = vilnius(p.y, p.mo, p.d, sh, sm)
    let off = Math.round(-25 + r() * 37)
    const [w0, w1] = SITE_WAIT[site.id]
    const wait = Math.round((w0 + r() * (w1 - w0)) / 5) * 5
    let late: 'pending' | 'waive' | 'bill' | null = null
    if (i === 6 && client.id !== 'c5') late = 'pending'
    if (i === 13) late = 'waive'
    if (i === 21) late = 'bill'
    if (late) off = client.rules.graceMin + 40 + Math.round(r() * 40)
    const arrivedAt = slot + off * MIN
    const leftAt = Math.max(arrivedAt, slot) + wait * MIN

    const arrivedStamp = mkStamp(arrivedAt, driverId, site)
    const leftStamp = mkStamp(leftAt, driverId, site)
    // offline cases: stamps written on the phone, received hours later
    if (i === 11 || i === 18) {
      arrivedStamp.receivedAt = arrivedAt + 2 * HOUR + 40 * MIN
      leftStamp.receivedAt = leftAt + 55 * MIN
    }
    const stop: Stop = {
      id: `st${i + 1}`, tripNo: `T-26-${String(++tripSeq).padStart(4, '0')}`, cmrNo: `LT ${String(++cmrSeq).padStart(7, '0')}`,
      kind: sh < 11 ? 'loading' : 'unloading', clientId: client.id, siteId: site.id, truckId: truck.id, driverId, slot,
      arrived: arrivedStamp, left: leftStamp, photos: [], notes: [], delayReasons: [], edits: [],
    }
    if (i !== 20) stop.photos.push(mkPhoto('cmr', leftAt - 4 * MIN, driverId, leftAt + 15000))
    if (r() < 0.55) stop.photos.push(mkPhoto('cargo', arrivedAt + 6 * MIN, driverId, arrivedAt + 3 * MIN * 10))
    if (wait > 150) stop.delayReasons.push(DELAYS[Math.floor(r() * DELAYS.length)])
    if (wait > 240 && r() < 0.7) stop.notes.push({ id: `n${pid++}`, at: arrivedAt + 90 * MIN, by: driverId, text: 'Foreman says goods not yet staged. Waiting at dock 2.' })
    if (i === 9) {
      const tapped = leftAt + 38 * MIN
      leftStamp.at = leftAt; leftStamp.recordedAt = tapped; leftStamp.receivedAt = tapped + 9000
      stop.edits.push({ id: `e${eid++}`, at: tapped + 2 * HOUR, by: 'u2', field: 'left', from: tapped, to: leftAt, reason: 'Driver tapped Left 38 min after leaving the gate. Time confirmed by phone call and the gate receipt photographed on the CMR.' })
      leftStamp.source = 'driver-app'
    }
    if (late === 'waive') stop.review = { action: 'waive', by: 'u1', at: leftAt + 3 * HOUR, reason: 'Driver was late because of a ferry delay. Not claimed, keeps relations with the site.' }
    if (late === 'bill') stop.review = { action: 'bill', by: 'u1', at: leftAt + 3 * HOUR, reason: 'Client confirmed by email that the slot was moved; late arrival accepted.' }
    stops.push(stop)
  }

  // ---- stops on site now ----
  const live = (id: string, ci: number, siteId: string, truckId: string, driverId: string, kind: Stop['kind'], slotAgoMin: number, arrAgoMin: number, extra: Partial<Stop> = {}) => {
    const site = sites.find((s) => s.id === siteId)!
    const slot = Math.round((now - slotAgoMin * MIN) / MIN) * MIN
    const at = Math.round((now - arrAgoMin * MIN) / MIN) * MIN
    const stop: Stop = {
      id, tripNo: `T-26-${String(++tripSeq).padStart(4, '0')}`, cmrNo: `LT ${String(++cmrSeq).padStart(7, '0')}`, kind,
      clientId: clients[ci].id, siteId, truckId, driverId, slot, arrived: mkStamp(at, driverId, site),
      left: null, photos: [], notes: [], delayReasons: [], edits: [], ...extra,
    }
    stops.push(stop)
    return stop
  }
  const l1 = live('st33', 0, 's1', 't1', 'd1', 'loading', 235, 230)
  l1.photos.push(mkPhoto('cmr', now - 215 * MIN, 'd1', now - 214 * MIN))
  l1.delayReasons.push('goods_not_ready')
  live('st34', 1, 's3', 't2', 'd2', 'unloading', 80, 75)
  const l3 = live('st35', 2, 's5', 't3', 'd3', 'unloading', 150, 145)
  l3.photos.push(mkPhoto('cmr', now - 120 * MIN, 'd3', now - 119 * MIN))
  l3.photos.push(mkPhoto('cargo', now - 12 * MIN, 'd3', null)) // taken with no signal
  l3.arrived!.receivedAt = now - 144 * MIN
  live('st36', 3, 's6', 't5', 'd5', 'loading', 180, 80)
  live('st37', 4, 's7', 't6', 'd6', 'loading', 165, 160)

  // ---- planned ----
  const planned = (id: string, ci: number, siteId: string, truckId: string, driverId: string, kind: Stop['kind'], slotInMin: number) => {
    stops.push({
      id, tripNo: `T-26-${String(++tripSeq).padStart(4, '0')}`, cmrNo: `LT ${String(++cmrSeq).padStart(7, '0')}`, kind,
      clientId: clients[ci].id, siteId, truckId, driverId, slot: Math.round((now + slotInMin * MIN) / (15 * MIN)) * 15 * MIN,
      arrived: null, left: null, photos: [], notes: [], delayReasons: [], edits: [],
    })
  }
  planned('st38', 1, 's4', 't4', 'd4', 'unloading', 35)
  planned('st39', 0, 's2', 't4', 'd4', 'loading', 300)
  planned('st40', 2, 's5', 't1', 'd7', 'loading', 420)

  // ---- extra evidence, drawn from its own generator so the rest of the demo data does not move ----
  const r2 = rng(5150)
  const RECEIVERS = ['K. Jankūnas', 'M. Oleszek', 'J. Brandt', 'A. Ozols', 'T. Tamm', 'S. Vaitkus', 'P. Nowak']
  stops.forEach((st) => {
    if (!st.left || st.id === 'st21') return
    if (r2() < 0.7) st.signature = { name: RECEIVERS[Math.floor(r2() * RECEIVERS.length)], at: st.left.at - 2 * MIN, by: st.driverId, receivedAt: st.left.receivedAt }
    if (r2() < 0.45) st.photos.push(mkPhoto('doc', st.left.at - 3 * MIN, st.driverId, st.left.receivedAt))
  })

  // ---- claims ----
  const claims: Claim[] = []
  const eligible = stops
    .filter((s) => s.left)
    .filter((s) => calcStop(s, mergeRules(clients.find((c) => c.id === s.clientId)!.rules, sites.find((x) => x.id === s.siteId)!.rules), now).state === 'billable')
    .sort((a, b) => a.left!.at - b.left!.at)
  const ruleOf = (s: Stop) => mergeRules(clients.find((c) => c.id === s.clientId)!.rules, sites.find((x) => x.id === s.siteId)!.rules)
  const payDelay: Record<string, number> = { c1: -4, c2: 9, c3: 0, c4: 24 }
  const n = eligible.length
  let seq = 0
  let disputedC2 = false
  const MISSED = new Set([3, 5, 8, 9])
  let firstC4 = true, secondC4 = true
  eligible.forEach((s, k) => {
    if (k >= n - 4) return // waiting to be claimed
    if (MISSED.has(k)) return // never claimed in time: shows what forgotten claims cost
    const c = calcStop(s, ruleOf(s), now)
    const rules = ruleOf(s)
    const created = s.left!.at + 3 * HOUR
    const claim: Claim = {
      id: `cl${++seq}`, no: '', stopId: s.id, clientId: s.clientId, status: 'draft', createdAt: created, message: '', reminders: [], history: [{ at: created, by: 'u2', text: 'created' }],
    }
    if (k >= n - 7) { claims.push(claim); return }
    const sentAt = startOfDay(s.left!.at + DAY) + 9 * HOUR + 30 * MIN + (k % 4) * 7 * MIN
    claim.sentAt = sentAt
    claim.dueAt = sentAt + rules.paymentDays * DAY
    claim.amountCents = c.cents
    claim.billableMin = c.billableMin
    claim.status = 'sent'
    claim.history.push({ at: sentAt, by: 'u2', text: 'sent' })
    if (sentAt + DAY < now) claim.history.push({ at: sentAt + DAY + 3 * HOUR, by: 'client', text: 'received' })
    const dispute = (reason: string, daysAfter: number) => {
      claim.status = 'disputed'; claim.reason = reason
      claim.history.push({ at: sentAt + daysAfter * DAY, by: 'u2', text: 'disputed' })
    }
    if (s.clientId === 'c4' && firstC4) { firstC4 = false; dispute('Client says unloading started at 10:00 by their gate log and rejects the first hour. Evidence sent, awaiting their reply.', 5) }
    else if (s.clientId === 'c4' && secondC4) {
      secondC4 = false
      claim.status = 'written_off'; claim.reason = 'Client refused after two reminders. Written off by the owner; rate to be renegotiated.'
      claim.history.push({ at: sentAt + 40 * DAY, by: 'u1', text: 'written_off' })
    }
    else if (s.clientId === 'c2' && !disputedC2 && k > 6) { disputedC2 = true; dispute('Client asks for the CMR with the dock stamp. Original photo sent again.', 12) }
    else {
      const paidAt = sentAt + (rules.paymentDays + (payDelay[s.clientId] ?? 0)) * DAY
      if (paidAt <= now) {
        claim.status = 'paid'; claim.paidAt = paidAt; claim.paidCents = c.cents
        claim.history.push({ at: paidAt - 2 * DAY, by: 'client', text: 'approved' })
        claim.history.push({ at: paidAt, by: 'u1', text: 'paid' })
      } else if (claim.dueAt < now && (k % 2 === 0)) {
        claim.reminders.push({ at: claim.dueAt + 3 * DAY, by: 'u2', simulated: true })
        claim.history.push({ at: claim.dueAt + 3 * DAY, by: 'u2', text: 'reminder' })
      }
    }
    claims.push(claim)
  })
  claims.sort((a, b) => a.createdAt - b.createdAt)
  claims.forEach((cl, i) => { cl.no = `LG-${parts(cl.createdAt).y}-${String(i + 1).padStart(4, '0')}` })

  return {
    version: SCHEMA_VERSION, lang: 'en', clockOffsetMin: 0, phoneOffline: false, currentUser: 'u2', driverId: 'd4',
    company, people, trucks, clients, sites, stops, claims, template, reminderPolicy: DEFAULT_POLICY, claimWindowDays: 45, autoDraft: true,
  }
}

export const personName = (s: State, id: string) => s.people.find((p) => p.id === id)?.name ?? id
