// IndexedDB persistence — three object stores, no dependency.
//
// This is the ONLY copy of a user's book (the encrypted vault is an optional
// backup, not the primary, and so is a backup file saved from Import & export). There is no export-on-write, so a bug here is not
// a sync conflict, it is somebody's address book gone. Two rules follow from that and are worth keeping:
//
//   • `onupgradeneeded` only ever ADDS stores. Never delete or rebuild one on
//     a version bump — a partially-shipped migration would take the data with
//     it, and there is nowhere to restore from.
//   • Reads tolerate junk. A record that fails to parse is dropped from the
//     result, never thrown over: one bad row must not make the whole book
//     unopenable.

import type { SyncBase } from './syncMerge'
import { toPhoneLink, type Contact, type Tag } from './types'
import { isValidBirthday } from './birthday'
import { SORT_KEYS, type SortKey, type View } from './filter'
import { toLockRecord, type LockRecord } from './lock'
import { toTodos, type Todo } from './todos'
import { toPlaces, type Place } from './places'
import { toRoutines, type Routine } from './routines'
import { toDinners, type Dinner } from './dinners'
import { toFamilies, type Family } from './families'
import { toNotes, type Note } from './notes'
import { toReminders } from './reminders'
import { isPattern } from './patterns'
import { toLocation } from './geo'
import { toTint } from './tint'
import { toTemplates, type NoteTemplate } from './templates'
import { wipePhotos } from './photos'

const DB_NAME = 'blackbook'
const DB_VERSION = 1
const CONTACTS = 'contacts'
// ⚠️ The object store is still called 'categories', and must stay called that.
// Tags were renamed from categories in the UI on 2026-08-24; renaming an
// IndexedDB store means creating the new one and copying every record across
// on a version bump, and this file's first rule is that a partially-shipped
// migration takes somebody's only copy of their address book with it. The name
// is a wire format. It is not worth a single byte of risk.
const TAGS = 'categories'
/**
 * Out-of-line store: the remembered vault key, the sync bookkeeping, and the
 * PIN lock.
 *
 * ⚠️ The lock record lives HERE, in an existing store, rather than in one of
 * its own — because a new object store means a DB_VERSION bump, and this
 * file's first rule is that a partially-shipped migration takes somebody's
 * only copy of their address book with it. A third fixed key in a keyed store
 * costs nothing and migrates nothing. The name 'sync' is a wire format by now;
 * read it as "the small settings store".
 */
const SYNC = 'sync'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(CONTACTS)) db.createObjectStore(CONTACTS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(TAGS)) db.createObjectStore(TAGS, { keyPath: 'id' })
      // No keyPath — this store holds a CryptoKey and a small settings record
      // under fixed keys, neither of which has an id field of its own.
      if (!db.objectStoreNames.contains(SYNC)) db.createObjectStore(SYNC)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(store, mode)
      const req = fn(t.objectStore(store))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

/**
 * Coerce whatever came back out of IndexedDB into a Contact, or null.
 *
 * Everything in the record was written by this app, so this is not defending
 * against an attacker — it is defending against OUR OWN older shapes, and
 * against a hand-edited import. `tagIds` in particular is filtered to strings
 * because a dangling id is harmless (it just matches no tag) whereas a
 * non-string one crashes the chip renderer.
 *
 * ⚠️ `tagIds` falls back to `categoryIds`, which is what every record written
 * before 2026-08-24 carries. That fallback is not decoration: without it, the
 * rename silently un-files every contact in every existing book, and since the
 * book is the ONLY copy there is nothing to restore from. Writes use the new
 * name only, so a book heals as it is edited — but the read has to keep
 * accepting the old one for as long as anybody's browser might still hold it,
 * which is forever, because a user who last opened this app in 2026 and comes
 * back in 2030 is exactly the person a local-first address book is for.
 *
 * `frequency` is simply dropped: the field was removed on 2026-08-24 and an
 * old record's value is ignored rather than migrated anywhere.
 */
