// Families (James, 2026-12-28: "for people, add a quick action to add family and
// then be able to link multiple people to the same family. So then you could go
// into that family and then get card overviews of each person within it"): a name
// and the people in it. Kept the way places are (lib/places.ts): one record on
// this device (lib/store.ts 'families'), the encrypted online copy
// (VaultPayload.families) and a backup file. Somebody can be in more than one.

import { toContactIds } from './notes'

export interface Family {
  id: string
  /** "The Smiths". May be empty: it is then shown as unnamed. */
  name: string
  /** The people in it. A deleted person's id matches nobody and is not shown, so Undo brings them back into it. */
  contactIds: string[]
  createdAt: number
  updatedAt: number
}

export const FAMILY_LIMITS = { families: 5_000, name: 200 } as const

const time = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? v : or)

/** Stored, synced or backed-up families: a bad one is dropped, never thrown over. */
export function toFamilies(raw: unknown): Family[] {
  if (!Array.isArray(raw)) return []
  const out: Family[] = []
  const seen = new Set<string>()
  for (const r of raw.slice(0, FAMILY_LIMITS.families) as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue
    if (typeof r.id !== 'string' || !r.id || r.id.length > 100 || seen.has(r.id)) continue
    const createdAt = time(r.createdAt, 0)
    seen.add(r.id)
    out.push({
      id: r.id,
      name: typeof r.name === 'string' ? r.name.slice(0, FAMILY_LIMITS.name) : '',
      contactIds: toContactIds(r.contactIds) ?? [],
      createdAt,
      updatedAt: time(r.updatedAt, createdAt),
    })
  }
  return out
}

/** Two devices' families into one: by id, the newer edit winning, as `mergePlaces`. */
export function mergeFamilies(online: Family[], local: Family[]): Family[] {
  const mine = new Map(local.map((f) => [f.id, f]))
  const there = new Set(online.map((f) => f.id))
  return [
    ...online.map((f) => {
      const l = mine.get(f.id)
      return l && l.updatedAt > f.updatedAt ? l : f
    }),
    ...local.filter((f) => !there.has(f.id)),
  ]
}

/**
 * One family edited on two devices since they last matched: the newer name, and
 * everybody either side has in it, so nobody just added is dropped and nothing
 * needs asking.
 */
export function joinFamily(a: Family, b: Family): Family {
  const [newer, older] = a.updatedAt > b.updatedAt ? [a, b] : [b, a]
  return { ...newer, contactIds: [...new Set([...newer.contactIds, ...older.contactIds])] }
}
