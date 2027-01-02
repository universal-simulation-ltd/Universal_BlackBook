import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseBackup } from './backup'
import { fromTodo, type MoveWords } from './move'
import { normaliseNavButtons } from './navButtons'
import { fieldBrief, fieldLines, isTodoKind, toTemplates, type NoteTemplate } from './templates'
import { matchesTodo, toTodo } from './todos'

const buy: NoteTemplate = {
  id: 'todo-buy',
  name: 'To buy',
  fields: [
    { id: 'price', label: 'Price', type: 'number' },
    { id: 'link', label: 'Link', type: 'link' },
  ],
  createdAt: 1,
  updatedAt: 1,
}
const values = { price: '3.50', link: 'https://www.example.com/lamp?x=1' }
const lamp = { id: 'a', title: 'Lamp', details: 'Brass', tagIds: [], templateId: buy.id, fields: values, createdAt: 1, updatedAt: 1 }

/** The stores over an empty disk, with To buy in them. */
async function open() {
  vi.resetModules()
  const { useNoteStore } = await import('../stores/noteStore')
  const { useTodoStore, draftToKind } = await import('../stores/todoStore')
  await useNoteStore.getState().init()
  await useTodoStore.getState().init()
  await useNoteStore.getState().saveTemplate(buy)
  return { notes: useNoteStore, todos: useTodoStore, draftToKind }
}

describe('kinds of to-do (2027-01-02)', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory()
  })

  it('are told from note templates by their id, which survives reading', () => {
    expect(toTemplates([buy]).every(isTodoKind)).toBe(true)
    expect(isTodoKind({ id: 'tpl-book' })).toBe(false)
  })

  it('a to-do keeps its kind and values through the vault and a backup file', () => {
    expect(toTodo(lamp)).toMatchObject({ templateId: buy.id, fields: values })
    expect(toTodo({ ...lamp, templateId: 7, fields: { price: ' ' } })).not.toHaveProperty('fields')
    expect(parseBackup({ contacts: [], tags: [], todos: [lamp], pages: [] })?.todos[0]).toMatchObject({ templateId: buy.id, fields: values })
  })

  it('shows, copies, moves and finds the values', () => {
    expect(fieldBrief(lamp, buy, 'en')).toBe('3.50 · example.com')
    expect(fieldLines(lamp, buy)).toEqual(['Price: 3.50', `Link: ${values.link}`])
    expect(fromTodo(lamp, buy, {} as MoveWords).details).toBe(`Price: 3.50\nLink: ${values.link}\n\nBrass`)
    expect(matchesTodo(lamp, 'example.com', new Map())).toBe(true)
  })

  it('a nav button can open To-do on one', () => {
    expect(normaliseNavButtons([{ id: 'x', tab: 'todos', templateId: buy.id }])[0].templateId).toBe(buy.id)
  })

  it('saves the values, and editing it again keeps them', async () => {
    const { todos } = await open()
    await todos.getState().save({ title: 'Lamp', details: '', tagIds: [], templateId: buy.id, fields: { price: '3.50', link: '' } })
    const saved = todos.getState().todos[0]
    expect(saved).toMatchObject({ templateId: buy.id, fields: { price: '3.50' } })
    await todos.getState().setDone(saved.id, true)
    expect(todos.getState().todos[0].fields).toEqual({ price: '3.50' })
  })

  it('a new one of another kind is not hidden by the kind on show', async () => {
    const { todos } = await open()
    todos.getState().setKindFilter(buy.id)
    await todos.getState().save({ title: 'Ring Mum', details: '', tagIds: [] })
    expect(todos.getState().kindFilter).toBeNull()
  })

  it('changing kind in the form and back loses nothing', async () => {
    const { draftToKind } = await open()
    const draft = { title: 'Lamp', details: 'Brass', tagIds: [], templateId: buy.id, fields: { price: '3.50' } }
    const plain = draftToKind(draft, buy, null)
    expect(plain).toEqual({ title: 'Lamp', details: 'Brass\n\nPrice: 3.50', tagIds: [] })
    expect(draftToKind(plain, undefined, buy)).toEqual(draft)
  })

  it('deleting a kind moves its values into the text, and Undo puts them back', async () => {
    const { notes, todos } = await open()
    await todos.getState().save({ title: 'Lamp', details: '', tagIds: [], templateId: buy.id, fields: { price: '3.50' } })
    todos.getState().setKindFilter(buy.id)
    const undo = await notes.getState().removeTemplate(buy.id)
    expect(todos.getState().kindFilter).toBeNull()
    expect(todos.getState().todos[0].details).toBe('Price: 3.50')
    expect(todos.getState().todos[0]).not.toHaveProperty('templateId')
    await notes.getState().restoreTemplate(undo!)
    expect(todos.getState().todos[0]).toMatchObject({ details: '', templateId: buy.id, fields: { price: '3.50' } })
  })

  it('a field taken out of a kind moves only that value', async () => {
    const { notes, todos } = await open()
    await todos.getState().save({ title: 'Lamp', details: '', tagIds: [], templateId: buy.id, fields: values })
    await notes.getState().saveTemplate({ ...buy, fields: [buy.fields[1]] })
    expect(todos.getState().todos[0]).toMatchObject({ details: 'Price: 3.50', fields: { link: values.link } })
  })
})
