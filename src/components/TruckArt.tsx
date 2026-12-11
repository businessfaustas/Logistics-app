import { useId } from 'react'

export type Tone = 'idle' | 'free' | 'billable' | 'review' | 'norate'

/** Flat truck drawing. The trailer fills with the share of free time used. */
export function TruckArt({ pct, tone, label, sub, className = '' }: { pct: number; tone: Tone; label?: string; sub?: string; className?: string }) {
  const id = useId()
  const p = Math.max(0, Math.min(1, pct))
  const fill = tone === 'billable' ? '#C77700' : tone === 'review' ? '#FBF0DC' : tone === 'norate' ? '#566176' : tone === 'free' ? '#9AA5B5' : '#E6EAF0'
  const txt = tone === 'norate' ? '#fff' : '#14213D'
  return (
    <svg viewBox="0 0 300 112" className={className} role="img" aria-label={[label, sub].filter(Boolean).join(' ')}>
      <defs><clipPath id={id}><rect x="6" y="10" width="192" height="64" rx="8" /></clipPath></defs>
      <rect x="6" y="10" width="192" height="64" rx="8" fill="#F2F4F8" stroke="#14213D" strokeWidth="1.5" />
      <g clipPath={`url(#${id})`}>
        <rect x="6" y="10" width={192 * p} height="64" fill={fill} />
        {tone === 'review' && <rect x="6" y="10" width={192 * p} height="64" fill="none" stroke="#C77700" strokeDasharray="4 3" />}
      </g>
      {[40, 74, 108, 142, 176].map((x) => <line key={x} x1={x} y1="16" x2={x} y2="68" stroke="#14213D" strokeOpacity=".08" />)}
      <path d="M206 28h42l28 26v24h-70z" fill="#fff" stroke="#14213D" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M214 36h28l18 18h-46z" fill="#D3D9E1" stroke="#14213D" strokeWidth="1" />
      <rect x="6" y="76" width="284" height="5" rx="2" fill="#14213D" />
      {[34, 60, 148, 174, 232, 262].map((x) => <g key={x}><circle cx={x} cy="88" r="12" fill="#14213D" /><circle cx={x} cy="88" r="4.5" fill="#fff" /></g>)}
      {label && <text x="102" y={sub ? 40 : 48} textAnchor="middle" fontSize="26" fontWeight="600" fill={txt} fontFamily="IBM Plex Sans Condensed">{label}</text>}
      {sub && <text x="102" y="58" textAnchor="middle" fontSize="11" fill={txt} fontFamily="IBM Plex Sans">{sub}</text>}
    </svg>
  )
}

export function toneOf(state: string): Tone {
  return state === 'billable' ? 'billable' : state === 'review' ? 'review' : state === 'no_rate' ? 'norate' : state === 'within_free' ? 'free' : 'idle'
}
