import { useEffect, useRef, useState } from 'react'
import { Check, Minus, ShieldAlert, ShieldCheck, ShieldHalf, X } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { evidenceFor, type Evidence } from '../lib/evidence'
import { dateTime } from '../lib/time'
import type { Signature, Site, Stop } from '../lib/types'

/** Strength is always shown with an icon and a word, never by colour alone. */
export function EvidenceBadge({ ev, className = '' }: { ev: Evidence; className?: string }) {
  const { t } = useI18n()
  const Icon = ev.level === 'strong' ? ShieldCheck : ev.level === 'fair' ? ShieldHalf : ShieldAlert
  const tone = ev.level === 'strong' ? 'border-accent bg-accent-tint text-accent' : ev.level === 'fair' ? 'border-rule-strong bg-mist text-ink-2' : 'border-dashed border-ink-3 bg-paper text-ink-2'
  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border px-1 py-px text-xs font-medium ${tone} ${className}`} title={t('ev.title')}>
      <Icon size={13} aria-hidden />{t(`ev.level.${ev.level}` as Key)} · {ev.score}/{ev.max}
    </span>
  )
}

export function EvidenceChecklist({ stop, site }: { stop: Stop; site: Site }) {
  const { t } = useI18n()
  const ev = evidenceFor(stop, site)
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-1"><EvidenceBadge ev={ev} /><span className="text-xs text-ink-3">{t('ev.hint')}</span></div>
      <ul className="grid gap-x-3 gap-y-0.5 sm:grid-cols-2">
        {ev.items.map((i) => (
          <li key={i.key} className="flex items-start gap-1 text-sm">
            {i.na ? <Minus size={16} className="mt-0.5 shrink-0 text-ink-4" aria-hidden /> : i.ok ? <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden /> : <X size={16} className="mt-0.5 shrink-0 text-ink-2" aria-hidden />}
            <span className={i.na ? 'text-ink-4' : i.ok ? '' : 'text-ink-2'}>
              {t(`ev.item.${i.key}` as Key)}
              <span className="block text-xs text-ink-3">{i.na ? t('ev.na') : i.ok ? (i.detail ? t('ev.okDetail', { d: i.detail, r: site.radiusM ?? 250 }) : t('ev.ok')) : i.key === 'gps_in' || i.key === 'gps_out' ? (i.detail ? t('ev.outside', { d: i.detail, r: site.radiusM ?? 250 }) : t('ev.noFix')) : t('ev.missing')}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A hand-drawn sample squiggle when the demo signature has no image. */
export function SignatureView({ sig, who }: { sig: Signature; who?: string }) {
  const { t } = useI18n()
  return (
    <figure className="inline-block">
      <div className="flex h-[72px] w-[200px] items-center justify-center rounded-lg border border-rule bg-paper">
        {sig.dataUrl ? <img src={sig.dataUrl} alt={t('ev.sigAlt', { name: sig.name })} className="max-h-full max-w-full" /> : (
          <svg viewBox="0 0 200 72" className="h-full w-full" role="img" aria-label={t('ev.sigAlt', { name: sig.name })}>
            <path d="M18 46 C30 18 44 18 40 40 S52 56 64 30 S78 46 92 34 S110 22 118 40 S140 50 150 28 S166 34 182 30" fill="none" stroke="#14213D" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M16 56 H184" stroke="#D3D9E1" strokeWidth="1" />
          </svg>
        )}
      </div>
      <figcaption className="mt-0.5 text-xs text-ink-3"><b className="text-ink-2">{sig.name}</b> · {dateTime(sig.at)}{who ? ` · ${who}` : ''}{!sig.dataUrl ? ` · ${t('photo.sample')}` : ''}</figcaption>
    </figure>
  )
}

export function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const { t } = useI18n()
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [empty, setEmpty] = useState(true)
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#14213D'
  }, [])
  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * ref.current!.width, y: ((e.clientY - r.top) / r.height) * ref.current!.height }
  }
  const down = (e: React.PointerEvent) => { drawing.current = true; ref.current!.setPointerCapture(e.pointerId); const ctx = ref.current!.getContext('2d')!; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y) }
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; const ctx = ref.current!.getContext('2d')!; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke() }
  const up = () => { if (!drawing.current) return; drawing.current = false; setEmpty(false); onChange(ref.current!.toDataURL('image/png')) }
  const clear = () => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setEmpty(true); onChange(null) }
  return (
    <div>
      <canvas ref={ref} width={600} height={220} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className="h-[110px] w-full touch-none rounded-lg border-2 border-ink bg-paper" role="img" aria-label={t('ev.padLabel')} />
      <div className="mt-0.5 flex items-center justify-between text-sm text-ink-2"><span>{empty ? t('ev.padHint') : ''}</span><button type="button" className="btn btn-sm" onClick={clear} disabled={empty}>{t('ev.padClear')}</button></div>
    </div>
  )
}
