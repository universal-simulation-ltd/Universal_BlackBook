import { create } from 'zustand'
import { loadDinners, saveDinners } from '../lib/store'
import { DINNER_LIMITS, menuId, nightId, pruneDinners, type Dinner } from '../lib/dinners'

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
  setMenu: (weekday: number, text: string) => Promise<void>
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

    setMenu: async (weekday, text) => {
      const id = menuId(weekday)
      // An empty menu night is no entry at all.
      if (!clean(text)) {
        if (get().dinners.some((d) => d.id === id)) await commit(get().dinners.filter((d) => d.id !== id))
        return
      }
      const next = put(id, text)
      if (next) await commit(next)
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
