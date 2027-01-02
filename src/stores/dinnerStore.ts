import { create } from 'zustand'
import { loadDinners, saveDinners } from '../lib/store'
import { mealOf, menuId, mondayOf, nightId, nightKey, pruneDinners, rotaStart, ROTA_ID, withEntry, withGot, withMeal, withoutMeals, dinnerOn, type Dinner, type Meal } from '../lib/dinners'

/** A day emptied, and the entry it had. */
export interface Cleared {
  id: string
  was: Dinner | null
}

/**
 * The Routines tab's Dinners (lib/dinners.ts): the repeating menu and each
 * night's own plan, one list, rewritten whole on every change as routines are
 * (lib/store.ts 'dinners').
 */
interface DinnerState {
  dinners: Dinner[]
  loaded: boolean
  init: () => Promise<void>
  /** The menu's dinner for a weekday (Monday 1 … Sunday 7), with what goes with it; empty for none. */
  setMenu: (weekday: number, meal: Meal, week?: 1 | 2) => Promise<void>
  /** The menu over one week or two; two starts with this week as Week 1 and Week 2 a copy of it. */
  setTwoWeeks: (on: boolean) => Promise<void>
  /** This week becomes the other menu week. */
  swapWeeks: () => Promise<void>
  /** One night's own dinner, over the menu's; empty for nothing that night. */
  setNight: (at: Date, meal: Meal) => Promise<void>
  /** A line of the shopping list ticked or unticked, on each of its nights. */
  setGot: (nights: Date[], key: string, got: boolean) => Promise<void>
  /** A day of the plan, or of the menu, emptied. What it was, for `putBack`. */
  clearDay: (at: Date) => Promise<Cleared>
  clearMenu: (weekday: number, week?: 1 | 2) => Promise<Cleared>
  putBack: (cleared: Cleared) => Promise<void>
  /** That night goes back to the menu's dinner. */
  backToMenu: (at: Date) => Promise<void>
  /** The vault's or a backup file's copy (or a merge of it) becomes this device's. */
  replace: (dinners: Dinner[]) => Promise<void>
}

export const useDinnerStore = create<DinnerState>((set, get) => {
  const commit = async (dinners: Dinner[]) => {
    set({ dinners })
    await saveDinners(dinners)
  }
  /** Kept only when it is a change. */
  const change = async (next: Dinner[]) => {
    if (next !== get().dinners) await commit(next)
  }

  const clear = async (id: string, menu: Meal): Promise<Cleared> => {
    const list = get().dinners
    await change(withoutMeals(list, id, menu, Date.now()))
    return { id, was: list.find((d) => d.id === id) ?? null }
  }

  return {
    dinners: [],
    loaded: false,

    init: async () => {
      if (get().loaded) return
      const read = await loadDinners()
      if (get().loaded) return
      const dinners = pruneDinners(read, Date.now())
      set({ dinners, loaded: true })
      if (dinners !== read) await saveDinners(dinners)
    },

    setMenu: (weekday, meal, week = 1) => change(withMeal(get().dinners, menuId(weekday, week), meal, Date.now())),

    setTwoWeeks: async (on) => {
      const list = get().dinners
      if (!on) {
        if (list.some((d) => d.id === ROTA_ID)) await commit(list.filter((d) => d.id !== ROTA_ID))
        return
      }
      if (rotaStart(list)) return
      const now = Date.now()
      const next = [...list, { id: ROTA_ID, text: nightKey(mondayOf(new Date(now))), updatedAt: now }]
      // Week 2 starts as a copy of Week 1, so nothing changes until it is
      // changed; one kept from an earlier time is left as it was.
      if (!list.some((d) => d.id.startsWith('menu2:'))) {
        for (const d of list) if (d.id.startsWith('menu:') && d.text) next.push({ id: `menu2:${d.id.slice(5)}`, ...mealOf(d), updatedAt: now })
      }
      await commit(next)
    },

    swapWeeks: async () => {
      const start = rotaStart(get().dinners)
      if (!start) return
      const moved = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
      const now = Date.now()
      await commit(get().dinners.map((d) => (d.id === ROTA_ID ? { ...d, text: nightKey(moved), updatedAt: now } : d)))
    },

    setNight: (at, meal) => change(withMeal(get().dinners, nightId(at), meal, Date.now())),
    setGot: (nights, key, got) => change(withGot(get().dinners, nights, key, got, Date.now())),

    clearDay: (at) => clear(nightId(at), dinnerOn(get().dinners, at).menuMeal),
    clearMenu: (weekday, week = 1) => clear(menuId(weekday, week), { text: '' }),
    putBack: ({ id, was }) => change(withEntry(get().dinners, id, was, Date.now())),

    backToMenu: async (at) => {
      const id = nightId(at)
      if (get().dinners.some((d) => d.id === id)) await commit(get().dinners.filter((d) => d.id !== id))
    },

    replace: async (dinners) => {
      set({ loaded: true })
      await commit(pruneDinners(dinners, Date.now()))
    },
  }
})
