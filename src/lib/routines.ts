// The Routines tab (James, 2026-12-15: "routines, and then you're able to set
// up commitments. So daily I want to do this, weekly I want to do that,
// monthly I want to do this, and then a view which shows you which things you
// still need to do for today, this week, this month"). A routine is a thing
// you have committed to doing once every day, week or month. One with no
// period is a one-off (James, 2026-12-15: "if it's uncategorized, have it
// just as a one-off category"): done once, it stays done.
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

/** How often: the period a routine is done once in, or `once`, a one-off. */
export const PERIODS = ['day', 'week', 'month', 'once'] as const
export type Period = (typeof PERIODS)[number]
/** A period that comes round again. */
export type Repeat = Exclude<Period, 'once'>

export interface Routine {
  id: string
  /** What it is. The only thing you type. */
  title: string
  every: Period
  /** Epoch ms it was last ticked. Done while that falls in the period on now. */
  doneAt?: number
  createdAt: number
  updatedAt: number
}

export const ROUTINE_LIMITS = { routines: 5_000, title: 500 }

const isPeriod = (v: unknown): v is Period => typeof v === 'string' && (PERIODS as readonly string[]).includes(v)

/**
 * Local midnight at the start of the period `now` falls in. Weeks start on a
 * Monday (the UK's, and ISO 8601's, week).
 */
export function periodStart(every: Repeat, now = Date.now()): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  if (every === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  else if (every === 'month') d.setDate(1)
  return d.getTime()
}

/** Local midnight at the start of the NEXT period: when this one ends. */
export function periodEnd(every: Repeat, now = Date.now()): number {
  const d = new Date(periodStart(every, now))
  if (every === 'day') d.setDate(d.getDate() + 1)
  else if (every === 'week') d.setDate(d.getDate() + 7)
  else d.setMonth(d.getMonth() + 1)
  return d.getTime()
}

/** Calendar days left in the period, today included: 1 on a Sunday for a week. */
export function daysLeft(every: Repeat, now = Date.now()): number {
  const today = periodStart('day', now)
  let n = 0
  // Counted day by day, so a clock change (a 23- or 25-hour day) still counts as one.
  for (const d = new Date(today); d.getTime() < periodEnd(every, now); d.setDate(d.getDate() + 1)) n++
  return n
}

/** Done in the period on now; a one-off, done at all. */
export function isDone(r: Pick<Routine, 'every' | 'doneAt'>, now = Date.now()): boolean {
  if (r.every === 'once') return r.doneAt !== undefined
  return r.doneAt !== undefined && r.doneAt >= periodStart(r.every, now) && r.doneAt < periodEnd(r.every, now)
}

/**
 * Overdue (James, 2026-12-16: "an Overdue section at the top which contains
 * any tasks not done within the time frame"): a repeating routine that was
 * not done in the period before this one and has not been done in this one
 * yet. It had that whole period, or the part of it after it was made, to be
 * done in. Ticking it now clears it: it is done for this period. A one-off
 * has no time frame, so it is never overdue.
 */
export function isOverdue(r: Pick<Routine, 'every' | 'doneAt' | 'createdAt'>, now = Date.now()): boolean {
  if (r.every === 'once' || isDone(r, now)) return false
  const thisStart = periodStart(r.every, now)
  // Made in this period: it has had no time frame to miss yet.
  if (r.createdAt >= thisStart) return false
  const lastStart = periodStart(r.every, thisStart - 1)
  return r.doneAt === undefined || r.doneAt < lastStart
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
