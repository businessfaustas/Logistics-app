import { useI18n } from '../lib/i18n'
import { useNow, useStore } from '../lib/store'
import { analytics, type Range } from '../lib/analytics'
import { clientOf, rulesOf, siteOf } from '../lib/selectors'
import { Link } from '../lib/router'
import { money } from '../lib/format'
import { Section } from './ui'

/** Ranks loading and unloading locations by the money their waiting time represents. */
export function LocationRanking({ limit = 5, range = '90', compact = false }: { limit?: number; range?: Range; compact?: boolean }) {
  const { t } = useI18n()
  const { state } = useStore()
  const now = useNow(60000)
  const a = analytics(state, now, range)
  const list = a.bySite.filter(([, b]) => b.potential > 0 || b.overMin > 0).sort((x, y) => y[1].potential - x[1].potential || y[1].overMin - x[1].overMin).slice(0, limit)
  const max = Math.max(1, ...list.map(([, b]) => b.potential))
  const total = a.total.potential || 1
  return (
    <Section title={t('rank.title')} sub={t('rank.sub')}>
      <ol className="divide-y divide-rule/60">
        {list.map(([id, b], i) => {
          const site = siteOf(state, id), client = clientOf(state, site.clientId)
          const stop = state.stops.find((x) => x.siteId === id)
          const free = stop ? rulesOf(state, stop).freeMin / 60 : 0
          return (
            <li key={id} className="grid grid-cols-[24px_1fr_auto] items-center gap-x-2 gap-y-0.5 py-1.5">
              <span className="font-cond text-lg font-semibold text-ink-3">{i + 1}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{site.name} <span className="font-normal text-ink-3">· {client.name}</span></p>
                <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-amber" style={{ width: `${(b.potential / max) * 100}%` }} /></div>
                {!compact && <p className="mt-0.5 text-xs text-ink-3">{t('rank.hours')}: {(b.overMin / 60).toFixed(1)} h · {t('rank.share')}: {Math.round((b.potential / total) * 100)}% · {t('rank.free')}: {free} h · <Link to="/sites" className="underline">{t('rank.terms')}</Link></p>}
              </div>
              <div className="text-right"><p className="font-cond text-lg font-semibold text-amber-ink">{money(b.potential)}</p>{compact && <p className="text-xs text-ink-3">{(b.overMin / 60).toFixed(1)} h</p>}</div>
            </li>
          )
        })}
        {list.length === 0 && <li className="py-1 text-sm text-ink-3">{t('an.none')}</li>}
      </ol>
    </Section>
  )
}
