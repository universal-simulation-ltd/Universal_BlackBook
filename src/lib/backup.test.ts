import { describe, expect, it } from 'vitest'
import { mergeBackup, openBackup, packBackup, parseBackup, tabsAfterAdding, type BackupData, type BackupSource } from './backup'
import type { Contact, Tag } from './types'
import type { Todo } from './todos'
import type { Note } from './notes'

const T0 = Date.UTC(2026, 0, 1)

const contact = (id: string, name: string, patch: Partial<Contact> = {}): Contact => ({
  id,
  name,
  email: `${name.toLowerCase()}@example.com`,
  phone: '',
  tagIds: [],
  notes: '',
  createdAt: T0,
  updatedAt: T0,
  ...patch,
})
const todo = (id: string, title: string, patch: Partial<Todo> = {}): Todo => ({
  id,
  title,
  details: '',
  tagIds: [],
  createdAt: T0,
  updatedAt: T0,
  ...patch,
})
const tag = (id: string, name: string, patch: Partial<Tag> = {}): Tag => ({ id, name, colour: 'amber', ...patch })

const source = (): BackupSource => ({
  templates: [],
  places: [],
  routines: [],
  contacts: [
    contact('c1', 'Ada', {
      phone: '+44 7700 900123',
      company: 'Analytical Engines',
      address: '1 Lovelace Row\nLondon',
      birthdate: '--12-10',
      hideBirthday: true,
      pinnedAt: T0 + 5,
      tagIds: ['t1'],
      notes: 'Likes <b>tea</b>',
    }),
    contact('c2', 'Bob', { listOnly: true, tagIds: ['l1'] }),
  ],
  tags: [tag('t1', 'Work'), tag('l1', 'Book club', { kind: 'list', tagIds: ['t1'] })],
  todos: [todo('d1', 'Ring Ada', { due: '2026-02-03', tagIds: ['t1'] }), todo('d2', 'Done one', { doneAt: T0 + 9 })],
  pages: [
    { id: 'n1', title: 'Gift ideas', details: 'Ada: a fountain pen\nBob: tea', createdAt: T0, updatedAt: T0 + 3 },
  ],
  settings: { emailLists: true, todos: true, notes: true, shownFields: ['phone', 'email'] },
  view: { tagIds: ['t1'], hiddenTagIds: [], sort: 'recent' },
})

