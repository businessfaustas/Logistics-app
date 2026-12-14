import { useRef, useState } from 'react'
import { Download, FileUp } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useStore } from '../lib/store'
import { Dialog } from './ui'
import { IMPORT_COLUMNS, IMPORT_TEMPLATE, download, readImport } from '../lib/csv'
import { dateTime } from '../lib/time'
import { clientOf, siteOf, truckOf } from '../lib/selectors'

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const { state, dispatch, toast } = useStore()
  const [text, setText] = useState('')
  const file = useRef<HTMLInputElement>(null)
  let n = 0
  const parsed = text.trim() ? readImport(text, state, () => `imp${Date.now().toString(36)}${n++}`) : null
  const ok = parsed?.rows.filter((r) => r.stop) ?? []
  const bad = parsed?.rows.filter((r) => !r.stop) ?? []
  return (
    <Dialog title={t('import.title')} onClose={onClose} wide
      footer={<><button className="btn" onClick={onClose}>{t('common.cancel')}</button>
        <button className="btn btn-primary" disabled={ok.length === 0} onClick={() => { dispatch({ t: 'stops_import', stops: ok.map((r) => r.stop!) }); toast(t('import.done', { n: ok.length })); onClose() }}>{t('import.confirm', { n: ok.length })}</button></>}>
      <p className="mb-1 text-sm text-ink-2">{t('import.intro')}</p>
      <p className="mb-1.5 font-cond text-xs text-ink-3">{IMPORT_COLUMNS.join(' ; ')}</p>
      <div className="mb-1.5 flex flex-wrap gap-1">
        <button className="btn btn-sm" onClick={() => file.current?.click()}><FileUp size={14} />{t('import.choose')}</button>
        <button className="btn btn-sm" onClick={() => download('logisto-import-template.csv', IMPORT_TEMPLATE)}><Download size={14} />{t('import.template')}</button>
        <input ref={file} type="file" accept=".csv,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-label={t('import.choose')} onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); e.target.value = '' }} />
      </div>
      <label className="label" htmlFor="imp">{t('import.paste')}</label>
      <textarea id="imp" className="input font-mono text-xs" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      {parsed && parsed.missingColumns.length > 0 && <p className="mt-1 rounded-lg border border-red bg-red-tint p-1 text-sm text-red">{t('import.missing', { cols: parsed.missingColumns.join(', ') })}</p>}
      {parsed && parsed.missingColumns.length === 0 && (
        <div className="mt-1.5">
          <p className="mb-0.5 text-sm font-medium">{t('import.summary', { ok: ok.length, bad: bad.length })}</p>
          <div className="max-h-[200px] overflow-auto rounded-lg border border-rule">
            <table className="ledger text-xs">
              <thead><tr><th>#</th><th>{t('stops.date')}</th><th>{t('field.client')}</th><th>{t('field.site')}</th><th>{t('field.truck')}</th><th>{t('import.check')}</th></tr></thead>
              <tbody>{parsed.rows.map((r) => (
                <tr key={r.line}>
                  <td>{r.line}</td>
                  <td>{r.stop ? dateTime(r.stop.slot) : `${r.raw[0] ?? ''} ${r.raw[1] ?? ''}`}</td>
                  <td>{r.stop ? clientOf(state, r.stop.clientId).name : r.raw[2]}</td>
                  <td>{r.stop ? siteOf(state, r.stop.siteId).name : r.raw[3]}</td>
                  <td>{r.stop ? truckOf(state, r.stop.truckId)?.plate : r.raw[4]}</td>
                  <td>{r.errors.length ? <span className="text-red">{r.errors.map((e) => t(`import.err.${e}` as Key)).join(', ')}</span> : t('import.ok')}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </div>
      )}
    </Dialog>
  )
}
