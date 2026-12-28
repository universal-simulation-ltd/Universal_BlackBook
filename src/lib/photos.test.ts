// Photos kept on this device (photos.ts): their own database, the per-item
// cap, and the sweep that bins a deleted record's photos, gives them back on
// Undo, and purges them a minute later.

import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addPhoto,
  deletePhoto,
  fitWithin,
  listPhotos,
  liveOwners,
  PHOTO_BIN_MS,
  PHOTOS_PER_ITEM,
  photoCounts,
  photoOwner,
  purgeBinned,
  putPhoto,
  listGone,
  resetPhotoDbForTests,
  restorePhoto,
  sweepPhotos,
  wipePhotos,
} from './photos'

const img = (n = 1) => ({ blob: new Blob([`jpeg-${n}`], { type: 'image/jpeg' }), width: 10, height: 8 })

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  resetPhotoDbForTests()
})

describe('photo owners', () => {
  it('names each kind of record, a line by its to-do and itself', () => {
    expect(photoOwner('todo', 't1')).toBe('todo:t1')
    expect(photoOwner('item', 't1', 'i1')).toBe('item:t1:i1')
    expect(photoOwner('place', 'p1')).toBe('place:p1')
    expect(photoOwner('note', 'n1')).toBe('note:n1')
  })

  it('lists every owner the book has, lines included', () => {
    const live = liveOwners({ todos: [{ id: 't1', items: [{ id: 'i1' }] }, { id: 't2' }], places: [{ id: 'p1' }], notes: [{ id: 'n1' }], contacts: [{ id: 'c1' }], families: [{ id: 'f1' }] })
    expect([...live].sort()).toEqual(['contact:c1', 'family:f1', 'item:t1:i1', 'note:n1', 'place:p1', 'todo:t1', 'todo:t2'])
  })
})

describe('keeping photos', () => {
  it('keeps them in a database of its own, never in the book’s', async () => {
    await addPhoto('todo:t1', img())
    const names = (await indexedDB.databases()).map((d) => d.name)
    expect(names).toContain('blackbook-photos')
    expect(names).not.toContain('blackbook')
  })

  it('lists an owner’s photos oldest first and counts them', async () => {
    await addPhoto('todo:t1', img(1), 100)
    await addPhoto('todo:t1', img(2), 50)
    await addPhoto('note:n1', img(3), 75)
    expect((await listPhotos('todo:t1')).map((p) => p.createdAt)).toEqual([50, 100])
    expect(await photoCounts()).toEqual({ 'todo:t1': 2, 'note:n1': 1 })
  })

  it('stops at the per-item cap', async () => {
    for (let i = 0; i < PHOTOS_PER_ITEM; i++) expect(await addPhoto('place:p1', img(i))).not.toBeNull()
    expect(await addPhoto('place:p1', img(99))).toBeNull()
    expect(await listPhotos('place:p1')).toHaveLength(PHOTOS_PER_ITEM)
  })

  it('deletes one, and Undo puts it back', async () => {
    const p = (await addPhoto('note:n1', img()))!
    const was = await deletePhoto(p.id)
    expect(await listPhotos('note:n1')).toHaveLength(0)
    await restorePhoto(was!)
    expect((await listPhotos('note:n1')).map((x) => x.id)).toEqual([p.id])
  })

  it('wipes them all with the device', async () => {
    await addPhoto('todo:t1', img())
    await wipePhotos()
    expect(await photoCounts()).toEqual({})
  })
})

describe('a person’s or a family’s one photo', () => {
  it('a new one takes the old one’s place, and the old one goes online too', async () => {
    const first = (await addPhoto('contact:c1', img(1), 1))!
    await putPhoto({ ...first, syncedAt: 5 })
    const second = (await addPhoto('contact:c1', img(2), 2))!
    expect((await listPhotos('contact:c1')).map((p) => p.id)).toEqual([second.id])
    expect(await listGone()).toEqual([first.id])
  })

  it('goes with the person, and Undo brings it back', async () => {
    await addPhoto('contact:c1', img())
    await sweepPhotos(new Set(['note:n1']), 1000)
    expect(await photoCounts()).toEqual({})
    await sweepPhotos(new Set(['note:n1', 'contact:c1']), 2000)
    expect(await photoCounts()).toEqual({ 'contact:c1': 1 })
  })
})

describe('clean-up after deletes', () => {
  it('leaves alone a kind of owner it has not heard of (a newer build’s)', async () => {
    await addPhoto('robot:r1', img())
    expect(await sweepPhotos(new Set(['note:n1']), 1000)).toBe(false)
  })

  it('bins the photos of a deleted record, and Undo (the record back) unbins them', async () => {
    await addPhoto('todo:t1', img(1))
    await addPhoto('item:t1:i1', img(2))
    await addPhoto('note:n1', img(3))
    // The to-do (and with it its line) deleted; the note still here.
    expect(await sweepPhotos(new Set(['note:n1']), 1000)).toBe(true)
    expect(await photoCounts()).toEqual({ 'note:n1': 1 })
    // Undo: the to-do is back.
    await sweepPhotos(new Set(['note:n1', 'todo:t1', 'item:t1:i1']), 2000)
    expect(await photoCounts()).toEqual({ 'todo:t1': 1, 'item:t1:i1': 1, 'note:n1': 1 })
  })

  it('purges binned photos only after the bin time', async () => {
    await addPhoto('todo:t1', img())
    await addPhoto('note:n1', img())
    await sweepPhotos(new Set(['note:n1']), 1000)
    expect(await purgeBinned(1000 + PHOTO_BIN_MS - 1)).toBe(0)
    expect(await purgeBinned(1000 + PHOTO_BIN_MS)).toBe(1)
    // Gone for good: the record coming back now brings no photo.
    await sweepPhotos(new Set(['note:n1', 'todo:t1']), 1000 + PHOTO_BIN_MS + 1)
    expect(await photoCounts()).toEqual({ 'note:n1': 1 })
  })

  it('never bins anything from an empty book (still loading, or a failed read)', async () => {
    await addPhoto('todo:t1', img())
    expect(await sweepPhotos(new Set(), 1000)).toBe(false)
    expect(await purgeBinned(1000 + PHOTO_BIN_MS * 10)).toBe(0)
    expect(await photoCounts()).toEqual({ 'todo:t1': 1 })
  })
})

describe('size on the way in', () => {
  it('fits the longest edge, keeps the shape and never enlarges', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  })
})
