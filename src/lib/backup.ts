// The backup file — "Save a backup" in Backup & export, "Open a backup" in
// Import ▸ Restore a BlackBook backup. Added 2026-10-20 (Docs_UNI_SIM/login-free-plan.md) as the way to
// move or keep a copy of a book without an account; it sits beside the
// optional Universal ID sign-in and its encrypted online vault (syncStore),
// which came back the same day ("blackbook needs sign-in, it's designed to be
// on multi devices").
//
// The envelope is the suite's transfer file (`@unisim/sdk` transfer.ts):
// product 'blackbook', kind 'backup', schema 1, with the SDK's optional
// password (PBKDF2-SHA-256 → AES-256-GCM). What this file owns is `data`:
// EVERYTHING the app keeps about the book, so a backup brings back exactly
// what was there, which a CSV cannot (it has no to-dos and no lists' own tags).
//
//   { contacts, tags, todos, pages, settings, view, photos? }
//
// Schema 4 (2026-10-25, evening): a location is Place / Street / City /
// County / Country (lib/geo.ts) on notes (`location`, was `place` with
// coordinates) and contacts (`location`, beside the `address` text kept for
// CSV and older builds). A schema-3 file opens with its places read into the
// new shape and their coordinates dropped.
//
// Schema 3 (2026-10-25) adds, all optional: reminders on contacts and notes,
// a contact's link to a phone contact, a note's linked contacts, place,
// template and field values, the note templates themselves (`templates`), a
// to-do's pin and hand-made order, and a tag's pattern. A schema-1 or -2 file
// opens unchanged (none of them); a schema-3 file in an older build is
// refused as made by a newer version, so nothing is silently dropped.
//
// Schema 2 (2026-10-23) added `pages`, the Notes tab's notes (lib/notes.ts).
// A schema-1 file opens unchanged, with no notes (`migrate`); a schema-2 file
// in a build from before Notes is refused as made by a newer version rather
// than opened with its notes silently left out.
//
// Not in it: the PIN (a door on one device, not part of the book), the seed
// marker, the SDK's own preferences (language, default tab).
//
// ⚠️ A backup file is UNTRUSTED. Anyone can hand-edit one or make one from
// scratch, so `parseBackup` checks every field it keeps: types, lengths, array
// caps, ids, dates, colours. Nothing from a file is ever rendered as HTML (the
// app renders text through React only). Photos, in the file only when asked for,
// have their own checks (lib/photoBackup.ts).

import { packTransfer, readTransfer, type PackedTransfer, type TransferErrorReason } from '@unisim/sdk'
import { isValidBirthday } from './birthday'
import { SORT_KEYS, UNTAGGED, type SortKey, type View } from './filter'
import { FORM_FIELDS, isFormField, type FormField } from './formFields'
import { mergeBooks } from './merge'
import { isTagColour } from './palette'
import { toTodo, mergeTodos, type Todo } from './todos'
import { mergePlaces, toPlaces, type Place } from './places'
import { mergeRoutines, ROUTINE_LIMITS, toRoutines, type Routine } from './routines'
import { DINNER_LIMITS, mergeDinners, toDinners, type Dinner } from './dinners'
import { FAMILY_LIMITS, mergeFamilies, toFamilies, type Family } from './families'
import { parsePhotos, type BackupPhoto } from './photoBackup'
import { toReminders } from './reminders'
import { isPattern } from './patterns'
import { normaliseOrder, type Tab } from './tabs'
import { mergeNotes, toContactIds, type Note } from './notes'
import { toLocation } from './geo'
import { toTint } from './tint'
import { mergeTemplates, toFieldValues, toTemplates, TEMPLATE_LIMITS, type NoteTemplate } from './templates'
import { toPhoneLink, type Contact, type Tag } from './types'

export const BACKUP_PRODUCT = 'blackbook'
export const BACKUP_KIND = 'backup'
export const BACKUP_SCHEMA = 4

