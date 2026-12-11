import rigid from '../assets/trucks/rigid.webp'
import box from '../assets/trucks/box.webp'
import van from '../assets/trucks/van.webp'

export type Tone = 'idle' | 'free' | 'billable' | 'review' | 'norate'

/** Cargo area of each vehicle photo, as fractions of the image. The overlay fills it with the share of free time used. */
const VEHICLES = {
  rigid: { src: rigid, w: 640, h: 221, area: { l: 0.21, r: 0.94, t: 0.03, b: 0.64 } },
  box: { src: box, w: 640, h: 332, area: { l: 0.29, r: 0.99, t: 0.03, b: 0.72 } },
  van: { src: van, w: 640, h: 269, area: { l: 0.4, r: 0.97, t: 0.04, b: 0.74 } },
} as const
type Kind = keyof typeof VEHICLES
const BY_TRUCK: Record<string, Kind> = { t1: 'rigid', t2: 'rigid', t3: 'box', t4: 'van', t5: 'rigid', t6: 'box' }
const KINDS: Kind[] = ['rigid', 'box', 'van']
export const vehicleFor = (truckId: string): Kind => BY_TRUCK[truckId] ?? KINDS[[...truckId].reduce((a, c) => a + c.charCodeAt(0), 0) % 3]

export function TruckArt({ truckId, pct, tone, label, sub, className = '' }: { truckId: string; pct: number; tone: Tone; label?: string; sub?: string; className?: string }) {
  const v = VEHICLES[vehicleFor(truckId)]
  const p = Math.max(0, Math.min(1, pct))
  const fill = tone === 'billable' ? '#E8A43A' : tone === 'review' ? '#FBF0DC' : tone === 'norate' ? '#566176' : tone === 'free' ? '#9AA5B5' : 'transparent'
    const a = v.area
  return (
    <div className={`flex justify-center ${className}`} role="img" aria-label={[label, sub].filter(Boolean).join(' ')}>
      <div className="relative" style={{ height: 136, aspectRatio: `${v.w}/${v.h}` }}>
        <img src={v.src} alt="" className="absolute inset-0 h-full w-full select-none" style={{ mixBlendMode: 'multiply' }} draggable={false} />
        <div className="absolute" style={{ left: `${a.l * 100}%`, top: `${a.t * 100}%`, width: `${(a.r - a.l) * 100}%`, height: `${(a.b - a.t) * 100}%` }}>
          <div className="h-full" style={{ width: `${p * 100}%`, background: fill, mixBlendMode: 'multiply' }} />
          {tone === 'review' && <div className="absolute inset-0 border border-dashed border-amber" />}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="rounded-lg bg-paper/90 px-1.5 py-0.5 text-center leading-none text-ink">
              {label && <span className="block font-cond text-xl font-semibold">{label}</span>}
              {sub && <span className="mt-0.5 block text-2xs text-ink-2">{sub}</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function toneOf(state: string): Tone {
  return state === 'billable' ? 'billable' : state === 'review' ? 'review' : state === 'no_rate' ? 'norate' : state === 'within_free' ? 'free' : 'idle'
}
