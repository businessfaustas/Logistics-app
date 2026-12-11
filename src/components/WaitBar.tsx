import { HOUR, MIN, hhmm } from '../lib/time'
import type { Calc } from '../lib/types'
import { useI18n } from '../lib/i18n'

/* Signature element: the waiting timeline bar.
   neutral fill   = free time (and time over free where no rate is agreed)
   amber fill     = billable time (outlined while the claim is not confirmed)
   dashed outline = arrived before the booked slot (clock not running yet)
   dotted line    = booked slot missed, truck not yet on site
   hollow amber   = rounding up to the billing step */

export interface Axis { start: number; end: number }

export function axisFor(times: number[], padMin = 30, minSpanH = 4): Axis {
  const lo = Math.min(...times), hi = Math.max(...times)
  let start = Math.floor((lo - padMin * MIN) / HOUR) * HOUR
  let end = Math.ceil((hi + padMin * MIN) / HOUR) * HOUR
  if (end - start < minSpanH * HOUR) end = start + minSpanH * HOUR
  return { start, end }
}

export function ticks(axis: Axis) {
  const span = (axis.end - axis.start) / HOUR
  const every = span <= 8 ? 1 : span <= 16 ? 2 : span <= 36 ? 4 : 12
  const out: number[] = []
  for (let t = Math.ceil(axis.start / HOUR) * HOUR; t <= axis.end; t += HOUR) {
    const h = Math.round(t / HOUR)
    if (h % every === 0) out.push(t)
  }
  return out
}

const pct = (t: number, a: Axis) => Math.min(100, Math.max(0, ((t - a.start) / (a.end - a.start)) * 100))

export function TimeAxis({ axis, className = '' }: { axis: Axis; className?: string }) {
  return (
    <div className={`relative h-3 select-none font-cond text-2xs text-ink-3 ${className}`} aria-hidden>
      {ticks(axis).map((t) => (
        <span key={t} className="absolute top-0 -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(t, axis)}%` }}>{hhmm(t)}</span>
      ))}
    </div>
  )
}

export function GridLines({ axis }: { axis: Axis }) {
  return (
    <>
      {ticks(axis).map((t) => (
        <span key={t} className="pointer-events-none absolute inset-y-0 w-px bg-rule" style={{ left: `${pct(t, axis)}%` }} aria-hidden />
      ))}
    </>
  )
}

interface Props {
  calc: Calc
  axis: Axis
  now: number
  size?: 'row' | 'detail' | 'doc'
  grid?: boolean
  labels?: boolean
  nowLine?: boolean
}

