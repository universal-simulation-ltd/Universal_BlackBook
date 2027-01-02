import { describe, expect, it } from 'vitest'
import { daysLeft, isDone, isOverdue, mergeRoutines, periodEnd, periodStart, toRoutine, toRoutines, yearlyShownIn, compareDeadlines, shownIn, type Routine } from './routines'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

describe('periods', () => {
  it('a day runs midnight to midnight', () => {
    expect(periodStart('day', at(2026, 12, 15, 18))).toBe(at(2026, 12, 15, 0))
    expect(periodEnd('day', at(2026, 12, 15, 18))).toBe(at(2026, 12, 16, 0))
  })

  it('a week starts on Monday', () => {
    // Tue 15 Dec 2026 → Mon 14 Dec; Sun 20 Dec is still that week.
    expect(periodStart('week', at(2026, 12, 15))).toBe(at(2026, 12, 14, 0))
    expect(periodStart('week', at(2026, 12, 20))).toBe(at(2026, 12, 14, 0))
    expect(periodStart('week', at(2026, 12, 14, 0))).toBe(at(2026, 12, 14, 0))
    expect(periodEnd('week', at(2026, 12, 20, 23))).toBe(at(2026, 12, 21, 0))
  })

  it('a week can cross a month and a year', () => {
    expect(periodStart('week', at(2027, 1, 1))).toBe(at(2026, 12, 28, 0))
  })

  it('a month starts on the 1st', () => {
    expect(periodStart('month', at(2026, 12, 15))).toBe(at(2026, 12, 1, 0))
    expect(periodEnd('month', at(2026, 12, 15))).toBe(at(2027, 1, 1, 0))
    expect(periodEnd('month', at(2027, 1, 31))).toBe(at(2027, 2, 1, 0))
  })

  it('counts the days left, today included', () => {
    expect(daysLeft('day', at(2026, 12, 15))).toBe(1)
    expect(daysLeft('week', at(2026, 12, 15))).toBe(6)
    expect(daysLeft('week', at(2026, 12, 20))).toBe(1)
    expect(daysLeft('month', at(2026, 12, 15))).toBe(17)
    // March holds the UK's clock change: still 31 days.
    expect(daysLeft('month', at(2027, 3, 1))).toBe(31)
    expect(daysLeft('month', at(2027, 10, 1))).toBe(31)
  })
})

describe('isDone', () => {
  it('is done only in the period it was ticked in', () => {
    const r = { every: 'day' as const, doneAt: at(2026, 12, 15, 9) }
    expect(isDone(r, at(2026, 12, 15, 23))).toBe(true)
    expect(isDone(r, at(2026, 12, 16, 0))).toBe(false)
    expect(isDone({ every: 'week', doneAt: at(2026, 12, 14, 8) }, at(2026, 12, 20, 22))).toBe(true)
    expect(isDone({ every: 'week', doneAt: at(2026, 12, 13, 22) }, at(2026, 12, 14, 8))).toBe(false)
    expect(isDone({ every: 'month', doneAt: at(2026, 12, 1, 0) }, at(2026, 12, 31, 23))).toBe(true)
    expect(isDone({ every: 'month', doneAt: at(2026, 11, 30, 23) }, at(2026, 12, 1, 1))).toBe(false)
    expect(isDone({ every: 'day' }, at(2026, 12, 15))).toBe(false)
  })

  it('a tick dated after now (another device clock) is not this period', () => {
    expect(isDone({ every: 'day', doneAt: at(2026, 12, 16, 9) }, at(2026, 12, 15, 9))).toBe(false)
  })
})

describe('isOverdue', () => {
  // Wed 16 Dec 2026, midday.
  const now = at(2026, 12, 16)
  const made = at(2026, 11, 1)

  it('a daily one missed yesterday is overdue until it is ticked today', () => {
    expect(isOverdue({ every: 'day', createdAt: made, doneAt: at(2026, 12, 14, 9) }, now)).toBe(true)
    expect(isOverdue({ every: 'day', createdAt: made }, now)).toBe(true)
    expect(isOverdue({ every: 'day', createdAt: made, doneAt: at(2026, 12, 15, 23) }, now)).toBe(false)
    expect(isOverdue({ every: 'day', createdAt: made, doneAt: at(2026, 12, 16, 8) }, now)).toBe(false)
  })

  it('a weekly or monthly one goes by the last week or month', () => {
    expect(isOverdue({ every: 'week', createdAt: made, doneAt: at(2026, 12, 7, 9) }, now)).toBe(false)
    expect(isOverdue({ every: 'week', createdAt: made, doneAt: at(2026, 12, 6, 9) }, now)).toBe(true)
    expect(isOverdue({ every: 'month', createdAt: made, doneAt: at(2026, 11, 2) }, now)).toBe(false)
    expect(isOverdue({ every: 'month', createdAt: made, doneAt: at(2026, 10, 31) }, now)).toBe(true)
  })

  it('one made in this period has had nothing to miss', () => {
    expect(isOverdue({ every: 'day', createdAt: at(2026, 12, 16, 8) }, now)).toBe(false)
    expect(isOverdue({ every: 'week', createdAt: at(2026, 12, 14, 8) }, now)).toBe(false)
    expect(isOverdue({ every: 'week', createdAt: at(2026, 12, 10, 8) }, now)).toBe(true)
  })

  it('a one-off is never overdue', () => {
    expect(isOverdue({ every: 'once', createdAt: made }, now)).toBe(false)
  })
})

