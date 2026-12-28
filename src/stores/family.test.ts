import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { loadContacts } from '../lib/store'
import { useBookStore } from './bookStore'
import { useFamilyStore } from './familyStore'

describe('a new person with nothing typed yet', () => {
  it('is kept, on disk too, once they are in a family', async () => {
    await useBookStore.getState().init()
    await useFamilyStore.getState().init()
    await useBookStore.getState().newContact()
    const id = useBookStore.getState().viewing!
    await useFamilyStore.getState().create('The Smiths', [id])
    useBookStore.getState().view(null)
    await new Promise((r) => setTimeout(r, 50))
    expect((await loadContacts()).map((c) => c.id)).toContain(id)
  })

  it('still goes when they are in none', async () => {
    await useBookStore.getState().newContact()
    const id = useBookStore.getState().viewing!
    useBookStore.getState().view(null)
    expect(useBookStore.getState().contacts.map((c) => c.id)).not.toContain(id)
  })
})
