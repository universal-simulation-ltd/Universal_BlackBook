import { create } from 'zustand'
import { newId } from '../lib/id'
import { loadTodos, saveTodos } from '../lib/store'
import { convertNote, retireFields, type NoteTemplate } from '../lib/templates'
import { moveTodo, renewDaily, withItemAdded, withItemBack, withItemDone, withItemRenamed, withItemMoved, withQuadrant, type MatrixBox, type Todo, type TodoItem } from '../lib/todos'

/** What the To-do form hands back. */
export interface TodoDraft {
  id?: string
  title: string
  details: string
  due?: string
  tagIds: string[]
  /** Present (even empty) makes it a group — see `Todo.items`. */
  items?: TodoItem[]
  /** `YYYY-MM-DD` — see `Todo.snoozedUntil`. */
  snoozedUntil?: string
  /** Renews every day — see `Todo.daily`. */
  daily?: boolean
  /** Stays open until ticked itself — see `Todo.ongoing`. */
  ongoing?: boolean
  /** The matrix's marks — see `Todo.urgent`. */
  urgent?: boolean
  important?: boolean
  /** Placed on the matrix — see `Todo.sorted`. */
  sorted?: boolean
  /** Its kind and that kind's values — see `Todo.templateId`. */
  templateId?: string
  fields?: Record<string, string>
}

/** A kind's values with the blank ones left out; undefined when none are filled in. */
function filled(fields: Record<string, string> | undefined): Record<string, string> | undefined {
  const some = Object.entries(fields ?? {}).filter(([, v]) => v.trim())
  return some.length ? Object.fromEntries(some) : undefined
}

/** A draft as it would be saved: no blank or undefined fields, keys in one order. */
function canonical(d: TodoDraft): string {
  const values = filled(d.fields)
  const flat: Record<string, unknown> = { ...d, items: d.items?.length ? d.items : undefined, fields: values && Object.entries(values).sort(([a], [b]) => (a < b ? -1 : 1)) }
  return JSON.stringify(Object.keys(flat).sort().filter((k) => flat[k] !== undefined).map((k) => [k, flat[k]]))
}

/** Whether Fine-tune has changed anything since it opened. */
export function draftChanged(start: TodoDraft, now: TodoDraft): boolean {
  return canonical(start) !== canonical(now)
}

/**
 * What closing Fine-tune saves (owner, 2026-11-22: "Autosave the entry if you
 * click off the popup"): the draft as it stands, or null when nothing changed.
 * A name rubbed out keeps the old one, since a to-do cannot be nameless.
 */
export function draftOnClose(start: TodoDraft, now: TodoDraft): TodoDraft | null {
  const draft = now.title.trim() ? now : { ...now, title: start.title }
  return draftChanged(start, draft) ? draft : null
}

/** A draft put on another kind, or on none (lib/templates.ts ▸ convertNote): nothing typed is lost. */
export function draftToKind(draft: TodoDraft, from: NoteTemplate | undefined, to: NoteTemplate | null): TodoDraft {
  const { updatedAt: _u, ...next } = convertNote(draft as TodoDraft & { updatedAt?: number }, from, to)
  void _u
  return next
}

/**
 * The To-do tab's list — see lib/todos.ts. Its own store rather than more of
 * bookStore, which is about people; the vault carries both (syncStore), and so
 * does a backup file (lib/backup.ts).
 *
 * Every change rewrites the whole list to disk: it is one record (lib/store.ts
 * 'todos'), which is what kept this feature from needing a DB_VERSION bump.
 */
