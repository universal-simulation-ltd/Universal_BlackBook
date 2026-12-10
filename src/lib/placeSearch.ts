// Find a place by name or address, and the street you are standing in (James,
// 2026-12-10: "for the location, is it possible to have a basic search? … I
// wanted to search for Farnham Sea Cadet, but I didn't know what the exact
// address was", and "a button … which then takes your location from the GPS
// and puts the nearest street").
//
// Photon (https://photon.komoot.io), komoot's free search over OpenStreetMap:
// no key, no account. ⚠️ This is the one part of the location boxes that asks
// a server: the words typed into the search box, and for "Use where I am" the
// position, go to photon.komoot.io, only when asked (PRIVACY.md). Everything
// else (City, County, Country) still comes from BlackBook's own list on the
// device, so a found place fills the boxes the same way a typed one does.

import { nearestTown, townFills, townOf, type Location } from './geo'

export const PHOTON = 'https://photon.komoot.io'

/** One of Photon's GeoJSON features, the parts used here. */
export interface PhotonFeature {
  geometry?: { coordinates?: [number, number] }
  properties: {
    name?: string
    type?: string
    housenumber?: string
    street?: string
    postcode?: string
    locality?: string
    district?: string
    city?: string
    county?: string
    state?: string
    country?: string
    countrycode?: string
  }
}

/** A search result: what the list shows, and what picking it fills in. */
export interface FoundPlace {
  title: string
  detail: string
  fill: Location
}

/** What Photon calls the area, to look for in the list first: smallest-useful first. */
export interface AreaHint {
  names: string[]
  country?: string
}

/** City, County and Country for a position, from the device's own list (null when it has not loaded). */
export type Nearest = (lat: number, lng: number, hint?: AreaHint) => Pick<Location, 'city' | 'county' | 'country'> | null

/** Within this many km, a town Photon names is the place's town. */
const NAMED_TOWN_KM = 15

function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180
  const dx = (bLng - aLng) * Math.cos(((aLat + bLat) / 2) * rad) * 111.32
  const dy = (bLat - aLat) * 110.57
  return Math.hypot(dx, dy)
}

/**
 * The town Photon names, when the list has it close by; else the list's
 * nearest town. The nearest alone picked a village beside the place (Hale
 * for the Farnham Sea Cadets, tried 2026-12-10), where the address says
 * Farnham.
 */
export const nearestFromList: Nearest = (lat, lng, hint) => {
  for (const name of hint?.names ?? []) {
    const named = townOf({ city: name, country: hint?.country })
    if (named && km(lat, lng, named.lat, named.lng) <= NAMED_TOWN_KM) return townFills(named)
  }
  const town = nearestTown(lat, lng)
  return town ? townFills(town) : null
}

function hintOf(p: PhotonFeature['properties']): AreaHint {
  // Photon's `district` is the town where `city` is the borough (Farnham in
  // Waverley); `locality` is a part of town (Fairfield).
  const names = [p.district, p.city, p.locality].filter((n): n is string => Boolean(n))
  return { names, country: p.countrycode?.toUpperCase() }
}

/** Photon's own words for the area, when the list cannot say. */
function photonArea(p: PhotonFeature['properties']): Pick<Location, 'city' | 'county' | 'country'> {
  return {
    city: p.city ?? p.district ?? p.locality,
    county: p.county ?? p.state,
    country: p.countrycode ? p.countrycode.toUpperCase() : p.country,
  }
}

function area(f: PhotonFeature, nearest: Nearest): Pick<Location, 'city' | 'county' | 'country'> {
  const [lng, lat] = f.geometry?.coordinates ?? []
  const fromList = typeof lat === 'number' && typeof lng === 'number' ? nearest(lat, lng, hintOf(f.properties)) : null
  return fromList ?? photonArea(f.properties)
}

function tidy(loc: Location): Location {
  const out: Location = {}
  for (const [k, v] of Object.entries(loc) as [keyof Location, string | undefined][]) {
    const s = v?.trim()
    if (s) out[k] = s
  }
  return out
}

/** A search result as the boxes want it: the name as the Place, the address as the Street (postcode on its own line). */
export function foundPlace(f: PhotonFeature, nearest: Nearest = nearestFromList): FoundPlace {
  const p = f.properties
  const isStreet = p.type === 'street'
  const isArea = ['city', 'district', 'locality', 'county', 'state', 'country'].includes(p.type ?? '')
  const road = isStreet ? p.name : [p.housenumber, p.street].filter(Boolean).join(' ')
  const street = [road, p.postcode].filter(Boolean).join('\n')
  const place = isStreet || isArea ? undefined : p.name
  const fill = tidy({ place, street: isArea ? undefined : street, ...area(f, nearest) })
  const title = p.name || road || p.city || ''
  const detail = [isStreet ? undefined : road, p.city ?? p.district, p.postcode, p.country].filter((s) => s && s !== title).join(', ')
  return { title, detail, fill }
}

/** Photon's languages for names; any other gets each place's own name. */
const PHOTON_LANGS = new Set(['en', 'de', 'fr'])

export function searchUrl(q: string, locale: string): string {
  const u = new URL('/api/', PHOTON)
  u.searchParams.set('q', q.trim())
  u.searchParams.set('limit', '6')
  const lang = locale.slice(0, 2).toLowerCase()
  if (PHOTON_LANGS.has(lang)) u.searchParams.set('lang', lang)
  return u.toString()
}

async function getJson(url: string, signal?: AbortSignal): Promise<{ features?: PhotonFeature[] }> {
  const res = await fetch(url, { signal, headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`photon ${res.status}`)
  return res.json()
}

/** Places matching what was typed, best first. Throws when the search could not be made (offline). */
export async function searchPlaces(q: string, locale: string, signal?: AbortSignal, nearest: Nearest = nearestFromList): Promise<FoundPlace[]> {
  if (q.trim().length < 3) return []
  const data = await getJson(searchUrl(q, locale), signal)
  const seen = new Set<string>()
  const out: FoundPlace[] = []
  for (const f of data.features ?? []) {
    const found = foundPlace(f, nearest)
    const key = `${found.title}|${found.detail}`
    if (!found.title || seen.has(key)) continue
    seen.add(key)
    out.push(found)
  }
  return out
}

export function reverseUrl(lat: number, lng: number): string {
  const u = new URL('/reverse', PHOTON)
  u.searchParams.set('lat', lat.toFixed(5))
  u.searchParams.set('lon', lng.toFixed(5))
  u.searchParams.set('layer', 'street')
  u.searchParams.set('limit', '1')
  return u.toString()
}

/**
 * Where a position is, as Street, City, County and Country: the street from
 * Photon (the nearest one), the rest from the device's list. Offline, or no
 * street near: the town alone, and `street` left out.
 */
export async function streetAt(lat: number, lng: number, nearest: Nearest = nearestFromList): Promise<Location> {
  let street: string | undefined
  let hint: AreaHint | undefined
  let fallback: Pick<Location, 'city' | 'county' | 'country'> = {}
  try {
    const f = (await getJson(reverseUrl(lat, lng))).features?.[0]
    if (f) {
      street = [f.properties.name, f.properties.postcode].filter(Boolean).join('\n') || undefined
      hint = hintOf(f.properties)
      fallback = photonArea(f.properties)
    }
  } catch {
    // Offline: the town from the list is still worth having.
  }
  return tidy({ street, ...(nearest(lat, lng, hint) ?? fallback) })
}
