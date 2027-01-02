import { currentT } from '../i18n'
import { deleteOnlinePhotos, photosOnline, resealPhotos } from '../lib/photoOnline'
import type { SupabaseClient } from '@supabase/supabase-js'
import { create } from 'zustand'
import { sessionOwesTwoStep } from '@unisim/sdk'
import {
  createVault,
  deleteVault,
  fetchVault,
  payloadTags,
  updateVault,
  VaultConflictError,
  VaultOfflineError,
  type VaultPayload,
  type VaultRow,
} from '../lib/cloud'
import {
  forgetVault,
  forgetVaultKey,
  isBackupOff,
  loadBookOwner,
  loadSyncBase,
  loadSyncMeta,
  loadVaultKey,
  replaceAll,
  saveSyncBase,
  savePages,
  saveTodos,
  savePlaces,
  saveRoutines,
  saveDinners,
  saveFamilies,
  saveBackupOff,
  saveBookOwner,
  saveSyncMeta,
  saveVaultKey,
  wipeDevice,
  type SyncMeta,
} from '../lib/store'
import type { Contact, Tag } from '../lib/types'
import {
  decryptJson,
  deriveKey,
  encryptJson,
  importAccountKey,
  KDF_ITERATIONS,
  newAccountKey,
  newSalt,
  VAULT_VERSION,
  vaultSizeError,
} from '../lib/vault'
import { allOnline, mergeBooks, unsyncedWork } from '../lib/merge'
import { forgetSynced, photosAllOnline } from '../lib/photos'
import { baseOf, mergeVault, resolve, sameBase, type Conflict, type MergeInput, type MergeResult } from '../lib/syncMerge'
import { useBookStore } from './bookStore'
import { useTodoStore } from './todoStore'
import { usePlaceStore } from './placeStore'
import { useRoutineStore } from './routineStore'
import { useDinnerStore } from './dinnerStore'
import { useFamilyStore } from './familyStore'
import { useNoteStore } from './noteStore'
import { mergeNotes, toNotes } from '../lib/notes'
import { BACKUP_SCHEMA } from '../lib/backup'
import { mergeTemplates, toTemplates } from '../lib/templates'
import { mergeTodos, toTodos } from '../lib/todos'
import { mergePlaces, toPlaces } from '../lib/places'
import { mergeRoutines, toRoutines } from '../lib/routines'
import { keepKinds, keepMeals } from '../lib/keepNew'
import { keepSchedule } from '../lib/schedule'
import { mergeDinners, toDinners } from '../lib/dinners'
import { mergeFamilies, toFamilies } from '../lib/families'
import { parseTabLayout } from '../lib/tabs'
import { parseTuning } from '../lib/tuning'
import { useSettingsStore } from './settingsStore'

/**
 * Where this device stands with the online copy.
 *
 *   'signed-out'  no Universal ID — the only state where the feature is not
 *                 available at all.
 *   'off'         signed in, no vault on the server, and this device is not
 *                 starting one: it was turned off here, or deleted on another
 *                 device. Signing in otherwise turns it on by itself, without
 *                 a passphrase (James, 2026-10-26: an account in BlackBook is
 *                 for syncing every device).
 *   'locked'      a vault with a passphrase, and no key for it on this device.
 *                 What a second device sees — only ever with a passphrase:
 *                 one without opens on signing in.
 *   'held'        the book on this device is ANOTHER account's, with work its
 *                 own online copy does not have (2027-01-02, the Personal and
 *                 Work account switcher). Nothing is saved, fetched or merged
 *                 until the person switches back, or says to add it here.
 *   'on'          unlocked and syncing.
 */
export type SyncState = 'signed-out' | 'off' | 'locked' | 'held' | 'on'

export type SyncStatus = 'idle' | 'working' | 'saved' | 'error' | 'conflict'

interface SyncStore {
  state: SyncState
  /** The account this state is for. What is held in memory is never used for another. */
  userId: string | null
  status: SyncStatus
  message: string | null
  /** Server revision this device believes is current. */
  rev: number
  salt: string | null
  iterations: number
  lastPushedAt: number | null
  /** Held in memory only while unlocked; never serialised. */
  key: CryptoKey | null
  /** True once `remember` was chosen, so the UI can offer to undo it. */
  remembered: boolean
  /** The online copy has a passphrase (on or locked). Without one its key is `accountKey`. */
  hasPassphrase: boolean
  /**
   * A vault without a passphrase keeps its key in the row (lib/vault.ts); it
   * goes back with every write, which would otherwise clear it.
   */
  accountKey: string | null
  /**
   * A vault decrypted during `unlock` but not yet adopted — the user is being
   * asked whether to merge this device's contacts into it or to take the
   * online copy as it is.
   */
  pending: VaultPayload | null
  /**
   * The book has changed since the last successful push — true from the edit
   * until the autosave lands. Drives "Syncing…" beside the page title, so
   * adding people shows them going up rather than an unexplained wait.
   */
  dirty: boolean
  markDirty: () => void
  /**
   * Saves in a row that failed for want of a network (0 = the last one got
   * through). App retries while it is above 0 — see `useCloudSync` — and a
   * count rather than a flag so every failure schedules the next try.
   */
  offline: number
  /**
   * Another device saved first and both changed the same entries (James,
   * 2026-11-11): the merge, the entries to ask about, and the online
   * revision it was made against. Everything else is merged already; saving
   * waits until `resolveClash` is answered. Null otherwise.
   */
  clash: { rev: number; online: VaultPayload; result: MergeResult } | null
  /** Answer a clash: per conflict, keep this device's version or not. */
  resolveClash: (supabase: SupabaseClient, keepLocal: (c: Conflict) => boolean) => Promise<void>

