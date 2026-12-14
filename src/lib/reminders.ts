import { DAY } from './time'
import { claimCents, clientOf } from './selectors'
import type { Claim, ReminderPolicy, State } from './types'

export const DEFAULT_POLICY: ReminderPolicy = { enabled: true, mode: 'ask', steps: [-3, 3, 10, 21] }

export interface Planned { claim: Claim; index: number; day: number; at: number; sent: boolean }

/** Reminders only follow open claims that nobody has disputed: nagging during a dispute makes it worse. */
export const remindable = (c: Claim) => c.status === 'sent' && !!c.dueAt

export function scheduleFor(c: Claim, policy: ReminderPolicy): Planned[] {
  if (!remindable(c)) return []
  return policy.steps.map((day, index) => ({ claim: c, index, day, at: (c.dueAt as number) + day * DAY, sent: c.reminders.some((r) => r.step === index || (r.step === undefined && r.at >= (c.dueAt as number) + day * DAY)) }))
}

/** For each claim, only the latest step that is due and newer than the last one sent. Earlier steps are skipped, never batched. */
export function dueReminders(s: State, now: number): Planned[] {
  const p = s.reminderPolicy
  if (!p.enabled) return []
  const out: Planned[] = []
  for (const c of s.claims) {
    const plan = scheduleFor(c, p)
    const maxSent = plan.reduce((m, x) => (x.sent ? Math.max(m, x.index) : m), -1)
    // a heads-up before the due date makes no sense once the date has passed
    const due = plan.filter((x) => x.at <= now && x.index > maxSent && (x.day >= 0 || now <= (c.dueAt as number)))
    if (due.length) out.push(due[due.length - 1])
  }
  return out.sort((a, b) => a.at - b.at)
}

export function upcoming(s: State, now: number, withinDays = 21): Planned[] {
  const p = s.reminderPolicy
  if (!p.enabled) return []
  const out: Planned[] = []
  for (const c of s.claims) {
    const plan = scheduleFor(c, p)
    const maxSent = plan.reduce((m, x) => (x.sent ? Math.max(m, x.index) : m), -1)
    for (const x of plan) if (x.at > now && x.at <= now + withinDays * DAY && x.index > maxSent) out.push(x)
  }
  return out.sort((a, b) => a.at - b.at)
}

export const toneKey = (day: number, index: number): 'ahead' | 'first' | 'second' | 'final' =>
  day < 0 ? 'ahead' : index <= 1 || day <= 3 ? 'first' : day <= 10 ? 'second' : 'final'

export const sentLog = (s: State) =>
  s.claims.flatMap((c) => c.reminders.map((r) => ({ claim: c, r, client: clientOf(s, c.clientId) }))).sort((a, b) => b.r.at - a.r.at)

export const openValue = (s: State, c: Claim, now: number) => claimCents(s, c, now)
