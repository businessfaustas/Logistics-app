export type Lang = 'en' | 'lt'
export type StopKind = 'loading' | 'unloading'
export type ClaimStatus = 'draft' | 'sent' | 'disputed' | 'paid' | 'written_off'

export interface Rules {
  freeMin: number            // free waiting time, minutes
  ratePerHour: number | null // euros per hour, null = no rate agreed
  stepMin: 15 | 30 | 60      // billing step
  dailyCap: number | null    // euros per 24 h of billable time, null = no cap
  graceMin: number           // grace for late arrival, minutes
  paymentDays: number        // payment term
}

export interface Client {
  id: string
  name: string
  address: string
  vatId: string
  email: string
  contact: string
  country: string
  rules: Rules
  contractRef?: string       // where the waiting-time terms are agreed, quoted on claims
}

export interface Site {
  id: string
  clientId: string
  name: string
  address: string
  city: string
  lat: number
  lng: number
  rules?: Partial<Rules>     // terms that differ from the client's default at this site
  radiusM?: number           // geofence used to judge GPS evidence, default 250 m
}

export interface Truck { id: string; plate: string; model: string }
export type Role = 'owner' | 'dispatcher' | 'accountant' | 'driver'
export interface Person { id: string; name: string; role: Role; phone?: string; truckId?: string; lang?: Lang }

/** One recorded moment: arrival or departure. */
export interface Stamp {
  at: number               // effective time, ms
  by: string               // person id
  source: 'driver-app' | 'dispatcher'
  device: string
  lat?: number
  lng?: number
  accuracyM?: number
  recordedAt: number       // when the phone/browser wrote it
  receivedAt: number | null // when the server got it; null = not synced yet
  simulatedGps: boolean
}

export interface Photo {
  id: string
  kind: 'cmr' | 'cargo' | 'doc'
  takenAt: number
  by: string
  dataUrl?: string          // absent for demo photos, drawn as a sample sheet
  receivedAt: number | null
}

export interface Signature {
  name: string               // who signed (receiver at the site)
  at: number
  by: string                 // person id of the driver who captured it
  dataUrl?: string           // absent for demo signatures, drawn as a sample
  receivedAt: number | null
}

export interface Note { id: string; at: number; by: string; text: string }

export interface Edit {
  id: string
  at: number
  by: string
  field: 'arrived' | 'left' | 'slot'
  from: number | null
  to: number
  reason: string
}

export interface ReviewDecision { action: 'bill' | 'waive'; by: string; at: number; reason: string }

export interface Stop {
  id: string
  tripNo: string
  cmrNo: string
  kind: StopKind
  clientId: string
  siteId: string
  truckId: string
  driverId: string
  slot: number
  arrived: Stamp | null
  left: Stamp | null
  photos: Photo[]
  signature?: Signature
  notes: Note[]
  delayReasons: string[]
  edits: Edit[]
  review?: ReviewDecision
}

export interface ClaimEvent { at: number; by: string; text: string; note?: string }

export interface Claim {
  id: string
  no: string
  stopId: string
  clientId: string
  status: ClaimStatus
  createdAt: number
  sentAt?: number
  dueAt?: number
  paidAt?: number
  paidCents?: number
  reason?: string            // dispute or write-off reason
  message: string
  amountCents?: number       // snapshot, set when sent
  billableMin?: number
  reminders: { at: number; by: string; simulated: true; auto?: boolean; step?: number }[]
  history: ClaimEvent[]
}

export interface Company {
  name: string; address: string; vatId: string; regNo: string; iban: string; bank: string; email: string; phone: string
}

export interface Template { subject: string; body: string; footer: string }

/** Days relative to the due date: negative = before, positive = after. */
export interface ReminderPolicy { enabled: boolean; mode: 'ask' | 'auto'; steps: number[] }

export interface State {
  version: number
  lang: Lang
  clockOffsetMin: number     // prototype control: shifts "now"
  phoneOffline: boolean      // prototype control: driver phone has no signal
  currentUser: string
  driverId: string
  company: Company
  people: Person[]
  trucks: Truck[]
  clients: Client[]
  sites: Site[]
  stops: Stop[]
  claims: Claim[]
  template: Template
  reminderPolicy: ReminderPolicy
  /** Days after departure after which an unclaimed stop is treated as missed. An assumption to check per contract and country. */
  claimWindowDays: number
  /** Prepare claim drafts automatically for completed billable stops. */
  autoDraft: boolean
}

export type CalcState = 'planned' | 'within_free' | 'billable' | 'review' | 'waived' | 'no_rate'

export interface CalcLine { key: string; value: string; formula?: string }

export interface Calc {
  state: CalcState
  running: boolean
  slot: number
  arrived: number | null
  end: number | null            // departure, or "now" when running
  clockStart: number | null
  lateMin: number               // minutes after slot (0 if on time/early)
  earlyMin: number
  waitMin: number               // from clock start to end
  freeMin: number
  billableRawMin: number
  billableMin: number
  stepMin: number
  rate: number | null
  rawCents: number
  capCents: number | null
  cappedBy: boolean
  cents: number                 // amount that can be claimed
  freeEndsAt: number | null
  nextStepAt: number | null
  lines: CalcLine[]
}