describe('backup file', () => {
  it('round-trips every field, to-dos, lists, settings and the view', async () => {
    const packed = await packBackup(source())
    expect(packed.fileName).toMatch(/^blackbook-backup-\d{4}-\d{2}-\d{2}\.json$/)
    const opened = await openBackup(packed.text)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(opened.data.contacts).toEqual(source().contacts)
    expect(opened.data.todos).toEqual(source().todos)
    expect(opened.data.tags).toEqual(source().tags)
    expect(opened.data.pages).toEqual(source().pages)
    expect(opened.data.settings).toEqual({ emailLists: true, todos: true, notes: true, places: true, routines: true, shownFields: ['email', 'phone'] })
    expect(opened.data.view).toEqual(source().view)
  })

  it('with a password: refuses none and a wrong one, opens with the right one', async () => {
    const packed = await packBackup(source(), { password: 'correct horse' })
    // The name must not be in the file anywhere but the ciphertext, which is
    // random base64 and does spell "Ada" now and then (a CI deploy failed on
    // `…S0AdaA7g6…`, 2026-11-22). So look everywhere except that one field.
    const { encrypted, ...outside } = JSON.parse(packed.text)
    const { ciphertext, ...params } = encrypted
    expect(typeof ciphertext).toBe('string')
    expect(JSON.stringify({ outside, params })).not.toContain('Ada')
    expect(await openBackup(packed.text)).toEqual({ ok: false, reason: 'needs-password' })
    expect(await openBackup(packed.text, 'wrong')).toEqual({ ok: false, reason: 'wrong-password' })
    const opened = await openBackup(packed.text, 'correct horse')
    expect(opened.ok && opened.data.contacts.length).toBe(2)
  }, 20_000)

  it('opens a schema-1 file (from before Notes) with no notes, and writes schema 4', async () => {
    const old = JSON.stringify({
      format: 'unisim-transfer',
      version: 1,
      product: 'blackbook',
      kind: 'backup',
      schema: 1,
      data: { contacts: [contact('c1', 'Ada')], tags: [], todos: [], settings: { emailLists: false, todos: false, shownFields: [] } },
    })
    const opened = await openBackup(old)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(opened.data.contacts).toHaveLength(1)
    expect(opened.data.pages).toEqual([])
    // Schema 1's To-do switch was opt-in; on is the default now, and Notes is new.
    expect(opened.data.settings).toMatchObject({ todos: true, notes: true })
    expect(JSON.parse((await packBackup(source())).text).schema).toBe(4)
  })

  it('drops a note with no id or with nothing in it', () => {
    const data = parseBackup({
      contacts: [],
      pages: [{ id: 'n1', title: 'Fine' }, { id: 'n2', title: ' ', details: '' }, { title: 'No id' }, { id: 'n3', details: 'Text only' }],
    })!
    expect(data.pages.map((n) => n.id)).toEqual(['n1', 'n3'])
  })

  it('refuses files that are not BlackBook backups', async () => {
    expect(await openBackup('not json')).toEqual({ ok: false, reason: 'not-a-transfer-file' })
    expect(await openBackup('{"format":"unisim-transfer","version":1,"product":"pdf","kind":"backup","schema":1,"data":{}}')).toMatchObject({
      ok: false,
      reason: 'wrong-product',
    })
    expect(await openBackup('{"format":"unisim-transfer","version":1,"product":"blackbook","kind":"backup","schema":1,"data":{"contacts":"no"}}')).toEqual({
      ok: false,
      reason: 'damaged',
    })
  })
})

describe('backup file, dinners', () => {
  it('round-trips dinners, and an older file without them says nothing about them', async () => {
    const dinners = [{ id: 'menu:5', text: 'Fish and chips', updatedAt: T0 }, { id: 'night:2026-12-25', text: 'Turkey', updatedAt: T0 }]
    const opened = await openBackup((await packBackup({ ...source(), dinners })).text)
    expect(opened.ok && opened.data.dinners).toEqual(dinners)
    const older = await openBackup((await packBackup(source())).text)
    expect(older.ok && older.data.dinners).toBe(null)
    if (!opened.ok) return
    const merged = mergeBackup({ contacts: [], tags: [], todos: [], pages: [], dinners: [{ id: 'menu:5', text: 'Pizza', updatedAt: T0 + 1 }] }, opened.data)
    expect(merged.dinners).toEqual([{ id: 'menu:5', text: 'Fish and chips', updatedAt: T0 }, { id: 'night:2026-12-25', text: 'Turkey', updatedAt: T0 }].map((d) => (d.id === 'menu:5' ? { ...d, text: 'Pizza', updatedAt: T0 + 1 } : d)))
  })
})

describe('parseBackup (untrusted data)', () => {
  it('drops junk records, bad ids, unknown tags, over-long fields and bad dates', () => {
    const data = parseBackup({
      contacts: [
        { id: 'ok', name: 'Real', email: 'x'.repeat(400), birthdate: '2026-02-31', tagIds: ['t1', 'ghost', 42], createdAt: 'yesterday' },
        { id: '../../etc', name: 'Bad id' },
        { id: 'empty' },
        { id: 'ok', name: 'Duplicate id' },
        'string',
        null,
      ],
      tags: [{ id: 't1', name: 'Work', colour: 'javascript:alert(1)' }, { id: 't2', name: '' }],
      todos: [{ id: 'd1', title: 'x', due: '2026-13-01', doneAt: Infinity }, { id: 'd2', title: '' }],
      settings: { emailLists: 'yes', todos: true, shownFields: ['phone', '__proto__'] },
      view: { sort: 'evil' },
    })!
    expect(data.contacts).toHaveLength(1)
    expect(data.contacts[0]).toMatchObject({ id: 'ok', name: 'Real', email: '', tagIds: ['t1'], createdAt: Date.UTC(2000, 0, 1) })
    expect(data.contacts[0].birthdate).toBeUndefined()
    expect(data.tags).toEqual([{ id: 't1', name: 'Work', colour: expect.not.stringContaining('javascript') }])
    expect(data.todos).toHaveLength(1)
    expect(data.todos[0].due).toBeUndefined()
    expect(data.todos[0].doneAt).toBeUndefined()
    expect(data.settings).toEqual({ emailLists: false, todos: true, notes: true, places: true, routines: true, shownFields: ['phone'] })
    expect(data.view).toBeNull()
  })

  it('refuses a book far bigger than any real one', () => {
    expect(parseBackup({ contacts: new Array(20_001).fill({}) })).toBeNull()
    expect(parseBackup([])).toBeNull()
  })
})

