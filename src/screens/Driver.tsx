import { useEffect, useRef, useState } from 'react'
import { Camera, Check, LogIn, LogOut, MapPin, ShieldCheck, WifiOff, RefreshCw, ArrowLeft } from 'lucide-react'
import { useI18n, type Key } from '../lib/i18n'
import { useNow, useOnline, useStore } from '../lib/store'
import { Link } from '../lib/router'
import { LangSwitch } from '../components/LangSwitch'
import { WaitBar, axisFor } from '../components/WaitBar'
import { Dialog, Empty, PhotoThumb, Pending, Toasts } from '../components/ui'
import { SignaturePad } from '../components/EvidencePanel'
import { calcFor, clientOf, nextStopFor, siteOf, truckOf, unsynced } from '../lib/selectors'
import { MIN, durClock, durHM, hhmm, hhmmss, dateTime, isoDate } from '../lib/time'
import type { Stop } from '../lib/types'

const REASONS = ['dock_busy', 'goods_not_ready', 'no_paperwork', 'no_staff', 'gate_queue', 'slow_loading', 'other']

function resize(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, 720 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.6))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')) }
    img.src = url
  })
}

/** Simulated GPS fix near the site. Labelled as simulated everywhere it is shown. */
function fakeFix(lat: number, lng: number) {
  return { lat: lat + (Math.random() - 0.5) * 0.001, lng: lng + (Math.random() - 0.5) * 0.0015, acc: 5 + Math.round(Math.random() * 15) }
}

const REAL_KEY = 'logisto.realgps'
type Fix = { lat: number; lng: number; acc: number; sim: boolean }
/** Real position when the driver switched it on and the phone allows it; otherwise the simulated one, labelled as such. */
function getFix(lat: number, lng: number): Promise<Fix> {
  const sim = () => ({ ...fakeFix(lat, lng), sim: true })
  if (localStorage.getItem(REAL_KEY) !== '1' || !navigator.geolocation) return Promise.resolve(sim())
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy), sim: false }),
      () => resolve(sim()), { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 })
  })
}

