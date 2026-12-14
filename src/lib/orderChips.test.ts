import { describe, expect, it } from 'vitest'
import { arrangeChips, defaultFirst, normaliseOrderChips } from './orderChips'

const ids = ['yours', 'tag', 'name', 'date'] as const

describe('arrangeChips', () => {
  it('is the app order with nothing saved', () => {
    expect(arrangeChips(ids, undefined)).toEqual({ shown: [...ids], hidden: [] })
  })
  it('keeps the dragged order and leaves the hidden ones out', () => {
    expect(arrangeChips(ids, { order: ['date', 'yours', 'tag', 'name'], hidden: ['tag'] })).toEqual({ shown: ['date', 'yours', 'name'], hidden: ['tag'] })
  })
  it('slots a new chip in after its neighbour and ignores a dropped one', () => {
    expect(arrangeChips(ids, { order: ['date', 'yours', 'gone', 'tag'], hidden: [] }).shown).toEqual(['date', 'yours', 'tag', 'name'])
  })
  it('never hides them all', () => {
    expect(arrangeChips(ids, { order: [], hidden: [...ids] }).shown).toEqual(['yours'])
  })
})

describe('normaliseOrderChips', () => {
  it('drops what is malformed', () => {
    expect(normaliseOrderChips({ todo: { order: ['a', 3], hidden: 'x' }, bad: 2 })).toEqual({ todo: { order: ['a'], hidden: [] } })
    expect(normaliseOrderChips(null)).toEqual({})
  })
})

describe('defaultFirst', () => {
  it('puts the default chip first and keeps the rest in order', () => {
    expect(defaultFirst(['yours', 'tag', 'name', 'date'], 'name')).toEqual(['name', 'yours', 'tag', 'date'])
  })
  it('leaves the row alone when the default is already first, hidden or unknown', () => {
    expect(defaultFirst(['yours', 'tag'], 'yours')).toEqual(['yours', 'tag'])
    expect(defaultFirst(['yours', 'tag'], 'date')).toEqual(['yours', 'tag'])
    expect(defaultFirst(['yours', 'tag'], undefined)).toEqual(['yours', 'tag'])
  })
})