/** The app's own switches that travel with a backup (stores/settingsStore.ts). */
export interface BackupSettings {
  emailLists: boolean
  todos: boolean
  notes: boolean
  /** The Places tab (2026-11-19). Absent in an older file: on. */
  places?: boolean
  /** The Routines tab (2026-12-15). Absent in an older file: on. */
  routines?: boolean
  shownFields: FormField[]
  /** The tabs' order (2026-10-25). Absent in an older file, which leaves this device's. */
  tabOrder?: Tab[]
}

export interface BackupData {
  contacts: Contact[]
  tags: Tag[]
  todos: Todo[]
  pages: Note[]
  /** Note templates (schema 3). Null for an older file, which says nothing about them. */
  templates: NoteTemplate[] | null
  /** The Places tab's places (2026-11-19). An older file has none: an empty list. */
  places: Place[]
  /** The Routines tab's routines (2026-12-15). Null for an older file, which says nothing about them. */
  routines: Routine[] | null
  /** The Routines tab's Dinners (2026-12-20). Absent or null for an older file, which says nothing about them. */
  dinners?: Dinner[] | null
  /** The families (2026-12-28). Absent or null for an older file, which says nothing about them. */
  families?: Family[] | null
  /** The photos, when Include photos was ticked (2026-12-28). Absent or null: the file says nothing about them. */
  photos?: BackupPhoto[] | null
  settings: BackupSettings | null
  view: View | null
}

// ── Caps ─────────────────────────────────────────────────────────────────────
// Generous for a real book, small enough that a hostile file cannot make the
// app hold or draw millions of anything. The SDK caps the file at 40 MB.
export const LIMITS = {
  contacts: 20_000,
  tags: 2_000,
  todos: 20_000,
  pages: 20_000,
  places: 20_000,
  tagIdsPerRecord: 500,
  id: 100,
  name: 500,
  email: 320,
  phone: 100,
  company: 300,
  address: 2_000,
  notes: 100_000,
  tagName: 100,
  todoTitle: 1_000,
  todoItems: 1_000,
  todoDetails: 20_000,
  pageTitle: 1_000,
  pageDetails: 100_000,
} as const

// ── Saving ───────────────────────────────────────────────────────────────────

export interface BackupSource {
  contacts: Contact[]
  tags: Tag[]
  todos: Todo[]
  pages: Note[]
  templates: NoteTemplate[]
  places: Place[]
  routines: Routine[]
  dinners?: Dinner[]
  families?: Family[]
  photos?: BackupPhoto[]
  settings: BackupSettings
  view: View
}

/** The file's `data`: a plain copy, so nothing live is handed to JSON. */
export function backupData(src: BackupSource): BackupData {
  return {
    contacts: src.contacts.map((c) => ({ ...c, tagIds: [...c.tagIds] })),
    tags: src.tags.map((t) => ({ ...t, ...(t.tagIds ? { tagIds: [...t.tagIds] } : {}) })),
    todos: src.todos.map((t) => ({ ...t, tagIds: [...t.tagIds] })),
    pages: src.pages.map((n) => ({ ...n })),
    templates: src.templates.map((t) => ({ ...t, fields: t.fields.map((f) => ({ ...f })) })),
    places: src.places.map((p) => ({ ...p, tagIds: [...p.tagIds], ...(p.location ? { location: { ...p.location } } : {}) })),
    routines: src.routines.map((r) => ({ ...r })),
    ...(src.dinners ? { dinners: src.dinners.map((d) => ({ ...d })) } : {}),
    ...(src.families ? { families: src.families.map((f) => ({ ...f, contactIds: [...f.contactIds] })) } : {}),
    ...(src.photos ? { photos: src.photos } : {}),
    settings: {
      emailLists: src.settings.emailLists,
      todos: src.settings.todos,
      notes: src.settings.notes,
      places: src.settings.places !== false,
      routines: src.settings.routines !== false,
      shownFields: [...src.settings.shownFields],
      ...(src.settings.tabOrder ? { tabOrder: [...src.settings.tabOrder] } : {}),
    },
    view: { tagIds: [...src.view.tagIds], hiddenTagIds: [...src.view.hiddenTagIds], sort: src.view.sort },
  }
}

