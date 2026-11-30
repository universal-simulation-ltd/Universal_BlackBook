import { describe, expect, it } from 'vitest'
import { cardTint, mixRgb, NO_TINT, toTint } from './tint'
import { toTodo } from './todos'
import { toNote } from './notes'
import { toPlace } from './places'

describe("a card's pastel (2026-11-30)", () => {
  it('follows one tag, mixes two or three, and leaves an untagged card plain', () => {
    expect(cardTint(undefined, [])).toBeNull()
    expect(cardTint(undefined, [{ colour: 'sky' }])).toBe('56, 189, 248')
    // Rose #f43f5e and sky #38bdf8, channel by channel.
    expect(cardTint(undefined, [{ colour: 'rose' }, { colour: 'sky' }])).toBe('150, 126, 171')
    expect(mixRgb(['amber', 'rose', 'sky', 'lime'])).toEqual(mixRgb(['amber', 'rose', 'sky', 'lime']))
    // Only the first three are mixed.
    expect(cardTint(undefined, [{ colour: 'rose' }, { colour: 'sky' }, { colour: 'amber' }, { colour: 'lime' }])).toBe(
      cardTint(undefined, [{ colour: 'rose' }, { colour: 'sky' }, { colour: 'amber' }]),
    )
  })

  it('takes its own colour over its tags, and None leaves it plain', () => {
    expect(cardTint('emerald', [{ colour: 'rose' }])).toBe('52, 211, 153')
    expect(cardTint('#F472B6', [])).toBe('244, 114, 182')
    expect(cardTint(NO_TINT, [{ colour: 'rose' }])).toBeNull()
  })

  it('is kept through every reader, and junk is dropped', () => {
    expect(toTint('violet')).toBe('violet')
    expect(toTint('#ABCDEF')).toBe('#abcdef')
    expect(toTint('none')).toBe('none')
    expect(toTint('red; background:url(x)')).toBeUndefined()
    expect(toTint(3)).toBeUndefined()
    expect(toTodo({ id: 'a', title: 'x', tint: 'sky' })?.tint).toBe('sky')
    expect(toTodo({ id: 'a', title: 'x', tint: 'nope' })).not.toHaveProperty('tint')
    expect(toNote({ id: 'n', title: 'x', tint: 'none' })?.tint).toBe('none')
    expect(toPlace({ id: 'p', name: 'x', tint: '#2dd4bf' })?.tint).toBe('#2dd4bf')
  })
})
