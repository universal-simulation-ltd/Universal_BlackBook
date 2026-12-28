// Photo sync (photoSync.ts): the sealing, and the two-way compare against a
// fake online folder.

import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { addPhoto, allPhotos, deletePhoto, listGone, PHOTO_BIN_MS, purgeBinned, resetPhotoDbForTests, sweepPhotos } from './photos'
import { decryptPhoto, encryptPhoto, resealAll, syncPhotos, type PhotoRemote } from './photoSync'

const newKey = () => crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
const img = (s: string) => ({ blob: new Blob([s], { type: 'image/jpeg' }), width: 4, height: 3 })

function fakeRemote(vault = true) {
  const files = new Map<string, Uint8Array>()
  const state = { vault }
  const remote: PhotoRemote = {
    list: async () => [...files.keys()],
    upload: async (id, bytes) => void files.set(id, bytes),
    download: async (id) => files.get(id) ?? null,
    remove: async (ids) => ids.forEach((id) => files.delete(id)),
    vaultExists: async () => state.vault,
  }
  return { remote, files, state }
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  resetPhotoDbForTests()
})

describe('sealing a photo', () => {
  it('opens with the same key, with its owner and size', async () => {
    const key = await newKey()
    const sealed = await encryptPhoto({ owner: 'note:n1', createdAt: 5, width: 4, height: 3, blob: new Blob(['pixels']) }, key)
    const opened = await decryptPhoto(sealed, key)
    expect(opened).toMatchObject({ owner: 'note:n1', createdAt: 5, width: 4, height: 3 })
    expect(await opened!.blob.text()).toBe('pixels')
  })

  it('carries nothing readable, and another key cannot open it', async () => {
    const sealed = await encryptPhoto({ owner: 'note:secret-id', createdAt: 5, width: 4, height: 3, blob: new Blob(['pixels']) }, await newKey())
    expect(new TextDecoder('latin1').decode(sealed)).not.toContain('secret-id')
    expect(await decryptPhoto(sealed, await newKey())).toBeNull()
    expect(await decryptPhoto(new Uint8Array(10), await newKey())).toBeNull()
  })
})

describe('a person’s or a family’s photo', () => {
  it('is sealed as v2, which older builds leave alone instead of deleting, and opens here', async () => {
    const key = await newKey()
    const versionOf = async (owner: string) => {
      const sealed = await encryptPhoto({ owner, createdAt: 5, width: 4, height: 3, blob: new Blob(['x']) }, key)
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12) }, key, sealed.slice(12)))
      expect(await decryptPhoto(sealed, key)).toMatchObject({ owner })
      return JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + new DataView(plain.buffer).getUint32(0)))).v
    }
    expect(await versionOf('contact:c1')).toBe(2)
    expect(await versionOf('family:f1')).toBe(2)
    expect(await versionOf('place:p1')).toBe(1)
  })
})

describe('two-way sync', () => {
  it('uploads what is new here and marks it synced', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    const p = (await addPhoto('todo:t1', img('a')))!
    const r = await syncPhotos(remote, key, 100)
    expect(r.uploaded).toBe(1)
    expect([...files.keys()]).toEqual([p.id])
    expect((await allPhotos())[0].syncedAt).toBe(100)
    // A second round has nothing to do.
    expect(await syncPhotos(remote, key)).toMatchObject({ uploaded: 0, downloaded: 0 })
  })

  it('downloads what another device added', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    files.set('other', await encryptPhoto({ owner: 'place:p1', createdAt: 7, width: 4, height: 3, blob: new Blob(['b']) }, key))
    const r = await syncPhotos(remote, key, 200)
    expect(r.downloaded).toBe(1)
    const [p] = await allPhotos()
    expect(p).toMatchObject({ id: 'other', owner: 'place:p1', syncedAt: 200 })
  })

  it('leaves alone a photo this key cannot open', async () => {
    const { remote, files } = fakeRemote()
    files.set('foreign', await encryptPhoto({ owner: 'x', createdAt: 1, width: 1, height: 1, blob: new Blob(['c']) }, await newKey()))
    const r = await syncPhotos(remote, await newKey())
    expect(r.unreadable).toBe(1)
    expect(await allPhotos()).toHaveLength(0)
    expect(files.has('foreign')).toBe(true)
  })

  it('a delete here deletes online (the viewer’s Delete)', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    const p = (await addPhoto('todo:t1', img('a')))!
    await syncPhotos(remote, key)
    await deletePhoto(p.id)
    expect(await listGone()).toEqual([p.id])
    const r = await syncPhotos(remote, key)
    expect(r.removedOnline).toBe(1)
    expect(files.size).toBe(0)
    expect(await listGone()).toEqual([])
  })

  it('a record deleted here: its binned photo is purged, then deleted online', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    await addPhoto('todo:t1', img('a'))
    await addPhoto('note:n1', img('b'))
    await syncPhotos(remote, key)
    await sweepPhotos(new Set(['note:n1']), 1000)
    // Binned but not purged: still online (Undo can bring it back).
    await syncPhotos(remote, key)
    expect(files.size).toBe(2)
    await purgeBinned(1000 + PHOTO_BIN_MS)
    await syncPhotos(remote, key)
    expect(files.size).toBe(1)
  })

  it('never uploads a binned photo that was never synced', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    await addPhoto('todo:t1', img('a'))
    await addPhoto('note:n1', img('b'))
    await sweepPhotos(new Set(['note:n1']), 1000)
    await syncPhotos(remote, key)
    expect(files.size).toBe(1)
  })

  it('a photo deleted on another device goes here too', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    const a = (await addPhoto('todo:t1', img('a')))!
    await addPhoto('todo:t1', img('b'))
    await syncPhotos(remote, key)
    files.delete(a.id)
    const r = await syncPhotos(remote, key)
    expect(r.removedHere).toBe(1)
    expect((await allPhotos()).map((p) => p.id)).not.toContain(a.id)
  })

  it('the online copy turned off elsewhere: photos stay here, unsynced', async () => {
    const key = await newKey()
    const { remote, files, state } = fakeRemote()
    await addPhoto('todo:t1', img('a'))
    await syncPhotos(remote, key)
    files.clear()
    state.vault = false
    const r = await syncPhotos(remote, key)
    expect(r.detached).toBe(true)
    const here = await allPhotos()
    expect(here).toHaveLength(1)
    expect(here[0].syncedAt).toBeUndefined()
  })

  it('the last photo deleted elsewhere, online copy still there: it goes here too', async () => {
    const key = await newKey()
    const { remote, files } = fakeRemote()
    await addPhoto('todo:t1', img('a'))
    await syncPhotos(remote, key)
    files.clear()
    const r = await syncPhotos(remote, key)
    expect(r.removedHere).toBe(1)
    expect(await allPhotos()).toHaveLength(0)
  })

  it('a key change re-seals every photo so the new key opens them', async () => {
    const oldKey = await newKey()
    const next = await newKey()
    const { remote, files } = fakeRemote()
    const p = (await addPhoto('todo:t1', img('a')))!
    await syncPhotos(remote, oldKey)
    expect(await resealAll(remote, oldKey, next)).toBe(1)
    expect(await decryptPhoto(files.get(p.id)!, next)).not.toBeNull()
    expect(await decryptPhoto(files.get(p.id)!, oldKey)).toBeNull()
  })
})
