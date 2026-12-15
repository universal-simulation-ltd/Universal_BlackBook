// The daily to-do notification (James, 2026-12-15: "Add notification option
// for daily you have x todos due today and x tomorrow"). Tune this app ▸ Daily
// to-do notification, off to start: the phone app schedules one a day at the
// chosen time (native/notify.ts), counted from the to-dos as they are when it
// schedules. Any change to a to-do, and the app coming to the front, schedules
// them again, so the counts keep up. A day with nothing due that day or the
// next stays quiet. Counts only, so nothing private is on the lock screen.

import type { Todo } from './todos'

export interface TodoDigest {
  /** When it shows, epoch ms. */
  when: number
  today: number
  tomorrow: number
}

export const DIGEST_DEFAULT_AT = '08:00'
const AT = /^([01]\d|2[0-3]):([0-5]\d)$/

/** A `HH:mm` time, or the 8am default. */
export function toDigestAt(raw: unknown): string {
  return typeof raw === 'string' && AT.test(raw) ? raw : DIGEST_DEFAULT_AT
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Due that day, still open, and not snoozed past it. Daily ones have their own drawer. */
function dueOn(todos: Todo[], day: string): number {
  return todos.filter((x) => x.due === day && x.doneAt === undefined && !x.daily && !(x.snoozedUntil && x.snoozedUntil > day)).length
}

/** The next `days` days' notifications at `at` (local time), after `now`. */
export function todoDigests(todos: Todo[], now: Date, at: string, days = 14): TodoDigest[] {
  const [h, m] = toDigestAt(at).split(':').map(Number)
  const out: TodoDigest[] = []
  for (let i = 0; i <= days; i++) {
    const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m)
    if (when.getTime() <= now.getTime()) continue
    const next = new Date(when.getFullYear(), when.getMonth(), when.getDate() + 1)
    const today = dueOn(todos, iso(when))
    const tomorrow = dueOn(todos, iso(next))
    if (today || tomorrow) out.push({ when: when.getTime(), today, tomorrow })
    if (out.length >= days) break
  }
  return out
}