describe('reading and merging', () => {
  it('reads what it can and drops the rest', () => {
    expect(toRoutine({ id: 'a', title: 'Run', every: 'week', createdAt: 1, updatedAt: 2 })).toEqual({ id: 'a', title: 'Run', every: 'week', createdAt: 1, updatedAt: 2 })
    expect(toRoutine({ id: 'b', title: 'X', every: 'fortnight', createdAt: 1 })?.every).toBe('day')
    expect(toRoutine({ id: 'c', title: 'X', every: 'once', createdAt: 1 })?.every).toBe('once')
    expect(toRoutine({ title: 'no id' })).toBeNull()
    expect(toRoutines([{ id: 'a' }, { id: 'a' }, null, 'x'])).toHaveLength(1)
    expect(toRoutines('nope')).toEqual([])
  })

  it('merges by the later edit', () => {
    const r = (id: string, updatedAt: number, title = id): Routine => ({ id, title, every: 'day', createdAt: 1, updatedAt })
    const out = mergeRoutines([r('a', 5, 'online'), r('b', 5)], [r('a', 9, 'local'), r('c', 1)])
    expect(out.map((x) => x.title)).toEqual(['local', 'b', 'c'])
    expect(mergeRoutines([r('a', 9, 'online')], [r('a', 5, 'local')])[0].title).toBe('online')
  })
})

describe('the backup file', () => {
  it('carries routines; an older file says nothing about them', async () => {
    const { parseBackup } = await import('./backup')
    const data = parseBackup({ contacts: [], routines: [{ id: 'r1', title: 'Run', every: 'week', doneAt: 5, createdAt: 1, updatedAt: 5 }, { bad: true }] })!
    expect(data.routines).toEqual([{ id: 'r1', title: 'Run', every: 'week', doneAt: 5, createdAt: 1, updatedAt: 5 }])
    expect(parseBackup({ contacts: [] })!.routines).toBeNull()
  })
})

describe('one-off routines', () => {
  it('stay done once ticked, whenever that was', () => {
    expect(isDone({ every: 'once' }, at(2026, 12, 15))).toBe(false)
    expect(isDone({ every: 'once', doneAt: at(2025, 1, 1) }, at(2026, 12, 15))).toBe(true)
  })
})

describe('every year (due by the end of a month)', () => {
  it('with no month, is the calendar year', () => {
    expect(periodStart('year', at(2026, 12, 17))).toBe(at(2026, 1, 1, 0))
    expect(periodEnd('year', at(2026, 12, 17))).toBe(at(2027, 1, 1, 0))
    expect(daysLeft('year', at(2026, 12, 17))).toBe(15)
  })
  it('due by the end of January, runs February to January', () => {
    expect(periodStart('year', at(2026, 12, 17), 1)).toBe(at(2026, 2, 1, 0))
    expect(periodEnd('year', at(2026, 12, 17), 1)).toBe(at(2027, 2, 1, 0))
    expect(periodStart('year', at(2027, 1, 31, 23), 1)).toBe(at(2026, 2, 1, 0))
    expect(periodStart('year', at(2027, 2, 1, 0), 1)).toBe(at(2027, 2, 1, 0))
    expect(daysLeft('year', at(2027, 1, 20), 1)).toBe(12)
  })
  it('done in December counts for the January deadline coming', () => {
    const r = { every: 'year' as const, due: 1, doneAt: at(2026, 12, 10), createdAt: at(2026, 3, 1) }
    expect(isDone(r, at(2027, 1, 31))).toBe(true)
    expect(isDone(r, at(2027, 2, 1))).toBe(false)
    expect(isOverdue(r, at(2027, 2, 1))).toBe(false)
  })
  it('is overdue once its month ends undone', () => {
    const r = { every: 'year' as const, due: 1, createdAt: at(2026, 3, 1) }
    expect(isOverdue(r, at(2027, 1, 31))).toBe(false)
    expect(isOverdue(r, at(2027, 2, 1))).toBe(true)
    expect(isOverdue({ ...r, doneAt: at(2027, 2, 2) }, at(2027, 2, 5))).toBe(false)
  })
  it('keeps a valid month, drops a bad one', () => {
    expect(toRoutine({ id: 'a', title: 'Accounts', every: 'year', due: 1 })?.due).toBe(1)
    expect(toRoutine({ id: 'a', title: 'Accounts', every: 'year', due: 13 })).not.toHaveProperty('due')
    expect(toRoutine({ id: 'a', title: 'Accounts', every: 'year' })?.every).toBe('year')
  })
})

