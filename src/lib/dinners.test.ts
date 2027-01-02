import { describe, expect, it } from 'vitest'
import { dinnerOn, dinnersText, isoWeekday, mealOf, mergeDinners, nightId, nightKey, nightsFrom, pruneDinners, sameMeal, shoppingList, shoppingText, toDinners, weekOf, withGot, withMeal, type Dinner } from './dinners'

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
    expect(dinnerOn([menu], mon)).toMatchObject({ text: 'Pasta', own: false, menu: 'Pasta', week: 1 })
    expect(dinnerOn([menu, { id: nightId(mon), text: 'Curry', updatedAt: 2 }], mon)).toMatchObject({ text: 'Curry', own: true, menu: 'Pasta', week: 1 })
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

describe('two-week menu', () => {
  const rota = (monday: string): Dinner => ({ id: 'rota', text: monday, updatedAt: 1 })
  const menus: Dinner[] = [{ id: 'menu:5', text: 'Beef steak', updatedAt: 1 }, { id: 'menu2:5', text: 'Tuna steak', updatedAt: 1 }]

  it('is one week without a rota', () => {
    expect(weekOf(menus, at(2026, 12, 25))).toBe(1)
    expect(dinnerOn(menus, at(2027, 1, 1)).text).toBe('Beef steak')
  })

  it('takes turns week by week from its Week 1 Monday, before it too', () => {
    const list = [...menus, rota('2026-12-14')]
    expect([at(2026, 12, 18), at(2026, 12, 25), at(2027, 1, 1), at(2026, 12, 11)].map((d) => dinnerOn(list, d).text)).toEqual(['Beef steak', 'Tuna steak', 'Beef steak', 'Tuna steak'])
    expect(weekOf(list, at(2026, 12, 14))).toBe(1)
    expect(weekOf(list, at(2026, 12, 20))).toBe(1)
    expect(weekOf(list, at(2026, 12, 21))).toBe(2)
  })

  it('holds across the spring clock change', () => {
    const list = [...menus, rota('2027-03-22')]
    expect(weekOf(list, at(2027, 3, 29))).toBe(2)
    expect(weekOf(list, at(2027, 4, 5))).toBe(1)
  })

  it('keeps Week 2 and rota entries when reading a list', () => {
    expect(toDinners([rota('2026-12-14'), { id: 'menu2:3', text: 'Soup', updatedAt: 1 }]).map((d) => d.id)).toEqual(['rota', 'menu2:3'])
  })
})

describe('what goes with a dinner, and the shopping list', () => {
  const mon = at(2026, 12, 21)
  const nights = [mon, at(2026, 12, 22), at(2026, 12, 28)]
  const menu: Dinner = { id: 'menu:1', text: 'Burgers', items: [{ id: 'a', text: 'Sweetcorn', buy: true }], updatedAt: 1 }

  it('reads items safely and keeps an old entry as it was', () => {
    expect(toDinners([{ id: 'menu:1', text: 'Burgers', buy: true, items: [{ id: 'a', text: 'Sweetcorn', got: true }, { id: 'a', text: 'Twice' }, { id: 'b', text: ' ' }, 'junk'] }])).toEqual([
      { id: 'menu:1', text: 'Burgers', buy: true, items: [{ id: 'a', text: 'Sweetcorn' }], updatedAt: 0 },
    ])
  })

  it('keeps the items when the dinner is renamed, and a menu night rubbed out goes', () => {
    const kept = withMeal([menu], 'menu:1', { ...mealOf(menu), text: 'Veggie burgers' }, 2)
    expect(kept[0]).toMatchObject({ text: 'Veggie burgers', items: [{ text: 'Sweetcorn' }], updatedAt: 2 })
    expect(withMeal([menu], 'menu:1', { text: '' }, 2)).toEqual([])
    const same = [menu]
    expect(withMeal(same, 'menu:1', mealOf(menu), 2)).toBe(same)
  })

  it('lists each thing once, with the nights it is for', () => {
    const list = [menu, { id: 'night:2026-12-22', text: 'Tacos', buy: true, items: [{ id: 'b', text: 'sweetcorn', buy: true }, { id: 'c', text: 'Rice' }], updatedAt: 1 } as Dinner]
    expect(shoppingList(list, nights).map((x) => [x.text, x.nights.length, x.got])).toEqual([['Sweetcorn', 3, false], ['Tacos', 1, false]])
  })

  it('ticks a night, never the menu', () => {
    const list = withGot([menu], [mon], 'sweetcorn', true, 2)
    expect(list[0]).toBe(menu)
    expect(shoppingList(list, [mon])[0].got).toBe(true)
    expect(shoppingList(list, [at(2026, 12, 28)])[0].got).toBe(false)
    const shown = dinnerOn(list, mon)
    expect(sameMeal(shown.meal, shown.menuMeal)).toBe(true)
    expect(shoppingList(withGot(list, [mon], 'sweetcorn', false, 3), [mon])[0].got).toBe(false)
  })

  it('writes both as a message, with what is bought and empty nights left out', () => {
    expect(dinnersText([menu], nights, 'Dinners', nightKey)).toBe('*Dinners*\n*2026-12-21:* Burgers, Sweetcorn\n*2026-12-28:* Burgers, Sweetcorn')
    expect(shoppingText(shoppingList([menu], nights), 'Shopping list')).toBe('*Shopping list*\n- Sweetcorn')
    expect(shoppingText(shoppingList(withGot([menu], [mon], 'sweetcorn', true, 2), [mon]), 'Shopping list')).toBe('')
  })
})