export function packBackup(
  src: BackupSource,
  opts: { password?: string; version?: string; platform?: string; now?: Date } = {},
): Promise<PackedTransfer> {
  return packTransfer({
    product: BACKUP_PRODUCT,
    kind: BACKUP_KIND,
    schema: BACKUP_SCHEMA,
    data: backupData(src),
    app: { name: 'Universal BlackBook', ...(opts.version ? { version: opts.version } : {}), ...(opts.platform ? { platform: opts.platform } : {}) },
    password: opts.password || undefined,
    title: 'blackbook-backup',
    now: opts.now,
  })
}

// ── Opening ──────────────────────────────────────────────────────────────────

export type OpenResult =
  | { ok: true; data: BackupData; exportedAt: string | null; encrypted: boolean }
  | { ok: false; reason: TransferErrorReason }

/**
 * Read a file as a BlackBook backup. Never throws for a bad file: the reason
 * comes back, in the SDK's words (`transferErrorText`). A file whose envelope
 * is fine but whose `data` is not a book reads as 'damaged'.
 */
export async function openBackup(input: Blob | string, password?: string): Promise<OpenResult> {
  const read = await readTransfer(input, {
    product: BACKUP_PRODUCT,
    // Schema 1 is schema 2 without notes: `parseBackup` reads the missing
    // `pages` as none. Its `todos: false` was the old default (off), which
    // since 2026-10-23 is on, so it reads as unset; `true` stays true.
    // Schema 2 → 3 adds only optional fields, so a schema-2 file is read as is.
    kinds: { [BACKUP_KIND]: { schema: BACKUP_SCHEMA, migrate: (data, from) => (from <= 1 ? fromSchema1(data) : data) } },
    password: password || undefined,
  })
  if (!read.ok) return { ok: false, reason: read.reason }
  const data = parseBackup(read.data)
  if (!data) return { ok: false, reason: 'damaged' }
  return { ok: true, data, exportedAt: read.exportedAt, encrypted: read.encrypted }
}

function fromSchema1(data: unknown): unknown {
  if (!isRecord(data) || !isRecord(data.settings)) return data
  return { ...data, settings: { ...data.settings, todos: true, notes: true } }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** A string within `max`, trimmed of nothing (notes keep their spacing); else ''. */
function str(v: unknown, max: number): string {
  return typeof v === 'string' && v.length <= max ? v : ''
}

function optStr(v: unknown, max: number): string | undefined {
  const s = str(v, max)
  return s ? s : undefined
}

const ID = /^[A-Za-z0-9_-]+$/

function id(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= LIMITS.id && ID.test(v) ? v : null
}

/** 2000-01-01, the earliest time a file may claim. */
const EARLIEST = 946_684_800_000

/** Epoch ms between 2000 and a year from now; else `fallback`. */
function time(v: unknown, fallback: number): number {
  const max = Date.now() + 366 * 86_400_000
  return typeof v === 'number' && Number.isFinite(v) && v >= EARLIEST && v <= max ? Math.round(v) : fallback
}

function optTime(v: unknown): number | undefined {
  const t = time(v, -1)
  return t === -1 ? undefined : t
}

/** Ids from a list, valid and known, de-duplicated and capped. */
function ids(v: unknown, known: Set<string>): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const x of v.slice(0, LIMITS.tagIdsPerRecord * 2)) {
    const i = id(x)
    if (i && known.has(i) && !out.includes(i)) out.push(i)
    if (out.length >= LIMITS.tagIdsPerRecord) break
  }
  return out
}

function parseTag(raw: unknown): Tag | null {
  if (!isRecord(raw)) return null
  const tagId = id(raw.id)
  const name = str(raw.name, LIMITS.tagName).trim()
  if (!tagId || !name) return null
  return {
    id: tagId,
    name,
    colour: isTagColour(raw.colour) ? raw.colour : 'amber',
    ...(isPattern(raw.pattern) ? { pattern: raw.pattern } : {}),
    ...(raw.kind === 'list' ? { kind: 'list' as const, tagIds: [] } : {}),
  }
}