describe('a yearly routine moves down as its deadline nears', () => {
  // Due by the end of January 2027; that Sunday is the 31st, so its week starts Monday the 25th.
  it('This year, then This month, This week, Today', () => {
    expect(yearlyShownIn(1, at(2026, 12, 17))).toBe('year')
    expect(yearlyShownIn(1, at(2027, 1, 1))).toBe('month')
    expect(yearlyShownIn(1, at(2027, 1, 24))).toBe('month')
    expect(yearlyShownIn(1, at(2027, 1, 25))).toBe('week')
    expect(yearlyShownIn(1, at(2027, 1, 30))).toBe('week')
    expect(yearlyShownIn(1, at(2027, 1, 31))).toBe('day')
    expect(yearlyShownIn(1, at(2027, 2, 1))).toBe('year')
  })
  it('a month ending mid-week goes to This week once that week starts', () => {
    // December 2026 ends on a Thursday: the week from Monday the 28th.
    expect(yearlyShownIn(undefined, at(2026, 12, 27))).toBe('month')
    expect(yearlyShownIn(undefined, at(2026, 12, 28))).toBe('week')
    expect(yearlyShownIn(undefined, at(2026, 12, 31, 23))).toBe('day')
  })
})

describe('a monthly routine with a date', () => {
  const on = (m: number, d: number, h = 12) => new Date(2027, m - 1, d, h).getTime()
  const rent = (x: Partial<Routine> = {}): Routine => ({ id: 'r', title: 'Rent', every: 'month', date: 15, createdAt: on(1, 1), updatedAt: 1, ...x })

  it('moves to This week and then Today as it nears', () => {
    // 15 January 2027 is a Friday.
    expect([on(1, 8), on(1, 11), on(1, 15, 23)].map((n) => shownIn(rent(), n))).toEqual(['month', 'week', 'day'])
    expect(shownIn(rent({ date: 0 }), on(1, 15))).toBe('month')
    expect(shownIn(rent({ every: 'day' }), on(1, 15))).toBe('day')
  })

  it('is overdue from the day after, until it is done for the month', () => {
    expect(isOverdue(rent(), on(1, 15, 23))).toBe(false)
    expect(isOverdue(rent(), on(1, 16, 0))).toBe(true)
    expect(isOverdue(rent({ doneAt: on(1, 3) }), on(1, 20))).toBe(false)
    expect(isOverdue(rent({ doneAt: on(1, 20) }), on(2, 14))).toBe(false)
    expect(isOverdue(rent(), on(2, 1))).toBe(true)
  })

  it('made after its date, it waits for next month', () => {
    const late = rent({ createdAt: on(1, 20) })
    expect([on(1, 25), on(2, 14), on(2, 16)].map((n) => isOverdue(late, n))).toEqual([false, false, true])
    expect(shownIn(late, on(1, 31))).toBe('month')
  })

  it("the 31st is a shorter month's last day", () => {
    const end = rent({ date: 31, doneAt: on(1, 31) })
    expect(shownIn(end, on(2, 28))).toBe('day')
    expect(isOverdue(end, on(2, 28, 23))).toBe(false)
    expect(isOverdue(end, on(3, 1))).toBe(true)
  })

  it('sorts the soonest date first, then those with none', () => {
    const list = [rent({ id: 'none', date: undefined }), rent({ id: '20', date: 20 }), rent({ id: '15' })]
    expect(list.sort((a, b) => compareDeadlines(a, b, on(1, 2))).map((r) => r.id)).toEqual(['15', '20', 'none'])
  })

  it('is read safely', () => {
    expect(toRoutine(rent())?.date).toBe(15)
    expect(toRoutine({ ...rent(), date: 32 })).not.toHaveProperty('date')
  })
})
