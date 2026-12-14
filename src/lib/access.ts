import type { Role, State } from './types'
import { person } from './selectors'

/**
 * Which top-level pages each role may open. This hides screens in the browser only:
 * it is a design for the real permission model, not security. Enforcement belongs on the server.
 */
const PAGES: Record<Role, string[] | 'all'> = {
  owner: 'all',
  dispatcher: ['', 'board', 'stops', 'trucks', 'claims', 'clients', 'sites'],
  accountant: ['', 'stops', 'claims', 'reminders', 'analytics', 'clients'],
  driver: ['driver'],
}
export const roleOf = (s: State): Role => person(s, s.currentUser)?.role ?? 'dispatcher'
export const canOpen = (role: Role, seg: string) => PAGES[role] === 'all' || (PAGES[role] as string[]).includes(seg)
export const firstPage = (role: Role) => (role === 'driver' ? '/driver' : '/')
