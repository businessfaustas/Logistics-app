import { vilnius } from './time'
import type { Stop, State } from './types'

/** Reads comma, semicolon or tab separated text (Excel in most EU locales saves with semicolons). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const first = src.split(/\r?\n/, 1)[0] ?? ''
  const delim = [';', '\t', ','].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const out: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (q) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += ch
    } else if (ch === '"') q = true
    else if (ch === delim) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((c) => c.trim() !== '')) out.push(row); row = [] }
    else cell += ch
  }
  row.push(cell)
  if (row.some((c) => c.trim() !== '')) out.push(row)
  return out.map((r) => r.map((c) => c.trim()))
}

const esc = (v: string | number) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export const toCsv = (rows: (string | number)[][]) => '﻿' + rows.map((r) => r.map(esc).join(';')).join('\r\n')

export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const IMPORT_COLUMNS = ['date', 'slot', 'client', 'site', 'truck', 'driver', 'trip', 'cmr', 'kind'] as const
export const IMPORT_TEMPLATE = toCsv([[...IMPORT_COLUMNS], ['2026-12-15', '08:00', 'Šilutės Baldai UAB', 'Šilutė factory, dock 2', 'KLN 214', 'Jonas Petrauskas', 'T-26-0500', 'LT 0070500', 'loading']])

const norm = (s: string) => s.toLowerCase().replace(/[\s.,_-]+/g, ' ').trim()
const plateKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export interface ImportRow { line: number; raw: string[]; stop?: Stop; errors: string[] }

function parseDate(v: string): [number, number, number] | null {
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return [+m[1], +m[2], +m[3]]
  m = v.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/)
  if (m) return [+m[3], +m[2], +m[1]]
  return null
}

/** Matches names loosely (case, spacing) so a spreadsheet does not have to be perfect. Unknown names are reported, never guessed. */
export function readImport(text: string, s: State, mkId: () => string): { rows: ImportRow[]; missingColumns: string[] } {
  const table = parseCsv(text)
  if (table.length === 0) return { rows: [], missingColumns: [...IMPORT_COLUMNS.slice(0, 5)] }
  const head = table[0].map(norm)
  const col = (n: string) => head.indexOf(n)
  const required = ['date', 'slot', 'client', 'site', 'truck']
  const missingColumns = required.filter((c) => col(c) < 0)
  if (missingColumns.length) return { rows: [], missingColumns }
  const rows: ImportRow[] = table.slice(1).map((raw, i) => {
    const get = (n: string) => (col(n) >= 0 ? raw[col(n)] ?? '' : '')
    const errors: string[] = []
    const d = parseDate(get('date')), tm = get('slot').match(/^(\d{1,2}):(\d{2})$/)
    if (!d) errors.push('date')
    if (!tm) errors.push('slot')
    const client = s.clients.find((c) => norm(c.name) === norm(get('client')))
    if (!client) errors.push('client')
    const site = s.sites.find((x) => norm(x.name) === norm(get('site')) && (!client || x.clientId === client.id))
    if (!site) errors.push('site')
    const truck = s.trucks.find((x) => plateKey(x.plate) === plateKey(get('truck')))
    if (!truck) errors.push('truck')
    const drv = get('driver') ? s.people.find((p) => p.role === 'driver' && norm(p.name) === norm(get('driver'))) : s.people.find((p) => p.role === 'driver' && p.truckId === truck?.id)
    if (!drv) errors.push('driver')
    if (errors.length || !d || !tm || !client || !site || !truck || !drv) return { line: i + 2, raw, errors }
    const slot = vilnius(d[0], d[1], d[2], +tm[1], +tm[2])
    const kind = norm(get('kind')) === 'unloading' ? 'unloading' : 'loading'
    const stop: Stop = { id: mkId(), tripNo: get('trip') || `T-IMP-${String(i + 1).padStart(3, '0')}`, cmrNo: get('cmr'), kind, clientId: client.id, siteId: site.id, truckId: truck.id, driverId: drv.id, slot, arrived: null, left: null, photos: [], notes: [], delayReasons: [], edits: [] }
    return { line: i + 2, raw, stop, errors }
  })
  return { rows, missingColumns }
}
