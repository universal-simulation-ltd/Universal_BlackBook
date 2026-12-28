import { create } from 'zustand'
import { newId } from '../lib/id'
import { photoOwner } from '../lib/photos'
import { usePhotoStore } from './photoStore'
import { loadFamilies, saveFamilies } from '../lib/store'
import { FAMILY_LIMITS, type Family } from '../lib/families'

/** The families (lib/families.ts), one list rewritten whole on every change, as places are. */
interface FamilyState {
  families: Family[]
  loaded: boolean
  /** A family's id, or null: its page is open. */
  viewing: string | null
  init: () => Promise<void>
  view: (id: string | null) => void
  /** Close the page. One left with no name, no photo and nobody else in it is not kept. */
  closePage: () => Promise<void>
  create: (name: string, contactIds: string[]) => Promise<string>
  rename: (id: string, name: string) => Promise<void>
  /** Put a person in, or take them out. Saves at once. */
  setContact: (id: string, contactId: string, on: boolean) => Promise<void>
  remove: (id: string) => Promise<void>
  /** The vault's or a backup file's copy (or a merge of it) becomes this device's. */
  replace: (families: Family[]) => Promise<void>
}

export const useFamilyStore = create<FamilyState>((set, get) => {
  const commit = async (families: Family[]) => {
    set({ families })
    await saveFamilies(families)
  }

  return {
    families: [],
    loaded: false,
    viewing: null,

    init: async () => {
      if (get().loaded) return
      const families = await loadFamilies()
      // A vault adopted while that read was in flight is newer than what it read.
      if (get().loaded) return
      set({ families, loaded: true })
    },

    view: (viewing) => set({ viewing }),

    closePage: async () => {
      const f = get().families.find((x) => x.id === get().viewing)
      set({ viewing: null })
      if (f && !f.name.trim() && f.contactIds.length < 2 && !usePhotoStore.getState().counts[photoOwner('family', f.id)]) await commit(get().families.filter((x) => x.id !== f.id))
    },

    create: async (name, contactIds) => {
      const now = Date.now()
      const family: Family = { id: newId(), name: name.trim().slice(0, FAMILY_LIMITS.name), contactIds, createdAt: now, updatedAt: now }
      await commit([...get().families, family])
      return family.id
    },

    rename: async (id, name) => {
      await commit(get().families.map((f) => (f.id === id ? { ...f, name: name.slice(0, FAMILY_LIMITS.name), updatedAt: Date.now() } : f)))
    },

    setContact: async (id, contactId, on) => {
      const f = get().families.find((x) => x.id === id)
      if (!f || on === f.contactIds.includes(contactId)) return
      const contactIds = on ? [...f.contactIds, contactId] : f.contactIds.filter((x) => x !== contactId)
      await commit(get().families.map((x) => (x.id === id ? { ...x, contactIds, updatedAt: Date.now() } : x)))
    },

    remove: async (id) => {
      set((s) => ({ viewing: s.viewing === id ? null : s.viewing }))
      await commit(get().families.filter((f) => f.id !== id))
    },

    replace: async (families) => {
      set((s) => ({ loaded: true, viewing: families.some((f) => f.id === s.viewing) ? s.viewing : null }))
      await commit(families)
    },
  }
})
