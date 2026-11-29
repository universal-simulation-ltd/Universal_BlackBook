// The clean-up wired to the lists (photoStore): deleting a to-do bins its
// photos and its lines' photos; Undo brings them back.

import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, it, vi } from 'vitest'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  vi.resetModules()
})

const until = async (check: () => Promise<boolean> | boolean) => {
  for (let i = 0; i < 100; i++) {
    if (await check()) return
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('timed out')
}

describe('photo clean-up follows the lists', () => {
  it('a deleted to-do takes its photos with it, and Undo brings them back', async () => {
    const { useTodoStore } = await import('./todoStore')
    const { usePlaceStore } = await import('./placeStore')
    const { useNoteStore } = await import('./noteStore')
    const { usePhotoStore } = await import('./photoStore')
    const { addPhoto, photoCounts, photoOwner } = await import('../lib/photos')
    await Promise.all([useTodoStore.getState().init(), usePlaceStore.getState().init(), useNoteStore.getState().init()])
    await useTodoStore.getState().save({ title: 'Shopping', details: '', tagIds: [], items: [{ id: 'i1', title: 'Milk' }] })
    // A second to-do: the sweep never bins from an empty book (photos.ts).
    await useTodoStore.getState().save({ title: 'Call Mum', details: '', tagIds: [] })
    const todo = useTodoStore.getState().todos.find((x) => x.title === 'Shopping')!
    const blob = new Blob(['x'], { type: 'image/jpeg' })
    await addPhoto(photoOwner('todo', todo.id), { blob, width: 1, height: 1 })
    await addPhoto(photoOwner('item', todo.id, todo.items![0].id), { blob, width: 1, height: 1 })
    usePhotoStore.getState().init()
    await until(async () => Object.keys(usePhotoStore.getState().counts).length === 2)

    await useTodoStore.getState().remove(todo.id)
    await until(async () => Object.keys(await photoCounts()).length === 0)
    await until(() => Object.keys(usePhotoStore.getState().counts).length === 0)

    await useTodoStore.getState().restore(todo)
    await until(async () => Object.keys(await photoCounts()).length === 2)
  })
})