  /**
   * Resolves 'two-step' when it stopped because the session owes its code, and
   * 'left' when it took another account's book off this device and the page is
   * reloading.
   */
  hydrate: (supabase: SupabaseClient, userId: string | null) => Promise<'two-step' | 'left' | void>
  /**
   * The signed-in account, the moment it changes: everything held for the one
   * before goes at once, without waiting for `hydrate` (which waits for a
   * two-step code).
   */
  follow: (userId: string | null) => void
  /** Is the book here, and the session, still this state's account's? Stops syncing if not. */
  check: (supabase: SupabaseClient) => Promise<boolean>
  /** 'held', answered "Add to this account": the book is merged in as a guest's would be. */
  takeOver: (supabase: SupabaseClient, userId: string) => Promise<void>
  /** `passphrase` null: no passphrase — the key is kept with the account. */
  enable: (supabase: SupabaseClient, userId: string, passphrase: string | null, remember: boolean) => Promise<void>
  unlock: (supabase: SupabaseClient, userId: string, passphrase: string, remember: boolean) => Promise<void>
  adoptPending: (supabase: SupabaseClient) => Promise<void>
  mergePending: (supabase: SupabaseClient) => Promise<void>
  /** `attempt`: internal, how many merges this save has already made (it stops at 3). */
  push: (supabase: SupabaseClient, force?: boolean, attempt?: number) => Promise<void>
  pull: (supabase: SupabaseClient) => Promise<void>
  /**
   * Re-encrypt the online copy under a new passphrase — or, with `next` null,
   * under a random key kept with the account (no passphrase). Resolves true
   * once it has landed. Needs the CURRENT passphrase even on a remembered
   * device — whoever is holding an unlocked phone must not be able to lock its
   * owner out of their own backup. A copy without one has nothing to prove.
   * `remember` applies only when adding the first passphrase; a change keeps
   * whatever this device chose before.
   */
  changePassphrase: (supabase: SupabaseClient, current: string | null, next: string | null, remember?: boolean) => Promise<boolean>
  disable: (supabase: SupabaseClient) => Promise<void>
  forgetDevice: () => Promise<void>
  reset: () => void
}

function bookPayload(): VaultPayload {
  const { contacts, tags } = useBookStore.getState()
  const todo = useTodoStore.getState()
  const note = useNoteStore.getState()
  const place = usePlaceStore.getState()
  const routine = useRoutineStore.getState()
  const dinner = useDinnerStore.getState()
  const family = useFamilyStore.getState()
  // `categories` is the deprecated mirror of `tags` — see VaultPayload for why
  // a stale PWA build reading this blob makes the duplication necessary.
  // `todos` only once the list has been read off the disk: an empty array
  // before then would overwrite the online list with nothing.
  return {
    version: VAULT_VERSION,
    schema: BACKUP_SCHEMA,
    contacts,
    tags,
    categories: tags,
    ...(todo.loaded && { todos: todo.todos }),
    ...(note.loaded && { pages: note.notes, templates: note.templates }),
    ...(place.loaded && { places: place.places }),
    ...(routine.loaded && { routines: routine.routines }),
    ...(dinner.loaded && { dinners: dinner.dinners }),
    ...(family.loaded && { families: family.families }),
    ...tuning(),
    savedAt: Date.now(),
  }
}

/** A payload's entries as the merge reads them, each read the way adopting it would. */
function inputOf(p: VaultPayload): MergeInput {
  return {
    contacts: Array.isArray(p.contacts) ? p.contacts : [],
    tags: payloadTags(p),
    ...(Array.isArray(p.todos) && { todos: keepKinds(toTodos(p.todos), useTodoStore.getState().todos) }),
    ...(Array.isArray(p.pages) && { pages: toNotes(p.pages) }),
    ...(Array.isArray(p.templates) && { templates: toTemplates(p.templates) }),
    ...(Array.isArray(p.places) && { places: toPlaces(p.places) }),
    ...(Array.isArray(p.routines) && { routines: keepSchedule(toRoutines(p.routines), useRoutineStore.getState().routines) }),
    ...(Array.isArray(p.dinners) && { dinners: keepMeals(toDinners(p.dinners), useDinnerStore.getState().dinners) }),
    ...(Array.isArray(p.families) && { families: toFamilies(p.families) }),
  }
}

/**
 * Remember the book as it now matches the online copy: the base the next
 * three-way merge needs (lib/syncMerge.ts). After every push, adopt and pull.
 */
async function rememberBase(payload: VaultPayload = bookPayload()) {
  const meta = await loadSyncMeta()
  // Not when another tab has put another account's book on the disk meanwhile.
  if (meta && meta.userId === useSyncStore.getState().userId) await saveSyncBase(meta.userId, baseOf(inputOf(payload)))
}

// ── one account's book never becomes another's (2027-01-02) ──────────────────
//
// A switch between a Personal and a Work account reloads the page with the
// other account signed in and never signs anybody out, so App's sign-out
// clean-up does not run and the first account's book is still on the disk.
// `hydrate` took it for a guest's and merged it into the second account's
// online copy. Everything below exists so that cannot happen by any route.

const loadAll = () =>
  Promise.all([useBookStore, useTodoStore, useNoteStore, usePlaceStore, useRoutineStore, useDinnerStore, useFamilyStore].map((s) => s.getState().init()))

const entryCount = () =>
  useBookStore.getState().contacts.length + useTodoStore.getState().todos.length + useNoteStore.getState().notes.length + usePlaceStore.getState().places.length + useRoutineStore.getState().routines.length + useDinnerStore.getState().dinners.length + useFamilyStore.getState().families.length

/** Nothing held for an account any more. */
const CLOSED = {
  state: 'signed-out',
  status: 'idle',
  message: null,
  rev: 0,
  salt: null,
  key: null,
  remembered: false,
  hasPassphrase: false,
  accountKey: null,
  pending: null,
  clash: null,
  dirty: false,
  offline: 0,
  lastPushedAt: null,
} as const satisfies Partial<SyncStore>

/**
 * Is every bit of this book in its own account's online copy? Stricter than
 * `allOnline` on its own, which sign-out uses with the "edited since the last
 * save" flag: after a reload that flag is gone, so tags, deletions and
 * settings are compared with what last went up. And photos count, because
 * nobody choosing another account has asked for them to be deleted.
 */
