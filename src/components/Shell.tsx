import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE } from './motion'
import { Home, GanttChartSquare, Rows3, FileText, Building2, MapPin, Settings as Cog, Smartphone, Menu, X, WifiOff, Info, BellRing, LineChart } from 'lucide-react'
import { Link } from '../lib/router'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useOnline, useStore } from '../lib/store'
import { dateTime, durHM } from '../lib/time'
import { LangSwitch } from './LangSwitch'
import { person } from '../lib/selectors'
import { canOpen, roleOf } from '../lib/access'
import { Toasts } from './ui'
import { dueReminders } from '../lib/reminders'

const NAV: { to: string; key: Key; icon: React.ReactNode; match: (p: string) => boolean }[] = [
  { to: '/', key: 'nav.overview', icon: <Home size={18} />, match: (p) => p === '/' },
  { to: '/board', key: 'nav.board', icon: <GanttChartSquare size={18} />, match: (p) => p.startsWith('/board') },
  { to: '/stops', key: 'nav.stops', icon: <Rows3 size={18} />, match: (p) => p.startsWith('/stops') },
  { to: '/claims', key: 'nav.claims', icon: <FileText size={18} />, match: (p) => p.startsWith('/claims') },
  { to: '/reminders', key: 'nav.reminders', icon: <BellRing size={18} />, match: (p) => p.startsWith('/reminders') },
  { to: '/analytics', key: 'nav.analytics', icon: <LineChart size={18} />, match: (p) => p.startsWith('/analytics') },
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
  const now = useNow(60000)
  const dueN = dueReminders(state, now).length
  const role = roleOf(state)
  const nav = NAV.filter((n) => canOpen(role, n.to.split('/')[1] ?? ''))

  const link = (n: (typeof NAV)[number]) => {
    const on = n.match(path)
    return (
      <Link key={n.to} to={n.to} onClick={() => setOpen(false)} aria-current={on ? 'page' : undefined}
        className={`relative flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-sm font-medium transition-colors ${on ? 'text-paper' : 'text-ink-2 hover:bg-mist'}`}>
        {on && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ duration: 0.2, ease: EASE }} />}
        <span className="relative flex items-center gap-1">{n.icon}<span>{t(n.key)}</span>{n.to === '/reminders' && dueN > 0 && <span className={`rounded-full px-0.5 text-2xs font-semibold ${on ? 'bg-paper text-ink' : 'bg-accent text-paper'}`} aria-label={t('rem.dueBadge', { n: dueN })}>{dueN}</span>}</span>
      </Link>
    )
  }

  return (
    <div className="shell min-h-screen">
      <header className="no-print sticky top-0 z-30 px-2 pt-2 sm:px-4">
        <div className="glass mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-2 py-1">
          <Brand />
          <nav aria-label={t('nav.main')} className="hidden items-center gap-0.5 min-[1360px]:flex">{nav.map(link)}</nav>
          <div className="flex items-center gap-1">
            <Link to="/driver" className="btn btn-sm hidden whitespace-nowrap sm:inline-flex"><Smartphone size={14} />{t('nav.driverApp')}</Link>
            <div className="hidden md:block"><LangSwitch /></div>
            <span className="hidden h-5 w-5 items-center justify-center rounded-full bg-accent-tint font-cond text-xs font-semibold text-accent xl:flex" title={`${user?.name} · ${state.company.name}`}>{(user?.name ?? '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
            <button className="flex h-5 w-5 items-center justify-center rounded-full border border-rule-strong bg-paper min-[1360px]:hidden" aria-label={t('nav.menu')} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}</button>
          </div>
        </div>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="glass mx-auto mt-1 max-w-[1600px] p-1 min-[1360px]:hidden">
              <nav aria-label={t('nav.main')} className="flex flex-col">{nav.map(link)}
                <Link to="/driver" onClick={() => setOpen(false)} className="flex min-h-[40px] items-center gap-1 rounded-full px-2 text-sm font-medium text-ink-2 hover:bg-mist"><Smartphone size={18} />{t('nav.driverApp')}</Link>
              </nav>
              <div className="space-y-1 p-1 md:hidden"><LangSwitch /></div>
              <div className="p-1"><Proto /></div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
      <main className="mx-auto min-w-0 max-w-[1600px] px-2 pb-6 pt-3 sm:px-4">
        {!online && (
          <div role="status" className="mb-2 flex items-center gap-1 rounded-lg border border-ink bg-mist px-2 py-1 text-sm"><WifiOff size={16} />{t('state.offlineBanner')}</div>
        )}
        {children}
        <footer className="no-print mt-4 hidden items-center justify-between gap-2 border-t border-rule/60 pt-2 text-xs text-ink-3 lg:flex">
          <span>{user?.name} · {t(`role.${user?.role ?? 'dispatcher'}` as Key)} · {state.company.name}</span>
          <div className="w-[320px]"><Proto /></div>
        </footer>
      </main>
      <Toasts items={toasts} />
    </div>
  )
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-1" aria-label="Logisto">
      <span className="flex h-4 w-4 items-center justify-center gap-px rounded-full bg-ink" aria-hidden><span className="h-1 w-1 rounded-full bg-paper" /><span className="h-1 w-1 rounded-full bg-amber" /></span>
      <span className="font-cond text-xl font-semibold tracking-tight">Logisto</span>
    </Link>
  )
}

function Proto() {
  const { t } = useI18n()
  const { state, dispatch, resetDemo, toast } = useStore()
  const now = useNow(15000)
  return (
    <details className="rounded-lg border border-rule bg-paper/60 text-xs">
      <summary className="flex min-h-[32px] cursor-pointer items-center gap-0.5 px-1 font-cond font-semibold uppercase text-ink-2"><Info size={14} />{t('proto.title')}</summary>
      <div className="space-y-1 border-t border-rule p-1">
        <p className="text-ink-3">{t('proto.note')}</p>
        <p className="font-cond">{t('proto.clock')}: {dateTime(now)}{state.clockOffsetMin ? ` (+${durHM(state.clockOffsetMin)})` : ''}</p>
        <div className="flex flex-wrap gap-0.5">
          <button className="btn btn-sm" onClick={() => dispatch({ t: 'clock', min: 15 })}>+15 min</button>
          <button className="btn btn-sm" onClick={() => dispatch({ t: 'clock', min: 60 })}>+1 h</button>
          <button className="btn btn-sm" disabled={!state.clockOffsetMin} onClick={() => dispatch({ t: 'clock', min: -state.clockOffsetMin })}>{t('proto.realTime')}</button>
        </div>
        <label className="block"><span className="mb-0.5 block text-ink-3">{t('role.view')}</span>
          <select className="input" value={state.currentUser} onChange={(e) => dispatch({ t: 'user', id: e.target.value })}>
            {state.people.map((p) => <option key={p.id} value={p.id}>{p.name} · {t(`role.${p.role}` as Key)}</option>)}
          </select></label>
        <p className="text-ink-3">{t('role.note')}</p>
        <label className="flex min-h-[32px] items-center gap-1">
          <input type="checkbox" checked={state.phoneOffline} onChange={(e) => dispatch({ t: 'offline', on: e.target.checked })} />
          {t('proto.phoneOffline')}
        </label>
        <button className="btn btn-sm w-full" onClick={() => { if (window.confirm(t('proto.resetConfirm'))) { resetDemo(); toast(t('proto.resetDone')) } }}>{t('proto.reset')}</button>
      </div>
    </details>
  )
}
