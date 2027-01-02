// One account's book never becomes another's (2027-01-02).
//
// A switch between a Personal and a Work account reloads the page with the
// other account signed in and signs nobody out, so the first one's book is
// still on the disk. It was taken for a guest's and merged into the second
// account's online copy, by each of the routes below. A real guest's book
// still merges: that is the last group.
//
// The harness is sync.test.ts's: a module graph is a page, an IDBFactory is a
// disk. Here there is ONE disk, and a server row per account.

/* eslint-disable react-hooks/rules-of-hooks -- `use(page)` is "in this page", not React's `use`. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fakeClient, newServer, type FakeServer } from '../test/fakePostgrest'
import type { Contact } from '../lib/types'

vi.mock('../lib/vault', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/vault')>()
  return { ...real, KDF_ITERATIONS: 1_000 }
})

const PASS = 'correct horse battery staple'
type Who = 'personal' | 'work'

interface Page {
  disk: IDBFactory
  sync: typeof import('./syncStore').useSyncStore
  book: typeof import('./bookStore').useBookStore
  settings: typeof import('./settingsStore').useSettingsStore
  store: typeof import('../lib/store')
  photos: typeof import('../lib/photos')
}

let servers: Record<Who, FakeServer>
let as: Record<Who, SupabaseClient>

beforeEach(() => {
  servers = { personal: newServer(), work: newServer() }
  as = { personal: fakeClient(servers.personal, 'personal'), work: fakeClient(servers.work, 'work') }
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  })
})

function use(page: Page): Page {
  globalThis.indexedDB = page.disk
  return page
}

async function open(disk = new IDBFactory()): Promise<Page> {
  globalThis.indexedDB = disk
  vi.resetModules()
  const { useSyncStore } = await import('./syncStore')
  const { useBookStore } = await import('./bookStore')
  const { useSettingsStore } = await import('./settingsStore')
  return { disk, sync: useSyncStore, book: useBookStore, settings: useSettingsStore, store: await import('../lib/store'), photos: await import('../lib/photos') }
}

/** Load the page signed in as `who`, reloading once more if it asks to. */
async function load(who: Who, disk?: IDBFactory): Promise<Page> {
  const page = await open(disk)
  const said = await page.sync.getState().hydrate(as[who], who)
  return said === 'left' ? load(who, page.disk) : page
}

const contact = (name: string, at = 1): Contact => ({
  id: `c-${name}`, name, email: `${name.toLowerCase()}@example.com`, phone: '', tagIds: [], notes: '', createdAt: at, updatedAt: at,
})
/** Somebody added now, a moment after whatever came before. */
async function add(page: Page, name: string) {
  await new Promise((r) => setTimeout(r, 5))
  const { contacts, tags, importBook } = use(page).book.getState()
  await importBook([...contacts, contact(name, Date.now())], tags, 'replace', null)
}
const names = (page: Page) => page.book.getState().contacts.map((c) => c.name).sort()
const state = (page: Page) => page.sync.getState().state

/** What an account's online copy holds, read on a clean device. */
async function online(who: Who): Promise<string[] | null> {
  if (!servers[who].row) return null
  const page = await open()
  await page.sync.getState().hydrate(as[who], who)
  if (state(page) === 'locked') await page.sync.getState().unlock(as[who], who, PASS, false)
  return names(page)
}

/** An account with a book already online, made on another device. */
async function already(who: Who, people: string[], passphrase: string | null = null) {
  const page = await open()
  await page.book.getState().importBook(people.map((n) => contact(n)), [], 'replace', null)
  await page.sync.getState().enable(as[who], who, passphrase, false)
}

/** This device, in Personal, with Mum saved online. */
async function personalHere(): Promise<Page> {
  const page = await load('personal')
  await add(page, 'Mum')
  await page.sync.getState().push(as.personal)
  expect(page.sync.getState().status).toBe('saved')
  return page
}

const routes: [string, () => Promise<void>, string[] | null][] = [
  ['has no online copy', async () => {}, null],
  ['has an online copy without a passphrase', () => already('work', ['Client']), ['Client']],
  ['has an online copy with a passphrase', () => already('work', ['Client'], PASS), ['Client']],
]

