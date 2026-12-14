// The To-do store across a reload — same fresh-module-graph trick as
// book.test.ts: a new store over the same fake IndexedDB is a relaunch.

import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

async function reopen() {
  vi.resetModules()
  const { useTodoStore } = await import('./todoStore')
  await useTodoStore.getState().init()
  return useTodoStore
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  vi.resetModules()
})

const draft = (over = {}) => ({ title: 'Renew passport', details: '', tagIds: [] as string[], ...over })

describe('the to-do list', () => {
  it('survives a reload, done and all', async () => {
    const store = await reopen()
    await store.getState().save(draft({ due: '2026-10-01' }))
    const id = store.getState().todos[0].id
    await store.getState().setDone(id, true)
    const again = await reopen()
    expect(again.getState().todos).toEqual([expect.objectContaining({ id, due: '2026-10-01', doneAt: expect.any(Number) })])
  })

  it('a new tagged one filters the tab to its tags; an untagged one clears it', async () => {
    const store = await reopen()
    await store.getState().save(draft({ tagIds: ['a', 'b'] }))
    expect(store.getState().tagFilter).toEqual(['a', 'b'])
    await store.getState().save(draft({ title: 'Plain' }))
    expect(store.getState().tagFilter).toEqual([])
  })

  it('clears done ones and forgets a deleted tag', async () => {
    const store = await reopen()
    await store.getState().save(draft({ tagIds: ['x'] }))
    await store.getState().save(draft({ title: 'Done one' }))
    await store.getState().setDone(store.getState().todos[1].id, true)
    await store.getState().clearDone()
    await store.getState().dropTag('x')
    const again = await reopen()
    expect(again.getState().todos.map((t) => [t.title, t.tagIds])).toEqual([['Renew passport', []]])
  })

  it('deleting a tag in the book strips it from to-dos', async () => {
    vi.resetModules()
    const { useBookStore } = await import('./bookStore')
    const { useTodoStore } = await import('./todoStore')
    await useBookStore.getState().init()
    await useTodoStore.getState().init()
    const tag = useBookStore.getState().tags[0]
    await useTodoStore.getState().save(draft({ tagIds: [tag.id] }))
    await useBookStore.getState().removeTag(tag.id)
    expect(useTodoStore.getState().todos[0].tagIds).toEqual([])
  })

  it('snoozes and wakes, across a reload; a group with nothing in it is an ordinary to-do', async () => {
    const store = await reopen()
    await store.getState().save(draft({ items: [{ id: 'i', title: '  ' }] }))
    const id = store.getState().todos[0].id
    expect(store.getState().todos[0]).not.toHaveProperty('items')
    await store.getState().snooze([id], '2099-01-01')
    let again = await reopen()
    expect(again.getState().todos[0].snoozedUntil).toBe('2099-01-01')
    await again.getState().snooze([id], undefined)
    again = await reopen()
    expect(again.getState().todos[0]).not.toHaveProperty('snoozedUntil')
  })
})

describe('adding an item from the list (2026-11-22)', () => {
  it('goes on the end, unticked, survives a reload and reopens a done group', async () => {
    const store = await reopen()
    await store.getState().save(draft({ title: 'Shopping', items: [{ id: 'a', title: 'Bread' }] }))
    const id = store.getState().todos[0].id
    await store.getState().setDone(id, true)
    expect(store.getState().todos[0].doneAt).toEqual(expect.any(Number))
    await store.getState().addItem(id, ' Milk ')
    const again = await reopen()
    const group = again.getState().todos[0]
    expect(group.doneAt).toBeUndefined()
    expect(group.items).toEqual([
      { id: 'a', title: 'Bread', doneAt: expect.any(Number) },
      { id: expect.any(String), title: 'Milk' },
    ])
  })

  it('does nothing for blank text or a missing one', async () => {
    const store = await reopen()
    await store.getState().save(draft({ title: 'Group', items: [] }))
    await store.getState().save(draft({ title: 'Plain' }))
    const before = store.getState().todos
    await store.getState().addItem(before[0].id, '   ')
    await store.getState().addItem(before[1].id, '   ')
    await store.getState().addItem('gone', 'Nope')
    expect(store.getState().todos).toBe(before)
  })

  it("makes an ordinary to-do a group with its first item", async () => {
    const store = await reopen()
    await store.getState().save(draft({ title: 'Plain' }))
    const id = store.getState().todos[0].id
    await store.getState().addItem(id, ' First ')
    expect(store.getState().todos[0].items?.map((i) => i.title)).toEqual(['First'])
  })
})

