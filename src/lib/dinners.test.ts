import { describe, expect, it } from 'vitest'
import { dinnerOn, isoWeekday, mergeDinners, nightId, nightKey, nightsFrom, pruneDinners, toDinners, type Dinner } from './dinners'

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d)

describe('dinners', () => {
  it('names nights in local time and counts Monday as 1', () => {
    expect(nightKey(at(2026, 12, 20))).toBe('2026-12-20')
    expect(isoWeekday(at(2026, 12, 21))).toBe(1)
    expect(isoWeekday(at(2026, 12, 20))).toBe(7)
  })

  it('lists nights from today across a month end', () => {
    const n = nightsFrom(at(2026, 12, 30).getTime() + 15 * 3600_000, 4).map(nightKey)
    expect(n).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  })

  it("shows a night's own plan, else the menu's, and an empty own plan wins", () => {
    const mon = at(2026, 12, 21)
    const menu: Dinner = { id: 'menu:1', text: 'Pasta', updatedAt: 1 }
    expect(dinnerOn([menu], mon)).toEqual({ text: 'Pasta', own: false, menu: 'Pasta' })
    expect(dinnerOn([menu, { id: nightId(mon), text: 'Curry', updatedAt: 2 }], mon)).toEqual({ text: 'Curry', own: true, menu: 'Pasta' })
    expect(dinnerOn([menu, { id: nightId(mon), text: '', updatedAt: 2 }], mon).text).toBe('')
    expect(dinnerOn([menu], at(2026, 12, 22)).text).toBe('')
  })

  it('reads stored lists safely', () => {
    expect(toDinners([{ id: 'menu:8', text: 'x' }, { id: 'menu:2', text: 'Fish' }, { id: 'menu:2', text: 'Again' }, 'junk'])).toEqual([{ id: 'menu:2', text: 'Fish', updatedAt: 0 }])
    expect(toDinners(null)).toEqual([])
  })

  it('drops nights before yesterday and keeps the menu', () => {
    const list: Dinner[] = [
      { id: 'menu:3', text: 'Soup', updatedAt: 1 },
      { id: 'night:2026-12-18', text: 'Old', updatedAt: 1 },
      { id: 'night:2026-12-19', text: 'Yesterday', updatedAt: 1 },
      { id: 'night:2026-12-25', text: 'Turkey', updatedAt: 1 },
    ]
    expect(pruneDinners(list, at(2026, 12, 20).getTime() + 3600_000).map((d) => d.id)).toEqual(['menu:3', 'night:2026-12-19', 'night:2026-12-25'])
  })

  it('merges by id, the later edit winning', () => {
    const merged = mergeDinners([{ id: 'menu:1', text: 'A', updatedAt: 1 }], [{ id: 'menu:1', text: 'B', updatedAt: 2 }, { id: 'menu:2', text: 'C', updatedAt: 1 }])
    expect(merged).toEqual([{ id: 'menu:1', text: 'B', updatedAt: 2 }, { id: 'menu:2', text: 'C', updatedAt: 1 }])
  })
})
