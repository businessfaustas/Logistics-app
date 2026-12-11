import { useCallback } from 'react'
import { useStore } from './store'
import { en, type Key } from './i18n.en'
import { lt } from './i18n.lt'
import { plural } from './format'

export type { Key }
const dict = { en, lt }
const NOUNS: Record<string, Record<'en' | 'lt', string[]>> = {
  claim: { en: ['claim', 'claims'], lt: ['reikalavimas', 'reikalavimai', 'reikalavimų'] },
  stop: { en: ['stop', 'stops'], lt: ['sustojimas', 'sustojimai', 'sustojimų'] },
  day: { en: ['day', 'days'], lt: ['diena', 'dienos', 'dienų'] },
  truck: { en: ['truck', 'trucks'], lt: ['vilkikas', 'vilkikai', 'vilkikų'] },
}

export function useI18n() {
  const { state } = useStore()
  const lang = state.lang
  const t = useCallback((key: Key, params?: Record<string, string | number>) => {
    const s = dict[lang][key] ?? dict.en[key] ?? key
    return params ? s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : s
  }, [lang])
  const tp = useCallback((noun: keyof typeof NOUNS, n: number) => plural(lang, n, NOUNS[noun][lang]), [lang])
  return { t, tp, lang }
}
