// Birthdays as a calendar file (.ics): one all-day event per person, repeating
// every year, for any calendar to take in.

import { parseBirthday } from './birthday'
import { foldLine } from './vcard'
import type { Contact } from './types'

const escapeText = (v: string) =>
  v.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,')

const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '')

/** Everybody with a birthday who has not been hidden from the birthdays list. */
export function calendarPeople(contacts: Contact[]): Contact[] {
  return contacts.filter((c) => !c.hideBirthday && parseBirthday(c.birthdate))
}

export function birthdaysIcs(contacts: Contact[], title: (name: string) => string, now = new Date()): string {
  const stamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
  const events = calendarPeople(contacts).flatMap((c) => {
    const { month, day: dom } = parseBirthday(c.birthdate)!
    // From this year. 29 February repeats on February's last day, so it shows
    // every year in every calendar.
    const leapDay = month === 2 && dom === 29
    const start = new Date(Date.UTC(now.getFullYear(), month - 1, dom))
    if (leapDay) start.setUTCMonth(2, 0)
    const end = new Date(start.getTime() + 86_400_000)
    return [
      'BEGIN:VEVENT',
      `UID:${c.id}@blackbook`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(start)}`,
      `DTEND;VALUE=DATE:${day(end)}`,
      leapDay ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY',
      `SUMMARY:${escapeText(title(c.name || c.email || c.phone))}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UNI SIM//Universal BlackBook//EN', ...events, 'END:VCALENDAR', '']
    .map(foldLine)
    .join('\r\n')
}