describe.each(routes)('switching to an account that %s', (_name, before, was) => {
  it('takes a fully saved book off the device, and loads its own', async () => {
    await before()
    const personal = await personalHere()
    const work = await load('work', personal.disk)
    if (state(work) === 'locked') {
      expect(names(work)).toEqual([])
      await work.sync.getState().unlock(as.work, 'work', PASS, false)
    }
    expect(state(work)).toBe('on')
    expect(names(work)).toEqual(was ?? [])
    expect(await online('work')).toEqual(was ?? [])
    expect(await online('personal')).toEqual(['Mum'])
    // And back: Personal's own, and nothing of Work's.
    expect(names(await load('personal', work.disk))).toEqual(['Mum'])
  })

  it('holds a book with unsaved work: nothing deleted, sent or merged by any way in', async () => {
    await before()
    const personal = await personalHere()
    await add(personal, 'Therapist')
    const row = JSON.stringify(servers.work.row)
    const work = await load('work', personal.disk)
    const { enable, unlock, push, pull, disable, changePassphrase, mergePending, adoptPending } = work.sync.getState()
    expect(state(work)).toBe('held')
    await enable(as.work, 'work', null, false)
    await unlock(as.work, 'work', PASS, true)
    await push(as.work)
    await push(as.work, true)
    await pull(as.work)
    await mergePending(as.work)
    await adoptPending(as.work)
    await changePassphrase(as.work, null, PASS)
    await disable(as.work)
    expect(state(work)).toBe('held')
    expect(JSON.stringify(servers.work.row)).toBe(row)
    expect(names(work)).toEqual(['Mum', 'Therapist'])
    // Switching back saves it where it belongs.
    const back = await load('personal', work.disk)
    await back.sync.getState().push(as.personal)
    expect(await online('personal')).toEqual(['Mum', 'Therapist'])
    expect(await online('work')).toEqual(was)
  })

  it('adds a held book only when told to', async () => {
    await before()
    const personal = await personalHere()
    await add(personal, 'Therapist')
    const work = await load('work', personal.disk)
    await work.sync.getState().takeOver(as.work, 'work')
    if (state(work) === 'locked') await work.sync.getState().unlock(as.work, 'work', PASS, false)
    expect(state(work)).toBe('on')
    expect(await online('work')).toEqual([...(was ?? []), 'Mum', 'Therapist'].sort())
    expect(await online('personal')).toEqual(['Mum'])
  })
})

describe('what counts as not saved', () => {
  const held = async (change: (page: Page) => Promise<unknown>) => {
    const personal = await personalHere()
    await change(use(personal))
    const work = await load('work', personal.disk)
    expect(state(work)).toBe('held')
    expect(await online('work')).toBeNull()
    return work
  }

  it('a deletion', () => held((p) => p.book.getState().importBook([], p.book.getState().tags, 'replace', null)))
  it('a tag', () => held((p) => p.book.getState().importBook(p.book.getState().contacts, [{ id: 't', name: 'Clinic', colour: '#2f6fd8' }], 'replace', null)))
  it('a setting', () => held(async (p) => p.settings.getState().set({ notes: false, tunedAt: Date.now() + 5 })))
  it('a photo kept on this device only', async () => {
    const work = await held((p) => p.photos.addPhoto('contact:c-Mum', { blob: new Blob(['x']), width: 1, height: 1 }))
    expect(await work.photos.allPhotos()).toHaveLength(1)
  })
  it('a book whose online backup was turned off', async () => {
    const work = await held((p) => p.sync.getState().disable(as.personal))
    // Work's backup is its own, and Personal's stays off when it is back.
    const personal = await load('personal', work.disk)
    expect(state(personal)).toBe('off')
    expect(await online('personal')).toBeNull()
  })
  it('a book left behind by signing out', () => held((p) => p.store.forgetVault()))
})

describe('the rest of what is kept on the device', () => {
  it('the PIN stays; the key, the base and the photos do not', async () => {
    const personal = await personalHere()
    const { saveLock, saveVaultKey, loadLock, loadVaultKey, loadSyncBase } = use(personal).store
    const { makeLock } = await import('../lib/lock')
    await saveLock(await makeLock('1234'))
    await saveVaultKey(personal.sync.getState().key!)
    await personal.photos.putPhoto({ id: 'p', owner: 'contact:c-Mum', blob: new Blob(['x']), width: 1, height: 1, createdAt: 1, syncedAt: 1 })
    const page = await open(personal.disk)
    expect(await page.sync.getState().hydrate(as.work, 'work')).toBe('left')
    expect(await loadLock()).not.toBeNull()
    expect(await loadVaultKey()).toBeNull()
    expect(await loadSyncBase('personal')).toBeNull()
    expect(await page.photos.allPhotos()).toEqual([])
  })

  it('settings are neither shown to nor saved for the other account', async () => {
    const personal = await load('personal')
    personal.settings.getState().set({ notes: false, shakeClear: true })
    await personal.sync.getState().push(as.personal)
    const work = await load('work', personal.disk)
    expect(work.settings.getState()).toMatchObject({ notes: true, tunedAt: 0, shakeClear: true })
    expect((await load('personal', work.disk)).settings.getState().notes).toBe(false)
  })

  it('one account turning its backup on leaves the other’s off', async () => {
    const personal = await load('personal')
    await personal.sync.getState().disable(as.personal)
    const work = await load('work', personal.disk)
    await work.sync.getState().enable(as.work, 'work', null, false)
    expect(await work.store.isBackupOff('personal')).toBe(true)
  })
})