interface TodoState {
  todos: Todo[]
  loaded: boolean
  /** Which tags the To-do tab is filtered to. OR, like the contact list. */
  tagFilter: string[]
  /** View ▸ one of To-do's own kinds: its template's id, or null for all. Never remembered. */
  kindFilter: string | null
  setKindFilter: (id: string | null) => void
  /** Fields leaving a kind, or the kind itself: their values go into the to-dos' text. Resolves to those to-dos as they were. */
  retireKind: (template: NoteTemplate, fieldIds: string[], drop: boolean) => Promise<Todo[]>
  /** Undo of that. */
  putBack: (todos: Todo[]) => Promise<void>
  /** 'new', a to-do's id, or null — the form is open on it. */
  editing: string | null
  /**
   * A to-do's id, or null — its full-screen page is open (James, 2026-11-30:
   * "When opening a to-do item, show it full screen and add the quick action
   * buttons"). Fine-tune opens the form over it.
   */
  viewing: string | null
  view: (id: string | null) => void
  /** Change some of a to-do's fields from its page. Saves at once. */
  patch: (id: string, fields: Partial<Pick<Todo, 'title' | 'details' | 'due' | 'tagIds' | 'tint' | 'fields'>>) => Promise<void>
  /** A new to-do's title, typed into the tab's search first ("Add “…”"). */
  prefillTitle: string | null
  /** A new to-do, its title already in it. */
  startTodo: (title: string) => void
  init: () => Promise<void>
  setTagFilter: (tagIds: string[]) => void
  edit: (id: string | null) => void
  save: (draft: TodoDraft) => Promise<void>
  setDone: (id: string, done: boolean) => Promise<void>
  /** Tick one item of a group (lib/todos.ts ▸ withItemDone). */
  setItemDone: (id: string, itemId: string, done: boolean) => Promise<void>
  /** One more item on the end of a group, from the list (lib/todos.ts ▸ withItemAdded). */
  addItem: (id: string, title: string) => Promise<void>
  /** A to-do's title changed in place on the list (2026-11-26); blank keeps the old one. */
  rename: (id: string, title: string) => Promise<void>
  /** An item renamed in the list; blank takes it out (lib/todos.ts ▸ withItemRenamed). */
  renameItem: (id: string, itemId: string, title: string) => Promise<void>
  /** An item dragged before or after another in its group (lib/todos.ts ▸ withItemMoved). */
  moveItem: (id: string, itemId: string, targetId: string, after: boolean) => Promise<void>
  /** Undo for an item taken out: back where it was (lib/todos.ts ▸ withItemBack). */
  putItemBack: (id: string, item: TodoItem, at: number) => Promise<void>
  remove: (id: string) => Promise<void>
  clearDone: () => Promise<void>
  /** Snooze until a day (`YYYY-MM-DD`), or wake (undefined). */
  snooze: (ids: string[], until: string | undefined) => Promise<void>
  /** Into one of the matrix's boxes (lib/todos.ts ▸ withQuadrant). */
  setQuadrant: (ids: string[], q: MatrixBox) => Promise<void>
  /** Keep ongoing on or off for these (the Priority popup, 2026-12-10); on takes Renew daily off. */
  setOngoing: (ids: string[], on: boolean) => Promise<void>
  /** Pin to the top, or unpin. */
  setPinned: (id: string, pinned: boolean) => Promise<void>
  /** Drag (or Move up / down): put it just before or after another. */
  move: (id: string, targetId: string, after: boolean) => Promise<void>
  /** Undo a delete: the to-do as it was. */
  restore: (todo: Todo) => Promise<void>
  /** Several new ones at once (Import ▸ To-dos, Move). Resolves to how many. */
  addMany: (drafts: { title: string; details: string; due?: string; done?: boolean }[]) => Promise<number>
  /** A tag was deleted: nothing may go on pointing at it. */
  dropTag: (tagId: string) => Promise<void>
  /** The vault's or a backup file's copy (or a merge of it) becomes this device's. */
  replace: (todos: Todo[]) => Promise<void>
  /** A new day: untick yesterday's daily to-dos (lib/todos.ts ▸ renewDaily). */
  renew: () => Promise<void>
}

