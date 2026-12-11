import { describe, expect, it } from 'vitest'
import { compareNotes, mapsUrl, matchesNote, toContactIds, toNote, type Note } from './notes'
import { parseBackup } from './backup'

describe('note links and places (2026-10-25)', () => {
  it('opens the system maps for the place, by its words (no coordinates are kept)', () => {
    const loc = { place: 'Alfama', street: 'Rua A', city: 'Lisbon', country: 'PT' }
    expect(mapsUrl(loc, 'ios', 'en-GB')).toBe('https://maps.apple.com/?q=Alfama%2C%20Rua%20A%2C%20Lisbon%2C%20Portugal')
    expect(mapsUrl(loc, 'android', 'en-GB')).toBe('geo:0,0?q=Alfama%2C%20Rua%20A%2C%20Lisbon%2C%20Portugal')
    expect(mapsUrl({ place: 'Alfama' }, 'web')).toBe('https://www.openstreetmap.org/search?query=Alfama')
  })

  it('keeps links through storage and a backup file, and drops junk ids', () => {
    expect(toContactIds(['c1', 'c1', 'bad id', 7])).toEqual(['c1'])
    // The first shape (`place` with coordinates) is read into a location, coordinates dropped.
    const n = toNote({ id: 'n1', title: 'T', details: '', contactIds: ['c1'], place: { name: 'Pub', lat: 51, lng: 0 } })!
    expect(n.contactIds).toEqual(['c1'])
    expect(n.location).toEqual({ place: 'Pub' })
    const data = parseBackup({ contacts: [], pages: [{ id: 'n1', title: 'T', contactIds: ['c1', '<x>'], place: { address: 'Here' } }] })!
    expect(data.pages[0].contactIds).toEqual(['c1'])
    expect(data.pages[0].location).toEqual({ street: 'Here' })
  })

  it('search finds a note by its place', () => {
    expect(matchesNote({ id: 'n', title: 'Dinner', details: '', location: { place: 'The Crown', city: 'Guildford' }, createdAt: 0, updatedAt: 0 }, 'guildford')).toBe(true)
  })

  it('pinned notes come first, the latest pin first, then newest edited', () => {
    const n = (id: string, p: Partial<Note>): Note => ({ id, title: id, details: '', createdAt: 1, updatedAt: 1, ...p })
    const list = [n('a', { updatedAt: 9 }), n('b', { pinnedAt: 5 }), n('c', { updatedAt: 20 }), n('d', { pinnedAt: 7 })]
    expect([...list].sort(compareNotes).map((x) => x.id)).toEqual(['d', 'b', 'c', 'a'])
  })

  it('a pin survives storage and a backup file, and a bad one is dropped', () => {
    expect(toNote({ id: 'n1', title: 'T', pinnedAt: 42 })!.pinnedAt).toBe(42)
    expect(toNote({ id: 'n1', title: 'T', pinnedAt: 'x' })).not.toHaveProperty('pinnedAt')
    const data = parseBackup({ contacts: [], pages: [{ id: 'n1', title: 'T', pinnedAt: Date.UTC(2026, 0, 1) }, { id: 'n2', title: 'U', pinnedAt: -5 }] })!
    expect(data.pages[0].pinnedAt).toBe(Date.UTC(2026, 0, 1))
    expect(data.pages[1]).not.toHaveProperty('pinnedAt')
  })
})

describe('Order by (2026-12-10)', () => {
  const n = (id: string, at: number, extra: Partial<Note> = {}): Note => ({ id, title: id, details: '', createdAt: at, updatedAt: at, ...extra })
  const ids = (list: Note[]) => list.map((x) => x.id)

  it('Date: pinned first, then newest edited first, or oldest first', async () => {
    const { compareNotesByDate } = await import('./notes')
    const list = [n('a', 1), n('b', 3), n('c', 2), n('p', 0, { pinnedAt: 5 })]
    expect(ids([...list].sort(compareNotesByDate()))).toEqual(['p', 'b', 'c', 'a'])
    expect(ids([...list].sort(compareNotesByDate(true)))).toEqual(['p', 'a', 'c', 'b'])
  })

  it('Name: pinned first, then A to Z by title, the Untitled after by first line; or Z to A', async () => {
    const { compareNotesName } = await import('./notes')
    const list = [
      n('b', 1, { title: 'banana' }),
      n('x', 2, { title: '', details: 'Apple pie\nmore' }),
      n('e', 3, { title: '', details: '' }),
      n('c', 4, { title: 'Cherry 10' }),
      n('d', 5, { title: 'cherry 9' }),
      n('p', 0, { title: 'zebra', pinnedAt: 5 }),
    ]
    expect(ids([...list].sort(compareNotesName()))).toEqual(['p', 'b', 'd', 'c', 'x', 'e'])
    expect(ids([...list].sort(compareNotesName(true)))).toEqual(['p', 'c', 'd', 'b', 'x', 'e'])
  })

  it('Your order: a drag puts it there, and the order holds', async () => {
    const { compareNotesYours, moveNote } = await import('./notes')
    let list = [n('a', 1), n('b', 2), n('c', 3)]
    expect(ids([...list].sort(compareNotesYours))).toEqual(['c', 'b', 'a']) // never moved: newest made first
    const changed = new Map(moveNote(list, 'a', 'c', false).map((x) => [x.id, x]))
    list = list.map((x) => changed.get(x.id) ?? x)
    expect(ids([...list].sort(compareNotesYours))).toEqual(['a', 'c', 'b'])
    // A note made since sits above the hand-made order.
    expect(ids([...list, n('d', 9)].sort(compareNotesYours))).toEqual(['d', 'a', 'c', 'b'])
  })

  it('a drag nudges updatedAt by 1 ms: wins a merge, leaves Date order alone', async () => {
    const { moveNote } = await import('./notes')
    const changed = moveNote([n('a', 100), n('b', 200)], 'a', 'b', false)
    expect(changed.find((x) => x.id === 'a')?.updatedAt).toBe(101)
    expect(changed.every((x) => typeof x.rank === 'number')).toBe(true)
  })

  it('rank survives a reload (toNote)', () => {
    expect(toNote({ id: 'a', title: 'A', details: '', createdAt: 1, updatedAt: 1, rank: 2 })?.rank).toBe(2)
  })
  it('rank survives a backup file', () => {
    const data = parseBackup({ contacts: [], pages: [{ id: 'n1', title: 'T', rank: 3 }, { id: 'n2', title: 'U', rank: 'x' }] })!
    expect(data.pages?.find((p) => p.id === 'n1')?.rank).toBe(3)
    expect(data.pages?.find((p) => p.id === 'n2')?.rank).toBeUndefined()
  })
})
