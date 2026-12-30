// Move with the Places tab (2026-11-19): a place becomes a person and back,
// and Undo puts it all as it was. Same fresh-store trick as todo.test.ts.

import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  vi.resetModules()
})

async function stores() {
  const { useBookStore } = await import('./bookStore')
  const { usePlaceStore } = await import('./placeStore')
  const { useNoteStore } = await import('./noteStore')
  const { moveItems, undoMove } = await import('./move')
  const { makeTranslator } = await import('../i18n')
  await useBookStore.getState().init()
  await usePlaceStore.getState().init()
  await useNoteStore.getState().init()
  return { useBookStore, usePlaceStore, useNoteStore, moveItems, undoMove, t: makeTranslator('en') }
}

describe('Move and the Places tab', () => {
  it('a place becomes a person with its phone and address, and Undo brings it back', async () => {
    const { useBookStore, usePlaceStore, moveItems, undoMove, t } = await stores()
    await usePlaceStore.getState().save({ name: 'The Crown', location: { city: 'Leeds', country: 'GB' }, phone: '0113 000', website: 'crown.example', details: 'Quiz night', tagIds: [] })
    const id = usePlaceStore.getState().places[0].id
    const done = await moveItems('places', 'contacts', [id], t)
    expect(usePlaceStore.getState().places).toEqual([])
    const person = useBookStore.getState().contacts.find((c) => c.name === 'The Crown')!
    expect(person).toMatchObject({ phone: '0113 000', location: { city: 'Leeds', country: 'GB' } })
    expect(person.notes).toBe('crown.example\n\nQuiz night')
    await undoMove(done!)
    expect(usePlaceStore.getState().places.map((p) => p.id)).toEqual([id])
    expect(useBookStore.getState().contacts.some((c) => c.name === 'The Crown')).toBe(false)
  })

  it('a note becomes a place named by its title, its address kept', async () => {
    const { usePlaceStore, useNoteStore, moveItems, t } = await stores()
    const now = Date.now()
    await useNoteStore.getState().restoreMany([{ id: 'n1', title: 'Gran’s', details: 'Green door', location: { place: 'Gran’s', street: '2 Elm Rd', city: 'York', country: 'GB' }, createdAt: now, updatedAt: now }])
    await moveItems('notes', 'places', ['n1'], t)
    expect(usePlaceStore.getState().places).toEqual([
      expect.objectContaining({ name: 'Gran’s', details: 'Green door', location: { street: '2 Elm Rd', city: 'York', country: 'GB' } }),
    ])
    expect(useNoteStore.getState().notes.some((n) => n.id === 'n1')).toBe(false)
  })

  it('links a person to a place and unlinks them; the form never drops a link', async () => {
    const { usePlaceStore } = await stores()
    await usePlaceStore.getState().save({ name: 'Gym', phone: '', website: '', details: '', tagIds: [] })
    const id = usePlaceStore.getState().places[0].id
    await usePlaceStore.getState().setContact(id, 'c1', true)
    await usePlaceStore.getState().setContact(id, 'c1', true)
    expect(usePlaceStore.getState().places[0].contactIds).toEqual(['c1'])
    await usePlaceStore.getState().save({ id, name: 'The gym', phone: '', website: '', details: '', tagIds: [] })
    expect(usePlaceStore.getState().places[0].contactIds).toEqual(['c1'])
    await usePlaceStore.getState().setContact(id, 'c1', false)
    expect(usePlaceStore.getState().places[0]).not.toHaveProperty('contactIds')
  })
})

describe('Move and photos', () => {
  const pic = (n: number) => ({ blob: new Blob([String(n)]), width: 1, height: 1 })
  const ids = (xs: { createdAt: number }[]) => xs.map((x) => x.createdAt)

  it('a note keeps all its photos as a place, and Undo gives them back', async () => {
    const { useNoteStore, usePlaceStore, moveItems, undoMove, t } = await stores()
    const { addPhoto, listPhotos } = await import('../lib/photos')
    await useNoteStore.getState().restoreMany([{ id: 'n1', title: 'Door', details: '', createdAt: 1, updatedAt: 1 }])
    await addPhoto('note:n1', pic(1), 1)
    await addPhoto('note:n1', pic(2), 2)
    const done = await moveItems('notes', 'places', ['n1'], t)
    const place = `place:${usePlaceStore.getState().places[0].id}`
    expect(ids(await listPhotos(place))).toEqual([1, 2])
    expect(await listPhotos('note:n1')).toEqual([])
    await undoMove(done!)
    expect(ids(await listPhotos('note:n1'))).toEqual([1, 2])
    expect(await listPhotos(place)).toEqual([])
  })

  it("a to-do's lines' photos come too, past the six that can be added, and Undo puts each on its own line", async () => {
    const { useNoteStore, moveItems, undoMove, t } = await stores()
    const { useTodoStore } = await import('./todoStore')
    const { addPhoto, listPhotos } = await import('../lib/photos')
    await useTodoStore.getState().init()
    await useTodoStore.getState().replace([{ id: 't1', title: 'Fix', details: '', tagIds: [], items: [{ id: 'a', title: 'Tap' }, { id: 'b', title: 'Roof' }], createdAt: 1, updatedAt: 1 }])
    for (let n = 1; n <= 6; n++) await addPhoto('todo:t1', pic(n), n)
    await addPhoto('item:t1:a', pic(7), 7)
    await addPhoto('item:t1:b', pic(8), 8)
    const done = await moveItems('todos', 'notes', ['t1'], t)
    const note = useNoteStore.getState().notes.find((n) => n.title === 'Fix')!
    expect(ids(await listPhotos(`note:${note.id}`))).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    await undoMove(done!)
    expect(await listPhotos('todo:t1')).toHaveLength(6)
    expect(ids(await listPhotos('item:t1:a'))).toEqual([7])
    expect(ids(await listPhotos('item:t1:b'))).toEqual([8])
  })

  it('a person takes the first photo; the clean-up bins only what was left behind', async () => {
    const { useBookStore, usePlaceStore, moveItems, t } = await stores()
    const { addPhoto, listPhotos, sweepPhotos } = await import('../lib/photos')
    const { liveNow } = await import('./photoStore')
    await usePlaceStore.getState().save({ name: 'The Crown', phone: '', website: '', details: '', tagIds: [] })
    const id = usePlaceStore.getState().places[0].id
    await addPhoto(`place:${id}`, pic(1), 1)
    await addPhoto(`place:${id}`, pic(2), 2)
    await moveItems('places', 'contacts', [id], t)
    const person = useBookStore.getState().contacts.find((c) => c.name === 'The Crown')!
    await sweepPhotos(liveNow())
    expect(ids(await listPhotos(`contact:${person.id}`))).toEqual([1])
    expect(await listPhotos(`place:${id}`)).toEqual([])
  })

  it('a photo already online is deleted there and goes up again under its new record', async () => {
    const { useNoteStore, moveItems, t } = await stores()
    const { addPhoto, allPhotos, listGone, putPhoto } = await import('../lib/photos')
    await useNoteStore.getState().restoreMany([{ id: 'n1', title: 'Door', details: '', createdAt: 1, updatedAt: 1 }])
    const photo = (await addPhoto('note:n1', pic(1), 1))!
    await putPhoto({ ...photo, syncedAt: 5 })
    await moveItems('notes', 'places', ['n1'], t)
    expect(await listGone()).toEqual([photo.id])
    const [moved] = await allPhotos()
    expect(moved.id).not.toBe(photo.id)
    expect(moved.syncedAt).toBeUndefined()
  })
})
