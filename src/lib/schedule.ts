// Routines ▸ View ▸ Schedule (James, 2026-12-30: "add in a schedule to
// routines view options so I can put in e.g. Monday 10am Woking rhyme time and
// then see everything in calendar view"). A routine may have a weekday (`on`,
// a weekly one's) and a time (`at`, a daily or weekly one's), and a
// monthly one a date (`date`, James 2027-01-02); the ones that do are drawn on a week's calendar, with the to-dos due and the dinner planned
// each day.
import { isoWeekday, nightKey } from './dinners'
import type { Period, Routine } from './routines'
import type { Todo } from './todos'

/** A 24-hour time: "10:00". */
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
export const isTime = (v: unknown): v is string => typeof v === 'string' && TIME.test(v)
/** Monday 1 … Sunday 7; 0 is "no day", said outright (see keepSchedule). */
export const isWeekday = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 7

/** A day of the month, 1 to 31; 0 is "no date", said outright as a weekday's is. */
export const isDate = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 31

/** The day of the month a monthly routine is on, or undefined for any. */
export const dateOf = (r: Pick<Routine, 'every' | 'date'>) => (r.every === 'month' && r.date ? r.date : undefined)
/** The weekday a routine is on, or undefined for any day. */
export const dayOf = (r: Pick<Routine, 'every' | 'on'>) => (r.every === 'week' && r.on ? r.on : undefined)
/** Its time, or undefined for any time. */
export const timeOf = (r: Pick<Routine, 'every' | 'at' | 'date'>) => ((r.every === 'week' || r.every === 'day' || dateOf(r)) && r.at ? r.at : undefined)

/** On the calendar: a weekly one with a day, a daily one with a time, a monthly one with a date. */
export function isScheduled(r: Pick<Routine, 'every' | 'on' | 'at' | 'date'>): boolean {
  return r.every === 'month' ? Boolean(dateOf(r)) : r.every === 'week' ? Boolean(dayOf(r)) : r.every === 'day' ? Boolean(timeOf(r)) : false
}

/**
 * The online copy's routines with their day and time kept. A build from before
 * the Schedule doesn't know the two fields, so it drops them from every routine
 * it saves. A build that does know them says "no day" outright (`on: 0`), so
 * both missing online means "says nothing", and this device's stand. The date
 * came later, so it is missing, or not, on its own.
 */
export function keepSchedule(online: Routine[], here: Routine[]): Routine[] {
  const mine = new Map(here.map((r) => [r.id, r]))
  return online.map((r) => {
    const m = mine.get(r.id)
    if (!m) return r
    const old = r.on === undefined && r.at === undefined
    const lost = {
      ...(old && m.on !== undefined && { on: m.on }),
      ...(old && m.at !== undefined && { at: m.at }),
      ...(r.date === undefined && m.date !== undefined && { date: m.date }),
    }
    return Object.keys(lost).length ? { ...r, ...lost } : r
  })
}

export interface DayPlan {
  date: Date
  /** YYYY-MM-DD. */
  key: string
  routines: Routine[]
  todos: Todo[]
}

/** The week from `monday`: each day's routines (timed ones first, by time) and the open to-dos due on it. */
export function weekPlan(monday: Date, routines: Routine[], todos: Todo[]): DayPlan[] {
  const on = routines.filter(isScheduled)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    const key = nightKey(date)
    const n = isoWeekday(date)
    const isLast = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getDate() === 1
    // The 31st falls on a shorter month's last day.
    const onDate = (d: number) => d === date.getDate() || (isLast && d > date.getDate())
    return {
      date,
      key,
      routines: on
        .filter((r) => (r.every === 'month' ? onDate(dateOf(r) ?? 0) : r.every === 'day' || dayOf(r) === n))
        .sort((a, b) => (timeOf(a) ?? '99').localeCompare(timeOf(b) ?? '99') || a.createdAt - b.createdAt),
      todos: todos.filter((x) => x.due === key && !x.doneAt),
    }
  })
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('en').replace(/[.,]+$/, '')

/** Little words that lead into a day or a time ("every Monday at 10"), in the app's languages. */
const LEADS = new Set(
  'every each on at the jeden jede am um cada el los todos a las la chaque tous les le ogni il alle ore toda todas todo as na no de her saat uhr'.split(' '),
)

