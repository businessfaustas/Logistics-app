import type { Lang } from './types'
let current: Lang = 'en'
export function setLocale(l: Lang) { current = l; document.documentElement.lang = l }
export function getLocale() { return current }
const nf = (l: Lang) => (l === 'lt' ? 'lt-LT' : 'en-GB')

export function money(cents: number, opts: { sign?: boolean } = {}) {
  const v = cents / 100
  const s = new Intl.NumberFormat(nf(current), { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(v))
  return (v < 0 ? '−' : opts.sign && v > 0 ? '+' : '') + s
}
export function euro(v: number) { return money(Math.round(v * 100)) }
export function num(v: number, d = 0) {
  return new Intl.NumberFormat(nf(current), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
}
export function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(nf(current), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 15)))
}
export function plural(lang: Lang, n: number, forms: string[]) {
  if (lang === 'en') return n === 1 ? forms[0] : forms[1]
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return forms[0]
  if (m10 === 0 || (m100 >= 11 && m100 <= 19)) return forms[2]
  return forms[1]
}