describe('opening on an empty device', () => {
  it('two readers at once still make one pair of starting tags', async () => {
    const page = await open()
    await Promise.all([page.book.getState().init(), page.sync.getState().hydrate(as.work, 'work')])
    expect(page.book.getState().tags).toHaveLength(2)
    expect(await page.store.loadTags()).toHaveLength(2)
  })
})

describe('a page that has not reloaded yet', () => {
  it('cannot save one account’s book with the other’s session', async () => {
    await already('work', ['Client'])
    const personal = await personalHere()
    // The same revision, so nothing but whose it is can stop the write.
    servers.work.row!.rev = personal.sync.getState().rev
    const row = JSON.stringify(servers.work.row)
    await personal.sync.getState().push(as.work)
    expect(JSON.stringify(servers.work.row)).toBe(row)
    expect(state(personal)).not.toBe('on')
  })

  it('is refused by the server even if the session changes mid-save', async () => {
    await already('work', ['Client'])
    const personal = await personalHere()
    servers.work.row!.rev = personal.sync.getState().rev
    const row = JSON.stringify(servers.work.row)
    const late = { ...as.work, auth: as.personal.auth } as SupabaseClient
    await personal.sync.getState().push(late)
    expect(JSON.stringify(servers.work.row)).toBe(row)
    expect(state(personal)).not.toBe('on')
  })

  it('drops what it held when the account changes, and never merges', async () => {
    await already('work', ['Client'])
    const personal = await personalHere()
    personal.sync.getState().follow('work')
    expect(personal.sync.getState()).toMatchObject({ state: 'signed-out', key: null })
    expect(await personal.sync.getState().hydrate(as.work, 'work')).toBe('left')
    expect(await online('work')).toEqual(['Client'])
  })

  it('stops when another tab has put the other account’s book on the disk', async () => {
    await already('work', ['Client'])
    const personal = await personalHere()
    await load('work', personal.disk)
    const before = servers.personal.row!.rev
    await use(personal).sync.getState().push(as.personal)
    expect(servers.personal.row!.rev).toBe(before)
    expect(state(personal)).not.toBe('on')
    expect(await online('work')).toEqual(['Client'])
  })
})

describe('with no connection, or a two-step code owed', () => {
  it('the check still comes first', async () => {
    const personal = await personalHere()
    await add(personal, 'Therapist')
    servers.work.failNext = 'Failed to fetch'
    const work = await open(personal.disk)
    await work.sync.getState().hydrate(as.work, 'work')
    expect(state(work)).toBe('held')
    expect(servers.work.log).toEqual([])
  })
})

describe('unchanged', () => {
  it('a guest’s book is merged on signing in (James, 2026-10-08)', async () => {
    await already('work', ['Client'])
    const guest = await open()
    await guest.book.getState().init()
    await add(guest, 'Bob')
    await guest.sync.getState().hydrate(as.work, 'work')
    expect(state(guest)).toBe('on')
    expect(await online('work')).toEqual(['Bob', 'Client'])
  })

  it('a guest’s book waiting for a passphrase is still a guest’s', async () => {
    await already('work', ['Client'], PASS)
    const guest = await open()
    await guest.book.getState().init()
    await add(guest, 'Bob')
    await guest.sync.getState().hydrate(as.work, 'work')
    expect(state(guest)).toBe('locked')
    await guest.sync.getState().unlock(as.work, 'work', PASS, false)
    expect(await online('work')).toEqual(['Bob', 'Client'])
  })

  it('the same account back after an expired session merges what was added', async () => {
    const personal = await personalHere()
    await personal.sync.getState().hydrate(as.personal, null)
    await add(personal, 'Therapist')
    const back = await load('personal', personal.disk)
    // App saves 2.5 s after sync turns on.
    await back.sync.getState().push(as.personal)
    expect(await online('personal')).toEqual(['Mum', 'Therapist'])
  })

  it('the same account back after signing out with unsaved work merges it', async () => {
    const personal = await personalHere()
    await add(personal, 'Therapist')
    await personal.store.forgetVault()
    await load('personal', personal.disk)
    expect(await online('personal')).toEqual(['Mum', 'Therapist'])
  })
})
