const TZ = 'Europe/Vilnius'
export const MIN = 60_000
export const HOUR = 3_600_000
export const DAY = 86_400_000

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})
export function parts(ms: number) {
  const o: Record<string, number> = {}
  for (const p of partsFmt.formatToParts(new Date(ms))) if (p.type !== 'literal') o[p.type] = Number(p.value)
  return { y: o.year, mo: o.month, d: o.day, h: o.hour, mi: o.minute, s: o.second }
}
/** Build an absolute time from Vilnius wall-clock parts. */
export function vilnius(y: number, mo: number, d: number, h = 0, mi = 0): number {
  let guess = Date.UTC(y, mo - 1, d, h, mi) - 2 * HOUR
  for (let i = 0; i < 3; i++) {
    const p = parts(guess)
    const shown = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi)
    const want = Date.UTC(y, mo - 1, d, h, mi)
    guess += want - shown
  }
  return guess
}
export function startOfDay(ms: number) { const p = parts(ms); return vilnius(p.y, p.mo, p.d, 0, 0) }
export function weekday(ms: number) { return new Date(startOfDay(ms) + 12 * HOUR).getUTCDay() } // 0 = Sunday

const pad = (n: number) => String(n).padStart(2, '0')
export function hhmm(ms: number) { const p = parts(ms); return `${pad(p.h)}:${pad(p.mi)}` }
export function hhmmss(ms: number) { const p = parts(ms); return `${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}` }
export function isoDate(ms: number) { const p = parts(ms); return `${p.y}-${pad(p.mo)}-${pad(p.d)}` }
export function dateTime(ms: number) { return `${isoDate(ms)} ${hhmm(ms)}` }
export function monthKey(ms: number) { const p = parts(ms); return `${p.y}-${pad(p.mo)}` }
/** Value for <input type="datetime-local"> in Vilnius wall-clock time. */
export function toLocalInput(ms: number) { return `${isoDate(ms)}T${hhmm(ms)}` }
export function fromLocalInput(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v)
  if (!m) return null
  return vilnius(+m[1], +m[2], +m[3], +m[4], +m[5])
}
export function durHM(min: number) {
  const m = Math.max(0, Math.round(min))
  return `${Math.floor(m / 60)}:${pad(m % 60)}`
}
export function durClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}