function parseContact(raw: unknown, known: Set<string>, pictured: Set<string>): Contact | null {
  if (!isRecord(raw)) return null
  const contactId = id(raw.id)
  if (!contactId) return null
  const name = str(raw.name, LIMITS.name)
  const email = str(raw.email, LIMITS.email)
  const phone = str(raw.phone, LIMITS.phone)
  const company = optStr(raw.company, LIMITS.company)
  const address = optStr(raw.address, LIMITS.address)
  const notes = str(raw.notes, LIMITS.notes)
  // A record with nothing in it at all is junk, not a person — unless there
  // is a photo of them.
  if (!pictured.has(`contact:${contactId}`) && ![name, email, phone, company ?? '', address ?? '', notes].some((v) => v.trim())) return null
  // ⚠️ A missing or impossible time reads as the OLDEST, never as now: in
  // "Add to what's here" the newer edit wins, and an undated record from a
  // file must not beat a real edit made on this device.
  const createdAt = time(raw.createdAt, EARLIEST)
  return {
    id: contactId,
    name,
    email,
    phone,
    company,
    address,
    tagIds: ids(raw.tagIds, known),
    birthdate: typeof raw.birthdate === 'string' && raw.birthdate.length <= 10 && isValidBirthday(raw.birthdate) ? raw.birthdate : undefined,
    hideBirthday: raw.hideBirthday === true ? true : undefined,
    hideFromList: raw.hideFromList === true ? true : undefined,
    pinnedAt: optTime(raw.pinnedAt),
    listOnly: raw.listOnly === true ? true : undefined,
    notes,
    ...(toReminders(raw.reminders) ? { reminders: toReminders(raw.reminders) } : {}),
    ...(toPhoneLink(raw.phoneLink) ? { phoneLink: toPhoneLink(raw.phoneLink) } : {}),
    ...(toLocation(raw.location) ? { location: toLocation(raw.location) } : {}),
    ...(toTint(raw.tint) ? { tint: toTint(raw.tint) } : {}),
    createdAt,
    updatedAt: time(raw.updatedAt, createdAt),
  }
}

function parseTodo(raw: unknown, known: Set<string>): Todo | null {
  if (!isRecord(raw)) return null
  const todoId = id(raw.id)
  const title = str(raw.title, LIMITS.todoTitle)
  if (!todoId || !title.trim()) return null
  // toTodo checks the deadline is a real calendar date; the rest is ours.
  const base = toTodo({ id: todoId, title, due: raw.due, items: raw.items, snoozedUntil: raw.snoozedUntil })
  const createdAt = time(raw.createdAt, EARLIEST)
  // A group's items (2026-10-30), held to the same lengths as a to-do's name.
  const items = base?.items
    ?.slice(0, LIMITS.todoItems)
    .map((i) => ({ ...i, title: str(i.title, LIMITS.todoTitle) }))
    .filter((i) => i.title.trim())
  return {
    id: todoId,
    title,
    details: str(raw.details, LIMITS.todoDetails),
    due: base?.due,
    tagIds: ids(raw.tagIds, known),
    doneAt: optTime(raw.doneAt),
    ...(optTime(raw.pinnedAt) ? { pinnedAt: optTime(raw.pinnedAt) } : {}),
    ...(typeof raw.rank === 'number' && Number.isFinite(raw.rank) && Math.abs(raw.rank) <= 1e6 ? { rank: Math.round(raw.rank) } : {}),
    ...(items ? { items } : {}),
    ...(base?.snoozedUntil ? { snoozedUntil: base.snoozedUntil } : {}),
    // Renew daily was missing here until 2026-12-09: a backup file dropped it.
    ...(raw.daily === true ? { daily: true } : {}),
    ...(raw.ongoing === true ? { ongoing: true } : {}),
    ...(raw.urgent === true ? { urgent: true } : {}),
    ...(raw.important === true ? { important: true } : {}),
    ...(raw.sorted === true ? { sorted: true } : {}),
    ...(id(raw.templateId) ? { templateId: id(raw.templateId)! } : {}),
    ...(toFieldValues(raw.fields) ? { fields: toFieldValues(raw.fields) } : {}),
    ...(toTint(raw.tint) ? { tint: toTint(raw.tint) } : {}),
    createdAt,
    updatedAt: time(raw.updatedAt, createdAt),
  }
}