describe('mergeBackup (Add to what is here)', () => {
  it('opening the same backup twice adds nothing', () => {
    const src = source()
    const file = parseBackup(JSON.parse(JSON.stringify({ ...src })))!
    const once = mergeBackup({ contacts: [], tags: [], todos: [], pages: [] }, file)
    const twice = mergeBackup(once, file)
    expect(twice.contacts).toHaveLength(2)
    expect(twice.todos).toHaveLength(2)
    expect(twice.pages).toHaveLength(1)
    expect(twice.tags).toHaveLength(2)
    expect(twice.added).toBe(0)
  })

  it('keeps the newer edit by id, and the same person or to-do under a new id once', () => {
    const here = {
      contacts: [contact('c1', 'Ada', { notes: 'old' }), contact('x9', 'Bob')],
      tags: [tag('mine', 'Work')],
      todos: [todo('d1', 'Ring Ada', { due: '2026-02-03' }), todo('other-id', 'Done one')],
      pages: [{ id: 'n1', title: 'Gift ideas', details: 'old', createdAt: T0, updatedAt: T0 }],
    }
    const file = parseBackup({
      ...source(),
      contacts: [contact('c1', 'Ada', { notes: 'new', updatedAt: T0 + 1, tagIds: ['t1'] }), contact('c2', 'Bob')],
    })!
    const m = mergeBackup(here, file)
    expect(m.contacts.find((c) => c.id === 'c1')).toMatchObject({ notes: 'new', tagIds: ['mine'] })
    expect(m.contacts.filter((c) => c.name === 'Bob')).toHaveLength(1)
    expect(m.todos.map((t) => t.title).sort()).toEqual(['Done one', 'Ring Ada'])
    expect(m.tags.filter((t) => t.name === 'Work')).toHaveLength(1)
    expect(m.tags.find((t) => t.kind === 'list')?.tagIds).toEqual(['mine'])
    expect(m.pages).toEqual([source().pages[0]])
  })

  it('opens a schema-2 file (from before reminders) as it is', async () => {
    const old = JSON.stringify({
      format: 'unisim-transfer',
      version: 1,
      product: 'blackbook',
      kind: 'backup',
      schema: 2,
      data: { contacts: [contact('c1', 'Ada')], tags: [], todos: [], pages: [{ id: 'n1', title: 'Hi', details: '' }], settings: { emailLists: false, todos: false, notes: true, shownFields: [] } },
    })
    const opened = await openBackup(old)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(opened.data.contacts[0].reminders).toBeUndefined()
    expect(opened.data.pages).toHaveLength(1)
    // Schema 2's switches are read as written (the 1→2 migration is not run).
    expect(opened.data.settings).toMatchObject({ todos: false, notes: true })
  })

  it('carries reminders on contacts and notes through a file, and tames bad ones', async () => {
    const good = { id: 'r1', label: 'Anniversary', at: '2026-06-03T09:00', repeat: 'yearly', createdAt: T0 }
    const src = source()
    src.contacts[0] = { ...src.contacts[0], reminders: [good as never] }
    src.pages = [{ id: 'n1', title: 'Note', details: '', reminders: [good as never], createdAt: T0, updatedAt: T0 }]
    const opened = await openBackup((await packBackup(src)).text)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(opened.data.contacts.find((c) => c.id === 'c1')!.reminders).toEqual([good])
    expect(opened.data.pages[0].reminders).toEqual([good])
    const hostile = parseBackup({
      contacts: [
        contact('c9', 'Eve', {
          reminders: [
            { id: 'ok', label: 'x'.repeat(5000), at: '2026-02-29T09:00', repeat: 'once', createdAt: 1 },
            { id: 'bad id!', label: '', at: '2026-01-01T09:00', repeat: 'once', createdAt: 1 },
            { id: 'r2', label: '', at: '2026-02-28T25:00', repeat: 'weekly', createdAt: 1 },
            { id: 'r3', label: 'Kept', at: '2028-02-29T09:00', repeat: 'hourly', createdAt: 1 },
          ] as never,
        }),
      ],
    })!
    const rs = hostile.contacts[0].reminders!
    expect(rs.map((r) => r.id)).toEqual(['r3'])
    expect(rs[0].repeat).toBe('once')
  })

  it('keeps a phone-contact link, and drops a malformed one', () => {
    const data = parseBackup({
      contacts: [
        contact('c1', 'Ada', { phoneLink: { id: 'ABC-123:ABPerson', name: 'Ada L' } }),
        contact('c2', 'Bob', { phoneLink: { id: 'x'.repeat(500), name: 'Bob' } as never }),
        contact('c3', 'Cy', { phoneLink: 'nope' as never }),
      ],
    })!
    expect(data.contacts[0].phoneLink).toEqual({ id: 'ABC-123:ABPerson', name: 'Ada L' })
    expect(data.contacts[1].phoneLink).toBeUndefined()
    expect(data.contacts[2].phoneLink).toBeUndefined()
  })
})