async function wholeBookOnline(): Promise<boolean> {
  const meta = await loadSyncMeta()
  const { contacts } = useBookStore.getState()
  const book = { contacts, todos: useTodoStore.getState().todos, pages: useNoteStore.getState().notes, places: usePlaceStore.getState().places, routines: useRoutineStore.getState().routines, dinners: useDinnerStore.getState().dinners, families: useFamilyStore.getState().families }
  if (!meta || !allOnline(meta, book)) return false
  if (useSettingsStore.getState().tunedAt > (meta.syncedAt ?? meta.pushedAt)) return false
  const base = await loadSyncBase(meta.userId)
  if (!base || !sameBase(base, baseOf(inputOf(bookPayload())))) return false
  return photosAllOnline()
}

/** Whose settings are on this device. Beside them in localStorage, and cleared with them. */
const SETTINGS_FOR = 'blackbook.settingsFor'

/** The settings an account syncs start afresh for another one (lib: settingsStore `forAnotherAccount`). */
function settingsAre(userId: string, was?: string) {
  try {
    const before = was ?? localStorage.getItem(SETTINGS_FOR)
    if (before && before !== userId) {
      useSettingsStore.getState().forAnotherAccount()
      // And what names or points at the other book's entries.
      for (const k of ['bb.tags.recent', 'bb.todo.folded', 'bb.todo.opened', 'blackbook:todo-daily-open', 'blackbook:todo-groups-shut', 'blackbook:todo-order']) localStorage.removeItem(k)
    }
    localStorage.setItem(SETTINGS_FOR, userId)
  } catch {
    // No storage: no settings are kept here either.
  }
}

/** Told to this browser's other BlackBook tabs when the book they show has left the device. */
export const BOOK_LEFT = 'blackbook:book-left'

/**
 * Before anything can be read, saved or merged for `userId`: whose book is on
 * this device? Asked of the disk alone, so being offline or owing a two-step
 * code cannot skip it.
 *
 *   'mine'  this account's, or a guest's.
 *   'left'  another account's, all of it online: taken off, and the page is
 *           reloading, so this account loads its own.
 *   'held'  another account's, and not all of it is online: left exactly as it is.
 */
async function whoseBook(userId: string): Promise<'mine' | 'left' | 'held'> {
  const owner = await loadBookOwner()
  if (owner === userId) {
    await saveBookOwner(userId)
    settingsAre(userId)
    return 'mine'
  }
  await loadAll()
  if (owner === null) {
    // An empty device is this account's from now on, whatever its online copy
    // needs first; a guest's entries wait until the account takes them in.
    if (entryCount() === 0) await saveBookOwner(userId)
    settingsAre(userId)
    return 'mine'
  }
  if (!(await wholeBookOnline())) {
    await saveBookOwner(owner, true)
    return 'held'
  }
  // Not `resetDevice`: the PIN stays (see `wipeDevice`).
  await wipeDevice({ keepLock: true })
  settingsAre(userId, owner)
  try {
    const tabs = new BroadcastChannel(BOOK_LEFT)
    tabs.postMessage(userId)
    tabs.close()
  } catch {
    // An old browser: the other tabs find out when they are next looked at.
  }
  // Part of the wipe, as in `resetDevice`: every store still holds the book.
  globalThis.location?.reload?.()
  return 'left'
}

/** `whoseBook`, for the ways in that are not `hydrate`. True when it is not this account's to use. */
async function notMine(userId: string): Promise<boolean> {
  const owner = await loadBookOwner()
  if (owner === null || owner === userId) return false
  useSyncStore.setState({ ...CLOSED, state: 'held', userId })
  void photosOnline(null, null, null)
  return true
}

/**
 * A merged book becomes this device's, quietly: unlike `adopt`, nothing that
 * is open is closed (this happens under somebody's fingers, on an autosave).
 */
async function applyMerged(merged: MergeInput, online: VaultPayload) {
  useBookStore.setState({ contacts: merged.contacts, tags: merged.tags })
  await replaceAll(merged.contacts, merged.tags)
  if (merged.todos) {
    useTodoStore.setState({ todos: merged.todos })
    await saveTodos(merged.todos)
  }
  if (merged.pages) {
    useNoteStore.setState({ notes: merged.pages })
    await savePages(merged.pages)
  }
  if (merged.templates) await useNoteStore.getState().replaceTemplates(merged.templates)
  if (merged.places) {
    usePlaceStore.setState({ places: merged.places })
    await savePlaces(merged.places)
  }
  if (merged.routines) {
    useRoutineStore.setState({ routines: merged.routines })
    await saveRoutines(merged.routines)
  }
  if (merged.dinners) {
    useDinnerStore.setState({ dinners: merged.dinners })
    await saveDinners(merged.dinners)
  }
  if (merged.families) {
    useFamilyStore.setState({ families: merged.families })
    await saveFamilies(merged.families)
  }
  adoptTuning(online)
}

/**
 * This device's Tune this app for the online copy — only once something has
 * been changed here. A device still on the defaults says nothing, so it
 * cannot undo settings chosen on the phone just by being opened. The tabs
 * stay a block of their own, which phones on older builds read.
 */
function tuning(): Pick<VaultPayload, 'tabs' | 'tune'> {
  const s = useSettingsStore.getState()
  if (!s.tunedAt) return {}
  return {
    tabs: { order: s.tabOrder, lists: s.emailLists, todos: s.todos, notes: s.notes, contacts: s.contacts, places: s.places, routines: s.routines, at: s.tunedAt },
    tune: {
      shownFields: s.shownFields,
      notifyDetails: s.notifyDetails,
      fillLocation: s.fillLocation,
      noteActions: s.noteActions,
      contactActions: s.contactActions,
      todoActions: s.todoActions,
      placeActions: s.placeActions,
      matrixNames: s.matrixNames,
      prepareTomorrow: s.prepareTomorrow,
      todayPinned: s.todayPinned,
      ongoingPinned: s.ongoingPinned,
      orderChips: s.orderChips,
      navButtons: s.navButtons,
      ...(s.look && { look: s.look }),
      at: s.tunedAt,
    },
  }
}

/**
 * Take the online copy's settings when they were changed more recently than
 * this device's (2026-10-30). Older or absent: ours stand, and the next push
 * carries them up. An older phone build sends the tabs alone; the rest of
 * this device's settings are then left as they are.
 */