/** Every weekday's names in `locale` and in English; the short ones apart, as they are ordinary words too ("sat"). */
function weekdayNames(locale: string): { long: Map<string, number>; short: Map<string, number> } {
  const long = new Map<string, number>()
  const short = new Map<string, number>()
  for (const l of [locale, 'en']) {
    for (let n = 1; n <= 7; n++) {
      const d = new Date(2024, 0, n) // 1 January 2024 was a Monday
      const name = fold(new Intl.DateTimeFormat(l, { weekday: 'long' }).format(d))
      const names = [name, `${name}s`, ...(name.endsWith('-feira') ? [name.slice(0, -6)] : [])]
      for (const x of names) if (!long.has(x)) long.set(x, n)
      const s = fold(new Intl.DateTimeFormat(l, { weekday: 'short' }).format(d))
      if (!short.has(s)) short.set(s, n)
    }
  }
  return { long, short }
}

/** "10am", "10:30", "10.30pm", "14h", "14h30" as a 24-hour time, or null. */
export function readTime(word: string): string | null {
  const m = /^(\d{1,2})(?:([:.h])(\d{2})?)?(am|pm)?$/.exec(word.toLowerCase().replace(/[,;]$/, ''))
  if (!m) return null
  const [, hh, sep, mm, half] = m
  // A bare number is not a time, and neither is "10:" on its own.
  if (!half && !mm && sep !== 'h') return null
  if (sep && sep !== 'h' && !mm) return null
  let h = Number(hh)
  const min = Number(mm ?? 0)
  if (half) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (half === 'pm' ? 12 : 0)
  }
  if (h > 23 || min > 59) return null
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export interface Typed {
  title: string
  every: Period
  on?: number
  at?: string
}

/**
 * "Monday 10am Woking rhyme time" as a weekly routine on Monday at 10:00. The
 * day and the time may be anywhere in it, in the app's language or English. A
 * time and no day is every day. Neither: null, there is nothing to put on the
 * calendar.
 */
export function readSchedule(text: string, locale: string): Typed | null {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const { long, short } = weekdayNames(locale)
  let on: number | undefined
  let at: string | undefined
  const gone = new Set<number>()
  const take = (i: number) => {
    gone.add(i)
    for (let j = i - 1; j >= 0 && !gone.has(j) && LEADS.has(fold(words[j])); j--) gone.add(j)
  }
  words.forEach((w, i) => {
    if (gone.has(i)) return
    if (on === undefined) {
      const f = fold(w)
      // A short name only where a day would be: first, or after "every".
      const day = long.get(f) ?? (words.slice(0, i).every((x, j) => gone.has(j) || LEADS.has(fold(x))) ? short.get(f) : undefined)
      if (day) {
        on = day
        take(i)
        return
      }
    }
    if (at === undefined) {
      const next = words[i + 1]?.toLowerCase().replace(/[.,]/g, '')
      const joined = /^\d{1,2}([:.]\d{2})?$/.test(w) && (next === 'am' || next === 'pm') ? readTime(w + next) : null
      const uhr = /^\d{1,2}$/.test(w) && next === 'uhr' ? readTime(`${w}h`) : null
      const time = joined ?? uhr ?? readTime(w)
      if (time) {
        at = time
        take(i)
        if (joined || uhr || next === 'uhr') gone.add(i + 1)
      }
    }
  })
  const title = words.filter((_, i) => !gone.has(i)).join(' ').replace(/^[-–:,\s]+/, '')
  if ((on === undefined && at === undefined) || !title) return null
  return { title, every: on ? 'week' : 'day', ...(on ? { on } : {}), ...(at ? { at } : {}) }
}

/** "10:00" as the language writes a time. */
export function timeText(at: string, locale: string): string {
  const [h, m] = at.split(':').map(Number)
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(2024, 0, 1, h, m))
}

/** Monday 1 … Sunday 7, named. */
export function weekdayName(n: number, locale: string, width: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(locale, { weekday: width }).format(new Date(2024, 0, n))
}

/** A day of the month as the language says it: "15th", "1er", "15". */
export function dateText(n: number, locale: string): string {
  if (locale.startsWith('en')) return n + { one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)]
  return locale.startsWith('fr') && n === 1 ? '1er' : String(n)
}
