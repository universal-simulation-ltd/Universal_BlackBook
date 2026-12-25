// The birthday notification (phone app): Tune this app ▸ Birthday
// notifications, off to start. One a day with a birthday on it, at the chosen
// time, for the coming year; rebuilt with the rest (native/notify.ts).

import { nextBirthday, todayParts } from './birthday'
import { toDigestAt } from './todoDigest'
import type { Contact } from './types'

export const BIRTHDAY_DEFAULT_AT = '09:00'

export interface BirthdayAlert {
  /** When it shows, epoch ms. */
  when: number
  people: { id: string; name: string }[]
}

export function birthdayAlerts(contacts: Contact[], now: Date, at: string, unnamed: string): BirthdayAlert[] {
  const [h, m] = toDigestAt(at).split(':').map(Number)
  const today = todayParts(now)
  // Past today's time, today's birthdays have been told: count from tomorrow.
  const passed = new Date(today.year, today.month - 1, today.day, h, m).getTime() <= now.getTime()
  const from = passed ? todayParts(new Date(today.year, today.month - 1, today.day + 1)) : today
  const byDay = new Map<number, BirthdayAlert>()
  for (const c of contacts) {
    if (c.hideBirthday) continue
    const next = nextBirthday(c.birthdate, from)
    if (!next) continue
    const when = new Date(from.year, from.month - 1, from.day + next.inDays, h, m).getTime()
    const alert = byDay.get(when) ?? { when, people: [] }
    alert.people.push({ id: c.id, name: c.name || unnamed })
    byDay.set(when, alert)
  }
  return [...byDay.values()].sort((a, b) => a.when - b.when)
}
