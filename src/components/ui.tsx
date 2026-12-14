import { useEffect, useId, useRef } from 'react'
import { X, AlertTriangle, WifiOff } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import type { Calc, ClaimStatus, CalcState, Photo } from '../lib/types'
import { dateTime, hhmm, isoDate } from '../lib/time'

export function Dialog({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const { t } = useI18n()
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    el?.querySelector<HTMLElement>('[data-autofocus], textarea, input, select, button')?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && el) {
        const f = Array.from(el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((x) => !x.hasAttribute('disabled'))
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); prev?.focus() }
  }, [onClose])
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} className={`pop-in max-h-[92vh] w-full overflow-auto rounded-lg border border-rule bg-paper shadow-pop ${wide ? 'sm:max-w-[720px]' : 'sm:max-w-[520px]'}`}>
        <div className="flex items-center justify-between border-b border-ink px-2 py-1.5">
          <h2 id={id}>{title}</h2>
          <button className="flex h-5 w-5 items-center justify-center hover:bg-mist" onClick={onClose} aria-label={t('common.close')}><X size={18} /></button>
        </div>
        <div className="p-2">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-1 border-t border-rule bg-mist px-2 py-1.5">{footer}</div>}
      </div>
    </div>
  )
}

const claimTone: Record<ClaimStatus, string> = {
  draft: 'border-ink-3 text-ink-2 bg-paper',
  sent: 'border-ink bg-ink text-paper',
  disputed: 'border-red bg-red text-paper',
  paid: 'border-green bg-green text-paper',
  written_off: 'border-ink-4 text-ink-3 bg-mist line-through',
}
export function ClaimTag({ status }: { status: ClaimStatus }) {
  const { t } = useI18n()
  return <span className={`inline-block whitespace-nowrap rounded-full border px-1.5 font-cond text-xs font-semibold uppercase ${claimTone[status]}`} style={{ letterSpacing: '.04em' }}>{t(`status.${status}` as Key)}</span>
}
export function OverdueTag({ days }: { days: number }) {
  const { t, tp } = useI18n()
  return <span className="inline-block whitespace-nowrap rounded-full border border-red bg-red-tint px-1.5 font-cond text-xs font-semibold text-red">{t('claims.overdueBy', { n: days, days: tp('day', days) })}</span>
}

const calcTone: Record<CalcState, string> = {
  planned: 'border-rule-strong text-ink-3',
  within_free: 'border-ink-4 text-ink-2',
  billable: 'border-amber bg-amber-tint text-amber-ink',
  review: 'border-amber border-dashed text-amber-ink',
  waived: 'border-ink-4 text-ink-3',
  no_rate: 'border-ink-3 text-ink-2',
}
export function CalcTag({ calc }: { calc: Calc }) {
  const { t } = useI18n()
  return <span className={`inline-block whitespace-nowrap rounded-full border px-1.5 font-cond text-xs font-semibold uppercase ${calcTone[calc.state]}`} style={{ letterSpacing: '.04em' }}>{t(`calc.state.${calc.state}` as Key)}</span>
}

export function Pending({ children }: { children?: React.ReactNode }) {
  const { t } = useI18n()
  return <span className="inline-flex items-center gap-0.5 border border-ink-3 px-0.5 font-cond text-2xs font-semibold uppercase text-ink-2"><WifiOff size={12} />{children ?? t('sync.pending')}</span>
}
export function EditedTag() {
  const { t } = useI18n()
  return <span className="inline-block border border-amber-ink bg-amber-tint px-0.5 font-cond text-2xs font-semibold uppercase text-amber-ink">{t('edit.edited')}</span>
}

/** CMR-style numbered field. */
export function Field({ no, label, children, className = '' }: { no: string | number; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`cmr-field ${className}`}>
      <span className="no">{no}</span>
      <span className="lbl">{label}</span>
      <div className="pl-3 text-sm">{children}</div>
    </div>
  )
}

/** Rubber-stamp style date and time block. */
export function StampBox({ label, at, edited, small }: { label: string; at: number; edited?: boolean; small?: boolean }) {
  return (
    <span className={`stamp ${edited ? 'stamp-edited' : ''}`}>
      <span className="text-2xs font-semibold uppercase" style={{ letterSpacing: '.08em' }}>{label}</span>
      <span className={`${small ? 'text-md' : 'text-xl'} font-semibold`}>{hhmm(at)}</span>
      <span className="text-2xs">{isoDate(at)}</span>
    </span>
  )
}