export function Driver() {
  const { t } = useI18n()
  const { state, dispatch, toast, toasts } = useStore()
  const now = useNow(1000)
  const online = useOnline()
  const offline = state.phoneOffline || !online
  const driver = state.people.find((p) => p.id === state.driverId)!
  const drivers = state.people.filter((p) => p.role === 'driver')
  const stop = nextStopFor(state, driver.id)
  const finished = state.stops.filter((s) => s.driverId === driver.id && s.left).sort((a, b) => b.left!.at - a.left!.at).slice(0, 2)
  const later = state.stops.filter((s) => s.driverId === driver.id && !s.left && s !== stop).sort((a, b) => a.slot - b.slot)
  const pend = unsynced(state).filter((u) => state.stops.find((s) => s.id === u.stopId)?.driverId === driver.id)
  const [confirmLeft, setConfirmLeft] = useState(false)
  const prevFree = useRef<boolean | null>(null)

  const calc = stop ? calcFor(state, stop, now) : null
  const freeOver = !!calc && calc.running && calc.freeEndsAt !== null && now >= calc.freeEndsAt && calc.arrived !== null
  useEffect(() => {
    if (prevFree.current === false && freeOver) navigator.vibrate?.([200, 100, 200])
    prevFree.current = freeOver
  }, [freeOver])

  const [sigName, setSigName] = useState('')
  const [sigImg, setSigImg] = useState<string | null>(null)
  const [realGps, setRealGps] = useState(localStorage.getItem(REAL_KEY) === '1')
  const doArrive = async () => {
    if (!stop) return
    const site = siteOf(state, stop.siteId)
    const fix = await getFix(site.lat, site.lng)
    dispatch({ t: 'arrive', stopId: stop.id, lat: fix.lat, lng: fix.lng, acc: fix.acc, sim: fix.sim })
    toast(offline ? t('driver.savedOffline') : t('driver.recorded'))
  }
  const doLeave = async () => {
    if (!stop) return
    const site = siteOf(state, stop.siteId)
    const fix = await getFix(site.lat, site.lng)
    dispatch({ t: 'leave', stopId: stop.id, lat: fix.lat, lng: fix.lng, acc: fix.acc, sim: fix.sim })
    if (sigName.trim() || sigImg) dispatch({ t: 'signature', stopId: stop.id, name: sigName.trim() || t('ev.receiver'), dataUrl: sigImg ?? undefined })
    setSigName(''); setSigImg(null)
    setConfirmLeft(false)
    toast(offline ? t('driver.savedOffline') : t('driver.recorded'))
  }

  return (
    <div className="min-h-screen bg-mist">
      <div className="mx-auto min-h-screen max-w-[480px] border-x border-rule bg-paper pb-8 text-md">
        <header className="sticky top-0 z-20 border-b-2 border-ink bg-paper">
          <div className="flex items-center justify-between gap-1 px-2 py-1">
            <div className="min-w-0">
              <p className="font-cond text-xl font-semibold leading-none">Logisto</p>
              <p className="truncate text-sm text-ink-2">{driver.name} · {truckOf(state, driver.truckId ?? '')?.plate}</p>
            </div>
            <LangSwitch big />
          </div>
          {offline ? (
            <div role="status" className="flex items-center gap-1 border-t-2 border-ink bg-ink px-2 py-1.5 text-md font-semibold text-paper"><WifiOff size={20} />{t('driver.offline')}</div>
          ) : pend.length > 0 ? (
            <div role="status" className="flex items-center justify-between gap-1 border-t-2 border-ink bg-mist px-2 py-1">
              <span className="font-semibold">{t('driver.notSent', { n: pend.length })}</span>
              <button className="btn min-h-touch" onClick={() => { dispatch({ t: 'sync' }); toast(t('driver.synced')) }}><RefreshCw size={18} />{t('driver.sendNow')}</button>
            </div>
          ) : null}
        </header>

        {!stop ? (
          <div className="p-2"><Empty title={t('driver.noStops')} hint={t('driver.noStopsHint')} /></div>
        ) : (
          <StopPanel stop={stop} now={now} offline={offline} onArrive={doArrive} onLeave={() => setConfirmLeft(true)} />
        )}

        {stop && (
          <>
            <Photos stop={stop} />
            <Reasons stop={stop} />
          </>
        )}

        {pend.length > 0 && (
          <section className="border-t-2 border-ink px-2 py-2">
            <h2 className="mb-1 text-lg">{t('driver.unsent')}</h2>
            <ul className="space-y-0.5">
              {pend.map((u, i) => (
                <li key={i} className="flex items-center justify-between border border-ink-3 px-1.5 py-1 text-md">
                  <span>{t(`driver.item.${u.what}` as Key)}</span><span className="text-ink-2">{hhmm(u.at)}</span><Pending />
                </li>
              ))}
            </ul>
            <button className="btn mt-1.5 min-h-touch w-full text-md" disabled={offline} onClick={() => { dispatch({ t: 'sync' }); toast(t('driver.synced')) }}><RefreshCw size={20} />{t('driver.sendNow')}</button>
            {offline && <p className="mt-0.5 text-sm text-ink-2">{t('driver.willSend')}</p>}
          </section>
        )}

        {(later.length > 0 || finished.length > 0) && (
          <section className="border-t-2 border-ink px-2 py-2">
            {later.length > 0 && <>
              <h2 className="mb-1 text-lg">{t('driver.next')}</h2>
              <ul className="mb-2">
                {later.map((s) => <li key={s.id} className="border-b border-rule py-1"><b>{hhmm(s.slot)}</b> · {siteOf(state, s.siteId).name}<br /><span className="text-sm text-ink-2">{isoDate(s.slot)} · {t(`kind.${s.kind}` as Key)}</span></li>)}
              </ul></>}
            {finished.length > 0 && <>
              <h2 className="mb-1 text-lg">{t('driver.done')}</h2>
              <ul>{finished.map((s) => <li key={s.id} className="border-b border-rule py-1"><b>{hhmm(s.arrived!.at)}–{hhmm(s.left!.at)}</b> · {siteOf(state, s.siteId).name}</li>)}</ul></>}
          </section>
        )}

        <footer className="border-t-2 border-ink px-2 py-2 text-sm text-ink-2">
          <p className="mb-1 flex gap-1"><ShieldCheck size={20} className="mt-0.5 shrink-0 text-ink" />{t('privacy.driver')}</p>
          <p className="mb-1.5">{t('proto.simGps')}</p>
          <label className="mb-1 flex min-h-[40px] items-center gap-1"><input type="checkbox" checked={realGps} onChange={(e) => { localStorage.setItem(REAL_KEY, e.target.checked ? '1' : '0'); setRealGps(e.target.checked) }} />{t('driver.realGps')}</label>
          <div className="flex flex-wrap items-center gap-1">
            <label className="flex min-h-[40px] items-center gap-1"><input type="checkbox" checked={state.phoneOffline} onChange={(e) => dispatch({ t: 'offline', on: e.target.checked })} />{t('proto.phoneOffline')}</label>
            <select aria-label={t('driver.switch')} className="input w-auto" value={state.driverId} onChange={(e) => dispatch({ t: 'driver', id: e.target.value })}>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <button className="btn" onClick={() => dispatch({ t: 'clock', min: 30 })}>+30 min</button>
            <Link to="/" className="btn" onClick={() => { const boss = state.people.find((p) => p.role !== 'driver'); if (boss && state.people.find((p) => p.id === state.currentUser)?.role === 'driver') dispatch({ t: 'user', id: boss.id }) }}><ArrowLeft size={16} />{t('nav.dispatcher')}</Link>
          </div>
        </footer>
      </div>

      {confirmLeft && stop && (
        <Dialog title={t('driver.confirmLeft')} onClose={() => setConfirmLeft(false)}>
          <p className="mb-2 text-lg">{t('driver.leavingAt', { time: hhmm(now) })}</p>
          <p className="mb-2 text-md text-ink-2">{t('driver.gpsOnce')}</p>
          <details className="mb-2 rounded-lg border-2 border-ink p-1.5">
            <summary className="min-h-[40px] cursor-pointer text-md font-semibold">{t('driver.sign')}</summary>
            <label className="label mt-1 text-sm" htmlFor="rcv">{t('ev.receiverName')}</label>
            <input id="rcv" className="input mb-1 text-md" value={sigName} onChange={(e) => setSigName(e.target.value)} autoComplete="off" />
            <SignaturePad onChange={setSigImg} />
          </details>
          <div className="grid gap-1">
            <button data-autofocus className="btn btn-primary min-h-touch text-lg" onClick={doLeave}><LogOut size={22} />{t('driver.confirmLeftBtn')}</button>
            <button className="btn min-h-touch text-lg" onClick={() => setConfirmLeft(false)}>{t('common.cancel')}</button>
          </div>
        </Dialog>
      )}
      <Toasts items={toasts} />
    </div>
  )
}