function toContact(raw: unknown): Contact | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) return null
  const ids = Array.isArray(r.tagIds) ? r.tagIds : Array.isArray(r.categoryIds) ? r.categoryIds : []
  return {
    id: r.id,
    name: typeof r.name === 'string' ? r.name : '',
    email: typeof r.email === 'string' ? r.email : '',
    // Added 2026-08-30. Every record written before then has no `phone` at
    // all, and this is the whole migration for them: absent reads as empty,
    // and the record gains the field the next time it is saved.
    phone: typeof r.phone === 'string' ? r.phone : '',
    company: typeof r.company === 'string' && r.company ? r.company : undefined,
    // Added 2026-09-29, and missing from this reader until 2026-10-20: every
    // address was on disk but dropped from memory on the next launch.
    address: typeof r.address === 'string' && r.address ? r.address : undefined,
    tagIds: ids.filter((v): v is string => typeof v === 'string'),
    // Dropped rather than kept when unparseable. A malformed birthdate would
    // otherwise reach formatBirthday on every render of that card, and an
    // empty string there is indistinguishable from "not recorded" anyway.
    birthdate: typeof r.birthdate === 'string' && isValidBirthday(r.birthdate) ? r.birthdate : undefined,
    // Only ever stored when TRUE, so the field is absent on every record that
    // predates it and on everyone who is simply shown — which is the great
    // majority. Anything other than a literal `true` reads as "shown": the
    // failure mode of a corrupt value has to be a visible birthday, never a
    // silently missing one.
    hideBirthday: r.hideBirthday === true ? true : undefined,
    // Same rule, same reason: a corrupt value must leave the person VISIBLE.
    hideFromList: r.hideFromList === true ? true : undefined,
    listOnly: r.listOnly === true ? true : undefined,
    pinnedAt:
      typeof r.pinnedAt === 'number'
        ? r.pinnedAt
        : r.pinned === true && typeof r.updatedAt === 'number'
          ? r.updatedAt
          : undefined,
    notes: typeof r.notes === 'string' ? r.notes : '',
    // Added 2026-10-25 (lib/reminders.ts). Kept through this reader, which
    // drops every field it does not name.
    ...(toReminders(r.reminders) ? { reminders: toReminders(r.reminders) } : {}),
    ...(toPhoneLink(r.phoneLink) ? { phoneLink: toPhoneLink(r.phoneLink) } : {}),
    ...(toLocation(r.location) ? { location: toLocation(r.location) } : {}),
    ...(toTint(r.tint) ? { tint: toTint(r.tint) } : {}),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  }
}

function toTag(raw: unknown): Tag | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) return null
  return {
    id: r.id,
    name: typeof r.name === 'string' ? r.name : 'Untitled',
    colour: typeof r.colour === 'string' ? r.colour : 'amber',
    ...(isPattern(r.pattern) ? { pattern: r.pattern } : {}),
    // ⚠️ Kept through this reader or lists turn back into tags on the next
    // load — every unknown field is dropped here.
    ...(r.kind === 'list'
      ? {
          kind: 'list' as const,
          tagIds: Array.isArray(r.tagIds) ? r.tagIds.filter((v): v is string => typeof v === 'string') : [],
        }
      : {}),
  }
}

export async function loadContacts(): Promise<Contact[]> {
  const all = await tx<unknown[]>(CONTACTS, 'readonly', (s) => s.getAll() as IDBRequest<unknown[]>)
  return all.map(toContact).filter((c): c is Contact => c !== null)
}

export async function loadTags(): Promise<Tag[]> {
  const all = await tx<unknown[]>(TAGS, 'readonly', (s) => s.getAll() as IDBRequest<unknown[]>)
  return all.map(toTag).filter((t): t is Tag => t !== null)
}

export async function putContact(contact: Contact): Promise<void> {
  await tx(CONTACTS, 'readwrite', (s) => s.put(contact))
}

export async function deleteContact(id: string): Promise<void> {
  await tx(CONTACTS, 'readwrite', (s) => s.delete(id))
}

export async function putTag(tag: Tag): Promise<void> {
  await tx(TAGS, 'readwrite', (s) => s.put(tag))
}

export async function deleteTag(id: string): Promise<void> {
  await tx(TAGS, 'readwrite', (s) => s.delete(id))
}

/**
 * Replace the whole book — used by CSV import's "replace" mode only.
 *
 * Both stores are cleared and rewritten inside ONE transaction each, so a
 * failure mid-import cannot leave contacts pointing at tags that were never
 * written. IndexedDB aborts the transaction on any failed request, which rolls
 * the clear back with it.
 */
