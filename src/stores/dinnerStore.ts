import { create } from 'zustand'
import { loadDinners, saveDinners } from '../lib/store'
import { DINNER_LIMITS, menuId, mondayOf, nightId, nightKey, pruneDinners, rotaStart, ROTA_ID, type Dinner } from '../lib/dinners'

/**
 * The Routines tab's Dinners (lib/dinners.ts): the repeating menu and each
 * night's own plan, one list, rewritten whole on every change as routines are
 * (lib/store.ts 'dinners').
 */
interface DinnerState {
  dinners: Dinner[]
  loaded: boolean
  init: () => Promise<void>
  /** The menu's dinner for a weekday (Monday 1 … Sunday 7); empty for none. */
  setMenu: (weekday: number, text: string, week?: 1 | 2) => Promise<void>
  /** The menu over one week or two; two starts with this week as Week 1 and Week 2 a copy of it. */
  setTwoWeeks: (on: boolean) => Promise<void>
  /** This week becomes the other menu week. */
  swapWeeks: () => Promise<void>
  /** One night's own dinner, over the menu's; empty for nothing that night. */
  setNight: (at: Date, text: string) => Promise<void>
  /** That night goes back to the menu's dinner. */
  backToMenu: (at: Date) => Promise<void>
  /** The vault's or a backup file's copy (or a merge of it) becomes this device's. */
  replace: (dinners: Dinner[]) => Promise<void>
}

const clean = (text: string) => text.trim().replace(/\s+/g, ' ').slice(0, DINNER_LIMITS.text)

export const useDinnerStore = create<DinnerState>((set, get) => {
  const commit = async (dinners: Dinner[]) => {
    set({ dinners })
    await saveDinners(dinners)
  }
  const put = (id: string, text: string) => {
    const now = Date.now()
    const value = clean(text)
    const list = get().dinners
    const was = list.find((d) => d.id === id)
    if (was && was.text === value) return null
    const entry: Dinner = { id, text: value, updatedAt: now }
    return was ? list.map((d) => (d.id === id ? entry : d)) : [...list, entry]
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

    setMenu: async (weekday, text, week = 1) => {
      const id = menuId(weekday, week)
      // An empty menu night is no entry at all.
      if (!clean(text)) {
        if (get().dinners.some((d) => d.id === id)) await commit(get().dinners.filter((d) => d.id !== id))
        return
      }
      const next = put(id, text)
      if (next) await commit(next)
    },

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
        for (const d of list) if (d.id.startsWith('menu:') && d.text) next.push({ id: `menu2:${d.id.slice(5)}`, text: d.text, updatedAt: now })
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

    setNight: async (at, text) => {
      const next = put(nightId(at), text)
      if (next) await commit(next)
    },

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
