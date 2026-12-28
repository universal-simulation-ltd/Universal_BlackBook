import { describe, expect, it } from 'vitest'
import { joinFamily, mergeFamilies, toFamilies, type Family } from './families'
import { baseOf, mergeVault } from './syncMerge'

const fam = (over: Partial<Family> = {}): Family => ({ id: 'f1', name: 'The Smiths', contactIds: ['a'], createdAt: 1, updatedAt: 1, ...over })
const book = (families?: Family[]) => ({ contacts: [], tags: [], ...(families && { families }) })

describe('families', () => {
  it('reads what it can and drops the rest', () => {
    expect(toFamilies([fam(), fam(), null, { name: 'no id' }, { id: 'f2', contactIds: 'x' }])).toEqual([fam(), { id: 'f2', name: '', contactIds: [], createdAt: 0, updatedAt: 0 }])
    expect(toFamilies(undefined)).toEqual([])
  })

  it('merges by id, the newer edit winning', () => {
    const mine = fam({ name: 'Smith', updatedAt: 2 })
    expect(mergeFamilies([fam(), fam({ id: 'f2' })], [mine, fam({ id: 'f3' })]).map((f) => [f.id, f.name])).toEqual([['f1', 'Smith'], ['f2', 'The Smiths'], ['f3', 'The Smiths']])
  })

  it('keeps the people both sides added, and the newer name', () => {
    expect(joinFamily(fam({ contactIds: ['a', 'b'], updatedAt: 3 }), fam({ name: 'Smiths', contactIds: ['a', 'c'], updatedAt: 2 }))).toMatchObject({ name: 'The Smiths', contactIds: ['a', 'b', 'c'] })
  })

  it('one changed on two devices is joined without asking', () => {
    const r = mergeVault(baseOf(book([fam()])), book([fam({ contactIds: ['a', 'b'], updatedAt: 2 })]), book([fam({ contactIds: ['a', 'c'], updatedAt: 3 })]))
    expect(r.conflicts).toEqual([])
    expect(new Set(r.merged.families![0].contactIds)).toEqual(new Set(['a', 'b', 'c']))
  })

  it('an online copy from an older build says nothing about them', () => {
    expect(mergeVault(baseOf(book([fam()])), book([fam()]), book()).merged.families).toEqual([fam()])
  })
})