function StopPanel({ stop, now, offline, onArrive, onLeave }: { stop: Stop; now: number; offline: boolean; onArrive: () => void; onLeave: () => void }) {
  const { t } = useI18n()
  const { state } = useStore()
  const client = clientOf(state, stop.clientId), site = siteOf(state, stop.siteId)
  const calc = calcFor(state, stop, now)
  const onSite = !!stop.arrived
  const axis = axisFor([stop.slot, stop.arrived?.at ?? now, now, calc.freeEndsAt ?? now], 20, 3)
  const freeLeft = calc.freeEndsAt !== null ? calc.freeEndsAt - now : 0
  const over = onSite && freeLeft <= 0
  const sinceSlot = stop.slot - now

  return (
    <section className="px-2 pt-2" aria-label={t('driver.current')}>
      <p className="font-cond text-sm font-semibold uppercase text-ink-2" style={{ letterSpacing: '.04em' }}>{t(`kind.${stop.kind}` as Key)} · {stop.cmrNo}</p>
      <h1 className="mt-0.5 text-3xl leading-tight">{site.name}</h1>
      <p className="mt-0.5 flex items-start gap-0.5 text-md text-ink-2"><MapPin size={20} className="mt-0.5 shrink-0" />{site.address}</p>
      <p className="text-md text-ink-2">{client.name}</p>
      <div className="mt-1.5 flex items-baseline justify-between border-y-2 border-ink py-1">
        <span className="font-cond text-sm font-semibold uppercase text-ink-2">{t('driver.slot')}</span>
        <span className="font-cond text-3xl font-semibold">{hhmm(stop.slot)}</span>
        <span className="text-md text-ink-2">{isoDate(stop.slot)}</span>
      </div>

      {!onSite && (
        <p className="mt-1 text-md text-ink-2">{sinceSlot > 0 ? t('driver.slotIn', { time: durHM(Math.ceil(sinceSlot / MIN)) }) : t('driver.slotPassed', { time: durHM(Math.floor(-sinceSlot / MIN)) })}</p>
      )}

      {onSite && !stop.left && (
        <div className="mt-2" aria-live="off">
          <p className="font-cond text-sm font-semibold uppercase text-ink-2">{t('driver.onSite')} · {t('driver.since', { time: hhmm(stop.arrived!.at) })}</p>
          <p className="font-cond text-5xl font-semibold leading-none" aria-label={t('driver.timer')} style={{ fontSize: 64, lineHeight: '72px' }}>{durClock(now - stop.arrived!.at)}</p>
          <div className="my-1.5"><WaitBar calc={calc} axis={axis} now={now} size="row" /></div>
          <div role="status" aria-live="polite" className={`border-2 p-1.5 text-lg ${calc.state === 'no_rate' || !over ? 'border-ink bg-paper' : 'border-amber bg-amber-tint'}`}>
            {calc.arrived !== null && stop.arrived!.at < stop.slot && now < stop.slot ? (
              <p>{t('driver.clockStarts', { time: hhmm(stop.slot) })}</p>
            ) : !over ? (
              <p><b>{t('driver.freeLeft')}: {durClock(freeLeft)}</b><br /><span className="text-md text-ink-2">{t('driver.freeEnds', { time: hhmm(calc.freeEndsAt!) })}</span></p>
            ) : (
              <p><b className="text-amber-ink">{t('driver.freeEnded', { time: hhmm(calc.freeEndsAt!) })}</b><br /><span className="text-md text-ink-2">{t('driver.overBy', { time: durClock(-freeLeft) })}</span></p>
            )}
          </div>
        </div>
      )}

      {stop.left && <p className="mt-2 border-2 border-ink p-1.5 text-lg"><Check className="mr-1 inline" size={22} />{t('driver.finished')}</p>}

      <div className="mt-2">
        {!onSite ? (
          <button onClick={onArrive} className="flex min-h-[120px] w-full items-center justify-center gap-2 border-2 border-ink bg-ink text-4xl font-semibold text-paper active:bg-ink-hover" style={{ fontFamily: '"IBM Plex Sans Condensed"' }}>
            <LogIn size={40} />{t('driver.arrived')}
          </button>
        ) : (
          <button onClick={onLeave} className="flex min-h-[120px] w-full items-center justify-center gap-2 border-4 border-ink bg-paper text-4xl font-semibold text-ink active:bg-mist-2" style={{ fontFamily: '"IBM Plex Sans Condensed"' }}>
            <LogOut size={40} />{t('driver.left')}
          </button>
        )}
        <p className="mt-0.5 text-sm text-ink-2">{t('driver.gpsOnce')}{offline ? ` ${t('driver.offlineSaves')}` : ''}</p>
      </div>

      {stop.arrived && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-md">
          <span className="font-semibold">{t('bar.arrived')} {hhmmss(stop.arrived.at)}</span>
          {stop.arrived.receivedAt === null ? <Pending /> : <span className="flex items-center gap-0.5 text-ink-2"><Check size={16} />{t('driver.sent')}</span>}
          <span className="w-full text-sm text-ink-2">{stop.arrived.simulatedGps ? t('stamp.simulated') : t('stamp.measured')}: {stop.arrived.lat?.toFixed(4)}, {stop.arrived.lng?.toFixed(4)}</span>
        </div>
      )}
    </section>
  )
}