export async function replaceAll(contacts: Contact[], tags: Tag[]): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction([CONTACTS, TAGS], 'readwrite')
      t.oncomplete = () => resolve()
      t.onerror = () => reject(t.error)
      t.onabort = () => reject(t.error)
      const cs = t.objectStore(CONTACTS)
      const gs = t.objectStore(TAGS)
      cs.clear()
      gs.clear()
      for (const c of contacts) cs.put(c)
      for (const g of tags) gs.put(g)
    })
  } finally {
    db.close()
  }
}

// ─────────────────────────────────────────────────────── the sync store
//
// Two fixed keys, both scoped to the browser profile they live in:
//
//   'key'   the remembered vault CryptoKey. IndexedDB stores CryptoKey objects
//           natively via the structured clone algorithm — the key is put in as
//           an object, not as bytes, and because it was derived with
//           `extractable: false` (lib/vault.ts) its material still cannot be
//           read back out. This is the whole reason "remember this device"
//           can be offered without writing a passphrase to disk.
//   'meta'  what the last sync saw, so the next one can detect that the
//           server moved underneath us.
//   'lock'  the PIN lock's salt and digest (lib/lock.ts). Device-local, and
//           NOT part of the vault — it is never uploaded, and `forgetVault`
//           below leaves it alone: signing out of a Universal ID has nothing
//           to do with the door on the front of this device's app.
//   'view'  the filters and order this app opens on. Device-local for the same
//           reason the lock is: which tags you want in front of you on the
//           phone in your pocket is not a fact about your address book, and
//           syncing it would mean a laptop deciding how the phone opens.
//   'todos' the To-do tab's whole list, as ONE array. Here rather than in an
//           object store of its own for the reason the lock is: a new store is
//           a DB_VERSION bump. A to-do list is small enough that rewriting it
//           whole on every tick costs nothing. Unlike 'view' and 'lock' it IS
//           part of the vault — it is data, not a preference.
//   'pages' the Notes tab's notes (lib/notes.ts), as ONE array, for the same
//           reason as 'todos' — and, like it, part of the vault.
//   'places' the Places tab's places (lib/places.ts, 2026-11-19), the same way.
//   'routines' the Routines tab's routines (lib/routines.ts, 2026-12-15), the same way.
//   'dinners' the Routines tab's Dinners, menu and nights (lib/dinners.ts, 2026-12-20), the same way.
//   'templates' / 'tplseed'  the note templates (lib/templates.ts) and whether
//           the example one has been given; templates are part of the vault.
//   'owner' whose book this is (`loadBookOwner`): kept after 'meta' goes, so a
//           book left here by one account is never taken for a guest's.
//   'off'   the accounts whose online backup was turned off on this device.
//   'seed'  whether this device has ever been given its two starting tags. A
//           marker and not a count, so deleting them is a decision that sticks.

export interface SyncMeta {
  /** The Universal ID this vault belongs to. */
  userId: string
  /** Server revision this device last successfully read or wrote. */
  rev: number
  /** PBKDF2 parameters the vault was written with. */
  salt: string
  iterations: number
  /** Epoch ms of the last successful push. */
  pushedAt: number
  /**
   * Epoch ms this device's book last MATCHED the online copy: after a push, an
   * adopt or a merge. Anything edited here since then is not online yet, and
   * signing in asks before replacing it (`unsyncedWork`).
   *
   * 0 while an unlock's merge question is unanswered: the two books are
   * unrelated until it is, so every local contact counts. Absent on meta
   * written before 2026-09-29, where `pushedAt` stands in.
   */
  syncedAt?: number
}

export async function loadVaultKey(): Promise<CryptoKey | null> {
  const key = await tx<CryptoKey | undefined>(SYNC, 'readonly', (s) => s.get('key') as IDBRequest<CryptoKey | undefined>)
  return key ?? null
}

export async function saveVaultKey(key: CryptoKey): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(key, 'key'))
}

export async function loadSyncMeta(): Promise<SyncMeta | null> {
  const meta = await tx<SyncMeta | undefined>(SYNC, 'readonly', (s) => s.get('meta') as IDBRequest<SyncMeta | undefined>)
  return meta ?? null
}

export async function saveSyncMeta(meta: SyncMeta): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(meta, 'meta'))
}

/**
 * The book as it last matched the online copy, as one signature per entry
 * (lib/syncMerge.ts): the base a three-way merge needs when another device
 * saved first. Kept per Universal ID, so another account's is never used.
 */
