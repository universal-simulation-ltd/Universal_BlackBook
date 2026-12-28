import { describe, expect, it } from 'vitest'
import { recentLocations } from './recentLocations'

const crown = { street: '1 High St', city: 'Leeds', country: 'GB' }

describe('recentLocations', () => {
  it('gives the newest few, leaving out anything short of a town', () => {
    const got = recentLocations(
      [
        { location: { city: 'York' }, updatedAt: 1 },
        { location: { country: 'GB' }, updatedAt: 9 },
        { location: { city: 'Hull' }, updatedAt: 3 },
        { updatedAt: 8 },
        { location: { city: 'Bath' }, updatedAt: 2 },
      ],
      'en',
      2,
    )
    expect(got.map((r) => r.title)).toEqual(['Hull', 'Bath'])
  })

  it('shows one address once, with the name an older entry gave it', () => {
    const place = { name: 'The Crown', location: crown, updatedAt: 1 }
    const got = recentLocations([place, { location: { ...crown, street: '1 high st ' }, updatedAt: 5 }], 'en')
    expect(got).toHaveLength(1)
    expect(got[0]).toMatchObject({ title: 'The Crown', fill: { place: 'The Crown', city: 'Leeds' } })
    // The place itself is not written to.
    expect(place.location).toEqual(crown)
  })
})
