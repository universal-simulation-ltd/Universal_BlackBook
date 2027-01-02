import { useMemo } from 'react'
import { create } from 'zustand'
import { newId } from '../lib/id'
import { blankNote, moveNote, type Note } from '../lib/notes'
import { loadPages, loadTemplates, loadTemplatesSeeded, markTemplatesSeeded, savePages, saveTemplates } from '../lib/store'
import { bookTemplate, convertNote, isTodoKind, retireFields, type NoteTemplate } from '../lib/templates'
import type { Todo } from '../lib/todos'
import { useTodoStore } from './todoStore'
import { currentT } from '../i18n'

/** A deleted template, and the notes (or, for a kind of to-do, the to-dos) as they were. */
export interface TemplateUndo {
  template: NoteTemplate
  notes: Note[]
  todos: Todo[]
}

/** What the note page hands back. */
export interface NoteDraft {
  id?: string
  title: string
  details: string
  /** A new note's template; an existing note keeps its own. */
  templateId?: string
  fields?: Record<string, string>
  /** The book's tags (2026-11-03). Left out = keep the note's own. */
  tagIds?: string[]
}

/**
 * The Notes tab's notes — see lib/notes.ts. Its own store, like todoStore;
 * the vault carries it (syncStore) and so does a backup file (lib/backup.ts).
 * Every change rewrites the whole list to disk (lib/store.ts 'pages').
 */