export async function loadSyncBase(userId: string): Promise<SyncBase | null> {
  const raw = await tx<unknown>(SYNC, 'readonly', (s) => s.get('base') as IDBRequest<unknown>)
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { userId?: unknown; base?: unknown }
  return r.userId === userId && r.base && typeof r.base === 'object' ? (r.base as SyncBase) : null
}

export async function saveSyncBase(userId: string, base: SyncBase): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put({ userId, base }, 'base'))
}

// ── the view the app opens on ────────────────────────────────────────────────

/**
 * Coerce a stored view, or null.
 *
 * Tolerant in the same way every other read in this file is: an unknown sort
 * key or a non-array tag list reads as "no saved view" rather than as a
 * filtered list nobody can explain. The failure mode has to be the whole book,
 * never a book with people missing from it.
 */
function toView(raw: unknown): View | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const sort = SORT_KEYS.includes(r.sort as SortKey) ? (r.sort as SortKey) : null
  if (!sort) return null
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  // `hiddenTagIds` is absent from every view saved before 2026-09-17, which
  // reads correctly as "nothing hidden".
  return { tagIds: ids(r.tagIds), hiddenTagIds: ids(r.hiddenTagIds), sort }
}

export async function loadTodos(): Promise<Todo[]> {
  return toTodos(await tx<unknown>(SYNC, 'readonly', (s) => s.get('todos') as IDBRequest<unknown>))
}

export async function saveTodos(todos: Todo[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(todos, 'todos'))
}

/** The Places tab's places. Absent on a device that never had them: an empty list. */
export async function loadPlaces(): Promise<Place[]> {
  return toPlaces(await tx<unknown>(SYNC, 'readonly', (s) => s.get('places') as IDBRequest<unknown>))
}

export async function savePlaces(places: Place[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(places, 'places'))
}

/** The Routines tab's routines. Absent on a device that never had them: an empty list. */
export async function loadRoutines(): Promise<Routine[]> {
  return toRoutines(await tx<unknown>(SYNC, 'readonly', (s) => s.get('routines') as IDBRequest<unknown>))
}

export async function saveRoutines(routines: Routine[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(routines, 'routines'))
}

/** The Routines tab's Dinners. Absent on a device that never had them: an empty list. */
export async function loadDinners(): Promise<Dinner[]> {
  return toDinners(await tx<unknown>(SYNC, 'readonly', (s) => s.get('dinners') as IDBRequest<unknown>))
}

export async function saveDinners(dinners: Dinner[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(dinners, 'dinners'))
}

/** The families people are in. Absent on a device that never had them: an empty list. */
export async function loadFamilies(): Promise<Family[]> {
  return toFamilies(await tx<unknown>(SYNC, 'readonly', (s) => s.get('families') as IDBRequest<unknown>))
}

export async function saveFamilies(families: Family[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(families, 'families'))
}

/** The Notes tab's notes. Absent on a device that never had them: an empty list. */
export async function loadPages(): Promise<Note[]> {
  return toNotes(await tx<unknown>(SYNC, 'readonly', (s) => s.get('pages') as IDBRequest<unknown>))
}

export async function savePages(pages: Note[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(pages, 'pages'))
}

/** Note templates (lib/templates.ts), as ONE array, like 'pages'. Part of the vault. */
export async function loadTemplates(): Promise<NoteTemplate[]> {
  return toTemplates(await tx<unknown>(SYNC, 'readonly', (s) => s.get('templates') as IDBRequest<unknown>))
}

export async function saveTemplates(templates: NoteTemplate[]): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(templates, 'templates'))
}

/** Has this device been given the example "Book" template? A marker, like 'seed'. */
export async function loadTemplatesSeeded(): Promise<boolean> {
  return (await tx<unknown>(SYNC, 'readonly', (s) => s.get('tplseed') as IDBRequest<unknown>)) === true
}

export async function markTemplatesSeeded(): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(true, 'tplseed'))
}

export async function loadDefaultView(): Promise<View | null> {
  const raw = await tx<unknown>(SYNC, 'readonly', (s) => s.get('view') as IDBRequest<unknown>)
  return toView(raw)
}

export async function saveDefaultView(view: View): Promise<void> {
  // A plain object, not the store's own state: whatever is handed in is copied
  // so a later edit of the live query cannot reach the record on disk.
  await tx(SYNC, 'readwrite', (s) => s.put({ tagIds: [...view.tagIds], hiddenTagIds: [...view.hiddenTagIds], sort: view.sort }, 'view'))
}