describe("tabsAfterAdding (Add to what's here)", () => {
  const file = (patch: Partial<BackupData> = {}): BackupData => ({
    contacts: [],
    tags: [],
    todos: [],
    pages: [],
    templates: null,
    places: [],
    routines: null,
    settings: { emailLists: true, todos: true, notes: true, places: true, shownFields: [] },
    view: null,
    ...patch,
  })
  const here = (patch = {}) => ({ emailLists: false, todos: true, notes: true, places: false, routines: true, shownFields: [], tunedAt: 0, ...patch })
  const aPlace = { id: 'p1', name: 'Cafe', tagIds: [], createdAt: T0, updatedAt: T0 } as unknown as BackupData['places'][number]

  it('keeps a tab hidden on purpose, even when the file brings places', () => {
    expect(tabsAfterAdding(here({ tunedAt: T0 }), file({ places: [aPlace] }))).toBeNull()
  })

  it('writes nothing when nothing changes, so the tabs are not stamped as just chosen', () => {
    expect(tabsAfterAdding(here(), file())).toBeNull()
  })

  it('turns a tab on for an untuned device only when the file brings items for it', () => {
    expect(tabsAfterAdding(here(), file({ places: [aPlace] }))?.places).toBe(true)
    expect(tabsAfterAdding(here(), file({ places: [aPlace], settings: { emailLists: false, todos: true, notes: true, places: false, shownFields: [] } }))).toBeNull()
  })

  it('shows email lists only when the file has a list', () => {
    expect(tabsAfterAdding(here(), file({ tags: [tag('l1', 'Team', { kind: 'list' })] }))?.emailLists).toBe(true)
    expect(tabsAfterAdding(here(), file({ tags: [tag('t1', 'Work')] }))).toBeNull()
  })

  it('never hides a tab, and adds form fields', () => {
    const next = tabsAfterAdding(
      here({ tunedAt: T0, places: true }),
      file({ settings: { emailLists: false, todos: false, notes: false, places: false, shownFields: ['phone'] } }),
    )
    expect(next).toEqual({ emailLists: false, todos: true, notes: true, places: true, routines: true, shownFields: ['phone'] })
  })

  it('a file without settings changes nothing', () => {
    expect(tabsAfterAdding(here(), file({ settings: null, places: [aPlace] }))).toBeNull()
  })
})

