import { useFamilyStore } from './familyStore'
import { currentT } from '../i18n'
import { create } from 'zustand'
import type { Contact, Tag } from '../lib/types'
import { DEFAULT_VIEW, EMPTY_QUERY, UNTAGGED, viewOf, type Query, type SortKey, type View } from '../lib/filter'
import { newId } from '../lib/id'
import { listIdsOf } from '../lib/lists'
import { useTodoStore } from './todoStore'
import { usePlaceStore } from './placeStore'
import { useNoteStore } from './noteStore'
import { usePhotoStore } from './photoStore'
import { photoOwner } from '../lib/photos'
import { nextSwatch } from '../lib/palette'
import type { Pattern } from '../lib/patterns'
import { hasLocation, locationText, type Location } from '../lib/geo'
import { planListImport, type ListRow } from '../lib/emailListImport'
import type { PeopleImport } from '../lib/peopleImport'
import {
  clearDefaultView as dbClearDefaultView,
  deleteTag as dbDeleteTag,
  deleteContact as dbDeleteContact,
  loadDefaultView,
  loadSeeded,
  loadTags,
  loadContacts,
  markSeeded,
  putTag,
  putContact,
  replaceAll,
  saveDefaultView as dbSaveDefaultView,
} from '../lib/store'
import { requestPersistentStorage } from '../lib/persist'

/**
 * The whole app's state.
 *
 * Every mutator writes to IndexedDB and to memory. The order is deliberate and
 * consistent: **memory first, disk second**. A save that fails must not leave
 * the screen showing an edit that isn't there, so the UI is optimistic and the
 * write is awaited afterwards — but nothing rolls back, because the only
 * plausible failure (quota, private-mode eviction) is not one a rollback
 * helps with and a silently reverted form is worse than a stale one.
 */
