// photos.ts — photos on a to-do, a to-do's line, a place, a note, a person or
// a family (one each for the last two, 2026-12-28), kept on
// THIS DEVICE ONLY (James, 2026-11-29: "Allow adding images to each point,
// but only locally … keep it discrete as a camera icon").
//
// ⚠️ A database of its own, `blackbook-photos`, not a store inside
// `blackbook`. store.ts's first rule is that a new object store means a
// DB_VERSION bump there, and a half-shipped migration of that database takes
// somebody's only copy of their book with it. A second database is created
// from nothing, upgrades nothing, and can be lost or cleared without touching
// a single contact, to-do or note. It also keeps photos out of everything that
// reads `blackbook`, the end-to-end encrypted online copy (syncStore) included.
// They leave only by photo sync (photoSync.ts, listed accounts), or in a backup
// file when the person ticks Include photos (photoBackup.ts, 2026-12-28).
//
// A photo belongs to an OWNER key (photoOwner below): the record's kind and
// id. The records themselves carry nothing about photos, so a to-do synced to
// another device simply has none there — no broken picture, just the quiet
// camera button, as on any to-do without photos.
//
// Clean-up is by sweep, not by every delete path remembering to: whenever the
// set of records on this device changes (sweepPhotos), a photo whose owner is
// gone is marked binned, and one whose owner is back (Undo, or a sync putting
// it back) is unmarked. Binned photos go for good a minute later (purgeBinned)
// — long after the six-second Undo. Deleting a group deletes its lines'
// photos the same way, and so does a delete made on another device.

/** Longest edge a photo is kept at, px: plenty for a phone screen, small on disk. */
export const PHOTO_MAX_EDGE = 1600
/** JPEG quality on the way in. */
export const PHOTO_QUALITY = 0.82
/** At most this many photos on one to-do, line, place or note. */
export const PHOTOS_PER_ITEM = 6
/**
 * A person or a family has ONE photo, to recall them by (James, 2026-12-28:
 * "one photo per person, per family … Limit size and quality"): smaller than
 * the rest, since it is a face on a card and not a document to read.
 */
export const PORTRAIT_MAX_EDGE = 800
export const PORTRAIT_QUALITY = 0.75
/** How long a binned photo waits before it goes for good, ms. */
export const PHOTO_BIN_MS = 60_000

const DB_NAME = 'blackbook-photos'
// v2 (2026-11-29, photo sync): the `gone` store. Only ever adds a store, and
// this database holds nothing but photos, so the upgrade cannot cost a book.
const DB_VERSION = 2
const PHOTOS = 'photos'
const BY_OWNER = 'owner'
/** Photo sync's tombstones: photos deleted here that are still to be deleted online. */
const GONE = 'gone'

export type PhotoKind = 'todo' | 'item' | 'place' | 'note' | 'contact' | 'family'
const KINDS: readonly string[] = ['todo', 'item', 'place', 'note', 'contact', 'family'] satisfies PhotoKind[]

const kindOf = (owner: string) => owner.slice(0, owner.indexOf(':'))
/** A person's or a family's: the kinds with a single photo. */
export const isPortrait = (owner: string): boolean => ['contact', 'family'].includes(kindOf(owner))
/** How many photos this owner may have. */
export const photoCap = (owner: string): number => (isPortrait(owner) ? 1 : PHOTOS_PER_ITEM)

export interface Photo {
  id: string
  /** photoOwner(...): whose photo it is. */
  owner: string
  /** The re-encoded JPEG: downscaled, no EXIF, no GPS. */
  blob: Blob
  width: number
  height: number
  createdAt: number
  /** Set while its owner is gone (deleted, maybe about to be undone). */
  binnedAt?: number
  /**
   * Photo sync (photoSync.ts): when this photo was last known to be in the
   * online copy. Absent = only on this device (never uploaded, or sync off).
   */
  syncedAt?: number
}

/** The owner key of a record: `todo:<id>`, `item:<to-do id>:<line id>`, `place:<id>`, `note:<id>`, `contact:<id>`, `family:<id>`. */
export function photoOwner(kind: Exclude<PhotoKind, 'item'>, id: string): string
export function photoOwner(kind: 'item', todoId: string, itemId: string): string
export function photoOwner(kind: PhotoKind, id: string, itemId?: string): string {
  return kind === 'item' ? `item:${id}:${itemId}` : `${kind}:${id}`
}