export const useTodoStore = create<TodoState>((set, get) => {
  const commit = async (todos: Todo[]) => {
    set({ todos })
    await saveTodos(todos)
  }

  return {
    todos: [],
    loaded: false,
    tagFilter: [],
    kindFilter: null,
    editing: null,
    viewing: null,
    prefillTitle: null,

    init: async () => {
      if (get().loaded) return
      // Yesterday's daily ones come back unticked (not saved until the next change).
      const todos = renewDaily(await loadTodos())
      // A vault adopted while that read was in flight (`replace`) is newer
      // than what it read. Checked again AFTER the await for that reason.
      if (get().loaded) return
      set({ todos, loaded: true })
    },

    setTagFilter: (tagFilter) => set({ tagFilter }),
    setKindFilter: (kindFilter) => set({ kindFilter }),

    retireKind: async (template, fieldIds, drop) => {
      await get().init()
      const changed = new Map(retireFields(get().todos, template, fieldIds, drop).map((x) => [x.id, x]))
      const before = get().todos.filter((x) => changed.has(x.id))
      if (drop && get().kindFilter === template.id) set({ kindFilter: null })
      if (changed.size) await commit(get().todos.map((x) => changed.get(x.id) ?? x))
      return before
    },

    putBack: async (todos) => {
      const back = new Map(todos.map((x) => [x.id, { ...x, updatedAt: Date.now() }]))
      if (back.size) await commit(get().todos.map((x) => back.get(x.id) ?? x))
    },
    edit: (editing) => set({ editing, prefillTitle: null }),
    view: (viewing) => set({ viewing }),

    patch: async (id, fields) => {
      const was = get().todos.find((t) => t.id === id)
      if (!was) return
      const next: Todo = { ...was, ...fields, updatedAt: Date.now() }
      // Nothing left undefined on the record: absent is the stored "not set".
      for (const k of Object.keys(fields) as (keyof typeof fields)[]) if (fields[k] === undefined) delete next[k]
      if (next.title.trim() === '') next.title = was.title
      await commit(get().todos.map((t) => (t.id === id ? next : t)))
    },
    startTodo: (title) => set({ editing: 'new', prefillTitle: title }),

    save: async (draft) => {
      const now = Date.now()
      const existing = draft.id ? get().todos.find((t) => t.id === draft.id) : undefined
      const todo: Todo = {
        id: existing?.id ?? newId(),
        title: draft.title.trim(),
        details: draft.details.trim(),
        due: draft.due || undefined,
        tagIds: draft.tagIds,
        doneAt: existing?.doneAt,
        ...(existing?.pinnedAt ? { pinnedAt: existing.pinnedAt } : {}),
        ...(existing?.rank !== undefined ? { rank: existing.rank } : {}),
        // A group only while something is in it (the form's tick boxes, 2026-11-19).
        ...(draft.items?.some((i) => i.title.trim())
          ? { items: draft.items.map((i) => ({ ...i, title: i.title.trim() })).filter((i) => i.title) }
          : {}),
        ...(draft.snoozedUntil ? { snoozedUntil: draft.snoozedUntil } : {}),
        ...(draft.daily ? { daily: true } : {}),
        ...(draft.ongoing ? { ongoing: true } : {}),
        ...(draft.urgent ? { urgent: true } : {}),
        ...(draft.important ? { important: true } : {}),
        ...(draft.sorted ? { sorted: true } : {}),
        ...(draft.templateId ? { templateId: draft.templateId } : {}),
        ...(filled(draft.fields) ? { fields: filled(draft.fields) } : {}),
        // Its pastel is set from its page, never by the form.
        ...(existing?.tint ? { tint: existing.tint } : {}),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      const todos = existing ? get().todos.map((t) => (t.id === todo.id ? todo : t)) : [...get().todos, todo]
      // Same rule as a new contact (bookStore.saveContact): a new to-do with
      // tags lands the tab on those tags, and an untagged one clears a filter
      // that would hide it.
      if (!existing && (todo.tagIds.length > 0 || get().tagFilter.length > 0)) set({ tagFilter: todo.tagIds })
      // The same for the kind on show: a new one of another kind would be hidden.
      if (!existing && get().kindFilter && get().kindFilter !== todo.templateId) set({ kindFilter: todo.templateId ?? null })
      set({ editing: null })
      await commit(todos)
    },

    setDone: async (id, done) => {
      const now = Date.now()
      await commit(
        get().todos.map((t) => {
          if (t.id !== id) return t
          // A group ticked off whole ticks off what is in it, too.
          const items = done && t.items ? t.items.map((i) => (i.doneAt ? i : { ...i, doneAt: now })) : t.items
          return { ...t, ...(items ? { items } : {}), doneAt: done ? now : undefined, updatedAt: now }
        }),
      )
    },

    setItemDone: async (id, itemId, done) => {
      await commit(get().todos.map((t) => (t.id === id ? withItemDone(t, itemId, done) : t)))
    },

    addItem: async (id, title) => {
      const was = get().todos.find((t) => t.id === id)
      // A blank one is no change, so no write. An ordinary to-do's first item
      // makes it a group (James, 2026-12-14: a + where the fold is).
      if (!was) return
      const now = withItemAdded(was, title, newId())
      if (now !== was) await commit(get().todos.map((t) => (t.id === id ? now : t)))
    },

    rename: async (id, title) => {
      const name = title.trim().replace(/\s+/g, ' ')
      const was = get().todos.find((t) => t.id === id)
      if (!was || !name || name === was.title) return
      const now = Date.now()
      await commit(get().todos.map((t) => (t.id === id ? { ...t, title: name, updatedAt: now } : t)))
    },

    renameItem: async (id, itemId, title) => {
      const was = get().todos.find((t) => t.id === id)
      if (!was) return
      const now = withItemRenamed(was, itemId, title)
      if (now !== was) await commit(get().todos.map((t) => (t.id === id ? now : t)))
    },

    moveItem: async (id, itemId, targetId, after) => {
      const was = get().todos.find((t) => t.id === id)
      if (!was) return
      const now = withItemMoved(was, itemId, targetId, after)
      if (now !== was) await commit(get().todos.map((t) => (t.id === id ? now : t)))
    },

    putItemBack: async (id, item, at) => {
      const was = get().todos.find((t) => t.id === id)
      if (!was?.items) return
      await commit(get().todos.map((t) => (t.id === id ? withItemBack(was, item, at) : t)))
    },

    remove: async (id) => {
      set((s) => ({ editing: s.editing === id ? null : s.editing, viewing: s.viewing === id ? null : s.viewing }))
      await commit(get().todos.filter((t) => t.id !== id))
    },

    snooze: async (ids, until) => {
      const now = Date.now()
      const pick = new Set(ids)
      await commit(
        get().todos.map((t) => {
          if (!pick.has(t.id)) return t
          const { snoozedUntil: _s, ...rest } = t
          void _s
          return { ...rest, ...(until ? { snoozedUntil: until } : {}), updatedAt: now }
        }),
      )
    },

    setQuadrant: async (ids, q) => {
      const now = Date.now()
      const pick = new Set(ids)
      const todos = get().todos
      const next = todos.map((t) => (pick.has(t.id) ? withQuadrant(t, q, now) : t))
      if (next.some((t, i) => t !== todos[i])) await commit(next)
    },

    setOngoing: async (ids, on) => {
      const now = Date.now()
      const pick = new Set(ids)
      const todos = get().todos
      const next = todos.map((t) => {
        if (!pick.has(t.id) || Boolean(t.ongoing) === on) return t
        const { ongoing: _o, daily: _d, ...rest } = t
        void _o
        void _d
        return { ...rest, ...(on ? { ongoing: true as const } : t.daily ? { daily: true as const } : {}), updatedAt: now }
      })
      if (next.some((t, i) => t !== todos[i])) await commit(next)
    },

    setPinned: async (id, pinned) => {
      const now = Date.now()
      await commit(
        get().todos.map((t) => {
          if (t.id !== id) return t
          // A rank belongs to the group it was made in; changing group starts afresh.
          const { rank: _rank, pinnedAt: _p, ...rest } = t
          void _rank
          void _p
          return { ...rest, ...(pinned ? { pinnedAt: now } : {}), updatedAt: now }
        }),
      )
    },

    move: async (id, targetId, after) => {
      const changed = new Map(moveTodo(get().todos, id, targetId, after).map((t) => [t.id, t]))
      if (changed.size) await commit(get().todos.map((t) => changed.get(t.id) ?? t))
    },

    restore: async (todo) => {
      if (get().todos.some((t) => t.id === todo.id)) return
      await commit([...get().todos, { ...todo, updatedAt: Date.now() }])
    },

    addMany: async (drafts) => {
      await get().init()
      const now = Date.now()
      const added: Todo[] = drafts.map((d, i) => ({
        id: newId(),
        title: d.title.trim(),
        details: d.details.trim(),
        due: d.due || undefined,
        tagIds: [],
        doneAt: d.done ? now : undefined,
        createdAt: now,
        updatedAt: now + i,
      }))
      await commit([...get().todos, ...added])
      return added.length
    },

    // Daily ones are never cleared: they come back tomorrow.
    clearDone: async () => {
      await commit(get().todos.filter((t) => t.doneAt === undefined || t.daily))
    },

    renew: async () => {
      const todos = get().todos
      const next = renewDaily(todos)
      if (next !== todos) await commit(next)
    },

    dropTag: async (tagId) => {
      set((s) => ({ tagFilter: s.tagFilter.filter((x) => x !== tagId) }))
      if (!get().todos.some((t) => t.tagIds.includes(tagId))) return
      const now = Date.now()
      await commit(
        get().todos.map((t) =>
          t.tagIds.includes(tagId) ? { ...t, tagIds: t.tagIds.filter((x) => x !== tagId), updatedAt: now } : t,
        ),
      )
    },

    replace: async (todos) => {
      set({ editing: null, viewing: null, loaded: true })
      await commit(renewDaily(todos))
    },
  }
})
