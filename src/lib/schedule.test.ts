import { describe, expect, it } from 'vitest'
import { isScheduled, keepSchedule, readSchedule, readTime, weekPlan } from './schedule'
import { toRoutine, type Routine } from './routines'
import type { Todo } from './todos'

const r = (x: Partial<Routine>): Routine => ({ id: 'a', title: 'x', every: 'week', createdAt: 1, updatedAt: 1, ...x })

describe('readSchedule', () => {
  it.each([
    ['Monday 10am Woking rhyme time', 'en-GB', { title: 'Woking rhyme time', every: 'week', on: 1, at: '10:00' }],
    ['every Tuesday at 6.30pm Swimming', 'en-GB', { title: 'Swimming', every: 'week', on: 2, at: '18:30' }],
    ['Swimming on Saturday 9 am', 'en-GB', { title: 'Swimming', every: 'week', on: 6, at: '09:00' }],
    ['Sun roast at Mum’s', 'en-GB', { title: 'roast at Mum’s', every: 'week', on: 7 }],
    ['8:00 vitamins', 'en-GB', { title: 'vitamins', every: 'day', at: '08:00' }],
    ['Jeden Montag um 10 Uhr Turnen', 'de', { title: 'Turnen', every: 'week', on: 1, at: '10:00' }],
    ['lundi 10h30 piscine', 'fr', { title: 'piscine', every: 'week', on: 1, at: '10:30' }],
    ['miércoles 18:00 pilates', 'es', { title: 'pilates', every: 'week', on: 3, at: '18:00' }],
    ['terça 19h futebol', 'pt-BR', { title: 'futebol', every: 'week', on: 2, at: '19:00' }],
    ['Pazartesi 10:00 yoga', 'tr', { title: 'yoga', every: 'week', on: 1, at: '10:00' }],
  ])('%s', (text, locale, want) => expect(readSchedule(text, locale)).toEqual(want))

  it('leaves ordinary words alone', () => {
    expect(readSchedule('Buy 10 eggs', 'en-GB')).toBeNull()
    expect(readSchedule('where the cat sat', 'en-GB')).toBeNull()
    // A day and no name for it: nothing to add yet.
    expect(readSchedule('Monday 10am', 'en-GB')).toBeNull()
  })
})

it('reads times', () => {
  expect(readTime('12am')).toBe('00:00')
  expect(readTime('12pm')).toBe('12:00')
  expect(readTime('25:00')).toBeNull()
  expect(readTime('13pm')).toBeNull()
  expect(readTime('10')).toBeNull()
})

describe('weekPlan', () => {
  it('puts each on its days, by time, with the to-dos due', () => {
    const week = weekPlan(
      new Date(2026, 11, 28),
      [r({ id: 'late', on: 1, at: '18:00' }), r({ id: 'early', on: 1, at: '10:00' }), r({ id: 'any', on: 1 }), r({ id: 'pill', every: 'day', at: '08:00' }), r({ id: 'loose' })],
      [{ id: 't', due: '2026-12-30' } as Todo, { id: 'done', due: '2026-12-30', doneAt: 5 } as Todo],
    )
    expect(week[0].routines.map((x) => x.id)).toEqual(['pill', 'early', 'late', 'any'])
    expect(week[1].routines.map((x) => x.id)).toEqual(['pill'])
    expect(week[2].todos.map((x) => x.id)).toEqual(['t'])
  })
  it('a day only counts while it is weekly', () => {
    expect(isScheduled(r({ every: 'month', on: 1, at: '10:00' }))).toBe(false)
    expect(isScheduled(r({ on: 0, at: '10:00' }))).toBe(false)
  })
})

describe('keepSchedule', () => {
  const here = [r({ on: 1, at: '10:00' })]
  it('an older build that dropped the fields does not wipe them', () => {
    expect(keepSchedule([r({ doneAt: 9, updatedAt: 9 })], here)[0]).toMatchObject({ on: 1, at: '10:00', doneAt: 9 })
  })
  it('a day taken off on purpose stays off', () => {
    expect(keepSchedule([r({ on: 0, updatedAt: 9 })], here)[0]).toEqual(r({ on: 0, updatedAt: 9 }))
  })
})

it('toRoutine keeps a day and a time, and drops nonsense', () => {
  expect(toRoutine(r({ on: 3, at: '09:15' }))).toMatchObject({ on: 3, at: '09:15' })
  expect(toRoutine({ ...r({}), on: 9, at: '9am' })).toEqual(r({}))
})