let dbPromise: Promise<IDBDatabase> | null = null
function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(PHOTOS)) {
        const s = db.createObjectStore(PHOTOS, { keyPath: 'id' })
        s.createIndex(BY_OWNER, 'owner')
      }
      if (!db.objectStoreNames.contains(GONE)) db.createObjectStore(GONE, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error)
    }
  })
  return dbPromise
}

/** For tests: forget the open connection (a fresh fake IndexedDB). */
export function resetPhotoDbForTests() {
  dbPromise = null
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function all(): Promise<Photo[]> {
  const db = await openDb()
  return done(db.transaction(PHOTOS, 'readonly').objectStore(PHOTOS).getAll() as IDBRequest<Photo[]>)
}

/** An owner's photos on show (not binned), oldest first. */
export async function listPhotos(owner: string): Promise<Photo[]> {
  const db = await openDb()
  const rows = await done(db.transaction(PHOTOS, 'readonly').objectStore(PHOTOS).index(BY_OWNER).getAll(owner) as IDBRequest<Photo[]>)
  return rows.filter((p) => !p.binnedAt).sort((a, b) => a.createdAt - b.createdAt)
}

/** How many photos each owner has on show. */
export async function photoCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  for (const p of await all()) if (!p.binnedAt) counts[p.owner] = (counts[p.owner] ?? 0) + 1
  return counts
}

/**
 * Keep a photo (already shrunk: shrinkPhoto). Resolves to the new photo, or
 * null when the owner already has all it may. A person's or a family's new
 * photo takes the old one's place.
 */
export async function addPhoto(owner: string, image: { blob: Blob; width: number; height: number }, now = Date.now()): Promise<Photo | null> {
  const had = await listPhotos(owner)
  if (!isPortrait(owner) && had.length >= photoCap(owner)) return null
  const photo: Photo = { id: newPhotoId(), owner, blob: image.blob, width: image.width, height: image.height, createdAt: now }
  const db = await openDb()
  await done(db.transaction(PHOTOS, 'readwrite').objectStore(PHOTOS).put(photo))
  // Only once the new one is safely kept.
  if (isPortrait(owner)) for (const p of had) await deletePhoto(p.id)
  return photo
}

/** Delete one photo at once (the viewer's Delete; Undo puts it back with restorePhoto). */
export async function deletePhoto(id: string): Promise<Photo | null> {
  const db = await openDb()
  const store = db.transaction(PHOTOS, 'readwrite').objectStore(PHOTOS)
  const was = (await done(store.get(id) as IDBRequest<Photo | undefined>)) ?? null
  await done(store.delete(id))
  if (was?.syncedAt) await addGone([id])
  return was
}

/** Undo for deletePhoto. */
export async function restorePhoto(photo: Photo): Promise<void> {
  const db = await openDb()
  // Unsynced again: if its online copy went meanwhile, the next sync puts it back.
  await done(db.transaction(PHOTOS, 'readwrite').objectStore(PHOTOS).put({ ...photo, binnedAt: undefined, syncedAt: undefined }))
  await dropGone([photo.id])
}

/**
 * Bin the photos of owners that are no longer on this device, and take back
 * the ones whose owner has returned. `live` is every owner key the book has
 * now. Resolves to whether anything changed.
 *
 * ⚠️ Called only once every list is loaded; an empty `live` is refused, so a
 * book still loading, or a list read that failed, can never bin everything.
 */
export async function sweepPhotos(live: ReadonlySet<string>, now = Date.now()): Promise<boolean> {
  if (live.size === 0) return false
  const rows = await all()
  const changed = rows.flatMap((p): Photo[] => {
    // A kind this build has not heard of is a newer build's, not an orphan.
    if (!KINDS.includes(kindOf(p.owner))) return []
    const gone = !live.has(p.owner)
    if (gone && !p.binnedAt) return [{ ...p, binnedAt: now }]
    if (!gone && p.binnedAt) return [{ ...p, binnedAt: undefined }]
    return []
  })
  if (!changed.length) return false
  const db = await openDb()
  const t = db.transaction(PHOTOS, 'readwrite')
  for (const p of changed) t.objectStore(PHOTOS).put(p)
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
  return true
}

