import { distanceM } from './geo'
import type { Site, Stamp, Stop } from './types'

export type EvKey = 'gps_in' | 'gps_out' | 'cmr' | 'signature' | 'doc' | 'synced'
export interface EvItem { key: EvKey; ok: boolean; na: boolean; detail?: string }
export interface Evidence { items: EvItem[]; score: number; max: number; level: 'strong' | 'fair' | 'weak' }

const within = (st: Stamp | null, site: Site) => {
  if (!st || st.lat === undefined || st.lng === undefined) return { ok: false, d: null as number | null }
  const d = distanceM({ lat: st.lat, lng: st.lng }, site).d
  return { ok: d <= (site.radiusM ?? 250), d }
}

/** How well a stop would stand up if the client disputes it. Counts only what can be known now. */
export function evidenceFor(stop: Stop, site: Site): Evidence {
  const left = !!stop.left
  const a = within(stop.arrived, site), l = within(stop.left, site)
  const synced = !!stop.arrived && stop.arrived.receivedAt !== null && (!stop.left || stop.left.receivedAt !== null)
  const items: EvItem[] = [
    { key: 'gps_in', ok: a.ok, na: !stop.arrived, detail: a.d === null ? undefined : `${a.d} m` },
    { key: 'gps_out', ok: l.ok, na: !left, detail: l.d === null ? undefined : `${l.d} m` },
    { key: 'cmr', ok: stop.photos.some((p) => p.kind === 'cmr'), na: !stop.arrived },
    { key: 'signature', ok: !!stop.signature, na: !left },
    { key: 'doc', ok: stop.photos.some((p) => p.kind === 'doc'), na: !left },
    { key: 'synced', ok: synced, na: !stop.arrived },
  ]
  const live = items.filter((i) => !i.na)
  const score = live.filter((i) => i.ok).length
  const max = live.length
  const r = max ? score / max : 0
  return { items, score, max, level: r >= 0.8 ? 'strong' : r >= 0.5 ? 'fair' : 'weak' }
}