export function Skeleton({ rows = 6 }: { rows?: number }) {
  const { t } = useI18n()
  return (
    <div role="status" aria-live="polite" className="p-3">
      <span className="sr-only">{t('state.loading')}</span>
      <div className="mb-2 h-3 w-30 bg-mist-2" />
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="mb-1 h-3 border-b border-rule bg-mist" style={{ width: `${100 - (i % 3) * 8}%` }} />)}
    </div>
  )
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-rule-strong bg-paper p-4 text-left">
      <p className="font-cond text-md font-semibold">{title}</p>
      {hint && <p className="mt-0.5 max-w-[560px] text-sm text-ink-3">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorPanel({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return (
    <div role="alert" className="flex gap-1.5 border border-red bg-red-tint p-2">
      <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red" />
      <div>
        <p className="font-cond text-md font-semibold text-red">{title}</p>
        {detail && <p className="mt-0.5 text-sm text-ink-2">{detail}</p>}
        {action && <div className="mt-1.5">{action}</div>}
      </div>
    </div>
  )
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1>{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-ink-3">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-1">{actions}</div>}
    </div>
  )
}

export function Section({ title, sub, actions, children, no }: { title: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode; no?: number }) {
  return (
    <section className="card mb-3 p-3">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1">
        <h2 className="flex items-baseline gap-1">{no !== undefined && <span className="font-cond text-xs font-semibold text-ink-3">{no}</span>}{title}</h2>
        <div className="flex items-center gap-1">{sub && <span className="text-xs text-ink-3">{sub}</span>}{actions}</div>
      </div>
      {children}
    </section>
  )
}

export function Toasts({ items }: { items: { id: number; msg: string }[] }) {
  return (
    <div aria-live="polite" className="no-print pointer-events-none fixed bottom-2 left-2 right-2 z-[60] flex flex-col items-start gap-1 sm:left-auto sm:right-3 sm:items-end">
      {items.map((x) => <div key={x.id} className="pop-in pointer-events-auto max-w-[480px] border border-ink bg-ink px-2 py-1 text-sm text-paper">{x.msg}</div>)}
    </div>
  )
}

/** Sample CMR sheet drawn in SVG when no real photo exists. Marked as a sample. */
export function SheetImage({ cmrNo, kind, className = '' }: { cmrNo: string; kind: Photo['kind']; className?: string }) {
  const { t } = useI18n()
  return (
    <svg viewBox="0 0 120 160" className={className} role="img" aria-label={`${kind === 'cmr' ? 'CMR' : kind === 'doc' ? t('photo.doc') : t('photo.cargo')} ${cmrNo}`}>
      <rect width="120" height="160" fill="#F3F5F8" />
      <rect x="6" y="6" width="108" height="148" fill="#fff" stroke="#14213D" strokeWidth="1" />
      {kind === 'cmr' || kind === 'doc' ? (
        <>
          <text x="10" y="17" fontSize="7" fontWeight="600" fill="#14213D">{kind === 'doc' ? 'DOC' : 'CMR'}</text>
          <text x="36" y="17" fontSize="5" fill="#3B475E">{cmrNo}</text>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x="10" y={24 + i * 22} width="48" height="18" fill="none" stroke="#3B475E" strokeWidth=".6" />
              <rect x="62" y={24 + i * 22} width="48" height="18" fill="none" stroke="#3B475E" strokeWidth=".6" />
              <text x="12" y={30 + i * 22} fontSize="4" fill="#3B475E">{i * 2 + 1}</text>
              <text x="64" y={30 + i * 22} fontSize="4" fill="#3B475E">{i * 2 + 2}</text>
              <line x1="14" y1={36 + i * 22} x2="50" y2={36 + i * 22} stroke="#9AA5B5" strokeWidth=".5" />
              <line x1="66" y1={36 + i * 22} x2="100" y2={36 + i * 22} stroke="#9AA5B5" strokeWidth=".5" />
            </g>
          ))}
          <rect x="66" y="118" width="40" height="26" fill="none" stroke="#14213D" strokeWidth="1.2" strokeDasharray="0" />
          <rect x="68" y="120" width="36" height="22" fill="none" stroke="#14213D" strokeWidth=".5" />
          <text x="86" y="133" fontSize="5" fontWeight="600" textAnchor="middle" fill="#14213D">STAMP</text>
        </>
      ) : (
        <>
          <rect x="16" y="40" width="88" height="60" fill="none" stroke="#3B475E" strokeWidth=".8" />
          {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={20 + c * 21} y={44 + r * 18} width="17" height="14" fill="none" stroke="#9AA5B5" strokeWidth=".6" />))}
          <text x="60" y="118" fontSize="5" textAnchor="middle" fill="#3B475E">{t('photo.cargo')}</text>
        </>
      )}
      <text x="60" y="152" fontSize="4.5" textAnchor="middle" fill="#566176">{t('photo.sample')}</text>
    </svg>
  )
}

export function PhotoThumb({ photo, cmrNo, size = 'md' }: { photo: Photo; cmrNo: string; size?: 'md' | 'lg' }) {
  const w = size === 'lg' ? 'w-[112px]' : 'w-[56px]'
  return photo.dataUrl
    ? <img src={photo.dataUrl} alt={photo.kind} className={`${w} border border-ink-3 object-cover`} style={{ aspectRatio: '3/4' }} />
    : <SheetImage cmrNo={cmrNo} kind={photo.kind} className={`${w} border border-ink-3`} />
}

export function when(ms: number) { return dateTime(ms) }
