import { describe, expect, it } from 'vitest'
import { keepKinds, keepMeals } from './keepNew'
import { baseOf, mergeVault } from './syncMerge'
import type { Todo } from './todos'

const lamp: Todo = { id: 'a', title: 'Lamp', details: '', tagIds: [], templateId: 'todo-buy', fields: { price: '3.50' }, createdAt: 1, updatedAt: 5 }
const { templateId: _t, fields: _f, ...stripped } = lamp
void _t
void _f

describe('an older phone build saving the online copy', () => {
  it('does not take the kind and values off a to-do it never changed', () => {
    const online = keepKinds([stripped], [lamp])
    expect(online).toEqual([lamp])
    // Through the three-way merge too, which would otherwise take the online one.
    const base = baseOf({ contacts: [], tags: [], todos: [lamp] })
    expect(mergeVault(base, { contacts: [], tags: [], todos: [lamp] }, { contacts: [], tags: [], todos: online }).merged.todos).toEqual([lamp])
  })

  it('a to-do really changed since is taken as it is', () => {
    const plain = { ...stripped, details: 'Price: 3.50', updatedAt: 9 }
    expect(keepKinds([plain], [lamp])).toEqual([plain])
  })

  it('keeps what goes with a dinner, and its shopping marks', () => {
    const night = { id: 'night:2027-01-02', text: 'Burgers', buy: true as const, items: [{ id: 'i', text: 'Sweetcorn', buy: true as const }], more: [{ id: 'm', text: 'Soup' }], updatedAt: 3 }
    expect(keepMeals([{ id: night.id, text: 'Burgers', updatedAt: 3 }], [night])).toEqual([night])
    expect(keepMeals([{ id: night.id, text: 'Pizza', updatedAt: 4 }], [night])[0]).not.toHaveProperty('items')
  })
})