function adoptTuning(payload: VaultPayload) {
  const tabs = parseTabLayout(payload.tabs)
  const tune = parseTuning(payload.tune)
  const at = Math.max(tabs?.at ?? 0, tune?.at ?? 0)
  if (!at || at <= useSettingsStore.getState().tunedAt) return
  useSettingsStore.getState().set({
    ...(tabs && { tabOrder: tabs.order, emailLists: tabs.lists, todos: tabs.todos, notes: tabs.notes, contacts: tabs.contacts, places: tabs.places, routines: tabs.routines }),
    ...(tune && {
      shownFields: tune.shownFields,
      notifyDetails: tune.notifyDetails,
      fillLocation: tune.fillLocation,
      noteActions: tune.noteActions,
      contactActions: tune.contactActions,
      ...(tune.todoActions && { todoActions: tune.todoActions }),
      ...(tune.placeActions && { placeActions: tune.placeActions }),
      ...(tune.matrixNames && { matrixNames: tune.matrixNames }),
      ...(tune.prepareTomorrow !== undefined && { prepareTomorrow: tune.prepareTomorrow }),
      ...(tune.todayPinned !== undefined && { todayPinned: tune.todayPinned }),
      ...(tune.ongoingPinned !== undefined && { ongoingPinned: tune.ongoingPinned }),
      ...(tune.orderChips && { orderChips: tune.orderChips }),
      ...(tune.navButtons && { navButtons: tune.navButtons }),
      ...(tune.look && { look: tune.look }),
    }),
    tunedAt: at,
  })
}

/**
 * Adopt a decrypted payload as the local book.
 *
 * A replace: the vault is a snapshot of a whole book. Merging is a separate,
 * explicit answer (`mergePending`) — a device that already has contacts is
 * always asked before this runs, so a replace is a choice rather than a
 * surprise.
 */
async function adopt(payload: VaultPayload) {
  const contacts: Contact[] = Array.isArray(payload.contacts) ? payload.contacts : []
  const tags: Tag[] = payloadTags(payload)
  await useBookStore.getState().importBook(contacts, tags, 'replace', null)
  // Absent = the blob says nothing about to-dos (see VaultPayload): keep ours.
  if (Array.isArray(payload.todos)) await useTodoStore.getState().replace(keepKinds(toTodos(payload.todos), useTodoStore.getState().todos))
  if (Array.isArray(payload.pages)) await useNoteStore.getState().replace(toNotes(payload.pages))
  if (Array.isArray(payload.templates)) await useNoteStore.getState().replaceTemplates(toTemplates(payload.templates))
  if (Array.isArray(payload.places)) await usePlaceStore.getState().replace(toPlaces(payload.places))
  if (Array.isArray(payload.routines)) await useRoutineStore.getState().replace(keepSchedule(toRoutines(payload.routines), useRoutineStore.getState().routines))
  if (Array.isArray(payload.dinners)) await useDinnerStore.getState().replace(keepMeals(toDinners(payload.dinners), useDinnerStore.getState().dinners))
  if (Array.isArray(payload.families)) await useFamilyStore.getState().replace(toFamilies(payload.families))
  adoptTuning(payload)
}

/**
 * Fold a decrypted payload and this device's book together, the online copy
 * as the base (see lib/merge.ts). Nothing is pushed here — the caller does
 * that once sync is on.
 *
 * Signing in merges WITHOUT ASKING (owner's call, 2026-10-08: "when logging
 * in and entering the passphrase, I expect to just see any entries I created
 * as a guest and the ones saved online without a dialog"). It used to be a
 * Merge / "Use the online copy only" question; merge is the answer that loses
 * nothing, and the other one is a menu away (Advanced ▸ Online backup ▸
 * Fetch online copy).
 */
async function mergeIn(payload: VaultPayload) {
  const { contacts, tags } = useBookStore.getState()
  const merged = mergeBooks({ contacts: payload.contacts ?? [], tags: payloadTags(payload) }, { contacts, tags })
  await useBookStore.getState().importBook(merged.contacts, merged.tags, 'replace', null)
  await useTodoStore.getState().init()
  await useTodoStore
    .getState()
    .replace(mergeTodos(keepKinds(toTodos(payload.todos), useTodoStore.getState().todos), useTodoStore.getState().todos, merged.remap))
  await useNoteStore.getState().init()
  await useNoteStore.getState().replace(mergeNotes(toNotes(payload.pages), useNoteStore.getState().notes, merged.remap))
  await useNoteStore.getState().replaceTemplates(mergeTemplates(toTemplates(payload.templates), useNoteStore.getState().templates))
  await usePlaceStore.getState().init()
  await usePlaceStore.getState().replace(mergePlaces(toPlaces(payload.places), usePlaceStore.getState().places, merged.remap))
  await useRoutineStore.getState().init()
  await useRoutineStore.getState().replace(mergeRoutines(keepSchedule(toRoutines(payload.routines), useRoutineStore.getState().routines), useRoutineStore.getState().routines))
  await useDinnerStore.getState().init()
  await useDinnerStore.getState().replace(mergeDinners(keepMeals(toDinners(payload.dinners), useDinnerStore.getState().dinners), useDinnerStore.getState().dinners))
  await useFamilyStore.getState().init()
  await useFamilyStore.getState().replace(mergeFamilies(toFamilies(payload.families), useFamilyStore.getState().families))
  adoptTuning(payload)
}

/**
 * If the server's salt is not the one this device's key was derived with, the
 * passphrase was changed on another device: lock this one and say so.
 * Returns true when it locked.
 *
 * Nothing local is lost. Unlocking with the new passphrase offers to merge
 * this device's contacts in, the same as any second device.
 */