function parseNote(raw: unknown, known: Set<string>): Note | null {
  if (!isRecord(raw)) return null
  const noteId = id(raw.id)
  const title = str(raw.title, LIMITS.pageTitle)
  const details = str(raw.details, LIMITS.pageDetails)
  if (!noteId || !(title.trim() || details.trim())) return null
  const createdAt = time(raw.createdAt, EARLIEST)
  const reminders = toReminders(raw.reminders)
  const contactIds = toContactIds(raw.contactIds)
  const placeIds = toContactIds(raw.placeIds)
  const location = toLocation(raw.location ?? raw.place)
  const fields = toFieldValues(raw.fields)
  const templateId = id(raw.templateId)
  const tagIds = ids(raw.tagIds, known)
  return {
    id: noteId,
    title,
    details,
    ...(reminders ? { reminders } : {}),
    ...(contactIds ? { contactIds } : {}),
    ...(placeIds ? { placeIds } : {}),
    ...(location ? { location } : {}),
    ...(templateId ? { templateId } : {}),
    ...(fields ? { fields } : {}),
    ...(tagIds.length ? { tagIds } : {}),
    ...(optTime(raw.pinnedAt) ? { pinnedAt: optTime(raw.pinnedAt) } : {}),
    ...(typeof raw.rank === 'number' && Number.isFinite(raw.rank) && Math.abs(raw.rank) <= 1e6 ? { rank: Math.round(raw.rank) } : {}),
    ...(toTint(raw.tint) ? { tint: toTint(raw.tint) } : {}),
    createdAt,
    updatedAt: time(raw.updatedAt, createdAt),
  }
}

function parseSettings(raw: unknown): BackupSettings | null {
  if (!isRecord(raw)) return null
  const shown = Array.isArray(raw.shownFields) ? raw.shownFields.slice(0, 50).filter(isFormField) : []
  return {
    emailLists: raw.emailLists === true,
    // On unless the file says off (the defaults since 2026-10-23).
    todos: raw.todos !== false,
    notes: raw.notes !== false,
    places: raw.places !== false,
    routines: raw.routines !== false,
    shownFields: FORM_FIELDS.filter((f) => shown.includes(f)),
    ...(Array.isArray(raw.tabOrder) ? { tabOrder: normaliseOrder(raw.tabOrder) } : {}),
  }
}

function parseView(raw: unknown, known: Set<string>): View | null {
  if (!isRecord(raw)) return null
  if (!SORT_KEYS.includes(raw.sort as SortKey)) return null
  const pick = (v: unknown) => {
    if (!Array.isArray(v)) return []
    const out: string[] = []
    for (const x of v.slice(0, LIMITS.tags)) {
      if (x === UNTAGGED || (typeof x === 'string' && known.has(x))) if (!out.includes(x)) out.push(x)
    }
    return out
  }
  return { tagIds: pick(raw.tagIds), hiddenTagIds: pick(raw.hiddenTagIds), sort: raw.sort as SortKey }
}

/**
 * A backup's `data`, checked field by field, or null if it is not a book at
 * all. One bad record is dropped, never thrown over (the same rule as
 * lib/store.ts); a duplicate id keeps the first.
 */
