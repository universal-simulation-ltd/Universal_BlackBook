import { describe, expect, it } from 'vitest'
import {
  CONTACT_ACTIONS,
  DEFAULT_CONTACT_ACTIONS,
  DEFAULT_QUICK_ACTIONS,
  hiddenActions,
  moveSlot,
  NOTE_ACTIONS,
  normaliseContactActions,
  normalisePlaceActions,
  normaliseQuickActions,
  normaliseTodoActions,
  PLACE_ACTIONS,
  QUICK_SLOTS,
  TODO_ACTIONS,
  DEFAULT_TODO_ACTIONS,
  DEFAULT_PLACE_ACTIONS,
} from './quickActions'

describe('quick buttons', () => {
  it('start with three, so the fourth place is a + (2026-12-19)', () => {
    expect(QUICK_SLOTS).toBe(4)
    expect(normaliseQuickActions(undefined)).toEqual([...DEFAULT_QUICK_ACTIONS, null])
    expect(normaliseContactActions(undefined)).toEqual([...DEFAULT_CONTACT_ACTIONS, null])
    expect(DEFAULT_QUICK_ACTIONS.length).toBe(QUICK_SLOTS - 1)
    expect(DEFAULT_CONTACT_ACTIONS.length).toBe(QUICK_SLOTS - 1)
    // People: phone, email, location, then the + (James, 2026-12-19).
    expect(DEFAULT_CONTACT_ACTIONS).toEqual(['call', 'email', 'place'])
    expect(DEFAULT_QUICK_ACTIONS).not.toEqual(DEFAULT_CONTACT_ACTIONS)
    expect(hiddenActions(NOTE_ACTIONS, normaliseQuickActions(undefined))).toEqual(['format', 'tags', 'places', 'copy', 'copyDelete', 'share', 'photo', 'colour'])
    expect(hiddenActions(CONTACT_ACTIONS, normaliseContactActions(undefined))).toEqual(['message', 'tags', 'share', 'remind', 'copy', 'pin', 'colour', 'family', 'photo', 'format'])
  })

  it('give to-dos and places the same row: three buttons, a +, the rest under the "…"', () => {
    expect(normaliseTodoActions(undefined)).toEqual([...DEFAULT_TODO_ACTIONS, null])
    expect(normalisePlaceActions(undefined)).toEqual([...DEFAULT_PLACE_ACTIONS, null])
    expect(DEFAULT_TODO_ACTIONS).toEqual(['done', 'snooze', 'due'])
    expect(DEFAULT_PLACE_ACTIONS).toEqual(['place', 'call', 'web'])
    expect(hiddenActions(TODO_ACTIONS, normaliseTodoActions(undefined))).toContain('photo')
    expect(hiddenActions(PLACE_ACTIONS, normalisePlaceActions(undefined))).toContain('photo')
    expect(normaliseTodoActions(['photo', 'nope', 'done'])).toEqual(['photo', 'done', null, null])
    expect(normalisePlaceActions([null, 'web', null])).toEqual([null, 'web', null, null])
  })

  it('read an earlier default, never rearranged, as the new default', () => {
    expect(normaliseQuickActions(['contacts', 'place', 'remind', null])).toEqual([...DEFAULT_QUICK_ACTIONS, null])
    expect(normaliseQuickActions(['contacts', 'remind', null])).toEqual([...DEFAULT_QUICK_ACTIONS, null])
    expect(normaliseContactActions(['call', 'message', 'share', null])).toEqual([...DEFAULT_CONTACT_ACTIONS, null])
    expect(normaliseContactActions(['call', 'message', null])).toEqual([...DEFAULT_CONTACT_ACTIONS, null])
    expect(normaliseTodoActions(['done', 'snooze', null])).toEqual([...DEFAULT_TODO_ACTIONS, null])
    expect(normalisePlaceActions(['place', 'call', null])).toEqual([...DEFAULT_PLACE_ACTIONS, null])
  })

  it('keep a three-place row someone arranged, with a + added at the end', () => {
    expect(normaliseContactActions(['message', 'call', null])).toEqual(['message', 'call', null, null])
    expect(normaliseTodoActions(['done', 'photo', 'tags'])).toEqual(['done', 'photo', 'tags', null])
  })

  it('keep what was stored, gaps where they were, dropping unknown and repeated buttons and any past the fourth', () => {
    expect(normaliseQuickActions(['copy', 'gone', 'copy', 'place'])).toEqual(['copy', 'place', null, null])
    expect(normaliseQuickActions([])).toEqual([null, null, null, null])
    expect(normaliseQuickActions(['contacts', null, 'remind'])).toEqual(['contacts', null, 'remind', null])
    expect(normaliseQuickActions(['contacts', 'place', 'remind', 'tags', 'share'])).toEqual(['contacts', 'place', 'remind', 'tags'])
    expect(normaliseContactActions(['pin', 'contacts', 'call'])).toEqual(['pin', 'call', null, null])
  })

  it('keep every button of a full five-place row that fits, its gaps going first', () => {
    expect(normaliseQuickActions(['copy', null, 'place', 'share', 'tags'])).toEqual(['copy', 'place', 'share', 'tags'])
    expect(normaliseContactActions(['email', 'call', 'pin', 'tags', 'share'])).toEqual(['email', 'call', 'pin', 'tags'])
  })

  it('slide in among the buttons, and swap places with a +', () => {
    expect(moveSlot(['contacts', 'place', 'remind'], 2, 0)).toEqual(['remind', 'contacts', 'place'])
    expect(moveSlot(['call', 'message', null], 0, 2)).toEqual([null, 'message', 'call'])
    expect(moveSlot([null, 'message', 'call'], 2, 0)).toEqual(['call', 'message', null])
  })

  it('move a + itself along the row', () => {
    expect(moveSlot(['call', 'message', null], 2, 0)).toEqual([null, 'call', 'message'])
    expect(moveSlot(['call', null, null], 1, 2)).toEqual(['call', null, null])
  })
})