export async function clearDefaultView(): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.delete('view'))
}

// ── the starting tags ────────────────────────────────────────────────────────

/**
 * Has this device ever been offered its two starting tags?
 *
 * ⚠️ The marker is what makes "Important People" and "Important Notes" a
 * STARTING point rather than a pair of tags that grow back. Seeding on "the
 * book has no tags" alone would recreate both the moment somebody deleted them
 * — an app arguing with a decision its user has already made, every time they
 * open it.
 */
export async function loadSeeded(): Promise<boolean> {
  const raw = await tx<unknown>(SYNC, 'readonly', (s) => s.get('seed') as IDBRequest<unknown>)
  return raw === true
}

export async function markSeeded(): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(true, 'seed'))
}

// ── the PIN lock ─────────────────────────────────────────────────────────────

/**
 * The lock record, or null for "this device has no PIN".
 *
 * A record that fails to parse reads as null — see `toLockRecord` for why the
 * failure mode is deliberately "opens unlocked" and not "locked forever".
 */
export async function loadLock(): Promise<LockRecord | null> {
  const raw = await tx<unknown>(SYNC, 'readonly', (s) => s.get('lock') as IDBRequest<unknown>)
  return toLockRecord(raw)
}

export async function saveLock(rec: LockRecord): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put(rec, 'lock'))
}

export async function clearLock(): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.delete('lock'))
}

/**
 * Throw this device away: the book, the tags, the lock, and every trace of the
 * online copy. Used by exactly one thing — "I have forgotten my PIN".
 *
 * ⚠️ **Clearing the lock alone would not be a reset, it would be a bypass.**
 * The PIN is a door in front of a book that is sitting in IndexedDB in the
 * clear (see lib/lock.ts), so anything that opens the door without the PIN has
 * to take the book with it. That is the whole design: a stranger who reaches
 * for this can destroy the book but can never read it, and the owner gets a
 * working app back instead of a phone they have to reinstall.
 *
 * ⚠️ **The remembered vault key is the part that is easy to miss, and leaving
 * it would undo everything above.** It is a non-extractable CryptoKey sitting
 * in this same store; a reset that wiped the contacts and left it behind would
 * hand the next screen a device that pulls the whole book back down from the
 * vault on its own, with no passphrase asked for. So the key and the sync
 * bookkeeping go too, and getting the book back afterwards costs a Universal
 * ID sign-in AND the vault passphrase — neither of which this device now
 * holds.
 *
 * Each store is cleared in its own transaction. There is no atomicity to
 * protect here: every partial outcome is strictly safer than the state before
 * it, and a half-done wipe that has already taken the contacts is not a state
 * worth rolling back into.
 */
/*
 * `keepLock`: for a switch to the person's OTHER account, which clears this
 * one's book (syncStore `hydrate`). The PIN is this device's and not the
 * account's, and the other book downloads straight after: without the PIN kept,
 * a switch made in another suite app would open it to whoever holds the phone.
 */
export async function wipeDevice({ keepLock = false }: { keepLock?: boolean } = {}): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction([CONTACTS, TAGS], 'readwrite')
      t.oncomplete = () => resolve()
      t.onerror = () => reject(t.error)
      t.onabort = () => reject(t.error)
      t.objectStore(CONTACTS).clear()
      t.objectStore(TAGS).clear()
    })
  } finally {
    db.close()
  }
  await tx(SYNC, 'readwrite', (s) => s.delete('key'))
  await tx(SYNC, 'readwrite', (s) => s.delete('meta'))
  await tx(SYNC, 'readwrite', (s) => s.delete('base'))
  if (!keepLock) await tx(SYNC, 'readwrite', (s) => s.delete('lock'))
  // A new book is nobody's until an account takes it.
  await saveBookOwner(null)
  // The saved view and the seed marker go too. A wiped device is a new book,
  // and a new book is entitled to its starting tags and to opening on Name A–Z
  // rather than on a filter belonging to a book that no longer exists.
  await tx(SYNC, 'readwrite', (s) => s.delete('view'))
  await tx(SYNC, 'readwrite', (s) => s.delete('seed'))
  // The to-do list is part of the book, and goes with it.
  await tx(SYNC, 'readwrite', (s) => s.delete('todos'))
  await tx(SYNC, 'readwrite', (s) => s.delete('pages'))
  await tx(SYNC, 'readwrite', (s) => s.delete('places'))
  await tx(SYNC, 'readwrite', (s) => s.delete('routines'))
  await tx(SYNC, 'readwrite', (s) => s.delete('dinners'))
  await tx(SYNC, 'readwrite', (s) => s.delete('families'))
  await tx(SYNC, 'readwrite', (s) => s.delete('templates'))
  await tx(SYNC, 'readwrite', (s) => s.delete('tplseed'))
  // The photos on to-dos, places and notes live in a database of their own
  // (lib/photos.ts), and they are part of the book too.
  await wipePhotos()
}