export function parseBackup(raw: unknown): BackupData | null {
  if (!isRecord(raw) || !Array.isArray(raw.contacts)) return null
  if (raw.contacts.length > LIMITS.contacts) return null
  const rawTags = Array.isArray(raw.tags) ? raw.tags : []
  const rawTodos = Array.isArray(raw.todos) ? raw.todos : []
  const rawPages = Array.isArray(raw.pages) ? raw.pages : []
  if (rawTags.length > LIMITS.tags || rawTodos.length > LIMITS.todos || rawPages.length > LIMITS.pages) return null

  const tags: Tag[] = []
  const tagIds = new Set<string>()
  for (const r of rawTags) {
    const t = parseTag(r)
    if (t && !tagIds.has(t.id)) {
      tags.push(t)
      tagIds.add(t.id)
    }
  }
  // A list's own tags, once every tag is known: ordinary tags only.
  const plain = new Set(tags.filter((t) => t.kind !== 'list').map((t) => t.id))
  rawTags.forEach((r) => {
    if (!isRecord(r)) return
    const t = tags.find((x) => x.id === r.id)
    if (t?.kind === 'list') t.tagIds = ids(r.tagIds, plain)
  })

  const photos = parsePhotos(raw.photos)
  const pictured = new Set(photos?.map((p) => p.owner))

  const contacts: Contact[] = []
  const seen = new Set<string>()
  for (const r of raw.contacts) {
    const c = parseContact(r, tagIds, pictured)
    if (c && !seen.has(c.id)) {
      contacts.push(c)
      seen.add(c.id)
    }
  }

  // To-dos never carry lists (lib/todos.ts).
  const todos: Todo[] = []
  const seenTodos = new Set<string>()
  for (const r of rawTodos) {
    const t = parseTodo(r, plain)
    if (t && !seenTodos.has(t.id)) {
      todos.push(t)
      seenTodos.add(t.id)
    }
  }

  const pages: Note[] = []
  const seenPages = new Set<string>()
  for (const r of rawPages) {
    const n = parseNote(r, plain)
    if (n && !seenPages.has(n.id)) {
      pages.push(n)
      seenPages.add(n.id)
    }
  }

  if (Array.isArray(raw.templates) && raw.templates.length > TEMPLATE_LIMITS.templates * 2) return null
  const templates = Array.isArray(raw.templates) ? toTemplates(raw.templates) : null

  // Places carry ordinary tags only, as to-dos do.
  if (Array.isArray(raw.places) && raw.places.length > LIMITS.places) return null
  const places = toPlaces(raw.places, plain)

  if (Array.isArray(raw.routines) && raw.routines.length > ROUTINE_LIMITS.routines) return null
  const routines = Array.isArray(raw.routines) ? toRoutines(raw.routines) : null

  if (Array.isArray(raw.dinners) && raw.dinners.length > DINNER_LIMITS.entries) return null
  const dinners = Array.isArray(raw.dinners) ? toDinners(raw.dinners) : null

  if (Array.isArray(raw.families) && raw.families.length > FAMILY_LIMITS.families) return null
  const families = Array.isArray(raw.families) ? toFamilies(raw.families) : null

  return { contacts, tags, todos, pages, templates, places, routines, dinners, families, photos, settings: parseSettings(raw.settings), view: parseView(raw.view, tagIds) }
}

// ── Merging ──────────────────────────────────────────────────────────────────

export interface MergedBackup {
  contacts: Contact[]
  tags: Tag[]
  todos: Todo[]
  pages: Note[]
  templates: NoteTemplate[]
  places: Place[]
  routines: Routine[]
  dinners: Dinner[]
  families: Family[]
  /** People, to-dos and notes from the file that were not here. */
  added: number
  /** Ones in both, where the file's copy was edited later. */
  updated: number
}

/**
 * "Add to what's here": the book on this device is the base and the file is
 * folded in (lib/merge.ts for the rules). By id, the newer `updatedAt` wins;
 * a person already here by name + email or name + phone is not added again;
 * a to-do with a new id but the same title, details and deadline as one here
 * is not added again either. So opening the same backup twice adds nothing.
 */