/** Photos to hand from one record to another: every photo of `from` becomes `to`'s. */
export interface PhotoMove {
  from: string[]
  to: string
}

/**
 * Hand photos to another record (Select ▸ Move makes a new record, and photos
 * belong to a record's id). Each gets a new id and its old one a tombstone if
 * it was online, so photo sync sees one photo gone and one new, and never has
 * to notice that a photo it knows has changed owner.
 *
 * Nothing is dropped for being over the per-item cap, which only limits
 * adding. A person has one photo, so there only the first is handed over; the
 * rest stay with the old record and go when it does.
 *
 * Resolves to the photos as they were, for Undo (giveBackPhotos).
 *
 * ⚠️ Call it while the old record AND the new one both exist: then the
 * clean-up sweep has nothing to bin on either side of it.
 */
export async function handPhotos(moves: PhotoMove[]): Promise<HandedPhoto[]> {
  const rows = (await all()).filter((p) => !p.binnedAt)
  const handed: HandedPhoto[] = []
  for (const m of moves) {
    const theirs = m.from.flatMap((owner) => rows.filter((p) => p.owner === owner).sort((a, b) => a.createdAt - b.createdAt))
    for (const was of isPortrait(m.to) ? theirs.slice(0, 1) : theirs) {
      handed.push({ was, now: { ...was, id: newPhotoId(), owner: m.to, syncedAt: undefined } })
    }
  }
  await swapPhotos(handed.map((h) => ({ out: h.was, in: h.now })))
  return handed
}

export interface HandedPhoto {
  was: Photo
  now: Photo
}

/** Undo for handPhotos: back to the records they came from. A photo deleted since stays deleted. */
export async function giveBackPhotos(handed: HandedPhoto[]): Promise<void> {
  const here = new Map((await all()).map((p) => [p.id, p]))
  await swapPhotos(
    handed.flatMap(({ was, now }) => {
      const out = here.get(now.id)
      return out ? [{ out, in: { ...was, id: newPhotoId(), binnedAt: undefined, syncedAt: undefined } }] : []
    }),
  )
}

/** One photo out, another in, all together or not at all. */
async function swapPhotos(swaps: { out: Photo; in: Photo }[]): Promise<void> {
  if (!swaps.length) return
  const db = await openDb()
  const t = db.transaction([PHOTOS, GONE], 'readwrite')
  for (const s of swaps) {
    t.objectStore(PHOTOS).put(s.in)
    t.objectStore(PHOTOS).delete(s.out.id)
    if (s.out.syncedAt) t.objectStore(GONE).put({ id: s.out.id, at: Date.now() })
  }
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}

/** Delete for good every photo binned more than PHOTO_BIN_MS ago. Resolves to how many went. */
export async function purgeBinned(now = Date.now()): Promise<number> {
  const old = (await all()).filter((p) => p.binnedAt !== undefined && now - p.binnedAt >= PHOTO_BIN_MS)
  if (!old.length) return 0
  await addGone(old.filter((p) => p.syncedAt).map((p) => p.id))
  const db = await openDb()
  const t = db.transaction(PHOTOS, 'readwrite')
  for (const p of old) t.objectStore(PHOTOS).delete(p.id)
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
  return old.length
}

/**
 * Is every photo here in the online copy, with no delete still to send? Photos
 * are on this device only unless the account syncs them (photoSync.ts), so for
 * most people any photo at all makes this false.
 */
export async function photosAllOnline(): Promise<boolean> {
  return (await all()).every((p) => p.syncedAt || p.binnedAt) && (await listGone()).length === 0
}

/** Every photo on this device, gone (the PIN lock's reset, a sign-out that wipes the book). */
export async function wipePhotos(): Promise<void> {
  const db = await openDb()
  await done(db.transaction(PHOTOS, 'readwrite').objectStore(PHOTOS).clear())
  await done(db.transaction(GONE, 'readwrite').objectStore(GONE).clear())
}

// ── For photo sync (photoSync.ts) ────────────────────────────────────────────

/** Every photo on this device, binned ones included. */
export function allPhotos(): Promise<Photo[]> {
  return all()
}

/** Keep a photo exactly as given (one pulled from the online copy, or marked synced). */
export async function putPhoto(photo: Photo): Promise<void> {
  const db = await openDb()
  await done(db.transaction(PHOTOS, 'readwrite').objectStore(PHOTOS).put(photo))
}

