// photoBackup.ts — photos in a backup file, when the person ticks Include
// photos (James, 2026-12-28: "can photos be included in backup as option?").
//
// They travel in the file's `data` as `photos: [{ id, owner, createdAt, jpeg }]`,
// the JPEG as base64. Optional and without a new schema number: a file without
// them says nothing about photos and leaves this device's alone, and an older
// build opens a file with them and simply ignores them.
//
// ⚠️ The file is UNTRUSTED (lib/backup.ts). `parsePhotos` checks the shape and
// `preparePhotos` decodes every picture before anything is written.
//
// ⚠️ A photo from a file is kept as NEVER SYNCED (restorePhoto). One marked
// synced that is not in the online copy reads as "deleted on another device"
// and photo sync would delete it here.

import { allPhotos, checkPhoto, deletePhoto, isPortrait, photoCap, restorePhoto, type Photo } from './photos'

export interface BackupPhoto {
  id: string
  /** photoOwner(...): whose photo it is. */
  owner: string
  createdAt: number
  /** The JPEG, base64. */
  jpeg: string
}

/** Most photos read from one file, and the longest one as base64 (a kept photo is well under 2 MB). */
export const PHOTO_FILE_LIMITS = { photos: 5_000, jpeg: 8_000_000 } as const

const ID = /^[A-Za-z0-9_-]{1,100}$/
const OWNER = /^(?:(?:todo|place|note|contact|family):[A-Za-z0-9_-]{1,100}|item:[A-Za-z0-9_-]{1,100}:[A-Za-z0-9_-]{1,100})$/

/** The photos a backup would carry: on show, and on something still in the book. */
async function keepable(live: ReadonlySet<string>): Promise<Photo[]> {
  return (await allPhotos()).filter((p) => !p.binnedAt && live.has(p.owner))
}

/** How many photos a backup would carry, and their size as kept here, bytes. */
export async function photosWeight(live: ReadonlySet<string>): Promise<{ count: number; bytes: number }> {
  const rows = await keepable(live)
  return { count: rows.length, bytes: rows.reduce((n, p) => n + p.blob.size, 0) }
}

/** About how big those bytes are in the file: base64 once, and once more when it is encrypted. */
export function sizeInFile(bytes: number, encrypted: boolean): number {
  return Math.ceil(bytes * (encrypted ? 16 / 9 : 4 / 3))
}

export async function photosForBackup(live: ReadonlySet<string>): Promise<BackupPhoto[]> {
  const out: BackupPhoto[] = []
  for (const p of await keepable(live)) out.push({ id: p.id, owner: p.owner, createdAt: p.createdAt, jpeg: toBase64(new Uint8Array(await p.blob.arrayBuffer())) })
  return out
}

/** A file's `photos`, checked, never more per owner than it may have. Null: the file says nothing about photos. */
export function parsePhotos(raw: unknown): BackupPhoto[] | null {
  if (!Array.isArray(raw)) return null
  const out: BackupPhoto[] = []
  const seen = new Set<string>()
  const per = new Map<string, number>()
  for (const r of raw.slice(0, PHOTO_FILE_LIMITS.photos) as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue
    const { id, owner, jpeg, createdAt } = r
    if (typeof id !== 'string' || !ID.test(id) || seen.has(id)) continue
    if (typeof owner !== 'string' || !OWNER.test(owner)) continue
    // '/9j' is how a JPEG's first bytes (FF D8 FF) read in base64.
    if (typeof jpeg !== 'string' || jpeg.length > PHOTO_FILE_LIMITS.jpeg || !jpeg.startsWith('/9j')) continue
    const n = per.get(owner) ?? 0
    if (n >= photoCap(owner)) continue
    per.set(owner, n + 1)
    seen.add(id)
    out.push({ id, owner, jpeg, createdAt: typeof createdAt === 'number' && createdAt > 0 && createdAt < Date.now() + 366 * 86_400_000 ? Math.round(createdAt) : 1 })
  }
  return out
}

export interface PhotoPlan {
  add: Photo[]
  /** Photos here that the file's take the place of (Replace everything only). */
  drop: string[]
}

/**
 * Work out what opening the file does to the photos, decoding each new one;
 * nothing is written until `commitPhotos`. `live` is every owner in the book
 * as it WILL be.
 *
 * Merge only adds: a photo already here is left, and a person who has one
 * keeps it. Replace makes each record's photos the file's; if one of the
 * file's cannot be opened, that record keeps what it had too.
 */
export async function preparePhotos(
  file: BackupPhoto[],
  live: ReadonlySet<string>,
  mode: 'merge' | 'replace',
  check: typeof checkPhoto = checkPhoto,
): Promise<PhotoPlan> {
  const here = (await allPhotos()).filter((p) => !p.binnedAt)
  const byId = new Map(here.map((p) => [p.id, p]))
  const count = new Map<string, number>()
  if (mode === 'merge') for (const p of here) count.set(p.owner, (count.get(p.owner) ?? 0) + 1)
  const keep = new Set<string>()
  const failed = new Set<string>()
  const add: Photo[] = []
  for (const p of file) {
    if (!live.has(p.owner)) continue
    if (byId.has(p.id)) {
      keep.add(p.id)
      continue
    }
    const n = count.get(p.owner) ?? 0
    if (n >= photoCap(p.owner)) continue
    try {
      const image = await check(new Blob([fromBase64(p.jpeg) as BlobPart], { type: 'image/jpeg' }), isPortrait(p.owner))
      add.push({ id: p.id, owner: p.owner, createdAt: p.createdAt, ...image })
      count.set(p.owner, n + 1)
    } catch {
      failed.add(p.owner)
    }
  }
  const drop = mode === 'replace' ? here.filter((p) => live.has(p.owner) && !keep.has(p.id) && !failed.has(p.owner)).map((p) => p.id) : []
  return { add, drop }
}

/** The new ones first, so nothing goes before its replacement is safely kept. */
export async function commitPhotos(plan: PhotoPlan): Promise<void> {
  for (const p of plan.add) await restorePhoto(p)
  for (const id of plan.drop) await deletePhoto(id)
}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
