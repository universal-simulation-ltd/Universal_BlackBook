// The Routines tab (James, 2026-12-15: "routines, and then you're able to set
// up commitments. So daily I want to do this, weekly I want to do that,
// monthly I want to do this, and then a view which shows you which things you
// still need to do for today, this week, this month"). A routine is a thing
// you have committed to doing once every day, week, month or year. One with no
// period is a one-off (James, 2026-12-15: "if it's uncategorized, have it
// just as a one-off category"): done once, it stays done.
//
// Every year (James, 2026-12-17: "a this year category that repeats every
// year so I can put things like do accounts with deadlines possible by month
// e.g. end of January"): a yearly routine may be due by the end of a month
// (`due`, 1 to 12). Its year is the twelve months that END with that month, so
// accounts due by the end of January are for February to January: done in
// December, they're done for the January coming. No month is December, the
// calendar year.
//
// A date for a monthly one (James, 2027-01-02: "an optional date eg every
// month... on the 15th"): `date`, 1 to 31, a shorter month's last day standing
// in for a day it lacks. Its period is still the calendar month, so paid on the
// 3rd or the 20th it is done for that month; but it is listed under This week
// and Today as the date nears (shownIn), and Overdue once it has gone by.
//
// An older build reads a one-off as every day (toRoutine's fallback).
//
// Done is worked out, never renewed: a routine keeps the moment it was last
// ticked (`doneAt`), and it is done while that moment falls in the period on
// now (this day, this week, this month). So nothing has to untick anything at
// midnight, and a tick made on another device syncs like any other edit.
//
// Its own collection (vault key `routines`), not a flag on a to-do: an older
// build reading the to-do list would show a weekly routine as a plain to-do,
// and Clear done would delete it.

import { dateOf, isDate, isTime, isWeekday } from './schedule'

/** How often: the period a routine is done once in, or `once`, a one-off. */
export const PERIODS = ['day', 'week', 'month', 'year', 'once'] as const
export type Period = (typeof PERIODS)[number]
/** A period that comes round again. */
export type Repeat = Exclude<Period, 'once'>

export interface Routine {
  id: string
  /** What it is. The only thing you type. */
  title: string
  every: Period
  /** A yearly one's deadline: due by the end of this month (1 January to 12 December). None: December. */
  due?: number
  /** A weekly one's day, Monday 1 to Sunday 7 (lib/schedule.ts); 0 is any day, once one was taken off. */
  on?: number
  /** A monthly one's day of the month, 1 to 31; 0 is any day, once one was taken off. */
  date?: number
  /** A daily or weekly one's time, or a monthly one's with a date: "10:00"; empty once one was taken off. */
  at?: string
  /** Epoch ms it was last ticked. Done while that falls in the period on now. */
  doneAt?: number
  createdAt: number
  updatedAt: number
}

export const ROUTINE_LIMITS = { routines: 5_000, title: 500 }

const isPeriod = (v: unknown): v is Period => typeof v === 'string' && (PERIODS as readonly string[]).includes(v)
const isMonth = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 12

/** The month (1 to 12) a yearly routine is due by the end of: December unless it says. */
export function dueMonth(due?: number): number {
  return isMonth(due) ? due : 12
}

/**
 * Local midnight at the start of the period `now` falls in. Weeks start on a
 * Monday (the UK's, and ISO 8601's, week). A year starts on the 1st of the
 * month after its `due` month (1 January when it is December's).
 */
export function periodStart(every: Repeat, now = Date.now(), due?: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  if (every === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  else if (every === 'month') d.setDate(1)
  else if (every === 'year') {
    d.setDate(1)
    const first = dueMonth(due) % 12 // 0-based: the month after the due one
    while (d.getMonth() !== first) d.setMonth(d.getMonth() - 1)
  }
  return d.getTime()
}

/** Local midnight at the start of the NEXT period: when this one ends (a year's: the end of its due month). */
export function periodEnd(every: Repeat, now = Date.now(), due?: number): number {
  const d = new Date(periodStart(every, now, due))
  if (every === 'day') d.setDate(d.getDate() + 1)
  else if (every === 'week') d.setDate(d.getDate() + 7)
  else if (every === 'month') d.setMonth(d.getMonth() + 1)
  else d.setFullYear(d.getFullYear() + 1)
  return d.getTime()
}

/** Local midnight at the end of a monthly date's day, in the month `now` is in: the 31st is a shorter month's last. */
export function dateEnd(date: number, now = Date.now()): number {
  const d = new Date(now)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth(), Math.min(date, last) + 1).getTime()
}

/** Calendar days left in the period, today included: 1 on a Sunday for a week. */
export function daysLeft(every: Repeat, now = Date.now(), due?: number): number {
  const today = periodStart('day', now)
  const end = periodEnd(every, now, due)
  let n = 0
  // Counted day by day, so a clock change (a 23- or 25-hour day) still counts as one.
  for (const d = new Date(today); d.getTime() < end; d.setDate(d.getDate() + 1)) n++
  return n
}

/** Done in the period on now; a one-off, done at all. */
export function isDone(r: Pick<Routine, 'every' | 'doneAt' | 'due'>, now = Date.now()): boolean {
  if (r.every === 'once') return r.doneAt !== undefined
  return r.doneAt !== undefined && r.doneAt >= periodStart(r.every, now, r.due) && r.doneAt < periodEnd(r.every, now, r.due)
}

