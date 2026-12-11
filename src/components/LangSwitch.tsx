import { useStore } from '../lib/store'
import { useI18n } from '../lib/i18n'

export function LangSwitch({ big }: { big?: boolean }) {
  const { state, dispatch } = useStore()
  const { t } = useI18n()
  return (
    <div role="group" aria-label={t('settings.language')} className="inline-flex overflow-hidden rounded-full border border-rule-strong">
      {(['en', 'lt'] as const).map((l) => (
        <button key={l} aria-pressed={state.lang === l} onClick={() => dispatch({ t: 'lang', lang: l })}
          className={`${big ? 'min-h-touch min-w-touch text-md' : 'min-h-[32px] min-w-[40px] text-xs'} px-1 font-cond font-semibold uppercase ${state.lang === l ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-mist'}`}>{l}</button>
      ))}
    </div>
  )
}