/**
 * A colour or tags the file has and the copy kept here has not come across
 * (James, 2026-12-09). His notes are coloured by their tags; in the old book
 * seven notes had tags that the same notes, same ids and edit times, had lost
 * here, so "the newer copy wins" kept the bare one and said "nothing new".
 * The colour half is for a note in both books under two ids, which is
 * dropped from the file as a duplicate. Matched by id, else by the same key
 * that decides "the same item" above. Never replaces a colour or tags already
 * here. The item is stamped now, so the change syncs and counts as updated.
 */
function carryLooks<T extends { id: string; tint?: string; tagIds?: string[]; updatedAt: number }>(
  kept: T[],
  file: T[],
  key: (x: T) => string,
  remap: Map<string, string>,
): T[] {
  const byId = new Map<string, T>()
  const byKey = new Map<string, T>()
  for (const x of file) {
    if (!x.tint && !x.tagIds?.length) continue
    byId.set(x.id, x)
    if (!byKey.has(key(x))) byKey.set(key(x), x)
  }
  if (!byId.size) return kept
  const now = Date.now()
  return kept.map((x) => {
    const from = byId.get(x.id) ?? byKey.get(key(x))
    if (!from) return x
    const tint = !x.tint && from.tint ? from.tint : undefined
    const tagIds = !x.tagIds?.length && from.tagIds?.length ? [...new Set(from.tagIds.map((id) => remap.get(id) ?? id))] : undefined
    if (!tint && !tagIds) return x
    return { ...x, ...(tint ? { tint } : {}), ...(tagIds ? { tagIds } : {}), updatedAt: Math.max(now, x.updatedAt + 1) }
  })
}

export function mergeBackup(
  here: { contacts: Contact[]; tags: Tag[]; todos: Todo[]; pages: Note[]; templates?: NoteTemplate[]; places?: Place[]; routines?: Routine[]; dinners?: Dinner[]; families?: Family[] },
  file: BackupData,
): MergedBackup {
  const book = mergeBooks({ contacts: here.contacts, tags: here.tags }, { contacts: file.contacts, tags: file.tags })
  const sameTodo = (t: Todo) => `${t.title.trim()}\u0000${t.details.trim()}\u0000${t.due ?? ''}`
  const hereIds = new Set(here.todos.map((t) => t.id))
  const hereKeys = new Set(here.todos.map(sameTodo))
  const incoming = file.todos.filter((t) => hereIds.has(t.id) || !hereKeys.has(sameTodo(t)))
  const todos = carryLooks(mergeTodos(here.todos, incoming, book.remap), file.todos, sameTodo, book.remap)
  const before = new Map(here.todos.map((t) => [t.id, t.updatedAt]))
  let todosAdded = 0
  let todosUpdated = 0
  for (const t of todos) {
    const was = before.get(t.id)
    if (was === undefined) todosAdded++
    else if (t.updatedAt > was) todosUpdated++
  }
  // Notes the same way: a new id with the same title and text as one here is
  // the same note.
  const sameNote = (n: Note) => `${n.title.trim()}\u0000${n.details.trim()}`
  const herePageIds = new Set(here.pages.map((n) => n.id))
  const herePageKeys = new Set(here.pages.map(sameNote))
  const pages = carryLooks(
    mergeNotes(
      here.pages,
      file.pages.filter((n) => herePageIds.has(n.id) || !herePageKeys.has(sameNote(n))),
      book.remap,
    ),
    file.pages,
    sameNote,
    book.remap,
  )
  const pagesBefore = new Map(here.pages.map((n) => [n.id, n.updatedAt]))
  for (const n of pages) {
    const was = pagesBefore.get(n.id)
    if (was === undefined) todosAdded++
    else if (n.updatedAt > was) todosUpdated++
  }
  // Places the same way: a new id with the same name and town as one here is the same place.
  const samePlace = (p: Place) => `${p.name.trim().toLowerCase()}\u0000${(p.location?.city ?? '').trim().toLowerCase()}`
  const herePlaces = here.places ?? []
  const herePlaceIds = new Set(herePlaces.map((p) => p.id))
  const herePlaceKeys = new Set(herePlaces.map(samePlace))
  const places = carryLooks(
    mergePlaces(herePlaces, file.places.filter((p) => herePlaceIds.has(p.id) || !herePlaceKeys.has(samePlace(p))), book.remap),
    file.places,
    samePlace,
    book.remap,
  )
  const placesBefore = new Map(herePlaces.map((p) => [p.id, p.updatedAt]))
  for (const p of places) {
    const was = placesBefore.get(p.id)
    if (was === undefined) todosAdded++
    else if (p.updatedAt > was) todosUpdated++
  }
  // Routines by id, the later edit winning, counted like the rest.
  const routines = mergeRoutines(here.routines ?? [], file.routines ?? [])
  const routinesBefore = new Map((here.routines ?? []).map((r) => [r.id, r.updatedAt]))
  let routinesAdded = 0
  let routinesUpdated = 0
  for (const r of routines) {
    const was = routinesBefore.get(r.id)
    if (was === undefined) routinesAdded++
    else if (r.updatedAt > was) routinesUpdated++
  }
  // A list from the file keeps pointing at its own tags where they were
  // folded into one of the same name here.
  const tags = book.remap.size
    ? book.tags.map((t) => (t.kind === 'list' && t.tagIds ? { ...t, tagIds: [...new Set(t.tagIds.map((x) => book.remap.get(x) ?? x))] } : t))
    : book.tags
  // Families by id, the later edit winning, counted like the rest.
  const families = mergeFamilies(here.families ?? [], file.families ?? [])
  const familiesBefore = new Map((here.families ?? []).map((f) => [f.id, f.updatedAt]))
  for (const f of families) {
    const was = familiesBefore.get(f.id)
    if (was === undefined) todosAdded++
    else if (f.updatedAt > was) todosUpdated++
  }
  return {
    contacts: book.contacts,
    tags,
    todos,
    pages,
    templates: mergeTemplates(here.templates ?? [], file.templates ?? []),
    places,
    routines,
    dinners: mergeDinners(here.dinners ?? [], file.dinners ?? []),
    families,
    added: book.added + todosAdded + routinesAdded,
    updated: book.updated + todosUpdated + routinesUpdated,
  }
}

