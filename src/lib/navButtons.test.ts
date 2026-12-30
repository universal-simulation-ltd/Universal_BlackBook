import { describe, expect, it } from 'vitest'
import { barOrder, fromBar, NAV_LIMITS, normaliseNavButtons, type NavButton } from './navButtons'
import { parseTuning } from './tuning'

const work: NavButton = { id: 'n1', name: 'Work', icon: 'work', tab: 'todos', view: 'matrix', tagIds: ['t1'], pos: 2 }

describe('your own nav buttons', () => {
  it('sit at their place among the tabs, and a drag writes both back', () => {
    const bar = barOrder(['contacts', 'todos', 'notes'], [work])
    expect(bar).toEqual(['contacts', 'todos', 'n1', 'notes'])
    expect(fromBar(['n1', 'notes', 'contacts', 'todos'], [work])).toEqual({ tabs: ['notes', 'contacts', 'todos'], buttons: [{ ...work, pos: 0 }] })
  })
  it('two buttons keep their places through a round trip', () => {
    const two = [work, { ...work, id: 'n2', pos: 0 }]
    const bar = barOrder(['contacts', 'todos'], two)
    expect(bar).toEqual(['n2', 'contacts', 'n1', 'todos'])
    const back = fromBar(bar, two)
    expect(barOrder(back.tabs, back.buttons)).toEqual(bar)
  })
  it('a place past the end is the end', () => expect(barOrder(['contacts'], [{ ...work, pos: 99 }])).toEqual(['contacts', 'n1']))
  it('reads what is stored safely', () => {
    expect(normaliseNavButtons([work, work, { ...work, id: 'todos' }, { ...work, id: 'x', tab: 'tune' }, null])).toEqual([work])
    expect(normaliseNavButtons([{ ...work, tab: 'notes' }])[0].view).toBeUndefined()
    expect(normaliseNavButtons(Array.from({ length: 9 }, (_, i) => ({ ...work, id: `n${i}` })))).toHaveLength(NAV_LIMITS.buttons)
    expect(normaliseNavButtons('x')).toEqual([])
  })
  it('a device on an older build says nothing about them', () => {
    expect(parseTuning({ at: 1 })).not.toHaveProperty('navButtons')
    expect(parseTuning({ at: 1, navButtons: [work] })?.navButtons).toEqual([work])
    expect(parseTuning({ at: 1, navButtons: [] })?.navButtons).toEqual([])
  })
})
