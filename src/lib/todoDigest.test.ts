import { describe, expect, it } from 'vitest'
import { todoDigests, toDigestAt } from './todoDigest'
import type { Todo } from './todos'

const todo = (id: string, due?: string, more: Partial<Todo> = {}): Todo => ({ id, title: id, details: '', tagIds: [], createdAt: 1, updatedAt: 1, ...(due ? { due } : {}), ...more })

describe('daily to-do notification', () => {
  const todos = [
    todo('a', '2026-12-16'),
    todo('b', '2026-12-16'),
    todo('c', '2026-12-17'),
    todo('done', '2026-12-16', { doneAt: 5 }),
    todo('daily', '2026-12-16', { daily: true }),
    todo('snoozed', '2026-12-17', { snoozedUntil: '2026-12-20' }),
    todo('none'),
  ]

  it('counts what is due that day and the next, skipping quiet days', () => {
    const now = new Date(2026, 11, 15, 9, 0)
    const d = todoDigests(todos, now, '08:00')
    // 15th 8am has passed; the 15th's own counts would be 0 today, 2 tomorrow.
    expect(d.map((x) => [new Date(x.when).getDate(), x.today, x.tomorrow])).toEqual([
      [16, 2, 1],
      [17, 1, 0],
    ])
  })

  it('includes today when its time is still to come', () => {
    const d = todoDigests(todos, new Date(2026, 11, 15, 7, 0), '08:00')
    expect([new Date(d[0].when).getDate(), new Date(d[0].when).getHours(), d[0].today, d[0].tomorrow]).toEqual([15, 8, 0, 2])
  })

  it('falls back to 8am for a bad time', () => {
    expect(toDigestAt('25:00')).toBe('08:00')
    expect(toDigestAt('07:30')).toBe('07:30')
  })
})
