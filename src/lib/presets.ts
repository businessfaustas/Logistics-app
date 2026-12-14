import type { Rules } from './types'

/**
 * Starting points for waiting-time terms. These are NOT legal advice and not statutory defaults:
 * what can be charged depends on the contract, the country and the transport conditions that apply.
 * Every figure is editable per client and per site.
 */
export interface Preset { id: string; rules: Rules }
export const RULE_PRESETS: Preset[] = [
  { id: 'standard', rules: { freeMin: 120, ratePerHour: 30, stepMin: 30, dailyCap: 240, graceMin: 30, paymentDays: 30 } },
  { id: 'strict', rules: { freeMin: 60, ratePerHour: 35, stepMin: 60, dailyCap: 280, graceMin: 15, paymentDays: 30 } },
  { id: 'generous', rules: { freeMin: 180, ratePerHour: 38, stepMin: 60, dailyCap: 300, graceMin: 30, paymentDays: 45 } },
  { id: 'norate', rules: { freeMin: 120, ratePerHour: null, stepMin: 30, dailyCap: null, graceMin: 30, paymentDays: 30 } },
]
export const mergeRules = (base: Rules, over?: Partial<Rules>): Rules => (over ? { ...base, ...over } : base)
