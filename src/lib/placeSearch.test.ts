import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseTowns, setGeoData } from './geo'
import { foundPlace, nearestFromList, reverseUrl, searchPlaces, searchUrl, streetAt, type Nearest, type PhotonFeature } from './placeSearch'

// What Photon answered for "Farnham Sea Cadets" on 2026-12-10 (trimmed).
const CADETS: PhotonFeature = {
  geometry: { coordinates: [-0.7781, 51.2245] },
  properties: {
    name: 'Farnham, Fleet & Aldershot Sea Cadets',
    type: 'house',
    street: 'Lower Weybourne Lane',
    postcode: 'GU9 9LG',
    city: 'Farnham',
    county: 'Surrey',
    state: 'England',
    country: 'United Kingdom',
    countrycode: 'GB',
  },
}
const STREET: PhotonFeature = {
  geometry: { coordinates: [-0.7987, 51.2148] },
  properties: { name: 'Borelli Yard', type: 'street', postcode: 'GU9 7NU', city: 'Waverley', district: 'Farnham', county: 'Surrey', country: 'United Kingdom', countrycode: 'GB' },
}
const LIST: Nearest = () => ({ city: 'Farnham', county: 'Surrey', country: 'GB' })
const NO_LIST: Nearest = () => null

describe('foundPlace', () => {
  it('a named place: its name as the Place, the road and postcode as the Street, the town from the list', () => {
    const f = foundPlace(CADETS, LIST)
    expect(f.fill).toEqual({ place: 'Farnham, Fleet & Aldershot Sea Cadets', street: 'Lower Weybourne Lane\nGU9 9LG', city: 'Farnham', county: 'Surrey', country: 'GB' })
    expect(f.title).toBe('Farnham, Fleet & Aldershot Sea Cadets')
    expect(f.detail).toBe('Lower Weybourne Lane, Farnham, GU9 9LG, United Kingdom')
  })
  it("a street: no Place, the street's name as the Street", () => {
    expect(foundPlace(STREET, LIST).fill).toEqual({ street: 'Borelli Yard\nGU9 7NU', city: 'Farnham', county: 'Surrey', country: 'GB' })
  })
  it("the list not loaded: Photon's own area, the country as its code", () => {
    expect(foundPlace(STREET, NO_LIST).fill).toMatchObject({ city: 'Waverley', county: 'Surrey', country: 'GB' })
  })
  it('a town: no Place and no Street', () => {
    const town = foundPlace({ geometry: { coordinates: [0, 51] }, properties: { name: 'Farnham', type: 'city', countrycode: 'GB' } }, LIST)
    expect(town.fill).toEqual({ city: 'Farnham', county: 'Surrey', country: 'GB' })
  })
})

describe('nearestFromList', () => {
  it("the town Photon names wins over a nearer village, when it is close", () => {
    const file = (f: string) => readFileSync(new URL(`../../public/geo/${f}`, import.meta.url), 'utf8')
    setGeoData({ countries: JSON.parse(file('countries.json')), divisions: JSON.parse(file('divisions.json')), towns: parseTowns(file('cities.tsv')) })
    expect(nearestFromList(51.2245, -0.7781)?.city).toBe('Hale') // the list alone: the village next door
    // The Sea Cadets: the list's nearest town is Hale; the address says Farnham.
    const named = nearestFromList(51.2245, -0.7781, { names: ['Farnham'], country: 'GB' })
    expect(named?.city).toBe('Farnham')
    // A same-named town far away is not taken.
    const far = nearestFromList(51.2245, -0.7781, { names: ['Paris'], country: 'FR' })
    expect(far?.city).not.toBe('Paris')
  })
})

describe('urls', () => {
  it('search: the words, six results, the language when Photon has it', () => {
    const u = new URL(searchUrl(' Farnham Sea Cadets ', 'en-GB'))
    expect(u.origin + u.pathname).toBe('https://photon.komoot.io/api/')
    expect(u.searchParams.get('q')).toBe('Farnham Sea Cadets')
    expect(u.searchParams.get('limit')).toBe('6')
    expect(u.searchParams.get('lang')).toBe('en')
    expect(new URL(searchUrl('x y z', 'tr')).searchParams.has('lang')).toBe(false)
  })
  it('reverse: the street layer, the position to five places', () => {
    const u = new URL(reverseUrl(51.214812345, -0.798712345))
    expect(u.pathname).toBe('/reverse')
    expect(u.searchParams.get('layer')).toBe('street')
    expect(u.searchParams.get('lat')).toBe('51.21481')
    expect(u.searchParams.get('lon')).toBe('-0.79871')
  })
})

describe('network', () => {
  afterEach(() => vi.unstubAllGlobals())
  const answer = (features: PhotonFeature[]) => vi.fn(async () => new Response(JSON.stringify({ features }), { status: 200 }))

  it('under three letters asks nothing', async () => {
    const fetch = answer([CADETS])
    vi.stubGlobal('fetch', fetch)
    expect(await searchPlaces('Fa', 'en', undefined, LIST)).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
  })
  it('the same result twice is listed once', async () => {
    vi.stubGlobal('fetch', answer([CADETS, CADETS, STREET]))
    const list = await searchPlaces('Farnham Sea Cadets', 'en', undefined, LIST)
    expect(list.map((f) => f.title)).toEqual(['Farnham, Fleet & Aldershot Sea Cadets', 'Borelli Yard'])
  })
  it('a refused search throws, so the box can say so', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 503 })))
    await expect(searchPlaces('Farnham Sea Cadets', 'en', undefined, LIST)).rejects.toThrow()
  })
  it('where I am: the nearest street from Photon, the town from the list', async () => {
    vi.stubGlobal('fetch', answer([STREET]))
    expect(await streetAt(51.2148, -0.7987, LIST)).toEqual({ street: 'Borelli Yard\nGU9 7NU', city: 'Farnham', county: 'Surrey', country: 'GB' })
  })
  it('where I am, offline: the town alone', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    expect(await streetAt(51.2148, -0.7987, LIST)).toEqual({ city: 'Farnham', county: 'Surrey', country: 'GB' })
  })
})
