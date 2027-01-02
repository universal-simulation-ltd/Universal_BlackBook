import { create } from 'zustand'
import { newId } from '../lib/id'
import { loadRoutines, saveRoutines } from '../lib/store'
import { isDone, ROUTINE_LIMITS, type Period, type Routine } from '../lib/routines'

/**
 * The Routines tab's list (lib/routines.ts), its own store as Places' is.
 * Every change rewrites the whole list to disk: one record (lib/store.ts
 * 'routines'), so no DB_VERSION bump.
 */
interface RoutineState {
  routines: Routine[]
  loaded: boolean
  /** 'new', a routine's id, or null: the form is open on it. */
  editing: string | null
  /** The period a new routine's form starts on (the block its + was in). */
  newEvery: Period
  /** What a new routine's form starts with: a day of the Schedule's, or words typed in its search. */
  draft: { title?: string; on?: number }
  /** The tab's View: Commitments (the routines), Schedule or Dinners. Not kept: RoutinesView's useOrder keeps the default. */
  view: 'commitments' | 'schedule' | 'dinners'
  init: () => Promise<void>
  edit: (id: string | null, every?: Period, draft?: { title?: string; on?: number }) => void
  add: (title: string, every: Period, due?: number, when?: { on?: number; at?: string; date?: number }) => Promise<string | null>
  patch: (id: string, fields: Partial<Pick<Routine, 'title' | 'every' | 'due' | 'on' | 'at' | 'date'>>) => Promise<void>
  /** Tick it for this period, or untick it. */
  setDone: (ids: string[], done: boolean) => Promise<void>
  remove: (ids: string[]) => Promise<void>
  /** Undo a delete: the routines as they were. */
  restore: (routines: Routine[]) => Promise<void>
  /** The vault's or a backup file's copy (or a merge of it) becomes this device's. */
  replace: (routines: Routine[]) => Promise<void>
}

const clean = (title: string) => title.trim().replace(/\s+/g, ' ').slice(0, ROUTINE_LIMITS.title)

export const useRoutineStore = create<RoutineState>((set, get) => {
  const commit = async (routines: Routine[]) => {
    set({ routines })
    await saveRoutines(routines)
  }

  return {
    routines: [],
    loaded: false,
    editing: null,
    newEvery: 'day',
    draft: {},
    view: 'commitments',

    init: async () => {
      if (get().loaded) return
      const routines = await loadRoutines()
      // A vault adopted while that read was in flight is newer than what it read.
      if (get().loaded) return
      set({ routines, loaded: true })
    },

    edit: (editing, every, draft = {}) => set({ editing, draft, ...(every ? { newEvery: every } : {}) }),

    add: async (title, every, due, when) => {
      const name = clean(title)
      if (!name) return null
      const now = Date.now()
      const r: Routine = { id: newId(), title: name, every, ...(every === 'year' && due ? { due } : {}), ...(when?.on ? { on: when.on } : {}), ...(when?.at ? { at: when.at } : {}), ...(when?.date ? { date: when.date } : {}), createdAt: now, updatedAt: now }
      await commit([...get().routines, r])
      return r.id
    },

    patch: async (id, fields) => {
      const now = Date.now()
      const title = fields.title === undefined ? undefined : clean(fields.title)
      await commit(
        get().routines.map((r) =>
          r.id !== id ? r : { ...r, ...fields, ...(title !== undefined && title ? { title } : { title: r.title }), updatedAt: now },
        ),
      )
    },

    setDone: async (ids, done) => {
      const now = Date.now()
      const on = new Set(ids)
      await commit(
        get().routines.map((r) => {
          if (!on.has(r.id) || isDone(r, now) === done) return r
          if (done) return { ...r, doneAt: now, updatedAt: now }
          const { doneAt: _d, ...rest } = r
          void _d
          return { ...rest, updatedAt: now }
        }),
      )
    },

    remove: async (ids) => {
      const gone = new Set(ids)
      const editing = get().editing
      if (editing && gone.has(editing)) set({ editing: null })
      await commit(get().routines.filter((r) => !gone.has(r.id)))
    },

    restore: async (routines) => {
      const here = new Set(get().routines.map((r) => r.id))
      await commit([...get().routines, ...routines.filter((r) => !here.has(r.id))])
    },

    replace: async (routines) => {
      set({ loaded: true })
      await commit(routines)
    },
  }
})