describe('Fine-tune saves as it closes (2026-11-22)', () => {
  const start = { id: 't1', title: 'Shopping', details: '', due: undefined, tagIds: ['a'], items: [{ id: 'i', title: 'Bread' }] }

  it('nothing changed: nothing to save, whatever order or blanks the draft has', async () => {
    const { draftChanged, draftOnClose } = await import('./todoStore')
    const same = { tagIds: ['a'], items: [{ id: 'i', title: 'Bread' }], details: '', title: 'Shopping', id: 't1', snoozedUntil: undefined, daily: undefined }
    expect(draftChanged(start, same)).toBe(false)
    expect(draftOnClose(start, same)).toBeNull()
    // An emptied group is no group, the same as one that never was.
    expect(draftChanged({ ...start, items: undefined }, { ...start, items: [] })).toBe(false)
  })

  it('a change is saved as it stands', async () => {
    const { draftOnClose } = await import('./todoStore')
    const now = { ...start, details: 'Before Friday', daily: true }
    expect(draftOnClose(start, now)).toEqual(now)
  })

  it('a rubbed-out name keeps the old one', async () => {
    const { draftOnClose } = await import('./todoStore')
    expect(draftOnClose(start, { ...start, title: '  ' })).toBeNull()
    expect(draftOnClose(start, { ...start, title: '', details: 'x' })).toEqual({ ...start, title: 'Shopping', details: 'x' })
  })
})

describe('editing an item in the list (2026-11-23)', () => {
  it('renames, takes out on blank and puts back, across a reload', async () => {
    const store = await reopen()
    await store.getState().save(draft({ title: 'Shopping', items: [{ id: 'a', title: 'Bread' }, { id: 'b', title: 'Milk' }] }))
    const id = store.getState().todos[0].id
    await store.getState().renameItem(id, 'a', 'Rolls')
    await store.getState().renameItem(id, 'b', '')
    let again = await reopen()
    expect(again.getState().todos[0].items).toEqual([{ id: 'a', title: 'Rolls' }])
    await again.getState().putItemBack(id, { id: 'b', title: 'Milk' }, 1)
    again = await reopen()
    expect(again.getState().todos[0].items!.map((i) => i.title)).toEqual(['Rolls', 'Milk'])
  })
})

describe('the matrix (2026-12-09)', () => {
  it('saves the marks from the form and moves several to a box, across a reload', async () => {
    const store = await reopen()
    await store.getState().save(draft({ title: 'A', urgent: true, important: true }))
    await store.getState().save(draft({ title: 'B' }))
    expect(store.getState().todos[0]).toMatchObject({ urgent: true, important: true })
    const ids = store.getState().todos.map((t) => t.id)
    await store.getState().setQuadrant(ids, 'plan')
    const again = await reopen()
    for (const t of again.getState().todos) {
      expect(t.important).toBe(true)
      expect(t).not.toHaveProperty('urgent')
    }
  })
})

describe('Keep ongoing from the Priority popup (2026-12-10)', () => {
  it('turns on for several at once, takes Renew daily off, survives a reload and turns off again', async () => {
    const store = await reopen()
    await store.getState().save(draft({ title: 'Acme' }))
    await store.getState().save(draft({ title: 'Gym', daily: true }))
    const ids = store.getState().todos.map((t) => t.id)
    await store.getState().setOngoing(ids, true)
    const again = await reopen()
    for (const t of again.getState().todos) {
      expect(t.ongoing).toBe(true)
      expect(t).not.toHaveProperty('daily')
    }
    await again.getState().setOngoing([ids[0]], false)
    expect(again.getState().todos.find((t) => t.id === ids[0])).not.toHaveProperty('ongoing')
  })
})