async function lockIfPassphraseChanged(supabase: SupabaseClient, row: VaultRow): Promise<boolean> {
  // The session moved to another account between the check and the answer:
  // this row says nothing about our key.
  if (row.user_id !== useSyncStore.getState().userId) {
    useSyncStore.setState({ ...CLOSED, userId: null })
    return true
  }
  if (row.kdf_salt === useSyncStore.getState().salt) return false
  await forgetVaultKey()
  // Taken off (or the key renewed) on another device: nothing to ask for,
  // signing in opens it, so open it again the way a launch would.
  if (row.account_key) {
    const meta = await loadSyncMeta()
    if (meta) {
      await useSyncStore.getState().hydrate(supabase, meta.userId)
      return true
    }
  }
  useSyncStore.setState({
    state: 'locked',
    hasPassphrase: true,
    accountKey: null,
    status: 'idle',
    rev: row.rev,
    salt: row.kdf_salt,
    iterations: row.kdf_iterations,
    key: null,
    remembered: false,
    message: passphraseChanged(),
  })
  return true
}

/** Shown while a save is waiting for the network; App keeps retrying. */
export const offlineMessage = () => currentT()('sync.offline')

/** Shown on a device whose key stopped working because of `changePassphrase` elsewhere. */
export const passphraseChanged = () => currentT()('sync.passphrase_changed')

/**
 * Take a decrypted vault on as this device's: what entering the passphrase
 * does, and what signing in does on its own for a vault without one. An empty
 * device just takes the online copy; one that already has entries (a guest's)
 * has them merged in, unasked — see `mergeIn` — and pushed straight up.
 */
async function openVault(
  supabase: SupabaseClient,
  userId: string,
  row: VaultRow,
  key: CryptoKey,
  payload: VaultPayload,
  remember: boolean,
) {
  if (row.user_id !== userId || (await notMine(userId))) return
  // To-dos count as local data too: a device holding only to-dos must be
  // asked, not have them replaced by the online list.
  await loadAll()
  const local = entryCount()
  const now = Date.now()
  const meta: SyncMeta = {
    userId,
    rev: row.rev,
    salt: row.kdf_salt,
    iterations: row.kdf_iterations,
    pushedAt: now,
    // 0 until the merge has gone up (`push` sets it) — see SyncMeta.syncedAt.
    syncedAt: local > 0 ? 0 : now,
  }
  await saveSyncMeta(meta)
  // A key kept with the account is fetched every time; only a passphrase's is worth remembering.
  const keep = remember && !row.account_key
  if (keep) await saveVaultKey(key)
  useSyncStore.setState({
    state: 'on',
    userId,
    rev: row.rev,
    salt: row.kdf_salt,
    iterations: row.kdf_iterations,
    key,
    remembered: keep,
    hasPassphrase: !row.account_key,
    accountKey: row.account_key,
    pending: null,
    status: 'idle',
    message: null,
  })
  if (local === 0) {
    await adopt(payload)
    await rememberBase()
  } else {
    await mergeIn(payload)
    // Straight up: the online copy lacks the guest's contacts until it goes.
    await useSyncStore.getState().push(supabase)
  }
}

