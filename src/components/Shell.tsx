import { useState } from 'react'
import { Home, GanttChartSquare, Rows3, FileText, Building2, MapPin, Settings as Cog, Smartphone, Menu, X, WifiOff, Info } from 'lucide-react'
import { Link } from '../lib/router'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useOnline, useStore } from '../lib/store'
import { dateTime, durHM } from '../lib/time'
import { LangSwitch } from './LangSwitch'
import { person } from '../lib/selectors'
import { Toasts } from './ui'

const NAV: { to: string; key: Key; icon: React.ReactNode; match: (p: string) => boolean }[] = [
  { to: '/', key: 'nav.overview', icon: <Home size={18} />, match: (p) => p === '/' },
  { to: '/board', key: 'nav.board', icon: <GanttChartSquare size={18} />, match: (p) => p.startsWith('/board') },
  { to: '/stops', key: 'nav.stops', icon: <Rows3 size={18} />, match: (p) => p.startsWith('/stops') },
  { to: '/claims', key: 'nav.claims', icon: <FileText size={18} />, match: (p) => p.startsWith('/claims') },
  { to: '/clients', key: 'nav.clients', icon: <Building2 size={18} />, match: (p) => p.startsWith('/clients') },
  { to: '/sites', key: 'nav.sites', icon: <MapPin size={18} />, match: (p) => p.startsWith('/sites') },
  { to: '/settings', key: 'nav.settings', icon: <Cog size={18} />, match: (p) => p.startsWith('/settings') },
]

export function Shell({ path, children }: { path: string; children: React.ReactNode }) {
  const { t } = useI18n()
  const { state, toasts } = useStore()
  const online = useOnline()
  const [open, setOpen] = useState(false)
  const user = person(state, state.currentUser)

  const nav = (
    <nav aria-label={t('nav.main')} className="flex flex-col">
      {NAV.map((n) => {
        const on = n.match(path)
        return (
          <Link key={n.to} to={n.to} onClick={() => setOpen(false)} aria-current={on ? 'page' : undefined}
            className={`flex min-h-[40px] items-center gap-1.5 border-l-2 px-2 text-sm ${on ? 'border-ink bg-mist font-semibold text-ink' : 'border-transparent text-ink-2 hover:bg-mist'}`}>
            {n.icon}<span>{t(n.key)}</span>
          </Link>
        )
      })}
      <Link to="/driver" className="mt-2 flex min-h-[40px] items-center gap-1.5 border-l-2 border-transparent px-2 text-sm text-ink-2 hover:bg-mist">
        <Smartphone size={18} /><span>{t('nav.driverApp')}</span>
      </Link>
    </nav>
  )

  return (
    <div className="shell min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-ink bg-paper px-2 py-1 lg:hidden">
        <Brand />
        <div className="flex items-center gap-1">
          <LangSwitch />
          <button className="flex h-5 w-5 items-center justify-center border border-ink" aria-label={t('nav.menu')} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </header>
      {open && <div className="no-print border-b border-ink bg-paper lg:hidden">{nav}<div className="p-2"><Proto /></div></div>}
      <aside className="no-print sticky top-0 hidden h-screen flex-col justify-between overflow-auto border-r border-ink bg-paper lg:flex">
        <div>
          <div className="border-b border-ink px-2 py-2"><Brand /></div>
          <div className="py-1">{nav}</div>
        </div>
        <div className="border-t border-rule p-2">
          <div className="mb-1.5"><LangSwitch /></div>
          <p className="mb-1.5 text-xs text-ink-3">{user?.name}<br /><span className="text-ink-4">{t(`role.${user?.role ?? 'dispatcher'}` as Key)} · {state.company.name}</span></p>
          <Proto />
        </div>
      </aside>
      <main className="min-w-0 px-2 py-3 sm:px-4 lg:px-5">
        {!online && (
          <div role="status" className="mb-2 flex items-center gap-1 border border-ink bg-mist px-2 py-1 text-sm"><WifiOff size={16} />{t('state.offlineBanner')}</div>
        )}
        {children}
      </main>
      <Toasts items={toasts} />
    </div>
  )
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-1" aria-label="Prastova">
      <span className="flex h-3 w-3 items-center justify-center bg-ink" aria-hidden><span className="mr-px h-1 w-1 bg-paper" /><span className="h-1 w-1 bg-amber" /></span>
      <span className="font-cond text-xl font-semibold tracking-tight">Prastova</span>
    </Link>
  )
}

function Proto() {
  const { t } = useI18n()
  const { state, dispatch, resetDemo, toast } = useStore()
  const now = useNow(15000)
  return (
    <details className="border border-rule text-xs">
      <summary className="flex min-h-[32px] cursor-pointer items-center gap-0.5 px-1 font-cond font-semibold uppercase text-ink-2"><Info size={14} />{t('proto.title')}</summary>
      <div className="space-y-1 border-t border-rule p-1">
        <p className="text-ink-3">{t('proto.note')}</p>
        <p className="font-cond">{t('proto.clock')}: {dateTime(now)}{state.clockOffsetMin ? ` (+${durHM(state.clockOffsetMin)})` : ''}</p>
        <div className="flex flex-wrap gap-0.5">
          <button className="btn btn-sm" onClick={() => dispatch({ t: 'clock', min: 15 })}>+15 min</button>
          <button className="btn btn-sm" onClick={() => dispatch({ t: 'clock', min: 60 })}>+1 h</button>
          <button className="btn btn-sm" disabled={!state.clockOffsetMin} onClick={() => dispatch({ t: 'clock', min: -state.clockOffsetMin })}>{t('proto.realTime')}</button>
        </div>
        <label className="flex min-h-[32px] items-center gap-1">
          <input type="checkbox" checked={state.phoneOffline} onChange={(e) => dispatch({ t: 'offline', on: e.target.checked })} />
          {t('proto.phoneOffline')}
        </label>
        <button className="btn btn-sm w-full" onClick={() => { if (window.confirm(t('proto.resetConfirm'))) { resetDemo(); toast(t('proto.resetDone')) } }}>{t('proto.reset')}</button>
      </div>
    </details>
  )
}