/**
 * Forget everything about the online copy on THIS device — the remembered key
 * and the bookkeeping, never the contacts.
 *
 * Called on "forget this device" and on sign-out. Sign-out matters: a shared
 * machine must not leave a key behind that decrypts the next person's view of
 * an account they have just signed into.
 */
/**
 * Drop only the remembered key, keeping `meta`.
 *
 * For a device whose key has gone stale because the passphrase was changed
 * somewhere else. The vault is still there and still this account's, so the
 * bookkeeping stays — `hasOnlineCopy` reads it to decide which warning the PIN
 * reset shows, and losing it would make that warning the wrong one.
 */
/**
 * The accounts whose online backup was turned off on this device, so signing
 * in does not start it again by itself (syncStore `hydrate`). Beside the key
 * and meta, but NOT cleared by `forgetVault`: turning it off is exactly when
 * those go. One string on a device written to before 2027-01-02, a list since:
 * one account turning its backup on must not clear the other's choice.
 */
async function loadBackupOff(): Promise<string[]> {
  const raw = await tx<unknown>(SYNC, 'readonly', (s) => s.get('off') as IDBRequest<unknown>)
  return (Array.isArray(raw) ? raw : [raw]).filter((x): x is string => typeof x === 'string')
}

export async function isBackupOff(userId: string): Promise<boolean> {
  return (await loadBackupOff()).includes(userId)
}

export async function saveBackupOff(userId: string, off: boolean): Promise<void> {
  const others = (await loadBackupOff()).filter((x) => x !== userId)
  const next = off ? [...others, userId] : others
  if (next.length) await tx(SYNC, 'readwrite', (s) => s.put(next, 'off'))
  else await tx(SYNC, 'readwrite', (s) => s.delete('off'))
}

/**
 * Whose book is on this device: a Universal ID, or null for a guest's (which
 * signing in folds into the account, James, 2026-10-08).
 *
 * ⚠️ `meta` alone is not the answer. It goes when the online backup is turned
 * off and when somebody signs out with work that is not online, and the book
 * those leave behind is still that account's. Read as a guest's, it was merged
 * into whichever account signed in next (2027-01-02).
 */
export async function loadBookOwner(): Promise<string | null> {
  const meta = await loadSyncMeta()
  if (meta) return meta.userId
  const said = await tx<{ userId: string | null } | undefined>(SYNC, 'readonly', (s) => s.get('owner') as IDBRequest<{ userId: string | null } | undefined>)
  if (said) return said.userId
  // A device from before 'owner' was kept: a backup turned off names its account.
  return (await loadBackupOff()).at(-1) ?? null
}

/**
 * `held`: another account is signed in and the book is being kept for `userId`
 * (syncStore 'held'). A sign-out found at the next load must then leave it
 * alone: whoever signed out was not its owner.
 */
export async function saveBookOwner(userId: string | null, held = false): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.put({ userId, held }, 'owner'))
}

export async function isBookHeld(): Promise<boolean> {
  const said = await tx<{ held?: boolean } | undefined>(SYNC, 'readonly', (s) => s.get('owner') as IDBRequest<{ held?: boolean } | undefined>)
  return said?.held === true
}

export async function forgetVaultKey(): Promise<void> {
  await tx(SYNC, 'readwrite', (s) => s.delete('key'))
}

export async function forgetVault(): Promise<void> {
  // The book stays, so whose it is stays too.
  const meta = await loadSyncMeta()
  if (meta) await saveBookOwner(meta.userId)
  await tx(SYNC, 'readwrite', (s) => s.delete('key'))
  await tx(SYNC, 'readwrite', (s) => s.delete('meta'))
}
