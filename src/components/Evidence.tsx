import { useState } from 'react'
import { Camera } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { PhotoThumb, Pending, SheetImage, Dialog } from './ui'
import { dateTime } from '../lib/time'
import type { Person, Stop } from '../lib/types'

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dy = (a.lat - b.lat) * 111320
  const dx = (a.lng - b.lng) * 111320 * Math.cos((b.lat * Math.PI) / 180)
  return { dx, dy, d: Math.round(Math.hypot(dx, dy)) }
}

/** Schematic site map: no tiles are loaded, so nothing leaves the device. */
export function SiteMap({ site, arrived, left }: { site: { lat: number; lng: number; name: string }; arrived?: { lat?: number; lng?: number }; left?: { lat?: number; lng?: number } }) {
  const { t } = useI18n()
  const W = 320, H = 208, cx = W / 2, cy = H / 2, scale = 0.5 // px per metre
  const pt = (p?: { lat?: number; lng?: number }) => {
    if (!p || p.lat === undefined || p.lng === undefined) return null
    const { dx, dy } = distanceM({ lat: p.lat, lng: p.lng }, site)
    return { x: cx + dx * scale, y: cy - dy * scale }
  }
  const a = pt(arrived), l = pt(left)
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full border border-ink-2 bg-paper" role="img" aria-label={t('map.alt', { site: site.name })}>
        {Array.from({ length: 7 }).map((_, i) => <line key={`v${i}`} x1={i * 53.3} y1="0" x2={i * 53.3} y2={H} stroke="#D3D9E1" strokeWidth="1" />)}
        {Array.from({ length: 5 }).map((_, i) => <line key={`h${i}`} x1="0" y1={i * 52} x2={W} y2={i * 52} stroke="#D3D9E1" strokeWidth="1" />)}
        <circle cx={cx} cy={cy} r={200 * scale} fill="none" stroke="#566176" strokeDasharray="4 3" />
        <path d={`M${cx - 6} ${cy}h12M${cx} ${cy - 6}v12`} stroke="#14213D" strokeWidth="2" />
        <text x={cx - 8} y={cy - 8} textAnchor="end" fontSize="10" fill="#14213D" fontFamily="IBM Plex Sans Condensed">{t('map.site')}</text>
        {a && <g><circle cx={a.x} cy={a.y} r="5" fill="#14213D" /><text x={a.x + 8} y={a.y + 4} fontSize="10" fill="#14213D" fontFamily="IBM Plex Sans Condensed">{t('map.arrived')}</text></g>}
        {l && <g><rect x={l.x - 5} y={l.y - 5} width="10" height="10" fill="#fff" stroke="#14213D" strokeWidth="2" /><text x={l.x + 8} y={l.y + 4} fontSize="10" fill="#14213D" fontFamily="IBM Plex Sans Condensed">{t('map.left')}</text></g>}
        <path d={`M12 ${H - 12}h${100 * scale}`} stroke="#14213D" strokeWidth="2" /><text x="12" y={H - 18} fontSize="9" fill="#14213D">100 m</text>
        <text x={W - 6} y={H - 6} fontSize="8" textAnchor="end" fill="#566176">{t('map.note')}</text>
      </svg>
      <figcaption className="mt-0.5 text-xs text-ink-3">{t('map.caption')}</figcaption>
    </figure>
  )
}

export function PhotoGrid({ stop, people }: { stop: Stop; people: Person[] }) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  const who = (id: string) => people.find((p) => p.id === id)?.name ?? id
  if (!stop.photos.length) return <p className="flex items-center gap-1 border border-dashed border-rule-strong p-2 text-sm text-ink-3"><Camera size={16} />{t('stop.noPhotos')}</p>
  const sel = stop.photos.find((p) => p.id === open)
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {stop.photos.map((p) => (
          <li key={p.id} className="w-[132px]">
            <button className="block border border-transparent text-left hover:border-ink" onClick={() => setOpen(p.id)} aria-label={`${t(p.kind === 'cmr' ? 'photo.cmr' : 'photo.cargo')} ${dateTime(p.takenAt)}`}>
              <PhotoThumb photo={p} cmrNo={stop.cmrNo} size="lg" />
            </button>
            <p className="mt-0.5 text-xs font-medium">{t(p.kind === 'cmr' ? 'photo.cmr' : 'photo.cargo')}</p>
            <p className="text-2xs text-ink-3">{dateTime(p.takenAt)}<br />{who(p.by)}</p>
            {p.receivedAt === null && <Pending />}
          </li>
        ))}
      </ul>
      {sel && (
        <Dialog title={`${t(sel.kind === 'cmr' ? 'photo.cmr' : 'photo.cargo')} · ${dateTime(sel.takenAt)}`} onClose={() => setOpen(null)}>
          <div className="flex justify-center bg-mist p-2">
            {sel.dataUrl ? <img src={sel.dataUrl} alt="" className="max-h-[60vh]" /> : <SheetImage cmrNo={stop.cmrNo} kind={sel.kind} className="max-h-[60vh] w-auto" />}
          </div>
          <p className="mt-1 text-sm text-ink-3">{who(sel.by)} · {t('stamp.device')}</p>
        </Dialog>
      )}
    </>
  )
}
