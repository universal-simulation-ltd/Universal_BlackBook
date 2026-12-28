// photoSync.ts — photos in the online copy, for accounts on the allow-list
// (James, 2026-11-29: "Do it just for mine for now and we'll monitor usage").
// Server side: universal-platform 0352 (private bucket `blackbook-photos`,
// owner-only RLS, uploads only for listed accounts).
//
// ── What goes up ─────────────────────────────────────────────────────────────
// One object per photo, named `<user id>/<photo id>`: the id is random, so the
// name says nothing. The object is the photo AND what it belongs to, sealed
// together with AES-GCM under the book's own vault key (the passphrase's, or
// the account key when there is none) — exactly as the book itself is:
//
//   [12-byte IV][ AES-GCM( [4-byte header length][header JSON][JPEG] ) ]
//   header = { v: 1, owner, createdAt, width, height }
//
// ⚠️ A person's or a family's photo is v: 2. Builds before 2026-12-28 bin a
// photo whose owner they do not know and then delete it ONLINE; one they
// cannot read they leave alone, and anything but v: 1 is unreadable to them.
// So a new kind of owner needs a new number here.
//
// So the server holds ciphertext only; with a passphrase, nobody but the
// person can open it. A key change (passphrase added, changed or removed)
// re-seals every photo (resealAll), or the other devices could not open them.
//
// ── Both ways, by comparing ──────────────────────────────────────────────────
// No manifest: the folder listing is the online state, and each photo here
// remembers whether it was synced (`syncedAt`). Deletes made here leave a
// tombstone (`gone`) until the online copy is removed.
//
//   tombstone, online       → delete online, then the tombstone
//   synced here, not online → deleted on another device: delete here
//   not synced here         → upload it (binned ones wait: they may be purged)
//   online, not here        → another device's: download and open it (a
//                             photo this key cannot open is left alone)
//
// ⚠️ An empty folder while this device holds synced photos is asked about
// before anything here is deleted: if the online copy is gone altogether
// (turned off elsewhere), the photos become this device's own again
// (forgetSynced) rather than all disappearing.

import { allPhotos, dropGone, dropPhotos, forgetSynced, isPortrait, listGone, putPhoto, type Photo } from './photos'

/** The bucket in universal-platform 0352. */
export const PHOTO_BUCKET = 'blackbook-photos'

/** What sync needs from the online side (the Supabase adapter in photoStore; a fake in tests). */
export interface PhotoRemote {
  /** Every photo id in this account's folder. Throws if it cannot be read. */
  list: () => Promise<string[]>
  upload: (id: string, bytes: Uint8Array) => Promise<void>
  download: (id: string) => Promise<Uint8Array | null>
  remove: (ids: string[]) => Promise<void>
  /** Whether the online copy (the vault row) still exists. */
  vaultExists: () => Promise<boolean>
}

interface Header {
  v: 1 | 2
  owner: string
  createdAt: number
  width: number
  height: number
}

const enc = new TextEncoder()
const dec = new TextDecoder()

/** Seal a photo and what it belongs to under the book's key. */
export async function encryptPhoto(photo: Pick<Photo, 'owner' | 'createdAt' | 'width' | 'height' | 'blob'>, key: CryptoKey): Promise<Uint8Array> {
  const header: Header = { v: isPortrait(photo.owner) ? 2 : 1, owner: photo.owner, createdAt: photo.createdAt, width: photo.width, height: photo.height }
  const head = enc.encode(JSON.stringify(header))
  const image = new Uint8Array(await photo.blob.arrayBuffer())
  const plain = new Uint8Array(4 + head.length + image.length)
  new DataView(plain.buffer).setUint32(0, head.length)
  plain.set(head, 4)
  plain.set(image, 4 + head.length)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plain as BufferSource))
  const out = new Uint8Array(12 + ct.length)
  out.set(iv)
  out.set(ct, 12)
  return out
}

/** Open a sealed photo; null if this key cannot (or it is not one of ours). */
export async function decryptPhoto(bytes: Uint8Array, key: CryptoKey): Promise<Omit<Photo, 'id'> | null> {
  try {
    if (bytes.length < 12 + 16 + 4) return null
    const plain = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) as BufferSource }, key, bytes.subarray(12) as BufferSource),
    )
    const len = new DataView(plain.buffer, plain.byteOffset).getUint32(0)
    const header = JSON.parse(dec.decode(plain.subarray(4, 4 + len))) as Header
    if ((header.v !== 1 && header.v !== 2) || typeof header.owner !== 'string') return null
    const blob = new Blob([plain.slice(4 + len)], { type: 'image/jpeg' })
    return { owner: header.owner, createdAt: header.createdAt, width: header.width, height: header.height, blob }
  } catch {
    return null
  }
}

export interface SyncResult {
  uploaded: number
  downloaded: number
  removedOnline: number
  removedHere: number
  /** Online photos this key could not open (sealed under another key). */
  unreadable: number
  /** The online copy was gone: this device's photos became local-only again. */
  detached: boolean
}

/** One round of photo sync. Throws only if the folder cannot be listed. */
export async function syncPhotos(remote: PhotoRemote, key: CryptoKey, now = Date.now()): Promise<SyncResult> {
  const result: SyncResult = { uploaded: 0, downloaded: 0, removedOnline: 0, removedHere: 0, unreadable: 0, detached: false }
  const online = new Set(await remote.list())
  const gone = new Set(await listGone())
  const here = await allPhotos()

  // An empty folder with synced photos here: deleted one by one elsewhere, or
  // the whole online copy turned off? Only the second leaves no vault row.
  if (online.size === 0 && here.some((p) => p.syncedAt) && !(await remote.vaultExists())) {
    await forgetSynced()
    result.detached = true
    return result
  }

  // 1. Deleted here: delete online.
  const toRemove = [...gone].filter((id) => online.has(id))
  if (toRemove.length) {
    await remote.remove(toRemove)
    result.removedOnline = toRemove.length
    for (const id of toRemove) online.delete(id)
  }
  await dropGone([...gone])

  // 2. Deleted on another device: delete here.
  const vanished = here.filter((p) => p.syncedAt && !online.has(p.id)).map((p) => p.id)
  await dropPhotos(vanished)
  result.removedHere = vanished.length

  // 3. New here: upload.
  for (const p of here) {
    if (p.syncedAt || p.binnedAt || gone.has(p.id)) continue
    await remote.upload(p.id, await encryptPhoto(p, key))
    await putPhoto({ ...p, syncedAt: now })
    online.add(p.id)
    result.uploaded++
  }

  // 4. New online: download.
  const known = new Set(here.map((p) => p.id))
  for (const id of online) {
    if (known.has(id) || gone.has(id)) continue
    const bytes = await remote.download(id)
    const opened = bytes ? await decryptPhoto(bytes, key) : null
    if (!opened) {
      result.unreadable++
      continue
    }
    await putPhoto({ id, ...opened, syncedAt: now })
    result.downloaded++
  }
  return result
}

/**
 * Re-seal every synced photo under a new key (the passphrase was added,
 * changed or removed). Photos still only online, not yet on this device, are
 * pulled first by a normal round, under the old key.
 */
export async function resealAll(remote: PhotoRemote, oldKey: CryptoKey, newKey: CryptoKey): Promise<number> {
  await syncPhotos(remote, oldKey)
  let n = 0
  for (const p of await allPhotos()) {
    if (!p.syncedAt) continue
    await remote.upload(p.id, await encryptPhoto(p, newKey))
    n++
  }
  return n
}