export const useSyncStore = create<SyncStore>((set, get) => ({
  state: 'signed-out',
  userId: null,
  status: 'idle',
  message: null,
  rev: 0,
  salt: null,
  iterations: KDF_ITERATIONS,
  lastPushedAt: null,
  key: null,
  remembered: false,
  hasPassphrase: false,
  accountKey: null,
  pending: null,
  dirty: false,
  markDirty: () => set({ dirty: true }),
  offline: 0,

  reset: () => set({ ...CLOSED, userId: null }),

  follow: (userId) => {
    const was = get().userId
    if (!was || was === userId) return
    set({ ...CLOSED, userId: null })
    void photosOnline(null, null, null)
  },

  check: async (supabase) => {
    const { userId, state } = get()
    if (!userId || state === 'held') return false
    const [owner, { data }] = await Promise.all([loadBookOwner(), supabase.auth.getSession()])
    // No session is not another one: the server refuses the save and says so.
    const signedIn = data.session?.user.id ?? userId
    if (owner === userId && signedIn === userId) return true
    get().follow(null)
    // Another tab has changed the book on the disk: what this one shows is not it.
    if (owner !== userId) globalThis.location?.reload?.()
    return false
  },

  takeOver: async (supabase, userId) => {
    if (get().state !== 'held') return
    const owner = await loadBookOwner()
    set({ status: 'working', message: null })
    try {
      // Their online copies are the other account's: here they are new.
      await forgetSynced()
      await forgetVault()
      // A guest's book from here: merged in and pushed by the usual way in,
      // after the passphrase if this account's copy has one.
      await saveBookOwner(null)
      if (owner) settingsAre(userId, owner)
    } catch (e) {
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.save_failed') })
      return
    }
    await get().hydrate(supabase, userId)
  },

  hydrate: async (supabase, userId) => {
    if (!userId) {
      // Signing out drops the in-memory key immediately. The REMEMBERED key
      // is cleared separately, by App's sign-out effect, because forgetting it
      // is a disk write and this path also runs on a transient session blip.
      set({ state: 'signed-out', userId: null, key: null, accountKey: null, pending: null, status: 'idle', message: null })
      void photosOnline(null, null, null)
      return
    }
    get().follow(userId)
    set({ userId, status: 'working', message: null })
    try {
      // ⚠️ First, before anything that can read, save or merge.
      const whose = await whoseBook(userId)
      if (whose === 'left') return 'left'
      if (whose === 'held') {
        set({ ...CLOSED, state: 'held' })
        void photosOnline(null, null, null)
        return
      }
      const row = await fetchVault(supabase)
      // The session changed while that was asked: the next account's own
      // `hydrate` is on its way.
      if (row && row.user_id !== userId) {
        get().follow(null)
        return
      }
      if (!row) {
        // ⚠️ An empty answer is ALSO what 0342 gives a session that still owes
        // its two-step code. Taken for "no online copy", it started one and
        // the insert was refused in red in the panel (James, 2026-11-24). Ask
        // the server which it is, and if the code is owed, change nothing:
        // App reads again once it is in.
        if (await sessionOwesTwoStep(supabase)) {
          set({ status: 'idle', message: null })
          return 'two-step'
        }
        set({ state: 'off', status: 'idle', rev: 0, salt: null, key: null, remembered: false, hasPassphrase: false, accountKey: null })
        // Signing in IS syncing (James, 2026-10-26): start the online copy,
        // without a passphrase, unless it was turned off here — or this
        // device was syncing it, so it was deleted on another one on purpose.
        const meta = await loadSyncMeta()
        if ((meta && meta.userId === userId) || (await isBackupOff(userId))) return
        // The book has to be off the disk first, or an empty one goes up.
        await loadAll()
        await get().enable(supabase, userId, null, false)
        return
      }
      const accountKey = row.account_key ? await importAccountKey(row.account_key) : null
      const [storedKey, meta] = await Promise.all([accountKey ?? loadVaultKey(), loadSyncMeta()])
      // No passphrase and new to this device (or this account): open it as
      // entering a passphrase would — there is nothing to ask.
      if (accountKey && (!meta || meta.userId !== userId)) {
        const payload = await decryptJson<VaultPayload>(row.ciphertext, accountKey)
        if (!payload) {
          set({ status: 'error', message: currentT()('sync.bad_key') })
          return
        }
        await openVault(supabase, userId, row, accountKey, payload, false)
        return
      }
      // A remembered key belongs to ONE account. Signing in as somebody else
      // on the same browser must not try it against their vault — it would
      // fail the GCM tag anyway, but "wrong passphrase" is a misleading thing
      // to tell someone who never typed one.
      //
      // Narrowed with an early return on `meta` itself rather than on a
      // combined `usable` flag, so the rest of the branch keeps `meta` as
      // non-null without a cast.
      if (!storedKey || !meta || meta.userId !== userId) {
        set({
          state: 'locked',
          status: 'idle',
          rev: row.rev,
          salt: row.kdf_salt,
          iterations: row.kdf_iterations,
          key: null,
          remembered: false,
          hasPassphrase: true,
          accountKey: null,
        })
        return
      }
      const payload = await decryptJson<VaultPayload>(row.ciphertext, storedKey)
      if (!payload && accountKey) {
        set({ status: 'error', message: currentT()('sync.bad_key') })
        return
      }
      if (!payload) {
        // A new salt on the server is how a passphrase change elsewhere shows
        // up. Say so, and drop the dead key so the next opening does not try
        // it again.
        const changed = meta.salt !== row.kdf_salt
        if (changed) await forgetVaultKey()
        set({
          state: 'locked',
          status: 'idle',
          rev: row.rev,
          salt: row.kdf_salt,
          iterations: row.kdf_iterations,
          key: null,
          remembered: false,
          hasPassphrase: true,
          accountKey: null,
          message: changed ? passphraseChanged() : null,
        })
        return
      }
      // Up to date with the server, with edits made here since → the next
      // push carries them up, because the online copy is what they were made
      // on top of. Nothing to ask.
      //
      // Behind it → the server has newer work from another device. Adopting
      // is right ONLY when this device has nothing the online copy lacks. ⚠️
      // "Its own edits were pushed as they happened" is not true of edits
      // made while signed out: a sign-out this app never saw (another suite
      // app on the same site, an expired session) leaves the remembered key
      // here, and adopting then silently deleted whoever was added in the
      // meantime (owner's report, 2026-09-29). So those devices are asked the
      // same merge question as an unlock.
      //
      // `since === 0` is an unlock whose question was never answered: the
      // books are unrelated, so it is asked again, or adopted if this device
      // has nothing of its own — never pushed over the online copy.
      await loadAll()
      const since = meta.syncedAt ?? meta.pushedAt
      const behind = meta.rev !== row.rev || since === 0
      const book = { contacts: useBookStore.getState().contacts, todos: useTodoStore.getState().todos, pages: useNoteStore.getState().notes, places: usePlaceStore.getState().places, routines: useRoutineStore.getState().routines, dinners: useDinnerStore.getState().dinners, families: useFamilyStore.getState().families }
      const ask = behind && unsyncedWork(book, payload, since) > 0
      if (behind && !ask) await adopt(payload)
      // Work this device has that the online copy lacks is merged in, not
      // asked about — see `mergeIn` — and pushed straight after the set below.
      if (ask) await mergeIn(payload)
      set({
        state: 'on',
        status: 'idle',
        rev: row.rev,
        salt: row.kdf_salt,
        iterations: row.kdf_iterations,
        key: storedKey,
        remembered: !accountKey,
        hasPassphrase: !accountKey,
        accountKey: row.account_key,
        lastPushedAt: meta.pushedAt,
        pending: null,
      })
      // A merge is in sync once it has gone up: `push` writes the meta. Until
      // then (offline) a reload merges again, which changes nothing.
      if (ask) await get().push(supabase)
      else {
        await saveSyncMeta({ ...meta, rev: row.rev, salt: row.kdf_salt, iterations: row.kdf_iterations, syncedAt: behind ? Date.now() : since })
        // Adopted: the book now IS the online copy, the base for the next merge.
        if (behind) await rememberBase()
      }
    } catch (e) {
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.unreachable') })
    }
  },

  enable: async (supabase, userId, passphrase, remember) => {
    if (await notMine(userId)) return
    set({ userId, status: 'working', message: null })
    try {
      // Theirs from the first try, so one that fails (no network, too big)
      // does not leave the book looking like a guest's.
      await saveBookOwner(userId)
      if (!(await get().check(supabase))) return
      const salt = newSalt()
      const account = passphrase === null ? await newAccountKey() : null
      const iterations = account ? 0 : KDF_ITERATIONS
      const key = account ? account.key : await deriveKey(passphrase!, salt, KDF_ITERATIONS)
      const ciphertext = await encryptJson(bookPayload(), key)
      // Refuse an oversized book BEFORE the insert. Nothing has been persisted
      // at this point — no meta, no stored key — so the app simply stays off.
      const tooBig = vaultSizeError(ciphertext)
      if (tooBig) {
        set({ status: 'error', message: tooBig })
        return
      }
      const rev = await createVault(supabase, ciphertext, salt, iterations, account?.raw ?? null)
      const now = Date.now()
      const meta: SyncMeta = { userId, rev, salt, iterations, pushedAt: now, syncedAt: now }
      await saveSyncMeta(meta)
      await rememberBase()
      const keep = remember && !account
      if (keep) await saveVaultKey(key)
      await saveBackupOff(userId, false)
      set({
        state: 'on',
        status: 'saved',
        rev,
        salt,
        iterations,
        key,
        remembered: keep,
        hasPassphrase: !account,
        accountKey: account?.raw ?? null,
        lastPushedAt: meta.pushedAt,
        message: null,
      })
    } catch (e) {
      // Two devices starting it at once on signing in: the other one won, so
      // open what it made.
      if (e instanceof VaultConflictError && passphrase === null) {
        await get().hydrate(supabase, userId)
        return
      }
      set({
        status: 'error',
        message:
          e instanceof VaultConflictError
            ? currentT()('sync.exists')
            : e instanceof Error
              ? e.message
              : currentT()('sync.save_failed'),
      })
    }
  },

  unlock: async (supabase, userId, passphrase, remember) => {
    if (await notMine(userId)) return
    set({ userId, status: 'working', message: null })
    try {
      const row = await fetchVault(supabase)
      if (!row) {
        set({ state: 'off', status: 'idle' })
        return
      }
      // Derive with the salt and iteration count THE VAULT WAS WRITTEN WITH,
      // never with today's constants — see the note on KDF_ITERATIONS. One
      // without a passphrase (taken off elsewhere meanwhile) needs none.
      const key = row.account_key
        ? await importAccountKey(row.account_key)
        : await deriveKey(passphrase, row.kdf_salt, row.kdf_iterations)
      const payload = await decryptJson<VaultPayload>(row.ciphertext, key)
      if (!payload) {
        set({ status: 'error', message: currentT()('sync.wrong_passphrase') })
        return
      }
      await openVault(supabase, userId, row, key, payload, remember)
    } catch (e) {
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.unreachable') })
    }
  },

  adoptPending: async (supabase) => {
    const { pending } = get()
    if (!pending || !(await get().check(supabase))) return
    await adopt(pending)
    const meta = await loadSyncMeta()
    if (meta) await saveSyncMeta({ ...meta, rev: get().rev, syncedAt: Date.now() })
    set({ pending: null, status: 'saved' })
    await rememberBase()
  },

  mergePending: async (supabase) => {
    const { pending } = get()
    if (!pending || !(await get().check(supabase))) return
    await mergeIn(pending)
    set({ pending: null })
    // Straight up, rather than on the autosave timer: the online copy is
    // missing this device's contacts until it goes, and a second device
    // signing in during that window would not see them.
    await get().push(supabase)
  },

  clash: null,
  resolveClash: async (supabase, keepLocal) => {
    const { clash } = get()
    if (!clash || !(await get().check(supabase))) return
    await applyMerged(resolve(clash.result, keepLocal), clash.online)
    set({ clash: null, rev: clash.rev, status: 'idle', message: null })
    await get().push(supabase)
  },

  push: async (supabase, force = false, attempt = 0) => {
    const { key, rev, salt, iterations, state, pending, accountKey, clash, userId } = get()
    // ⚠️ Never while the merge question is open. This device's book is not
    // the answer yet, and the autosave fires 2.5 s after sync turns on: it
    // used to write the local book over the online copy before anybody had
    // chosen, so closing the panel unanswered lost everything online that
    // this device did not have.
    if (state !== 'on' || !key || !salt || pending) return
    // A clash waits for its answer (resolveClash); "keep this device"
    // (force) is still the way past it.
    if (clash && !force) return
    // Nor for a session or a book that has become another account's.
    if (!userId || !(await get().check(supabase))) return
    set({ status: 'working', message: null })
    try {
      const payload = bookPayload()
      const ciphertext = await encryptJson(payload, key)
      // Same check on every save, not just the first: a book goes over the line
      // by being edited, and this is the path an edit takes. `rev` is left
      // where it was, so the next push after a prune is an ordinary one.
      const tooBig = vaultSizeError(ciphertext)
      if (tooBig) {
        set({ status: 'error', message: tooBig })
        return
      }
      let expected = rev
      if (force) {
        // Re-read the server's revision and write on top of it. Only reachable
        // from an explicit "overwrite the online copy" — never automatically,
        // or the compare-and-set would be decorative.
        const row = await fetchVault(supabase)
        // ⚠️ Not after a passphrase change elsewhere. This device's key is the
        // OLD one, and "keep this device" would quietly put the old passphrase
        // back — undoing the change, and locking out the device that made it.
        if (row && (await lockIfPassphraseChanged(supabase, row))) return
        expected = row?.rev ?? 0
        if (!row) {
          if (!(await get().check(supabase))) return
          const created = await createVault(supabase, ciphertext, salt, iterations, accountKey)
          set({ status: 'saved', rev: created, lastPushedAt: Date.now(), dirty: false, clash: null })
          await rememberBase(payload)
          return
        }
      }
      const next = await updateVault(supabase, ciphertext, salt, iterations, expected, accountKey, userId)
      const meta = await loadSyncMeta()
      const now = Date.now()
      // Another tab may have given the disk to another account while this went up.
      if (meta && meta.userId !== userId) return void (await get().check(supabase))
      if (meta) await saveSyncMeta({ ...meta, rev: next, pushedAt: now, syncedAt: now })
      set({ status: 'saved', rev: next, lastPushedAt: now, dirty: false, offline: 0, clash: null })
      await rememberBase(payload)
      // Photos ride with the online copy, for an account on the allow-list.
      void photosOnline(supabase, meta?.userId ?? null, key)
    } catch (e) {
      if (e instanceof VaultConflictError) {
        // A passphrase change moves the rev too. Offering "keep this device"
        // for that would be offering to revert it — see the force branch.
        const row = await fetchVault(supabase).catch(() => null)
        if (row && (await lockIfPassphraseChanged(supabase, row))) return
        // Merge rather than ask (James, 2026-11-11): the online copy and
        // this device's book, three ways against the last sync's base. Only
        // entries changed on both sides are asked about, with the diff.
        const online = row && attempt < 3 ? await decryptJson<VaultPayload>(row.ciphertext, key).catch(() => null) : null
        if (row && online) {
          const meta = await loadSyncMeta()
          const base = meta ? await loadSyncBase(meta.userId) : null
          const result = mergeVault(base, inputOf(bookPayload()), inputOf(online))
          // Until it is answered, an entry changed on both sides stays as
          // this device has it: nothing changes under somebody's fingers.
          await applyMerged(resolve(result, () => true), online)
          set({ rev: row.rev })
          if (result.conflicts.length === 0) return get().push(supabase, false, attempt + 1)
          set({ status: 'conflict', message: currentT()('sync.clash', { count: result.conflicts.length }), clash: { rev: row.rev, online, result } })
          return
        }
        set({
          status: 'conflict',
          message: currentT()('sync.conflict'),
        })
        return
      }
      if (e instanceof VaultOfflineError) {
        set((s) => ({ status: 'error', message: offlineMessage(), offline: s.offline + 1 }))
        return
      }
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.save_failed') })
    }
  },

  pull: async (supabase) => {
    const { key, userId } = get()
    if (!key || !(await get().check(supabase))) return
    set({ status: 'working', message: null })
    try {
      const row = await fetchVault(supabase)
      if (!row) {
        set({ state: 'off', status: 'idle', rev: 0, key: null, accountKey: null })
        void photosOnline(null, null, null)
        return
      }
      if (row.user_id !== userId) return get().follow(null)
      const payload = await decryptJson<VaultPayload>(row.ciphertext, key)
      if (!payload) {
        if (await lockIfPassphraseChanged(supabase, row)) return
        set({ status: 'error', message: currentT()('sync.bad_key') })
        return
      }
      await adopt(payload)
      const meta = await loadSyncMeta()
      if (meta) await saveSyncMeta({ ...meta, rev: row.rev, syncedAt: Date.now() })
      set({ status: 'saved', rev: row.rev, message: null, clash: null })
      await rememberBase()
      void photosOnline(supabase, meta?.userId ?? null, key)
    } catch (e) {
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.unreachable') })
    }
  },

  changePassphrase: async (supabase, current, next, remember = true) => {
    const { state, rev, remembered, key: oldKey, userId } = get()
    if (state !== 'on' || !userId || !(await get().check(supabase))) return false
    set({ status: 'working', message: null })
    try {
      const row = await fetchVault(supabase)
      if (!row) {
        set({ state: 'off', status: 'idle', rev: 0, salt: null, key: null, remembered: false })
        return false
      }
      // Checked against the server, not against the key in memory: the proof
      // asked for is "you know the passphrase", and a remembered device holds
      // the key without anybody having typed it.
      if (!row.account_key) {
        const oldKey = current === null ? null : await deriveKey(current, row.kdf_salt, row.kdf_iterations)
        if (!oldKey || !(await decryptJson<VaultPayload>(row.ciphertext, oldKey))) {
          set({ status: 'error', message: currentT()('sync.not_current') })
          return false
        }
      }
      if (row.rev !== rev) {
        // Re-encrypting THIS device's book over a newer one would lose the
        // other device's edits under cover of a passphrase change. Settle
        // which book is current first.
        set({ status: 'conflict', message: currentT()('sync.conflict_change') })
        return false
      }
      // A fresh salt, and today's iteration count — so a change is also how an
      // old vault picks up a raised KDF_ITERATIONS. The new salt is also how
      // the other devices notice, with or without a passphrase.
      const salt = newSalt()
      const account = next === null ? await newAccountKey() : null
      const iterations = account ? 0 : KDF_ITERATIONS
      const key = account ? account.key : await deriveKey(next!, salt, KDF_ITERATIONS)
      const ciphertext = await encryptJson(bookPayload(), key)
      const tooBig = vaultSizeError(ciphertext)
      if (tooBig) {
        set({ status: 'error', message: tooBig })
        return false
      }
      // The same compare-and-set as every push. Ciphertext and salt go in ONE
      // row update, so there is no moment when the server holds a blob its
      // stored salt cannot open.
      const nextRev = await updateVault(supabase, ciphertext, salt, iterations, rev, account?.raw ?? null, userId)
      const pushedAt = Date.now()
      const meta = await loadSyncMeta()
      if (meta) await saveSyncMeta({ ...meta, rev: nextRev, salt, iterations, pushedAt, syncedAt: pushedAt })
      // Replace the remembered key rather than leaving the old one on disk,
      // where the next opening would fail with it and ask for a passphrase.
      const keep = !account && (row.account_key ? remember : remembered)
      if (keep) await saveVaultKey(key)
      else await forgetVaultKey()
      // The photos online were sealed under the old key: re-seal them.
      if (oldKey && meta?.userId) void resealPhotos(supabase, meta.userId, oldKey, key)
      set({
        key,
        salt,
        iterations,
        rev: nextRev,
        remembered: keep,
        hasPassphrase: !account,
        accountKey: account?.raw ?? null,
        lastPushedAt: pushedAt,
        dirty: false,
        status: 'saved',
        message: currentT()(account ? 'sync.passphrase_removed' : row.account_key ? 'sync.passphrase_added' : 'sync.changed'),
      })
      return true
    } catch (e) {
      if (e instanceof VaultConflictError) {
        set({ status: 'conflict', message: currentT()('sync.conflict_change') })
        return false
      }
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.change_failed') })
      return false
    }
  },

  disable: async (supabase) => {
    const { userId } = get()
    if (!userId || !(await get().check(supabase))) return
    set({ status: 'working', message: null })
    try {
      // The photos' online copies go with it (photo sync, 0352).
      await deleteOnlinePhotos(supabase, userId)
      await deleteVault(supabase, userId)
      // Turned off on purpose: signing in again must not start it by itself.
      await saveBackupOff(userId, true)
      await forgetVault()
      set({ state: 'off', status: 'idle', rev: 0, salt: null, key: null, remembered: false, hasPassphrase: false, accountKey: null, pending: null, lastPushedAt: null })
    } catch (e) {
      set({ status: 'error', message: e instanceof Error ? e.message : currentT()('sync.delete_failed') })
    }
  },

  forgetDevice: async () => {
    void photosOnline(null, null, null)
    await forgetVault()
    set({ state: 'locked', key: null, remembered: false, status: 'idle', message: null })
  },
}))