/**
 * Overdue (James, 2026-12-16: "an Overdue section at the top which contains
 * any tasks not done within the time frame"): a repeating routine that was
 * not done in the period before this one and has not been done in this one
 * yet. It had that whole period, or the part of it after it was made, to be
 * done in. Ticking it now clears it: it is done for this period. A one-off
 * has no time frame, so it is never overdue. A monthly one with a date is
 * overdue from the day after it, if it was there by then to be done.
 */
export function isOverdue(r: Pick<Routine, 'every' | 'doneAt' | 'createdAt' | 'due' | 'date'>, now = Date.now()): boolean {
  if (r.every === 'once' || isDone(r, now)) return false
  const date = dateOf(r)
  if (date) {
    const end = dateEnd(date, now)
    if (now >= end && r.createdAt < end) return true
  }
  const thisStart = periodStart(r.every, now, r.due)
  // Made in this period: it has had no time frame to miss yet.
  if (r.createdAt >= thisStart) return false
  const lastStart = periodStart(r.every, thisStart - 1, r.due)
  // Made after last month's date: it has had no date to miss yet.
  if (date && r.createdAt >= dateEnd(date, lastStart)) return false
  return r.doneAt === undefined || r.doneAt < lastStart
}

/**
 * Where a yearly routine still to do is listed as its deadline nears (James,
 * 2026-12-17: "if it comes to that month and it's not done transition it to
 * the month todo, then week, then today at end of month"): its deadline day
 * in Today, the week its deadline ends in This week, its deadline month in
 * This month, else This year. Its period is still the year: done is done for
 * the year, and late is still Overdue.
 */
export function yearlyShownIn(due: number | undefined, now = Date.now()): Repeat {
  return nearest(periodEnd('year', now, due), now)
}

/** The smallest period on now that an end falls in. */
function nearest(end: number, now: number): Repeat {
  if (end <= periodEnd('day', now)) return 'day'
  if (end <= periodEnd('week', now)) return 'week'
  if (end <= periodEnd('month', now)) return 'month'
  return 'year'
}

/** When one still to do is due: a yearly one's month end, a monthly one's date still to come. */
export function deadline(r: Pick<Routine, 'every' | 'due' | 'date'>, now = Date.now()): number | undefined {
  if (r.every === 'year') return periodEnd('year', now, r.due)
  const date = dateOf(r)
  const end = date && dateEnd(date, now)
  return end && end > now ? end : undefined
}

/** The block one still to do is listed in: its own period's, or a nearer one's as its deadline comes up. */
export function shownIn(r: Pick<Routine, 'every' | 'due' | 'date'>, now = Date.now()): Period {
  if (r.every === 'year') return yearlyShownIn(r.due, now)
  const end = deadline(r, now)
  return end ? nearest(end, now) : r.every
}

/** Deadlines first, the soonest first; then as compareRoutines. */
export function compareDeadlines(a: Routine, b: Routine, now = Date.now()): number {
  const [x, y] = [deadline(a, now) ?? Infinity, deadline(b, now) ?? Infinity]
  return x === y ? compareRoutines(a, b) : x - y
}

/** The oldest first, so a list keeps the order things were added in. */
export function compareRoutines(a: Routine, b: Routine): number {
  return a.createdAt - b.createdAt || a.id.localeCompare(b.id)
}

/** A stored, synced or backed-up record as a Routine, or null. One bad row is dropped, never thrown over. */
export function toRoutine(raw: unknown): Routine | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id || r.id.length > 100) return null
  const createdAt = typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now()
  return {
    id: r.id,
    title: typeof r.title === 'string' ? r.title.slice(0, ROUTINE_LIMITS.title) : '',
    every: isPeriod(r.every) ? r.every : 'day',
    ...(isMonth(r.due) ? { due: r.due } : {}),
    ...(isWeekday(r.on) ? { on: r.on } : {}),
    ...(isDate(r.date) ? { date: r.date } : {}),
    ...(isTime(r.at) || r.at === '' ? { at: r.at as string } : {}),
    ...(typeof r.doneAt === 'number' && Number.isFinite(r.doneAt) ? { doneAt: r.doneAt } : {}),
    createdAt,
    updatedAt: typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : createdAt,
  }
}

export function toRoutines(raw: unknown): Routine[] {
  if (!Array.isArray(raw)) return []
  const out: Routine[] = []
  const seen = new Set<string>()
  for (const r of raw.slice(0, ROUTINE_LIMITS.routines)) {
    const x = toRoutine(r)
    if (x && !seen.has(x.id)) {
      out.push(x)
      seen.add(x.id)
    }
  }
  return out
}

/**
 * Two lists of routines as one (signing in, a backup file): every routine
 * from both, the later edit where both have it. `online` keeps its order.
 */
export function mergeRoutines(online: Routine[], local: Routine[]): Routine[] {
  const out = [...online]
  const index = new Map(out.map((r, i) => [r.id, i]))
  for (const r of local) {
    const at = index.get(r.id)
    if (at === undefined) {
      index.set(r.id, out.length)
      out.push(r)
    } else if (r.updatedAt > out[at].updatedAt) {
      out[at] = r
    }
  }
  return out
}
