import { calcFor, clientOf, person, rulesOf, siteOf, stopOf, truckOf } from './selectors'
import { evidenceFor } from './evidence'
import type { Claim, State } from './types'

/** Everything a client or a court-minded accountant would ask for, in one file. Photos are listed, not embedded. */
export function evidencePackage(s: State, claim: Claim, now: number) {
  const stop = stopOf(s, claim.stopId), site = siteOf(s, stop.siteId), client = clientOf(s, stop.clientId)
  const calc = calcFor(s, stop, claim.sentAt ?? now)
  const stamp = (x: typeof stop.arrived) => x && {
    time: new Date(x.at).toISOString(), recordedBy: person(s, x.by)?.name ?? x.by, source: x.source, device: x.device,
    phoneTime: new Date(x.recordedAt).toISOString(), receivedByServer: x.receivedAt === null ? null : new Date(x.receivedAt).toISOString(),
    position: x.lat === undefined ? null : { lat: x.lat, lng: x.lng, accuracyM: x.accuracyM, simulated: !!x.simulatedGps },
  }
  return {
    note: 'Prototype export. GPS positions marked simulated are not real measurements.',
    claim: { no: claim.no, status: claim.status, createdAt: new Date(claim.createdAt).toISOString(), history: claim.history.map((h) => ({ at: new Date(h.at).toISOString(), by: h.by, event: h.text })) },
    client: { name: client.name, contractRef: client.contractRef ?? null },
    site: { name: site.name, address: site.address, geofenceM: site.radiusM ?? 250 },
    truck: truckOf(s, stop.truckId)?.plate, driver: person(s, stop.driverId)?.name, tripNo: stop.tripNo, cmrNo: stop.cmrNo,
    times: { slot: new Date(stop.slot).toISOString(), arrived: stamp(stop.arrived), left: stamp(stop.left) },
    manualEdits: stop.edits, delayReasons: stop.delayReasons, notes: stop.notes,
    photos: stop.photos.map((p) => ({ kind: p.kind, takenAt: new Date(p.takenAt).toISOString(), receivedByServer: p.receivedAt !== null })),
    signature: stop.signature ? { name: stop.signature.name, at: new Date(stop.signature.at).toISOString() } : null,
    evidenceChecklist: evidenceFor(stop, site).items,
    terms: rulesOf(s, stop),
    calculation: calc.lines,
    amountCents: calc.cents,
  }
}