describe("Add to what's here keeps a colour the file has", () => {
  const file = (patch: Partial<BackupData>): BackupData => ({
    contacts: [], tags: [], todos: [], pages: [], templates: null, places: [], routines: null, settings: null, view: null, ...patch,
  })
  const note = (id: string, patch: Partial<Note> = {}): Note => ({ id, title: 'Christmas list', details: 'Gifts', createdAt: T0, updatedAt: T0, ...patch })

  it('a note here under another id, same title and text: the file\'s colour comes across, no duplicate', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [], todos: [], pages: [note('here-1', { updatedAt: T0 + 5000 })] },
      file({ pages: [note('file-1', { tint: 'rose' })] }),
    )
    expect(merged.pages).toHaveLength(1)
    expect(merged.pages[0]).toMatchObject({ id: 'here-1', tint: 'rose' })
    expect(merged.pages[0].updatedAt).toBeGreaterThan(T0 + 5000)
  })

  it('same id, the copy here newer but uncoloured: keeps its text and takes the colour', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [], todos: [], pages: [note('n1', { details: 'Newer', updatedAt: T0 + 5000 })] },
      file({ pages: [note('n1', { tint: 'sky' })] }),
    )
    expect(merged.pages[0]).toMatchObject({ details: 'Newer', tint: 'sky' })
  })

  it('never replaces a colour already here', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [], todos: [], pages: [note('n1', { tint: 'mint', updatedAt: T0 + 5000 })] },
      file({ pages: [note('n1', { tint: 'rose' })] }),
    )
    expect(merged.pages[0].tint).toBe('mint')
    expect(merged.pages[0].updatedAt).toBe(T0 + 5000)
  })

  it('same id and edit time, tags only in the file: the tags come across and it counts as updated', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [tag('t-xmas', 'Christmas')], todos: [], pages: [note('n1')] },
      file({ tags: [tag('t-xmas', 'Christmas')], pages: [note('n1', { tagIds: ['t-xmas'] })] }),
    )
    expect(merged.pages[0].tagIds).toEqual(['t-xmas'])
    expect(merged.pages[0].updatedAt).toBeGreaterThan(T0)
  })

  it('a tag folded into one of the same name here is pointed at that one', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [tag('here-xmas', 'Christmas')], todos: [], pages: [note('n1')] },
      file({ tags: [tag('file-xmas', 'Christmas')], pages: [note('n1', { tagIds: ['file-xmas'] })] }),
    )
    expect(merged.pages[0].tagIds).toEqual(['here-xmas'])
  })

  it('never replaces tags already here', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [tag('a', 'A'), tag('b', 'B')], todos: [], pages: [note('n1', { tagIds: ['a'] })] },
      file({ tags: [tag('a', 'A'), tag('b', 'B')], pages: [note('n1', { tagIds: ['b'] })] }),
    )
    expect(merged.pages[0].tagIds).toEqual(['a'])
  })

  it('to-dos too', () => {
    const merged = mergeBackup(
      { contacts: [], tags: [], todos: [todo('t-here', 'Buy tree')], pages: [] },
      file({ todos: [todo('t-file', 'Buy tree', { tint: 'amber' })] }),
    )
    expect(merged.todos).toHaveLength(1)
    expect(merged.todos[0]).toMatchObject({ id: 't-here', tint: 'amber' })
  })
})

describe('backup file, families', () => {
  it('round-trips families, and an older file without them says nothing about them', async () => {
    const families = [{ id: 'f1', name: 'The Smiths', contactIds: ['a', 'b'], createdAt: T0, updatedAt: T0 }]
    const opened = await openBackup((await packBackup({ ...source(), families })).text)
    expect(opened.ok && opened.data.families).toEqual(families)
    const older = await openBackup((await packBackup(source())).text)
    expect(older.ok && older.data.families).toBe(null)
    if (!older.ok) return
    const here = [{ ...families[0], name: 'Smith' }]
    expect(mergeBackup({ contacts: [], tags: [], todos: [], pages: [], families: here }, older.data).families).toEqual(here)
  })
})