interface NoteState {
  notes: Note[]
  loaded: boolean
  /** A note's id, or null — its clean view is open (2026-10-25). */
  viewing: string | null
  /** 'new', a note's id, or null — the note's form (Fine-tune) is open on it. */
  editing: string | null
  /** What the Notes tab's search box holds. Never remembered. */
  query: string
  /** A new note's title, typed into the search first ("Add “…”"). */
  prefillTitle: string | null
  /**
   * The new note opens with its text box focused, the title already given
   * (James, 2026-10-30: search, Return, type). Read once by the form.
   */
  focusDetails: boolean
  /**
   * A note made a moment ago on its own page (James, 2026-11-11: "when
   * creating a new note go straight to the note page and edit directly"):
   * its id while that page is open. Left empty, it goes as the page closes.
   * `typeTitle` / `typeDetails` say which box the page opens typing in.
   */
  fresh: { id: string; typeTitle: boolean } | null
  /** A new plain note on its page, typing. `title` given: straight to the text. */
  create: (title?: string) => void
  init: () => Promise<void>
  edit: (id: string | null) => void
  /** Open a note's view, or close it with null. */
  view: (id: string | null) => void
  /** A new note, its title already in it. */
  startNote: (title: string) => void
  setQuery: (query: string) => void
  save: (draft: NoteDraft) => Promise<void>
  remove: (id: string) => Promise<void>
  /** Pin these notes to the top of the list, or unpin them. */
  setPinned: (ids: string[], pinned: boolean) => Promise<void>
  /** Order by ▸ Your order: put it just before or after another (drag, Move up / down). */
  move: (id: string, targetId: string, after: boolean) => Promise<void>
  /** Delete several at once (selection, swipe). */
  removeMany: (ids: string[]) => Promise<void>
  /** Undo a delete: the notes as they were. */
  restoreMany: (notes: Note[]) => Promise<void>
  /** Change some fields of one note (its reminders, links, place) without the page. */
  patch: (id: string, patch: Partial<Omit<Note, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<void>
  /** The vault's or a backup file's copy (or a merge of it) becomes this device's. */
  replace: (notes: Note[]) => Promise<void>
  /** Notes → Import: these become new notes. `createdAt` is kept when the file said. */
  addMany: (drafts: { title: string; details: string; createdAt?: number }[]) => Promise<number>
  /**
   * Note templates (lib/templates.ts) — the book's, synced and in backups.
   * To-do's own kinds are in here too: a list on screen takes one or the
   * other (`useNoteTemplates`, `useTodoKinds`).
   */
  templates: NoteTemplate[]
  /** The Notes tab's filter: a template id, or null for all. Never remembered. */
  templateFilter: string | null
  setTemplateFilter: (id: string | null) => void
  /** The Notes tab's tag filter, as To-do's: OR across these. Never remembered. */
  tagFilter: string[]
  setTagFilter: (tagIds: string[]) => void
  /** A tag deleted from the book comes off every note (bookStore.removeTag). */
  dropTag: (tagId: string) => Promise<void>
  /** Undo of that: the tag back on these notes. */
  addTag: (noteIds: string[], tagId: string) => Promise<void>
  /** Select ▸ Convert: these notes onto a template, or plain with null (lib/templates.ts `convertNote`). */
  convert: (ids: string[], templateId: string | null) => Promise<number>
  /** A new note from a template ('new' with this template). */
  newTemplate: string | null
  startFrom: (templateId: string | null) => void
  /** + / Add new on the Notes tab: the choice of template first when there are any. */
  choosing: boolean
  newNote: () => void
  stopChoosing: () => void
  saveTemplate: (template: NoteTemplate) => Promise<void>
  /** Delete a template; resolves to what Undo needs (the template and the notes as they were). */
  removeTemplate: (id: string) => Promise<TemplateUndo | null>
  restoreTemplate: (undo: TemplateUndo) => Promise<void>
  replaceTemplates: (templates: NoteTemplate[]) => Promise<void>
}

export const useNoteStore = create<NoteState>((set, get) => {
  const commit = async (notes: Note[]) => {
    set({ notes })
    await savePages(notes)
  }

  return {
    notes: [],
    loaded: false,
    viewing: null,
    editing: null,
    templates: [],
    templateFilter: null,
    tagFilter: [],
    newTemplate: null,
    choosing: false,
    query: '',
    prefillTitle: null,
    focusDetails: false,
    fresh: null,

    create: (title) => {
      const now = Date.now()
      const note: Note = { id: newId(), title: title?.trim() ?? '', details: '', createdAt: now, updatedAt: now }
      // Leaving another fresh one first, so an empty one is not kept.
      get().view(null)
      set({ choosing: false, editing: null, fresh: { id: note.id, typeTitle: !note.title }, viewing: note.id })
      void commit([...get().notes, note])
    },

    init: async () => {
      if (get().loaded) return
      const [notes, stored, seeded] = await Promise.all([loadPages(), loadTemplates(), loadTemplatesSeeded()])
      // A vault adopted while that read was in flight is newer than it.
      if (get().loaded) return
      // The example "Book" template, once per device (James, 2026-10-25:
      // "ship one example template the user can delete"). Its id is fixed,
      // so two devices that each made it end up with one.
      let templates = stored
      if (!seeded) {
        await markTemplatesSeeded()
        if (!templates.some((t) => t.id === 'tpl-book')) {
          const t = currentT()
          templates = [...templates, bookTemplate({ name: t('tpl.book'), title: t('tpl.book_title'), author: t('tpl.book_author'), read: t('tpl.book_read') })]
          await saveTemplates(templates)
        }
      }
      set({ notes, templates, loaded: true })
    },

    edit: (editing) => set({ editing, prefillTitle: null, newTemplate: null, focusDetails: false }),
    // A plain note opens on its page; a template's still opens its form,
    // where its fields are (the page only shows the ones filled in).
    startFrom: (newTemplate) =>
      newTemplate === null ? get().create() : set({ editing: 'new', prefillTitle: null, newTemplate, choosing: false, focusDetails: false }),
    newNote: () => (get().templates.some((x) => !isTodoKind(x)) ? set({ choosing: true }) : get().create()),
    stopChoosing: () => set({ choosing: false }),
    setTemplateFilter: (templateFilter) => set({ templateFilter }),
    setTagFilter: (tagFilter) => set({ tagFilter }),

    dropTag: async (tagId) => {
      set((s) => ({ tagFilter: s.tagFilter.filter((x) => x !== tagId) }))
      if (!get().notes.some((n) => n.tagIds?.includes(tagId))) return
      const now = Date.now()
      await commit(
        get().notes.map((n) => {
          if (!n.tagIds?.includes(tagId)) return n
          const tagIds = n.tagIds.filter((x) => x !== tagId)
          const { tagIds: _t, ...rest } = n
          void _t
          return { ...rest, ...(tagIds.length ? { tagIds } : {}), updatedAt: now }
        }),
      )
    },

    addTag: async (noteIds, tagId) => {
      const on = new Set(noteIds)
      const now = Date.now()
      await commit(get().notes.map((n) => (on.has(n.id) && !n.tagIds?.includes(tagId) ? { ...n, tagIds: [...(n.tagIds ?? []), tagId], updatedAt: now } : n)))
    },

    convert: async (ids, templateId) => {
      const to = templateId === null ? null : get().templates.find((x) => x.id === templateId)
      if (to === undefined) return 0
      const pick = new Set(ids)
      const now = Date.now()
      let changed = 0
      const notes = get().notes.map((n) => {
        if (!pick.has(n.id)) return n
        const next = convertNote(n, get().templates.find((x) => x.id === n.templateId), to, now)
        if (next !== n) changed++
        return next
      })
      if (changed) await commit(notes)
      return changed
    },
    view: (viewing) => {
      const { fresh } = get()
      if (fresh && fresh.id !== viewing) {
        // Its page closed: kept if anything was put in it, else gone. A beat
        // later, so a title box still open as the page went (Android's back,
        // Escape) has saved what it held as it unmounted.
        set({ fresh: null })
        setTimeout(() => {
          const n = get().notes.find((x) => x.id === fresh.id)
          if (n && blankNote(n) && get().viewing !== n.id) void commit(get().notes.filter((x) => x.id !== n.id))
        }, 0)
      }
      set((s) => ({ viewing, editing: viewing === null ? s.editing : s.editing === 'new' ? null : s.editing }))
    },
    startNote: (title) => get().create(title),
    setQuery: (query) => set({ query }),

    save: async (draft) => {
      const now = Date.now()
      const existing = draft.id ? get().notes.find((n) => n.id === draft.id) : undefined
      const title = draft.title.trim()
      const details = draft.details.replace(/\s+$/, '')
      const fields = Object.fromEntries(Object.entries(draft.fields ?? {}).filter(([, v]) => v.trim()))
      const sameFields = JSON.stringify(existing?.fields ?? {}) === JSON.stringify(fields)
      const tagIds = draft.tagIds ?? existing?.tagIds ?? []
      const sameTags = JSON.stringify(existing?.tagIds ?? []) === JSON.stringify(tagIds)
      // A new note lands on its own view, as a new contact does; an edited
      // one goes back to the view it was fine-tuned from.
      set({ editing: null })
      // Nothing changed: no new "edited" time, so the order stays put.
      if (existing && existing.title === title && existing.details === details && sameFields && sameTags) return
      // `...existing` first: what the page does not edit (reminders, links,
      // place) stays as it was.
      const note: Note = {
        ...existing,
        id: existing?.id ?? newId(),
        title,
        details,
        ...((existing?.templateId ?? draft.templateId) ? { templateId: existing?.templateId ?? draft.templateId } : {}),
        fields: Object.keys(fields).length ? fields : undefined,
        tagIds: tagIds.length ? tagIds : undefined,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
      await commit(existing ? get().notes.map((n) => (n.id === note.id ? note : n)) : [...get().notes, note])
      if (!existing) set({ viewing: note.id })
    },

    setPinned: async (ids, pinned) => {
      const now = Date.now()
      const pick = new Set(ids)
      await commit(
        get().notes.map((n) => {
          if (!pick.has(n.id) || Boolean(n.pinnedAt) === pinned) return n
          const { pinnedAt: _p, ...rest } = n
          void _p
          return { ...rest, ...(pinned ? { pinnedAt: now } : {}), updatedAt: now }
        }),
      )
    },

    move: async (id, targetId, after) => {
      const changed = new Map(moveNote(get().notes, id, targetId, after).map((n) => [n.id, n]))
      if (changed.size) await commit(get().notes.map((n) => changed.get(n.id) ?? n))
    },

    removeMany: async (ids) => {
      const gone = new Set(ids)
      set((s) => ({
        editing: s.editing && gone.has(s.editing) ? null : s.editing,
        viewing: s.viewing && gone.has(s.viewing) ? null : s.viewing,
      }))
      await commit(get().notes.filter((n) => !gone.has(n.id)))
    },

    restoreMany: async (notes) => {
      const here = new Set(get().notes.map((n) => n.id))
      // As they were, edit time and all, so each goes back to its place.
      const back = notes.filter((n) => !here.has(n.id))
      if (back.length) await commit([...get().notes, ...back])
    },

    patch: async (id, patch) => {
      const existing = get().notes.find((n) => n.id === id)
      if (!existing) return
      const note: Note = { ...existing, ...patch, updatedAt: Date.now() }
      await commit(get().notes.map((n) => (n.id === id ? note : n)))
    },

    remove: async (id) => {
      set((s) => ({ editing: s.editing === id ? null : s.editing, viewing: s.viewing === id ? null : s.viewing }))
      await commit(get().notes.filter((n) => n.id !== id))
    },

    saveTemplate: async (template) => {
      // To-do's View row saves these too: never over a list not read yet.
      await get().init()
      const before = get().templates.find((t) => t.id === template.id)
      // Fields taken out of a template take their values into the notes' text.
      if (before) {
        const gone = before.fields.filter((f) => !template.fields.some((x) => x.id === f.id)).map((f) => f.id)
        if (gone.length && isTodoKind(before)) await useTodoStore.getState().retireKind(before, gone, false)
        else if (gone.length) {
          const changed = new Map(retireFields(get().notes, before, gone, false).map((n) => [n.id, n]))
          if (changed.size) await commit(get().notes.map((n) => changed.get(n.id) ?? n))
        }
      }
      const next = { ...template, updatedAt: Date.now() }
      const templates = before ? get().templates.map((t) => (t.id === next.id ? next : t)) : [...get().templates, next]
      set({ templates })
      await saveTemplates(templates)
    },

    removeTemplate: async (id) => {
      // To-do's View row saves these too: never over a list not read yet.
      await get().init()
      const tpl = get().templates.find((t) => t.id === id)
      if (!tpl) return null
      const todos = isTodoKind(tpl) ? await useTodoStore.getState().retireKind(tpl, tpl.fields.map((f) => f.id), true) : []
      const changed = new Map(retireFields(get().notes, tpl, tpl.fields.map((f) => f.id), true).map((n) => [n.id, n]))
      const before = get().notes.filter((n) => changed.has(n.id))
      if (changed.size) await commit(get().notes.map((n) => changed.get(n.id) ?? n))
      const templates = get().templates.filter((t) => t.id !== id)
      set((s) => ({ templates, templateFilter: s.templateFilter === id ? null : s.templateFilter }))
      await saveTemplates(templates)
      return { template: tpl, notes: before, todos }
    },

    restoreTemplate: async ({ template, notes, todos }) => {
      if (!get().templates.some((t) => t.id === template.id)) {
        const templates = [...get().templates, template]
        set({ templates })
        await saveTemplates(templates)
      }
      // The notes as they were before their fields were moved into their text.
      const back = new Map(notes.map((n) => [n.id, { ...n, updatedAt: Date.now() }]))
      if (back.size) await commit(get().notes.map((n) => back.get(n.id) ?? n))
      await useTodoStore.getState().putBack(todos)
    },

    replaceTemplates: async (templates) => {
      set((s) => ({ templates, templateFilter: templates.some((t) => t.id === s.templateFilter) ? s.templateFilter : null }))
      await saveTemplates(templates)
    },

    addMany: async (drafts) => {
      // From Tune ▸ Import the Notes tab may never have been opened.
      await get().init()
      const now = Date.now()
      // `updatedAt` is NOW, whatever the page's own date: it is what tells the
      // online copy (and signing out) that these are new here.
      const added: Note[] = drafts.map((d, i) => ({
        id: newId(),
        title: d.title,
        details: d.details,
        createdAt: d.createdAt && d.createdAt < now ? d.createdAt : now,
        updatedAt: now + i,
      }))
      await commit([...get().notes, ...added])
      return added.length
    },

    replace: async (notes) => {
      set({ editing: null, viewing: null, loaded: true })
      await commit(notes)
    },
  }
})

/** The Notes tab's templates, without To-do's own kinds. */
export function useNoteTemplates(): NoteTemplate[] {
  const all = useNoteStore((s) => s.templates)
  return useMemo(() => all.filter((x) => !isTodoKind(x)), [all])
}

/** To-do's own kinds (To buy). */
export function useTodoKinds(): NoteTemplate[] {
  const all = useNoteStore((s) => s.templates)
  return useMemo(() => all.filter(isTodoKind), [all])
}
