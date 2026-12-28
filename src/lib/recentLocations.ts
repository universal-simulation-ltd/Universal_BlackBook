// The last few locations used in the book (James, 2026-12-28: "see a couple of
// the last added locations so you can quickly choose them instead of having to
// search for it from blank again"). Read from the notes, places and people
// themselves, newest change first: nothing extra is stored or synced.

import { hasLocation, locationLines, type Location } from './geo'
import { fold } from './filter'

export interface LocationSource {
  location?: Location
  /** A place's own name: its location keeps none (lib/places.ts). */
  name?: string
  updatedAt: number
}

export interface RecentLocation {
  title: string
  detail: string
  fill: Location
}

const norm = (v?: string) => fold(v ?? '').replace(/[\s,]+/g, ' ').trim()

/** Two entries at one address are one location, whatever each calls it. */
function sameKey(loc: Location): string {
  return loc.street?.trim() ? `s|${norm(loc.street)}|${norm(loc.city)}` : `p|${norm(loc.place)}|${norm(loc.city)}`
}

export function recentLocations(from: LocationSource[], locale: string, limit = 3): RecentLocation[] {
  const found = new Map<string, Location>()
  const newest = from.filter((x) => hasLocation(x.location)).sort((a, b) => b.updatedAt - a.updatedAt)
  for (const x of newest) {
    const name = x.name?.trim() || x.location!.place?.trim()
    const fill: Location = { ...x.location!, ...(name ? { place: name } : {}) }
    const key = sameKey(fill)
    const was = found.get(key)
    if (was) {
      // The same address again: take its name if the newer one had none.
      if (!was.place && fill.place) was.place = fill.place
    } else found.set(key, fill)
  }
  return [...found.values()].slice(0, limit).map((fill) => {
    const lines = locationLines(fill, locale)
    return fill.place ? { title: fill.place, detail: lines.join(', '), fill } : { title: lines[0], detail: lines.slice(1).join(', '), fill }
  })
}