export function WaitBar({ calc, axis, now, size = 'row', grid = true, labels = size !== 'row', nowLine = false }: Props) {
  const { t } = useI18n()
  const h = size === 'row' ? 'h-3' : 'h-4'
  const a = calc.arrived
  if (a === null || calc.clockStart === null || calc.end === null) {
    return (
      <div className={`relative ${h} border border-dashed border-rule-strong`} role="img" aria-label={t('bar.planned', { time: hhmm(calc.slot) })}>
        <Marker at={pct(calc.slot, axis)} tone="slot" />
      </div>
    )
  }
  const end = calc.end
  const freeEnd = calc.clockStart + calc.freeMin * MIN
  const billStart = Math.min(freeEnd, end)
  const billEnd = end
  const roundedEnd = calc.state === 'billable' || calc.state === 'review' ? calc.clockStart + (calc.freeMin + calc.billableMin) * MIN : end
  const seg = (s: number, e: number) => ({ left: `${pct(s, axis)}%`, width: `max(2px, ${pct(e, axis) - pct(s, axis)}%)` })

  const overTone =
    calc.state === 'billable' ? 'bg-amber'
    : calc.state === 'review' ? 'bg-amber-tint border border-amber'
    : calc.state === 'no_rate' || calc.state === 'waived' ? 'bg-ink-3'
    : ''
  const summary = t('bar.summary', {
    arrived: hhmm(a), end: hhmm(end), free: `${Math.floor(calc.freeMin / 60)}:${String(calc.freeMin % 60).padStart(2, '0')}`,
    billable: `${Math.floor(calc.billableMin / 60)}:${String(calc.billableMin % 60).padStart(2, '0')}`,
  })

  return (
    <div>
      {labels && (
        <div className="relative mb-0.5 h-2 font-cond text-2xs text-ink-2" aria-hidden>
          <Lbl at={pct(calc.slot, axis)}>{t('bar.slot')} {hhmm(calc.slot)}</Lbl>
          {calc.freeMin > 0 && freeEnd < axis.end && <Lbl at={pct(freeEnd, axis)}>{t('bar.freeEnds')} {hhmm(freeEnd)}</Lbl>}
        </div>
      )}
      <div className={`relative ${h}`} role="img" aria-label={summary}>
        {grid && <GridLines axis={axis} />}
        {a < calc.slot && <span className="absolute inset-y-0.5 border border-dashed border-ink-3" style={seg(a, calc.slot)} title={t('bar.early')} />}
        {a > calc.slot && <span className="absolute top-1/2 border-t-2 border-dotted border-ink-3" style={seg(calc.slot, a)} title={t('bar.late')} />}
        <span className="absolute inset-y-0 rounded-sm bg-rule-strong" style={seg(calc.clockStart, Math.min(end, freeEnd))} title={t('bar.free')} />
        {end > freeEnd && overTone && <span className={`absolute inset-y-0 rounded-sm ${overTone}`} style={seg(billStart, billEnd)} title={t('bar.over')} />}
        {roundedEnd > end && <span className="absolute inset-y-0 border border-dashed border-amber bg-amber-tint" style={seg(end, roundedEnd)} title={t('bar.rounded')} />}
        <Marker at={pct(calc.slot, axis)} tone="slot" tall={size !== 'row'} />
        {calc.freeMin > 0 && freeEnd < axis.end && <Marker at={pct(freeEnd, axis)} tone="free" />}
        <Marker at={pct(calc.running ? now : end, axis)} tone={calc.running ? 'now' : 'end'} />
        <Marker at={pct(a, axis)} tone="start" />
        {nowLine && <span aria-hidden className="pointer-events-none absolute -inset-y-1.5 z-10 w-0.5 rounded-full bg-accent" style={{ left: `${pct(now, axis)}%` }}><span className="absolute -top-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent" /></span>}
      </div>
      {labels && (
        <div className="relative mt-0.5 h-2 font-cond text-2xs text-ink-2" aria-hidden>
          <Lbl at={pct(a, axis)}>{t('bar.arrived')} {hhmm(a)}</Lbl>
          <Lbl at={pct(calc.running ? now : end, axis)}>{calc.running ? t('bar.now') : t('bar.left')} {hhmm(calc.running ? now : end)}</Lbl>
        </div>
      )}
    </div>
  )
}

function Marker({ at, tone, tall }: { at: number; tone: 'slot' | 'free' | 'now' | 'end' | 'start'; tall?: boolean }) {
  const cls =
    tone === 'slot' ? `w-px bg-ink ${tall ? '-inset-y-1' : '-inset-y-0.5'}`
    : tone === 'free' ? 'w-px bg-ink-2 -inset-y-0.5'
    : tone === 'now' ? 'w-0.5 bg-ink -inset-y-0.5'
    : tone === 'end' ? 'w-0.5 bg-ink -inset-y-0.5'
    : 'w-0.5 bg-ink-2 inset-y-0'
  return <span aria-hidden className={`absolute ${cls}`} style={{ left: `${at}%` }} />
}

function Lbl({ at, children }: { at: number; children: React.ReactNode }) {
  const align = at < 10 ? 'translate-x-0' : at > 90 ? '-translate-x-full' : '-translate-x-1/2'
  return (
    <span className={`absolute whitespace-nowrap ${align} top-0`} style={{ left: `${at}%` }}>{children}</span>
  )
}