// ── Tabs after "Add to what's here" ──────────────────────────────────────────

export interface AddedTabs {
  emailLists: boolean
  todos: boolean
  notes: boolean
  places: boolean
  routines: boolean
  shownFields: FormField[]
}

/**
 * Which tabs and form fields to show after a backup is ADDED to this device's
 * book. Null: nothing changes, so nothing is written (a write stamps the tabs as
 * just chosen, and that would beat a newer choice from another device).
 *
 * A tab comes on only when the file brings something for it (its own switch
 * on AND items of that kind), and only on a device whose tabs were never
 * tuned (`tunedAt` 0). A tab hidden on purpose stays hidden: James, 2026-12-09,
 * after a restore turned Places back on and synced that to every device.
 * Adding never turns a tab off. Form fields are only added.
 */
export function tabsAfterAdding(
  here: AddedTabs & { tunedAt: number },
  file: BackupData,
): AddedTabs | null {
  const s = file.settings
  if (!s) return null
  const open = here.tunedAt === 0
  const show = (now: boolean, fileOn: boolean, brings: boolean) => now || (open && fileOn && brings)
  const next: AddedTabs = {
    emailLists: show(here.emailLists, s.emailLists, file.tags.some((t) => t.kind === 'list')),
    todos: show(here.todos, s.todos, file.todos.length > 0),
    notes: show(here.notes, s.notes, file.pages.length > 0),
    places: show(here.places, s.places !== false, file.places.length > 0),
    routines: show(here.routines, s.routines !== false, (file.routines?.length ?? 0) > 0),
    shownFields: FORM_FIELDS.filter((f) => here.shownFields.includes(f) || s.shownFields.includes(f)),
  }
  const same =
    next.emailLists === here.emailLists &&
    next.todos === here.todos &&
    next.notes === here.notes &&
    next.places === here.places &&
    next.routines === here.routines &&
    next.shownFields.length === here.shownFields.length
  return same ? null : next
}