interface BookState {
  contacts: Contact[]
  tags: Tag[]
  loaded: boolean
  query: Query
  /**
   * The filters and order the app opened on, and will open on again.
   *
   * Device-local (lib/store.ts, the 'view' key) and never part of the vault.
   * A backup file carries it; only "Replace everything" brings it back.
   * Held in state as well as on disk so the filter panel can say what it is and
   * tell whether what is on screen differs from it.
   */
  defaultView: View
  /** Contact whose full-screen view is open, if any. */
  viewing: string | null
  /** Contact being edited, `'new'` for the blank form, null for neither. */
  editing: string | null
  /**
   * A half-typed NEW contact whose form was closed without saving.
   *
   * In memory only — never written to disk, pushed to the vault or put in a backup file. It
   * survives closing the dialog and nothing else: a reload is a fresh start.
   * See `stashDraft` for why it exists and why it is only for new contacts.
   */
  stashed: ContactDraft | null
  /**
   * A form to open ALREADY FILLED IN — today, only from the phone's own
   * contacts (lib/deviceContacts.ts).
   *
   * Separate from `stashed` although both prefill the same dialog, because
   * they mean opposite things to the person looking at it. A stash is
   * something of THEIRS being handed back, so the form asks before adopting
   * it. A prefill is something they just chose from a picker two taps ago,
   * so asking "did you mean this?" about it would be absurd.
   */
  prefill: ContactDraft | null
  /** Transient banner — import results, mostly. Cleared by the user. */
  notice: string | null
  /**
   * The contact just made by `newContact`, while its view is the one open:
   * that view shows a Name box at the top, and closing it with nothing typed
   * anywhere takes the empty contact away again.
   */
  fresh: string | null
  /**
   * The contact whose view opens with its note being typed into — one made
   * from a search (James, 2026-10-30: search, Return, type). Read once by the
   * view.
   */
  typeNote: string | null
  /**
   * A new contact, straight into its own clean view rather than the full form
   * (James, 2026-10-25): the name typed at the top, the number and email
   * added from Call / Message / More, the note tapped into, and Fine-tune for
   * the rest. `seed` fills in what is already known — a search typed, a
   * person picked from the phone's contacts.
   */
  newContact: (seed?: Partial<ContactDraft> & { deviceContactId?: string }, opts?: { typeNote?: boolean }) => Promise<string>
  /** Change some fields of one contact, as typed in its view. */
  patchContact: (id: string, patch: Partial<Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<void>

  init: () => Promise<void>
  /** `init`'s reading of the disk. Call `init`. */
  read: () => Promise<void>
  setQuery: (patch: Partial<Query>) => void
  /** Everything off — the search box included. "Clear everything". */
  resetQuery: () => void
  /** Back to the view this app opens on, whatever that has been set to. */
  applyDefaultView: () => void
  /** Remember what is on screen as the view the app opens on. */
  saveDefaultView: () => Promise<void>
  /** The Order by bar's double tap: the saved view's order only, its tags kept. */
  saveDefaultSort: (sort: SortKey) => Promise<void>
  /** Forget a saved view: back to opening on Name A–Z with no tag filter. */
  forgetDefaultView: () => Promise<void>
  /** Open this contact's full-screen view, or close it with null. */
  view: (id: string | null) => void
  edit: (id: string | null) => void
  /** Open the blank form with these values already in it. */
  startWith: (draft: ContactDraft) => void
  /**
   * A form set aside by its Customise button while Tune this app is open.
   *
   * The form is a native `<dialog>` in the top layer and the SDK's preferences
   * dialog is a portal, which renders UNDERNEATH it — so the form has to close
   * for Tune this app to be seen. It is parked here, draft and all, and
   * `reopenParked` brings it back with the new field choices applied. Read
   * once by the form when it mounts, like `prefill`.
   */
  parked: { id: string; draft: ContactDraft } | null
  park: (id: string, draft: ContactDraft) => void
  reopenParked: () => void
  /**
   * The Add new form should be the Email list form, and not a contact. Read
   * once when the form mounts, like `prefill`, and cleared by the next `edit`.
   * A string is the list to add to, already named (an open list's Add new).
   */
  listMode: boolean | string
  /**
   * The Lists tab's Add new. There is no Contact | Email list switch in the
   * dialog any more (owner's call, 2026-09-18): Contacts ▸ Add new is a
   * person, Lists ▸ Add new is a list.
   */
  newList: (listName?: string) => void
  stashDraft: (draft: ContactDraft) => void
  clearStash: () => void
  saveContact: (draft: ContactDraft) => Promise<void>
  /** Show or hide this person in the birthdays view. Their date is untouched. */
  setBirthdayHidden: (id: string, hidden: boolean) => Promise<void>
  /** Show or hide this person in the main list. Search still finds them. */
  setListHidden: (id: string, hidden: boolean) => Promise<void>
  /** Pin this person to the front of "Last added" (or ahead of the other pins), or unpin them. */
  setPinned: (id: string, pinned: boolean) => Promise<void>
  /**
   * Just the notes, typed straight into the full-screen view (owner's request,
   * 2026-10-08). Not `saveContact`: that closes the form, clears the stash and
   * can move the list's filter — none of which a note written in place should do.
   */
  setNotes: (id: string, notes: string) => Promise<void>
  removeContact: (id: string) => Promise<void>
  /** Select mode's bulk actions — see ContactList. */
  removeContacts: (ids: string[]) => Promise<void>
  setListHiddenMany: (ids: string[], hidden: boolean) => Promise<void>
  /** Adds (never removes) these tags to each of these people. */
  addTagsTo: (ids: string[], tagIds: string[]) => Promise<void>
  /** A tag, or with `kind: 'list'` a list. A name is only a clash within its kind. */
  addTag: (name: string, kind?: 'list') => Promise<Tag | null>
  /** Turn a tag into a list or a list back into a tag (Tags ▸ "This is a list"). */
  setTagKind: (id: string, kind: 'list' | undefined) => Promise<void>
  /** A list's own tags. */
  setListTags: (id: string, tagIds: string[]) => Promise<void>
  /** Put a list-only person into Contacts. */
  addToContacts: (id: string) => Promise<void>
  renameTag: (id: string, name: string) => Promise<void>
  recolourTag: (id: string, colour: string) => Promise<void>
  /** A tag's pattern (lib/patterns.ts), or undefined for the plain dot. */
  setTagPattern: (id: string, pattern: Pattern | undefined) => Promise<void>
  /** Delete a tag (or list). Resolves to what Undo needs to put it back. */
  removeTag: (id: string) => Promise<TagUndo | null>
  /** Undo a tag's delete: the tag, and on everyone and everything that had it. */
  restoreTag: (undo: TagUndo) => Promise<void>
  /** Undo a delete: these contacts back as they were. */
  restoreContacts: (contacts: Contact[]) => Promise<void>
  importBook: (contacts: Contact[], tags: Tag[], mode: 'merge' | 'replace', notice: string | null) => Promise<void>
  /**
   * A backup file opened (lib/backup.ts): this whole book, already merged or
   * not by the caller, becomes the one on this device. `view`, when given
   * ("Replace everything"), becomes the view the app opens on.
   */
  restoreBook: (book: { contacts: Contact[]; tags: Tag[]; view?: View | null }, notice: string | null) => Promise<void>
  /**
   * Save an Email list: the list's name becomes (or finds) a tag, new people
   * are added with it, and people already in the book gain it. See
   * lib/emailListImport.ts.
   */
  saveEmailList: (listName: string, rows: ListRow[], listTagIds?: string[]) => Promise<void>
  /** OneNote pages as people (lib/peopleImport.ts): the new and the changed, saved. */
  importPeople: (plan: Pick<PeopleImport, 'added' | 'updated'>) => Promise<void>
  setNotice: (notice: string | null) => void
}

/** Everything a deleted tag was on, so Undo can put it back (swipe to delete, 2026-10-25). */
export interface TagUndo {
  tag: Tag
  contactIds: string[]
  todoIds: string[]
  /** Notes carry the book's tags too (2026-11-03). Absent in an older undo. */
  noteIds?: string[]
  /** Places carry them too (2026-11-19). Absent in an older undo. */
  placeIds?: string[]
  listIds: string[]
}

export interface ContactDraft {
  id?: string
  name: string
  email: string
  phone: string
  /** Optional so the phone-contacts picker, which never fills it, need not. */
  company?: string
  /** Optional for the same reason as `company`. */
  address?: string
  /** The address in parts (lib/geo.ts); when given, `address` is its text. */
  location?: Location
  tagIds: string[]
  birthdate?: string
  notes: string
}

/** A contact with nothing typed into it at all (a `newContact` left as it came). */
export function contactIsEmpty(c: Contact): boolean {
  return draftIsEmpty(c) && !c.reminders?.length && !c.phoneLink
}

/** Is there anything in this draft worth offering back? */
export function draftIsEmpty(d: ContactDraft): boolean {
  return (
    !d.name.trim() &&
    !d.email.trim() &&
    !d.phone.trim() &&
    !d.company?.trim() &&
    !d.address?.trim() &&
    !d.notes.trim() &&
    d.tagIds.length === 0 &&
    !d.birthdate
  )
}

/**
 * The two tags a brand new book starts with (owner's request, 2026-09-11).
 *
 * ⚠️ This app used to seed NOTHING, deliberately, and the reasoning against
 * seeding still holds for a long list: six invented starters are an app telling
 * somebody how it thinks they should file their friends, and every one of them
 * has to be read and dismissed before the first real tag can be made. Two is a
 * different proposition — they are the two this book is for ("the people who
 * matter" and "the things worth remembering"), they demonstrate what a tag IS,
 * and an empty tag list is its own kind of unhelpful: the filter panel has
 * nothing in it and the contact form's picker looks broken.
 *
 * They are ordinary tags from the moment they exist: rename them, recolour
 * them, delete them. Nothing in the app treats them specially and nothing
 * brings them back — see `loadSeeded` for the marker that guarantees that.
 */
// Named in the language on screen when the book is made; a tag's name is the
// owner's from then on, so it never changes language afterwards.
const SEED_TAGS = ['seed.people', 'seed.notes'] as const
const SEED_COLOURS = ['amber', 'rose'] as const

/** The starting tags, as records. Fixed swatches so the pair always contrast. */
function seedTags(): Tag[] {
  return SEED_TAGS.map((key, i) => ({ id: newId(), name: currentT()(key), colour: SEED_COLOURS[i] }))
}

let reading: Promise<void> | null = null

export const useBookStore = create<BookState>((set, get) => ({
  contacts: [],
  tags: [],
  loaded: false,
  query: EMPTY_QUERY,
  defaultView: DEFAULT_VIEW,
  viewing: null,
  editing: null,
  stashed: null,
  prefill: null,
  parked: null,
  listMode: false,
  notice: null,
  fresh: null,
  typeNote: null,

  // One read at a time. App and the sync check both ask as the page opens, and
  // two at once on a new device each added the starting tags (2027-01-02).
  init: () => (get().loaded ? Promise.resolve() : (reading ??= get().read().finally(() => (reading = null)))),
  read: async () => {
    const [contacts, loadedTags, saved, seeded] = await Promise.all([
      loadContacts(),
      loadTags(),
      loadDefaultView(),
      loadSeeded(),
    ])

    // The starting tags, once per device and only into a book with nothing in
    // it at all. A book that already holds contacts or tags is somebody's, and
    // dropping two tags into it — on an upgrade, or after a vault was adopted
    // — would be the app adding to their data uninvited.
    let tags = loadedTags
    if (!seeded) {
      await markSeeded()
      if (contacts.length === 0 && loadedTags.length === 0) {
        tags = seedTags()
        await Promise.all(tags.map(putTag))
      }
    }

    // A saved view can name a tag that has since been deleted. Dropping the
    // dangling ids is what stops the app opening on a filter that matches
    // nobody, with no lit chip in the panel to explain why.
    const known = new Set(tags.map((t) => t.id))
    const defaultView: View = saved
      ? {
          sort: saved.sort,
          tagIds: saved.tagIds.filter((id) => id === UNTAGGED || known.has(id)),
          hiddenTagIds: saved.hiddenTagIds.filter((id) => id === UNTAGGED || known.has(id)),
        }
      : DEFAULT_VIEW

    set({ contacts, tags, defaultView, query: { ...EMPTY_QUERY, ...defaultView }, loaded: true })
  },

  setQuery: (patch) => set((s) => ({ query: { ...s.query, ...patch } })),
  resetQuery: () => set({ query: EMPTY_QUERY }),
  applyDefaultView: () => set((s) => ({ query: { ...EMPTY_QUERY, ...s.defaultView } })),

  saveDefaultSort: async (sort) => {
    const defaultView = { ...get().defaultView, sort }
    set({ defaultView })
    await dbSaveDefaultView(defaultView)
  },
  saveDefaultView: async () => {
    const defaultView = viewOf(get().query)
    set({ defaultView })
    await dbSaveDefaultView(defaultView)
  },

  forgetDefaultView: async () => {
    set({ defaultView: DEFAULT_VIEW })
    await dbClearDefaultView()
  },

  // Opening somebody's card closes any form that was open on somebody else —
  // two dialogs about two different people, with the one underneath holding
  // unsaved edits, is a state nothing good comes of.
  view: (id) => {
    const { fresh, viewing, contacts } = get()
    // A contact made by `newContact` and closed with nothing in it was never
    // really made: it goes, rather than leaving an "Unnamed" card behind.
    if (fresh && fresh === viewing && id !== fresh) {
      const c = contacts.find((x) => x.id === fresh)
      // Put in a family, linked to a place or given a photo already: kept, and written down
      // now, as an empty one is not when it is made.
      const linked =
        useFamilyStore.getState().families.some((f) => f.contactIds.includes(fresh)) || usePlaceStore.getState().places.some((p) => p.contactIds?.includes(fresh)) ||
        Boolean(usePhotoStore.getState().counts[photoOwner('contact', fresh)])
      if (c && contactIsEmpty(c)) void (linked ? putContact(c) : get().removeContact(c.id))
    }
    set((s) => ({ viewing: id, editing: id === null ? s.editing : null, fresh: id === s.fresh ? s.fresh : null }))
  },

  newContact: async (seed = {}, opts = {}) => {
    requestPersistentStorage()
    const now = Date.now()
    const contact: Contact = {
      id: newId(),
      name: (seed.name ?? '').trim(),
      email: (seed.email ?? '').trim(),
      phone: (seed.phone ?? '').trim(),
      company: seed.company?.trim() || undefined,
      address: seed.address?.trim() || undefined,
      tagIds: seed.tagIds ?? [],
      birthdate: seed.birthdate,
      notes: seed.notes ?? '',
      // Picked from the phone's contacts: linked to that card from the start.
      ...(seed.deviceContactId ? { phoneLink: { id: seed.deviceContactId, name: (seed.name ?? '').trim() } } : {}),
      createdAt: now,
      updatedAt: now,
    }
    // Shown, whatever the list was filtered to: the search box is cleared and
    // a tag filter that would hide an untagged newcomer is dropped (the same
    // promise `saveContact` keeps for a new person).
    set((s) => ({
      contacts: [...s.contacts, contact],
      viewing: contact.id,
      editing: null,
      fresh: contact.id,
      typeNote: opts.typeNote ? contact.id : null,
      query:
        s.query.text || (s.query.tagIds.length > 0 && !s.query.tagIds.includes(UNTAGGED)) || s.query.hiddenTagIds.includes(UNTAGGED)
          ? {
              ...s.query,
              text: '',
              tagIds: s.query.tagIds.includes(UNTAGGED) ? s.query.tagIds : [],
              hiddenTagIds: s.query.hiddenTagIds.filter((x) => x !== UNTAGGED),
              sort: s.query.sort === 'birthday' && !contact.birthdate ? 'name' : s.query.sort,
            }
          : s.query.sort === 'birthday' && !contact.birthdate
            ? { ...s.query, sort: 'name' }
            : s.query,
    }))
    // Not written while it is empty: an empty record is only a promise to
    // type something, and `patchContact` writes it the moment there is.
    if (!contactIsEmpty(contact)) await putContact(contact)
    return contact.id
  },

  patchContact: async (id, patch) => {
    const existing = get().contacts.find((c) => c.id === id)
    if (!existing) return
    const next: Contact = { ...existing, ...patch, updatedAt: Date.now() }
    set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? next : c)) }))
    await putContact(next)
  },
  // Closing or opening the form clears any prefill: it belongs to ONE opening
  // of the dialog, and a leftover would silently fill the next person's form
  // with the last one's details.
  edit: (id) => set({ editing: id, prefill: null, listMode: false }),
  startWith: (draft) => set({ prefill: draft, editing: 'new', listMode: false }),
  park: (id, draft) => set({ parked: { id, draft }, editing: null }),
  reopenParked: () =>
    set((s) => (s.parked ? { editing: s.parked.id, prefill: null, listMode: false } : {})),
  newList: (listName) => set({ editing: 'new', prefill: null, listMode: listName ?? true }),

  /**
   * Keep what was typed when a new-contact form is closed without saving.
   *
   * The failure this exists for: the form is a modal, a click anywhere outside
   * it closes it, and everything typed went in the bin with no warning. That is
   * an easy accident to have while reaching for something on the page behind.
   *
   * Only for NEW contacts, deliberately. An edit of an existing person already
   * has a copy of every field safely on disk, so the worst case there is
   * re-typing one change — whereas a new contact abandoned mid-form is gone
   * entirely. Offering "you were part way through editing Sam" as well would
   * mean deciding what happens when Sam is edited on another device, or
   * deleted, before the stash is picked up. This never has that problem: an
   * unsaved new contact refers to nothing.
   */
  stashDraft: (draft) => {
    if (draftIsEmpty(draft)) return
    set({ stashed: draft })
  },
  clearStash: () => set({ stashed: null }),

  saveContact: async (draft) => {
    requestPersistentStorage()
    const now = Date.now()
    const existing = draft.id ? get().contacts.find((c) => c.id === draft.id) : undefined
    const contact: Contact = {
      // Everything the form has no control for (reminders, the phone-contact
      // link — set from the view, 2026-10-25) stays as it was; the fields
      // below are the form's and overwrite.
      ...existing,
      id: existing?.id ?? newId(),
      name: draft.name.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      company: draft.company?.trim() || undefined,
      // Trimmed at the ends only: the line breaks inside are the address.
      // In parts (draft.location) the text is made from them, so CSV,
      // sharing, search and older builds keep the whole address.
      ...(draft.location !== undefined
        ? hasLocation(draft.location)
          ? { location: draft.location, address: locationText(draft.location, currentT().locale) || undefined }
          : { location: undefined, address: undefined }
        : { address: draft.address?.trim() || undefined }),
      tagIds: draft.tagIds,
      birthdate: draft.birthdate,
      // ⚠️ Carried from the existing record, never from the draft. The form has
      // no control for it — it is set from the birthdays list — so rebuilding
      // the contact from the draft alone would silently un-hide somebody every
      // time their phone number was corrected.
      hideBirthday: existing?.hideBirthday,
      hideFromList: existing?.hideFromList,
      listOnly: existing?.listOnly,
      pinnedAt: existing?.pinnedAt,
      notes: draft.notes,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    // A NEW person with tags lands the list on those tags (owner's request,
    // 2026-09-27): add somebody tagged Family and Work and the home view shows
    // Family-or-Work, with them in it. Lists are not tags (`runQuery` drops
    // them from a filter anyway), so only real tags count. An edit of an
    // existing person leaves the view alone.
    //
    // ⚠️ The untagged case is the other half of the same promise, and it is
    // what the first half CAUSES: once adding a tagged person has set a tag
    // filter, the next person added with no tags would be saved straight out of
    // sight. So an untagged newcomer drops a tag filter that would hide them.
    // Either way the search box is cleared and their tags come out of "hidden",
    // or the filter could hide the very person it was set to show.
    const listIds = listIdsOf(get().tags)
    const ownTags = contact.tagIds.filter((id) => !listIds.has(id))
    const reveal = (q: Query): Query | null => {
      if (existing) return null
      if (ownTags.length === 0 && (q.tagIds.length === 0 || q.tagIds.includes(UNTAGGED)) && !q.hiddenTagIds.includes(UNTAGGED)) {
        return null
      }
      return {
        ...q,
        text: '',
        tagIds: ownTags.length > 0 ? ownTags : q.tagIds.includes(UNTAGGED) ? q.tagIds : [],
        hiddenTagIds: q.hiddenTagIds.filter((id) => id !== UNTAGGED && !contact.tagIds.includes(id)),
        // The birthdays view only holds people with a birthday; somebody
        // added without one would be filtered straight back out of sight.
        sort: q.sort === 'birthday' && !contact.birthdate ? 'name' : q.sort,
      }
    }
    set((s) => ({
      contacts: existing ? s.contacts.map((c) => (c.id === contact.id ? contact : c)) : [...s.contacts, contact],
      query: reveal(s.query) ?? s.query,
      editing: null,
      // A saved draft is not an abandoned one. Without this, saving and then
      // reopening the form would offer to restore what was just filed.
      stashed: null,
      prefill: null,
    }))
    await putContact(contact)
  },

  setBirthdayHidden: async (id, hidden) => {
    const existing = get().contacts.find((c) => c.id === id)
    if (!existing) return
    // `undefined` rather than `false` for the shown case, so un-hiding leaves
    // the record exactly as it was before it was ever hidden rather than
    // growing a field that means "normal".
    const next: Contact = { ...existing, hideBirthday: hidden ? true : undefined, updatedAt: Date.now() }
    set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? next : c)) }))
    await putContact(next)
  },

  setListHidden: async (id, hidden) => {
    const existing = get().contacts.find((c) => c.id === id)
    if (!existing) return
    const next: Contact = { ...existing, hideFromList: hidden ? true : undefined, updatedAt: Date.now() }
    set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? next : c)) }))
    await putContact(next)
  },

  setPinned: async (id, pinned) => {
    const existing = get().contacts.find((c) => c.id === id)
    if (!existing) return
    const now = Date.now()
    const next: Contact = { ...existing, pinnedAt: pinned ? now : undefined, updatedAt: now }
    set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? next : c)) }))
    await putContact(next)
  },

  setNotes: async (id, notes) => {
    const existing = get().contacts.find((c) => c.id === id)
    if (!existing || existing.notes === notes) return
    const next: Contact = { ...existing, notes, updatedAt: Date.now() }
    set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? next : c)) }))
    await putContact(next)
  },

  removeContact: async (id) => {
    set((s) => ({
      contacts: s.contacts.filter((c) => c.id !== id),
      editing: s.editing === id ? null : s.editing,
      // The full-screen view goes with them. Deleting somebody from the form
      // that opened on top of their own card must not leave that card on
      // screen showing a person the book no longer holds.
      viewing: s.viewing === id ? null : s.viewing,
    }))
    await dbDeleteContact(id)
  },

  // The bulk actions behind the list's Select mode. ONE `set` each, so the
  // list re-renders — and the vault's autosave timer restarts — once for the
  // whole batch rather than once per person.
  removeContacts: async (ids) => {
    const gone = new Set(ids)
    set((s) => ({
      contacts: s.contacts.filter((c) => !gone.has(c.id)),
      editing: s.editing && gone.has(s.editing) ? null : s.editing,
      viewing: s.viewing && gone.has(s.viewing) ? null : s.viewing,
    }))
    await Promise.all(ids.map(dbDeleteContact))
  },

  setListHiddenMany: async (ids, hidden) => {
    const now = Date.now()
    const picked = new Set(ids)
    const changed: Contact[] = []
    set((s) => ({
      contacts: s.contacts.map((c) => {
        if (!picked.has(c.id) || Boolean(c.hideFromList) === hidden) return c
        const next: Contact = { ...c, hideFromList: hidden ? true : undefined, updatedAt: now }
        changed.push(next)
        return next
      }),
    }))
    await Promise.all(changed.map(putContact))
  },

  addTagsTo: async (ids, tagIds) => {
    const now = Date.now()
    const picked = new Set(ids)
    const changed: Contact[] = []
    set((s) => ({
      contacts: s.contacts.map((c) => {
        if (!picked.has(c.id)) return c
        const extra = tagIds.filter((t) => !c.tagIds.includes(t))
        if (extra.length === 0) return c
        const next: Contact = { ...c, tagIds: [...c.tagIds, ...extra], updatedAt: now }
        changed.push(next)
        return next
      }),
    }))
    await Promise.all(changed.map(putContact))
  },

  addTag: async (name, kind) => {
    const trimmed = name.trim()
    if (!trimmed) return null
    // Case-insensitive duplicate check. Two tags differing only in case are
    // indistinguishable in the list and impossible to tell apart in a filter,
    // so the existing one is returned instead of a second being made. Within a
    // KIND: a "Book club" tag and a "Book club" list are drawn differently and
    // live in different places, so one does not stop the other.
    const clash = get().tags.find(
      (t) => t.kind === kind && t.name.trim().toLowerCase() === trimmed.toLowerCase(),
    )
    if (clash) return clash
    const tag: Tag = {
      id: newId(),
      name: trimmed,
      colour: nextSwatch(get().tags.map((t) => t.colour)),
      ...(kind === 'list' ? { kind, tagIds: [] } : {}),
    }
    set((s) => ({ tags: [...s.tags, tag] }))
    await putTag(tag)
    return tag
  },

  renameTag: async (id, name) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const next = get().tags.map((t) => (t.id === id ? { ...t, name: trimmed } : t))
    set({ tags: next })
    const changed = next.find((t) => t.id === id)
    if (changed) await putTag(changed)
  },

  recolourTag: async (id, colour) => {
    const next = get().tags.map((t) => (t.id === id ? { ...t, colour } : t))
    set({ tags: next })
    const changed = next.find((t) => t.id === id)
    if (changed) await putTag(changed)
  },

  setTagPattern: async (id, pattern) => {
    const next = get().tags.map((t) => {
      if (t.id !== id) return t
      const { pattern: _old, ...rest } = t
      void _old
      return pattern ? { ...rest, pattern } : rest
    })
    set({ tags: next })
    const changed = next.find((t) => t.id === id)
    if (changed) await putTag(changed)
  },

  setTagKind: async (id, kind) => {
    const current = get().tags.find((t) => t.id === id)
    if (!current) return
    const next: Tag = kind === 'list'
      ? { ...current, kind, tagIds: current.tagIds ?? [] }
      : { id: current.id, name: current.name, colour: current.colour, ...(current.pattern ? { pattern: current.pattern } : {}) }
    set((s) => ({ tags: s.tags.map((t) => (t.id === id ? next : t)) }))
    await putTag(next)
  },

  setListTags: async (id, tagIds) => {
    const current = get().tags.find((t) => t.id === id)
    if (!current || current.kind !== 'list') return
    const next: Tag = { ...current, tagIds }
    set((s) => ({ tags: s.tags.map((t) => (t.id === id ? next : t)) }))
    await putTag(next)
  },

  addToContacts: async (id) => {
    const existing = get().contacts.find((c) => c.id === id)
    if (!existing?.listOnly) return
    const next: Contact = { ...existing, listOnly: undefined, updatedAt: Date.now() }
    set((s) => ({ contacts: s.contacts.map((c) => (c.id === id ? next : c)) }))
    await putContact(next)
  },

  restoreContacts: async (back) => {
    const here = new Set(get().contacts.map((c) => c.id))
    const add = back.filter((c) => !here.has(c.id))
    if (!add.length) return
    set((s) => ({ contacts: [...s.contacts, ...add] }))
    await Promise.all(add.map(putContact))
  },

  restoreTag: async ({ tag, contactIds, todoIds, noteIds, placeIds, listIds }) => {
    if (get().tags.some((t) => t.id === tag.id)) return
    const now = Date.now()
    const onContacts = new Set(contactIds)
    const onLists = new Set(listIds)
    const changed: Contact[] = []
    set((s) => ({
      tags: [...s.tags.map((t) => (onLists.has(t.id) ? { ...t, tagIds: [...new Set([...(t.tagIds ?? []), tag.id])] } : t)), tag],
      contacts: s.contacts.map((c) => {
        if (!onContacts.has(c.id) || c.tagIds.includes(tag.id)) return c
        const next = { ...c, tagIds: [...c.tagIds, tag.id], updatedAt: now }
        changed.push(next)
        return next
      }),
    }))
    await putTag(tag)
    await Promise.all(get().tags.filter((t) => onLists.has(t.id)).map(putTag))
    await Promise.all(changed.map(putContact))
    if (todoIds.length) {
      const todos = useTodoStore.getState()
      const on = new Set(todoIds)
      await todos.replace(todos.todos.map((x) => (on.has(x.id) && !x.tagIds.includes(tag.id) ? { ...x, tagIds: [...x.tagIds, tag.id], updatedAt: now } : x)))
    }
    if (noteIds?.length) await useNoteStore.getState().addTag(noteIds, tag.id)
    if (placeIds?.length) await usePlaceStore.getState().addTag(placeIds, tag.id)
  },

  removeTag: async (id) => {
    const gone = get().tags.find((t) => t.id === id)
    const undo: TagUndo | null = gone
      ? {
          tag: gone,
          contactIds: get().contacts.filter((c) => c.tagIds.includes(id)).map((c) => c.id),
          todoIds: useTodoStore.getState().todos.filter((x) => x.tagIds.includes(id)).map((x) => x.id),
          noteIds: useNoteStore.getState().notes.filter((n) => n.tagIds?.includes(id)).map((n) => n.id),
          placeIds: usePlaceStore.getState().places.filter((p) => p.tagIds.includes(id)).map((p) => p.id),
          listIds: get().tags.filter((t) => t.tagIds?.includes(id)).map((t) => t.id),
        }
      : null
    // Deleting a tag must not delete the people carrying it. Every contact is
    // stripped of the id, and each stripped contact is rewritten — a dangling
    // id would render as nothing anyway, but it would come back to life the
    // day some other tag happened to be created with a matching id, and it
    // would travel into every CSV export as a phantom empty cell.
    const touched = get().contacts.filter((c) => c.tagIds.includes(id))
    const contacts = get().contacts.map((c) =>
      c.tagIds.includes(id) ? { ...c, tagIds: c.tagIds.filter((x) => x !== id), updatedAt: Date.now() } : c,
    )
    // The saved opening view is stripped of it too, and on disk — otherwise
    // the app would go on opening on a tag that no longer exists, with nothing
    // in the panel lit to say what it was filtering by.
    const defaultView = get().defaultView
    const inDefault = defaultView.tagIds.includes(id) || defaultView.hiddenTagIds.includes(id)
    const nextDefault: View = inDefault
      ? {
          ...defaultView,
          tagIds: defaultView.tagIds.filter((x) => x !== id),
          hiddenTagIds: defaultView.hiddenTagIds.filter((x) => x !== id),
        }
      : defaultView
    // Lists that carried it as one of their own tags lose it too.
    const lists = get()
      .tags.filter((t) => t.id !== id && t.tagIds?.includes(id))
      .map((t) => ({ ...t, tagIds: (t.tagIds ?? []).filter((x) => x !== id) }))
    const listById = new Map(lists.map((t) => [t.id, t]))
    set((s) => ({
      tags: s.tags.filter((t) => t.id !== id).map((t) => listById.get(t.id) ?? t),
      contacts,
      query: {
        ...s.query,
        tagIds: s.query.tagIds.filter((x) => x !== id),
        hiddenTagIds: s.query.hiddenTagIds.filter((x) => x !== id),
      },
      defaultView: nextDefault,
    }))
    if (inDefault) await dbSaveDefaultView(nextDefault)
    await dbDeleteTag(id)
    // To-dos carry the same tags (lib/todos.ts).
    await useTodoStore.getState().dropTag(id)
    await useNoteStore.getState().dropTag(id)
    await usePlaceStore.getState().dropTag(id)
    await Promise.all(lists.map(putTag))
    await Promise.all(
      touched.map((t) => {
        const updated = contacts.find((c) => c.id === t.id)
        return updated ? putContact(updated) : Promise.resolve()
      }),
    )
    return undo
  },

  importBook: async (contacts, tags, mode, notice) => {
    requestPersistentStorage()
    if (mode === 'replace') {
      // `viewing: null` — the card on screen belongs to a book that has just
      // been thrown away, and the person on it may not be in the new one.
      set({ contacts, tags, notice, query: EMPTY_QUERY, viewing: null })
      await replaceAll(contacts, tags)
      return
    }
    const merged = [...get().contacts, ...contacts]
    set({ contacts: merged, tags, notice })
    await replaceAll(merged, tags)
  },

  restoreBook: async ({ contacts, tags, view }, notice) => {
    requestPersistentStorage()
    const known = new Set(tags.map((t) => t.id))
    const keep = (ids: string[]) => ids.filter((id) => id === UNTAGGED || known.has(id))
    const base = view ?? get().defaultView
    const defaultView: View = { sort: base.sort, tagIds: keep(base.tagIds), hiddenTagIds: keep(base.hiddenTagIds) }
    // `viewing`/`editing` null: the card on screen may be somebody the file
    // replaced or changed. Signed in with sync on, the change is pushed to the
    // vault like any other edit (App.tsx useCloudSync).
    set({ contacts, tags, notice, defaultView, query: { ...EMPTY_QUERY, ...defaultView }, viewing: null, editing: null })
    await replaceAll(contacts, tags)
    if (view) await dbSaveDefaultView(defaultView)
  },

  saveEmailList: async (listName, rows, listTagIds) => {
    const tag = await get().addTag(listName, 'list')
    if (!tag) return
    if (listTagIds) await get().setListTags(tag.id, listTagIds)
    const { added, tagged, already } = planListImport(rows, get().contacts, tag.id)
    const bits: string[] = []
    const t = currentT()
    if (added.length) bits.push(t.plural('el.added', added.length))
    if (tagged.length) bits.push(t('el.in_book', { count: tagged.length }))
    if (already) bits.push(t('el.on_it', { count: already }))
    const byId = new Map(tagged.map((c) => [c.id, c]))
    set((s) => ({
      contacts: [...s.contacts.map((c) => byId.get(c.id) ?? c), ...added],
      editing: null,
      notice: t('el.notice', { name: tag.name, text: bits.join(', ') || t('el.nothing_new') }),
    }))
    await Promise.all([...tagged, ...added].map(putContact))
  },

  importPeople: async ({ added, updated }) => {
    requestPersistentStorage()
    const byId = new Map(updated.map((c) => [c.id, c]))
    set((s) => ({ contacts: [...s.contacts.map((c) => byId.get(c.id) ?? c), ...added] }))
    await Promise.all([...updated, ...added].map(putContact))
  },

  setNotice: (notice) => set({ notice }),
}))

export const blankDraft = (): ContactDraft => ({
  name: '',
  email: '',
  phone: '',
  tagIds: [],
  birthdate: undefined,
  notes: '',
})
