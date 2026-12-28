// Photos in a backup file (photoBackup.ts): there and back, what a file may
// not do, and that a restored photo is safe from the sweep and photo sync.

import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { openBackup, packBackup, parseBackup, type BackupSource } from './backup'
import { commitPhotos, parsePhotos, photosForBackup, photosWeight, preparePhotos, sizeInFile, type BackupPhoto } from './photoBackup'
import { addPhoto, allPhotos, listGone, listPhotos, putPhoto, resetPhotoDbForTests, sweepPhotos } from './photos'

const jpeg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n, 200, 0, 255])
const img = (n: number) => ({ blob: new Blob([jpeg(n)], { type: 'image/jpeg' }), width: 10, height: 8 })
const check = async (blob: Blob) => ({ blob, width: 10, height: 8 })
const b64 = (n: number) => btoa(String.fromCharCode(...jpeg(n)))
const row = (id: string, owner: string, n = 1): BackupPhoto => ({ id, owner, createdAt: 1000 + n, jpeg: b64(n) })
const bytes = async (b: Blob) => [...new Uint8Array(await b.arrayBuffer())]
const fresh = () => {
  globalThis.indexedDB = new IDBFactory()
  resetPhotoDbForTests()
}
const source = (photos?: BackupPhoto[]): BackupSource => ({
  contacts: [{ id: 'c1', name: '', email: '', phone: '', tagIds: [], notes: '', createdAt: 1e12, updatedAt: 1e12 }],
  tags: [], todos: [], pages: [], templates: [], places: [], routines: [],
  ...(photos ? { photos } : {}),
  settings: { emailLists: false, todos: true, notes: true, shownFields: [] },
  view: { tagIds: [], hiddenTagIds: [], sort: 'recent' },
})

beforeEach(fresh)

describe('photos in a backup file', () => {
  it.each([undefined, 'a password'])('go there and back byte for byte (password: %s)', async (password) => {
    const live = new Set(['contact:c1', 'note:n1'])
    await addPhoto('contact:c1', img(1), 5000)
    await addPhoto('note:n1', img(2), 6000)
    await addPhoto('note:gone', img(3), 7000)
    expect(await photosWeight(live)).toEqual({ count: 2, bytes: 16 })
    const packed = await packBackup(source(await photosForBackup(live)), { password })
    fresh()
    const opened = await openBackup(packed.text, password)
    if (!opened.ok) throw new Error(opened.reason)
    // A person with nothing but a photo is still a person.
    expect(opened.data.contacts.map((c) => c.id)).toEqual(['c1'])
    await commitPhotos(await preparePhotos(opened.data.photos!, live, 'replace', check))
    const [kept] = await listPhotos('contact:c1')
    expect(await bytes(kept.blob)).toEqual([...jpeg(1)])
    expect(kept.createdAt).toBe(5000)
    expect(await listPhotos('note:n1')).toHaveLength(1)
    await sweepPhotos(live)
    expect((await allPhotos()).every((p) => !p.binnedAt && !p.syncedAt)).toBe(true)
  })

  it('a file without them says nothing about photos', async () => {
    const opened = await openBackup((await packBackup(source())).text)
    expect(opened.ok && opened.data.photos).toBeNull()
    expect(parseBackup({ contacts: [] })!.photos).toBeNull()
  })

  it('a hostile file: bad ids, owners and pictures dropped, one photo per person', () => {
    const got = parsePhotos([
      row('ok', 'contact:c1'),
      row('second', 'contact:c1'),
      row('ok', 'note:n1'),
      row('../x', 'note:n1'),
      row('a', 'contact:<img>'),
      row('b', 'secret:x'),
      { ...row('c', 'note:n1'), jpeg: 'PHN2Zz4=' },
      { ...row('d', 'note:n1'), jpeg: 7 },
      { ...row('e', 'note:n1'), createdAt: 'soon' },
      null,
      'junk',
    ])!
    expect(got.map((p) => p.id)).toEqual(['ok', 'e'])
    expect(got[1].createdAt).toBe(1)
    expect(parsePhotos('x')).toBeNull()
  })

  it('knows the size a file adds', () => {
    expect(sizeInFile(900, false)).toBe(1200)
    expect(sizeInFile(900, true)).toBe(1600)
  })
})

describe('opening them', () => {
  const live = new Set(['contact:c1', 'contact:c2', 'note:n1'])

  it('adding: twice adds nothing, a person keeps the photo they have, caps hold', async () => {
    const mine = (await addPhoto('contact:c1', img(9)))!
    for (let i = 0; i < 5; i++) await addPhoto('note:n1', img(i))
    const file = [row('a', 'contact:c1'), row('b', 'contact:c2'), row('n1', 'note:n1'), row('n2', 'note:n1'), row('x', 'note:nobody')]
    const plan = await preparePhotos(file, live, 'merge', check)
    expect(plan.add.map((p) => p.id)).toEqual(['b', 'n1'])
    expect(plan.drop).toEqual([])
    await commitPhotos(plan)
    expect((await listPhotos('contact:c1')).map((p) => p.id)).toEqual([mine.id])
    expect((await preparePhotos(file, live, 'merge', check)).add).toEqual([])
  })

  it('replacing: the file’s take over, and what it replaces is deleted online too', async () => {
    const old = (await addPhoto('contact:c1', img(9)))!
    await putPhoto({ ...old, syncedAt: 5 })
    await commitPhotos(await preparePhotos([row('a', 'contact:c1')], live, 'replace', check))
    expect((await listPhotos('contact:c1')).map((p) => p.id)).toEqual(['a'])
    expect(await listGone()).toEqual([old.id])
  })

  it('a picture that will not open costs nobody the photo they had', async () => {
    const old = (await addPhoto('contact:c1', img(9)))!
    const plan = await preparePhotos([row('a', 'contact:c1')], live, 'replace', async () => {
      throw new Error('not a picture')
    })
    expect(plan).toEqual({ add: [], drop: [] })
    expect((await listPhotos('contact:c1')).map((p) => p.id)).toEqual([old.id])
  })
})