/** Delete photos outright, leaving no tombstone (they went online first). */
export async function dropPhotos(ids: string[]): Promise<void> {
  if (!ids.length) return
  const db = await openDb()
  const t = db.transaction(PHOTOS, 'readwrite')
  for (const id of ids) t.objectStore(PHOTOS).delete(id)
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

/** Photos deleted here whose online copies are still to go. */
export async function listGone(): Promise<string[]> {
  const db = await openDb()
  const rows = await done(db.transaction(GONE, 'readonly').objectStore(GONE).getAll() as IDBRequest<{ id: string }[]>)
  return rows.map((r) => r.id)
}

async function addGone(ids: string[]): Promise<void> {
  if (!ids.length) return
  const db = await openDb()
  const t = db.transaction(GONE, 'readwrite')
  for (const id of ids) t.objectStore(GONE).put({ id, at: Date.now() })
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

export async function dropGone(ids: string[]): Promise<void> {
  if (!ids.length) return
  const db = await openDb()
  const t = db.transaction(GONE, 'readwrite')
  for (const id of ids) t.objectStore(GONE).delete(id)
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

/** The online copy is gone (turned off): every photo is this device's own again. */
export async function forgetSynced(): Promise<void> {
  const rows = await all()
  const db = await openDb()
  const t = db.transaction([PHOTOS, GONE], 'readwrite')
  for (const p of rows) if (p.syncedAt) t.objectStore(PHOTOS).put({ ...p, syncedAt: undefined })
  t.objectStore(GONE).clear()
  await new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

/** Every owner key the book has now (the lists as they are). */
export function liveOwners(lists: {
  todos: { id: string; items?: { id: string }[] }[]
  places: { id: string }[]
  notes: { id: string }[]
  contacts: { id: string }[]
  families: { id: string }[]
}): Set<string> {
  const live = new Set<string>()
  for (const t of lists.todos) {
    live.add(photoOwner('todo', t.id))
    for (const i of t.items ?? []) live.add(photoOwner('item', t.id, i.id))
  }
  for (const p of lists.places) live.add(photoOwner('place', p.id))
  for (const n of lists.notes) live.add(photoOwner('note', n.id))
  for (const c of lists.contacts) live.add(photoOwner('contact', c.id))
  for (const f of lists.families) live.add(photoOwner('family', f.id))
  return live
}

function newPhotoId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** The size a photo is kept at: its longest edge at most PHOTO_MAX_EDGE, never enlarged. */
export function fitWithin(width: number, height: number, max = PHOTO_MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/**
 * A picked or taken image, made small: drawn upright (the camera's rotation
 * applied) onto a canvas at most PHOTO_MAX_EDGE across (PORTRAIT_MAX_EDGE
 * for a person or a family) and re-encoded as a JPEG. A canvas carries no metadata, so the EXIF block, the GPS position and
 * the camera details are all left behind.
 */
export async function shrinkPhoto(file: Blob, portrait = false): Promise<{ blob: Blob; width: number; height: number }> {
  const source = await decode(file)
  try {
    const size = fitWithin(source.width, source.height, portrait ? PORTRAIT_MAX_EDGE : PHOTO_MAX_EDGE)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no canvas')
    ctx.drawImage(source.image, 0, 0, size.width, size.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', portrait ? PORTRAIT_QUALITY : PHOTO_QUALITY))
    if (!blob) throw new Error('could not encode')
    return { blob, ...size }
  } finally {
    source.close()
  }
}

/**
 * A photo from a backup file: it must open as a picture, and one bigger than
 * the app keeps is shrunk like any other. Kept byte for byte otherwise, so
 * saving and opening again never wears it down. Throws if it will not open.
 */
export async function checkPhoto(blob: Blob, portrait = false): Promise<{ blob: Blob; width: number; height: number }> {
  const { width, height, close } = await decode(blob)
  close()
  if (!width || !height) throw new Error('empty picture')
  if (Math.max(width, height) > (portrait ? PORTRAIT_MAX_EDGE : PHOTO_MAX_EDGE)) return shrinkPhoto(blob, portrait)
  return { blob, width, height }
}

async function decode(file: Blob): Promise<{ image: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { image: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch {
      /* an older WebView: the <img> below */
    }
  }
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.src = url
  try {
    await img.decode()
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
  return { image: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
}
