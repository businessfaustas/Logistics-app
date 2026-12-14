import { Component, useEffect, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { useHash } from './lib/router'
import { Shell } from './components/Shell'
import { Analytics } from './screens/Analytics'
import { Reminders } from './screens/Reminders'
import { dueReminders } from './lib/reminders'
import { useNow } from './lib/store'
import { AnimatePresence } from 'framer-motion'
import { MotionRoot, Page } from './components/motion'
import { ErrorPanel, Skeleton } from './components/ui'
import { useI18n } from './lib/i18n'
import { Overview } from './screens/Overview'
import { Board } from './screens/Board'
import { Stops } from './screens/Stops'
import { StopDetail } from './screens/StopDetail'
import { Claims } from './screens/Claims'
import { ClaimPreview } from './screens/ClaimPreview'
import { Clients } from './screens/Clients'
import { Sites } from './screens/Sites'
import { SettingsScreen } from './screens/Settings'
import { Driver } from './screens/Driver'

class Boundary extends Component<{ children: React.ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null }
  static getDerivedStateFromError(err: Error) { return { err } }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div className="mx-auto max-w-[640px] p-4">
        <ErrorPanel title="Logisto could not draw this screen" detail={this.state.err.message}
          action={<div className="flex gap-1"><button className="btn" onClick={() => this.setState({ err: null })}>Try again</button>
            <button className="btn btn-danger" onClick={() => { localStorage.clear(); location.reload() }}>Reset demo data</button></div>} />
      </div>
    )
  }
}

function Routes() {
  const path = useHash()
  const { loadError, storageFull, resetDemo } = useStore()
  const { t } = useI18n()
  const [ready, setReady] = useState(false)
  const { state, dispatch, toast } = useStore()
  const now = useNow(30000)
  // Automatic reminders (simulated): only when the owner chose "send automatically".
  useEffect(() => {
    const p = state.reminderPolicy
    if (!ready || !p.enabled || p.mode !== 'auto') return
    const n = dueReminders(state, now).length
    if (n > 0) { dispatch({ t: 'reminders_run', auto: true }); toast(t('toast.remindAuto', { n })) }
  }, [now, state.reminderPolicy, state.claims, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const i = setTimeout(() => setReady(true), 350); return () => clearTimeout(i) }, [])

  if (path.startsWith('/driver')) return <Driver />
  const seg = path.split('?')[0].split('/').filter(Boolean)
  let body: React.ReactNode
  if (!ready) body = <Skeleton />
  else if (seg.length === 0) body = <Overview />
  else if (seg[0] === 'board') body = <Board />
  else if (seg[0] === 'stops') body = seg[1] ? <StopDetail id={seg[1]} /> : <Stops />
  else if (seg[0] === 'claims') body = seg[1] ? <ClaimPreview id={seg[1]} /> : <Claims />
  else if (seg[0] === 'analytics') body = <Analytics />
  else if (seg[0] === 'reminders') body = <Reminders />
  else if (seg[0] === 'clients') body = <Clients />
  else if (seg[0] === 'sites') body = <Sites />
  else if (seg[0] === 'settings') body = <SettingsScreen />
  else body = <ErrorPanel title={t('state.notFound')} />
  return (
    <Shell path={path}>
      {loadError && <div className="mb-2"><ErrorPanel title={t('state.loadError')} detail={loadError} action={<button className="btn" onClick={resetDemo}>{t('proto.reset')}</button>} /></div>}
      {storageFull && <div className="mb-2"><ErrorPanel title={t('state.storageFull')} /></div>}
      <AnimatePresence mode="wait" initial={false}><Page key={seg.slice(0, 2).join('/')}>{body}</Page></AnimatePresence>
    </Shell>
  )
}

export function App() {
  return <Boundary><StoreProvider><MotionRoot><Routes /></MotionRoot></StoreProvider></Boundary>
}
