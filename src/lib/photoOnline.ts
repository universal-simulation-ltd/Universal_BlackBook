// photoOnline.ts — photo sync's link to the platform (photoSync.ts does the
// work). syncStore calls `photosOnline` after every successful save or read
// of the online copy; the photo store calls `photosChanged` after a photo is
// added or deleted here. Nothing happens unless the account is on the
// allow-list (universal-platform 0352) and the online copy is open.

import type { SupabaseClient } from '@supabase/supabase-js'
import { PHOTO_BUCKET, resealAll, syncPhotos, type PhotoRemote } from './photoSync'
import { forgetSynced } from './photos'
import { usePhotoStore } from '../stores/photoStore'

/** The allow-list answer, per account, for this page's life (it is changed by hand, rarely). */
const allowedCache = new Map<string, boolean>()

/** Whether this account may sync photos: its own row on the allow-list (RLS shows only that). */
export async function photoSyncAllowed(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const cached = allowedCache.get(userId)
  if (cached !== undefined) return cached
  const { data, error } = await supabase.from('blackbook_photo_sync').select('user_id').maybeSingle()
  if (error) return false
  const ok = Boolean(data)
  allowedCache.set(userId, ok)
  return ok
}

/** The account's folder in the bucket, through the Storage API. */
export function supabaseRemote(supabase: SupabaseClient, userId: string): PhotoRemote {
  const bucket = () => supabase.storage.from(PHOTO_BUCKET)
  return {
    list: async () => {
      const ids: string[] = []
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await bucket().list(userId, { limit: 1000, offset })
        if (error) throw error
        const page = (data ?? []).filter((f) => f.id).map((f) => f.name)
        ids.push(...page)
        if (page.length < 1000) return ids
      }
    },
    upload: async (id, bytes) => {
      const { error } = await bucket().upload(`${userId}/${id}`, new Blob([bytes as BlobPart], { type: 'application/octet-stream' }), {
        upsert: true,
        contentType: 'application/octet-stream',
      })
      if (error) throw error
    },
    download: async (id) => {
      const { data, error } = await bucket().download(`${userId}/${id}`)
      if (error || !data) return null
      return new Uint8Array(await data.arrayBuffer())
    },
    remove: async (ids) => {
      for (let i = 0; i < ids.length; i += 100) {
        const { error } = await bucket().remove(ids.slice(i, i + 100).map((id) => `${userId}/${id}`))
        if (error) throw error
      }
    },
    vaultExists: async () => {
      const { data, error } = await supabase.from('blackbook_vaults').select('rev').maybeSingle()
      // Unknown is treated as "still there": nothing here is deleted on a guess.
      return error ? true : Boolean(data)
    },
  }
}

interface Link {
  remote: PhotoRemote
  key: CryptoKey
}
let link: Link | null = null
let running: Promise<void> | null = null
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

async function round() {
  if (!link) return
  const { remote, key } = link
  try {
    const r = await syncPhotos(remote, key)
    if (r.uploaded || r.downloaded || r.removedHere || r.removedOnline || r.detached) await usePhotoStore.getState().reload()
  } catch {
    // Offline, or the server refused: the next save of the book tries again.
  }
}

function run() {
  if (running) {
    again = true
    return
  }
  running = round().finally(() => {
    running = null
    if (again) {
      again = false
      run()
    }
  })
}

/**
 * The online copy is open (after a save or a read): sync photos now if this
 * account may. Called with a null key when it closes (signed out, locked,
 * turned off): photos are then this device's alone until it opens again.
 */
export async function photosOnline(supabase: SupabaseClient | null, userId: string | null, key: CryptoKey | null): Promise<void> {
  if (!supabase || !userId || !key) {
    link = null
    usePhotoStore.getState().setOnline(false)
    return
  }
  const allowed = await photoSyncAllowed(supabase, userId)
  usePhotoStore.getState().setOnline(allowed)
  if (!allowed) {
    link = null
    return
  }
  link = { remote: supabaseRemote(supabase, userId), key }
  run()
}

/** A photo was added or deleted here: sync soon, if photo sync is on. */
export function photosChanged() {
  if (!link) return
  clearTimeout(timer)
  timer = setTimeout(run, 1500)
}

/** The passphrase (and so the key) changed: re-seal the photos under the new key. */
export async function resealPhotos(supabase: SupabaseClient, userId: string, oldKey: CryptoKey, newKey: CryptoKey): Promise<void> {
  if (!(await photoSyncAllowed(supabase, userId))) return
  try {
    await resealAll(supabaseRemote(supabase, userId), oldKey, newKey)
  } catch {
    // Left under the old key; the device that has them re-seals on its next change.
  }
}

/**
 * "Turn off and delete the online copy": the photos' online copies go too,
 * and every photo here becomes this device's own. Best effort online (an
 * account no longer listed can still delete its own folder: 0352).
 */
export async function deleteOnlinePhotos(supabase: SupabaseClient, userId: string | null): Promise<void> {
  link = null
  usePhotoStore.getState().setOnline(false)
  if (userId) {
    try {
      const remote = supabaseRemote(supabase, userId)
      const ids = await remote.list()
      if (ids.length) await remote.remove(ids)
    } catch {
      // Account deletion (delete-account) is the backstop.
    }
  }
  await forgetSynced()
  await usePhotoStore.getState().reload()
}