function Photos({ stop }: { stop: Stop }) {
  const { t } = useI18n()
  const { dispatch, toast } = useStore()
  const cmr = useRef<HTMLInputElement>(null), cargo = useRef<HTMLInputElement>(null), doc = useRef<HTMLInputElement>(null)
  const disabled = !stop.arrived
  const add = async (file: File | undefined, kind: 'cmr' | 'cargo' | 'doc') => {
    if (!file) return
    try { dispatch({ t: 'photo', stopId: stop.id, kind, dataUrl: await resize(file) }); toast(t('driver.photoSaved')) }
    catch { toast(t('driver.photoFail')) }
  }
  return (
    <section className="border-t-2 border-ink px-2 py-2">
      <h2 className="mb-1 text-lg">{t('driver.photos')}</h2>
      <div className="grid grid-cols-2 gap-1">
        <button className="btn min-h-touch text-md" disabled={disabled} onClick={() => cmr.current?.click()}><Camera size={22} />{t('photo.cmr')}</button>
        <button className="btn min-h-touch text-md" disabled={disabled} onClick={() => cargo.current?.click()}><Camera size={22} />{t('photo.cargo')}</button>
        <button className="btn col-span-2 min-h-touch text-md" disabled={disabled} onClick={() => doc.current?.click()}><Camera size={22} />{t('photo.doc')}</button>
      </div>
      <input ref={doc} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label={t('photo.doc')} onChange={(e) => { add(e.target.files?.[0], 'doc'); e.target.value = '' }} />
      <input ref={cmr} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label={t('photo.cmr')} data-testid="cmr-input" onChange={(e) => { add(e.target.files?.[0], 'cmr'); e.target.value = '' }} />
      <input ref={cargo} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label={t('photo.cargo')} onChange={(e) => { add(e.target.files?.[0], 'cargo'); e.target.value = '' }} />
      {disabled && <p className="mt-0.5 text-sm text-ink-2">{t('driver.photosAfterArrive')}</p>}
      {!disabled && (
        <button className="mt-0.5 min-h-[40px] text-sm text-ink-2 underline" onClick={() => { dispatch({ t: 'photo', stopId: stop.id, kind: 'cmr' }); toast(t('driver.photoSaved')) }}>{t('driver.samplePhoto')}</button>
      )}
      {stop.photos.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {stop.photos.map((p) => (
            <li key={p.id} className="w-[56px]"><PhotoThumb photo={p} cmrNo={stop.cmrNo} />{p.receivedAt === null ? <Pending /> : <span className="flex items-center text-2xs text-ink-2"><Check size={12} />{hhmm(p.takenAt)}</span>}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Reasons({ stop }: { stop: Stop }) {
  const { t } = useI18n()
  const { state, dispatch, toast } = useStore()
  const [text, setText] = useState('')
  const toggle = (k: string) => dispatch({ t: 'delay', stopId: stop.id, reasons: stop.delayReasons.includes(k) ? stop.delayReasons.filter((x) => x !== k) : [...stop.delayReasons, k] })
  const disabled = !stop.arrived
  return (
    <section className="border-t-2 border-ink px-2 py-2">
      <h2 className="mb-1 text-lg">{t('driver.why')}</h2>
      <div className="grid grid-cols-2 gap-1">
        {REASONS.map((k) => {
          const on = stop.delayReasons.includes(k)
          return (
            <button key={k} disabled={disabled} aria-pressed={on} onClick={() => toggle(k)}
              className={`flex min-h-touch items-center gap-1 border-2 px-1.5 text-left text-md leading-tight ${on ? 'border-ink bg-ink text-paper' : 'border-ink bg-paper text-ink'} disabled:border-rule disabled:text-ink-4`}>
              {on && <Check size={18} className="shrink-0" />}{t(`reason.${k}` as Key)}
            </button>
          )
        })}
      </div>
      <label className="label mt-1.5 text-sm" htmlFor="dnote">{t('driver.note')}</label>
      <textarea id="dnote" className="input text-md" rows={2} disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} />
      {stop.notes.map((n) => <p key={n.id} className="mt-0.5 border-l-2 border-ink pl-1 text-md">{n.text}<span className="block text-sm text-ink-2">{dateTime(n.at)}</span></p>)}
      <button className="btn mt-1 min-h-touch w-full text-md" disabled={disabled || !text.trim()} onClick={() => { dispatch({ t: 'note', stopId: stop.id, text: text.trim(), by: state.driverId }); setText(''); toast(t('driver.recorded')) }}>{t('driver.saveNote')}</button>
    </section>
  )
}
