// The two-device orchestration — everything ABOVE the server.
//
// `lib/cloud.live.test.ts` proves the server contract: RLS, the 23505 on a
// racing create, the compare-and-set losing in both directions, delete. What it
// does not touch is `syncStore`'s enable / unlock / adopt / discard / force flow
// across two independent devices, which until now was only ever covered by hand
// — and which is where the interesting mistakes are, because every one of them
// silently destroys somebody's address book rather than raising anything.
//
// ── How two devices fit in one process ───────────────────────────────────────
//
// `vi.resetModules()` plus a dynamic import gives a second, completely
// independent module graph: its own `useSyncStore`, its own `useBookStore`, its
// own `lib/store` handle on IndexedDB. That is what makes a device a device —
// two zustand singletons that cannot see each other, exactly as two browsers
// cannot.
//
// ⚠️ THE DEVICES MUST NOT SHARE INDEXEDDB, and by default they would: both
// graphs open the same database name in the same global fake. Each device
// therefore owns an `IDBFactory` of its own — its disk — and `use(device)`
// points the global at it before that device does anything. `lib/store` opens a
// fresh connection per transaction and reads the global each time, so the
// pointer has to be right at the moment of the call, not merely at boot.
//
// This is not a detail. The first cut of this file reset the fake at boot only,
// so a test that interleaved A → B → A silently gave A's reload B's disk. It
// showed up as one failing assertion; it could just as easily have made a test
// pass for the wrong reason, which is what "device B is locked" would have done
// if the two had shared a remembered key.
//
// ⚠️ `fake-indexeddb` must round-trip a NON-EXTRACTABLE CryptoKey, which is the
// one thing that could have made this file impossible: the remembered key is
// deliberately unexportable, so a fake that structured-cloned it badly would
// break the only path worth testing. 6.2.5 does; there is a test for it below,
// because it is a property of a dependency rather than of our code.

/* eslint-disable react-hooks/rules-of-hooks -- `use(device)` below is this
   harness's "on device X", not React's `use`; the rule only sees the name. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

import { fakeClient, newServer, type FakeServer } from '../test/fakePostgrest'
import type { Contact, Tag } from '../lib/types'

// PBKDF2 at 600k iterations is ~0.4 s per derive, and these tests derive a lot.
// The COUNT is not what is under test here — `cloud.live.test.ts` and
// vault.test.ts cover the real parameters — so the module is stubbed down to
// something a test suite can afford. The salt/iterations plumbing still runs;
// only the work factor changes.
vi.mock('../lib/vault', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/vault')>()
  return { ...real, KDF_ITERATIONS: 1_000 }
})

const USER = 'user-1'
const PASS = 'correct horse battery staple'

/** One device: its own module graph, its own stores, its own disk. */
interface Device {
  disk: IDBFactory
  sync: typeof import('./syncStore').useSyncStore
  book: typeof import('./bookStore').useBookStore
  /** Its own Tune this app. Taken at boot: an import later gets the LAST device's. */
  settings: typeof import('./settingsStore').useSettingsStore
  client: SupabaseClient
}

/**
 * Point the global IndexedDB at this device's disk.
 *
 * Call it before every interaction — `use(a).sync.getState().push(...)`. It is
 * cheap, it reads as "on device A, …", and forgetting it is the one way this
 * harness lies.
 */
function use(device: Device): Device {
  globalThis.indexedDB = device.disk
  return device
}

/**
 * Boot a device against `server`.
 *
 * A new disk makes it a DIFFERENT device. Passing an existing device's disk is
 * how a RELOAD is modelled: same disk, new module graph — which is exactly what
 * a browser refresh is.
 */
async function boot(server: FakeServer, disk = new IDBFactory()): Promise<Device> {
  globalThis.indexedDB = disk
  vi.resetModules()
  const { useSyncStore } = await import('./syncStore')
  const { useBookStore } = await import('./bookStore')
  const { useSettingsStore } = await import('./settingsStore')
  return { disk, sync: useSyncStore, book: useBookStore, settings: useSettingsStore, client: fakeClient(server, USER) }
}

/** Reload a device: its disk survives, everything in memory does not. */
const reload = (server: FakeServer, device: Device) => boot(server, device.disk)

const contact = (name: string): Contact => ({
  id: `c-${name}`,
  name,
  email: `${name.toLowerCase()}@example.com`,
  phone: '',
  tagIds: [],
  notes: '',
  createdAt: 1,
  updatedAt: 1,
})

const tag = (name: string): Tag => ({ id: `t-${name}`, name, colour: '#2f6fd8' })

/** Put a book on a device without going through the UI. */
async function seed(device: Device, names: string[], tags: Tag[] = []) {
  await use(device).book.getState().importBook(names.map(contact), tags, 'replace', null)
}

/** Two devices on `server`, both unlocked and in sync at rev 1. */
async function twoUnlockedDevices(server: FakeServer) {
  const a = await boot(server)
  await seed(a, ['Ada'])
  await use(a).sync.getState().enable(a.client, USER, PASS, true)
  const b = await boot(server)
  await use(b).sync.getState().unlock(b.client, USER, PASS, true)
  return { a, b }
}

const names = (device: Device) => device.book.getState().contacts.map((c) => c.name).sort()

describe('two devices, one account', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })

  it('device A enables, device B finds a vault it cannot open yet', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    expect(use(a).sync.getState().state).toBe('on')
    expect(use(a).sync.getState().rev).toBe(1)
    expect(server.row).not.toBeNull()

    // A second device: same account, same server, no remembered key.
    const b = await boot(server)
    await use(b).sync.getState().hydrate(b.client, USER)

    // ⚠️ 'locked', not 'off' and not 'on'. 'off' would offer to create a second
    // vault over the top of the first; 'on' would claim to be syncing a book it
    // cannot decrypt.
    expect(use(b).sync.getState().state).toBe('locked')
    expect(use(b).sync.getState().rev).toBe(1)
    expect(b.book.getState().contacts).toHaveLength(0)
  })

  it('an EMPTY second device takes the online copy without being asked', async () => {
    const a = await boot(server)
    await seed(a, ['Ada', 'Grace'], [tag('Work')])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    const b = await boot(server)
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)

    expect(use(b).sync.getState().state).toBe('on')
    // Nothing to lose means nothing to ask about.
    expect(use(b).sync.getState().pending).toBeNull()
    expect(names(b)).toEqual(['Ada', 'Grace'])
    expect(b.book.getState().tags.map((t) => t.name)).toEqual(['Work'])
  })

  it('a second device that ALREADY has contacts (a guest’s) gets both books, unasked, and they go online', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    const revAfterEnable = server.row!.rev

    const b = await boot(server)
    await seed(b, ['Bob'])
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)

    // No question (owner's call, 2026-10-08): the passphrase is the last thing
    // asked, and the guest's contacts are folded into the online copy.
    expect(use(b).sync.getState().pending).toBeNull()
    expect(names(b)).toEqual(['Ada', 'Bob'])
    expect(server.row!.rev).toBe(revAfterEnable + 1)

    await use(a).sync.getState().pull(a.client)
    expect(names(a)).toEqual(['Ada', 'Bob'])
  })

  it('merging keeps both books and pushes the union online', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    const revAfterEnable = server.row!.rev

    const b = await boot(server)
    await seed(b, ['Ada', 'Bob'])
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)
    await use(b).sync.getState().mergePending(b.client)

    // Ada is the same id on both devices, so she is there once.
    expect(names(b)).toEqual(['Ada', 'Bob'])
    expect(use(b).sync.getState().pending).toBeNull()
    expect(server.row!.rev).toBe(revAfterEnable + 1)

    // And device A pulling gets Bob — the merge really did reach the server,
    // rather than only clearing the prompt.
    await use(a).sync.getState().pull(a.client)
    expect(names(a)).toEqual(['Ada', 'Bob'])
  })
})

describe('the compare-and-set, from both sides', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })


  it('the device that pushes second merges, never silently overwrites', async () => {
    const { a, b } = await twoUnlockedDevices(server)

    await seed(a, ['Ada', 'Alan'])
    await use(a).sync.getState().push(a.client)
    expect(use(a).sync.getState().status).toBe('saved')
    expect(server.row!.rev).toBe(2)

    // B still believes rev 1 — it has been offline since the unlock.
    await seed(b, ['Ada', 'Barbara'])
    await use(b).sync.getState().push(b.client)

    // ⚠️ THE POINT OF THE WHOLE FEATURE. A blind write here loses Alan with no
    // trace: the vault is a whole-book blob, so "last write wins" means "last
    // writer deletes everyone else's work". Since 2026-11-11 the clash is
    // merged rather than asked about: both additions survive.
    expect(use(b).sync.getState().status).toBe('saved')
    expect(use(b).sync.getState().clash).toBeNull()
    expect(server.row!.rev).toBe(3)
    expect(names(b)).toEqual(['Ada', 'Alan', 'Barbara'])

    await use(a).sync.getState().pull(a.client)
    expect(names(a)).toEqual(['Ada', 'Alan', 'Barbara'])
  })

  it('a merge keeps a deletion made on the other device', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    // A deletes Ada and adds Alan; B, unaware, adds Bob and leaves Ada alone.
    await seed(a, ['Alan'])
    await use(a).sync.getState().push(a.client)
    await seed(b, ['Ada', 'Bob'])
    await use(b).sync.getState().push(b.client)

    expect(use(b).sync.getState().status).toBe('saved')
    expect(names(b)).toEqual(['Alan', 'Bob'])
  })

  it('only an entry changed on both devices is asked about, and the answer is saved', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    const edit = (d: Device, notes: string) =>
      use(d).book.getState().importBook([{ ...contact('Ada'), notes, updatedAt: notes.length + 10 }, contact('Zoe')], [], 'replace', null)

    await edit(a, 'From A')
    await use(a).sync.getState().push(a.client)
    await edit(b, 'From B, longer')
    await use(b).sync.getState().push(b.client)

    const clash = use(b).sync.getState().clash
    expect(use(b).sync.getState().status).toBe('conflict')
    expect(clash?.result.conflicts.map((c) => c.id)).toEqual(['c-Ada'])
    // Nothing was written over A's save while the question is open.
    expect(server.row!.rev).toBe(2)
    // A save meanwhile waits for the answer rather than asking again.
    await use(b).sync.getState().push(b.client)
    expect(server.row!.rev).toBe(2)

    await use(b).sync.getState().resolveClash(b.client, () => false)
    expect(use(b).sync.getState().status).toBe('saved')
    expect(server.row!.rev).toBe(3)
    expect(use(b).book.getState().contacts.find((c) => c.id === 'c-Ada')?.notes).toBe('From A')
    expect(names(b)).toEqual(['Ada', 'Zoe'])
  })

  it('a forced push still wins, deliberately, and the loser can pull it back', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    const edit = (d: Device, notes: string) => use(d).book.getState().importBook([{ ...contact('Ada'), notes, updatedAt: 5 }], [], 'replace', null)

    await edit(a, 'From A')
    await use(a).sync.getState().push(a.client)
    await edit(b, 'From B')
    await use(b).sync.getState().push(b.client)
    expect(use(b).sync.getState().status).toBe('conflict')

    // "Keep this device's copy" — the only path that may overwrite, and it
    // re-reads the server's rev rather than trusting its own stale one.
    await use(b).sync.getState().push(b.client, true)
    expect(use(b).sync.getState().status).toBe('saved')
    expect(server.row!.rev).toBe(3)

    await use(a).sync.getState().pull(a.client)
    expect(a.book.getState().contacts[0].notes).toBe('From B')
  })

  it('two devices racing to CREATE: the loser is told to unlock, not to overwrite', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    const b = await boot(server)
    await seed(b, ['Bob'])

    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    await use(b).sync.getState().enable(b.client, USER, PASS, true)

    expect(use(a).sync.getState().state).toBe('on')
    expect(use(b).sync.getState().status).toBe('error')
    expect(use(b).sync.getState().message).toMatch(/unlock it instead/i)
    // B's book is untouched and the server still holds A's vault at rev 1.
    expect(names(b)).toEqual(['Bob'])
    expect(server.row!.rev).toBe(1)
  })
})

describe('the remembered key, across a reload', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })

  it('a remembered device comes back unlocked, with no passphrase', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    // Same disk, new module graph: a reload, not a new device.
    const reloaded = await reload(server, a)
    await use(reloaded).sync.getState().hydrate(reloaded.client, USER)

    expect(use(reloaded).sync.getState().state).toBe('on')
    expect(use(reloaded).sync.getState().remembered).toBe(true)
  })

  it('a device that did NOT remember comes back locked', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, false)

    const reloaded = await reload(server, a)
    await use(reloaded).sync.getState().hydrate(reloaded.client, USER)
    expect(use(reloaded).sync.getState().state).toBe('locked')
  })

  it('a reload BEHIND the server adopts what the server has', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    // Another device moves the server on.
    const b = await boot(server)
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)
    await seed(b, ['Ada', 'Grace'])
    await use(b).sync.getState().push(b.client)

    // A reloads. Its own edits were pushed as they happened, so anything newer
    // on the server came from a device that already had them — adopting is
    // right, and it is why this needs no prompt.
    const reloaded = await reload(server, a)
    await use(reloaded).sync.getState().hydrate(reloaded.client, USER)
    expect(use(reloaded).sync.getState().state).toBe('on')
    expect(names(reloaded)).toEqual(['Ada', 'Grace'])
  })

  it('signing in as somebody ELSE on the same browser does not try the stored key', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    // Same disk and a vault on the server, but a different Universal ID. The
    // stored key belongs to USER and would fail the GCM tag anyway — the point
    // is that "wrong passphrase" is a misleading thing to tell someone who has
    // never typed one, so the state must be 'locked' by identity, not by
    // decryption failure.
    // A vault of their own, as RLS would answer them.
    const theirs = { ...server, row: { ...server.row!, user_id: 'user-2' } }
    // USER's book leaves the device, or is held, first: switch.test.ts. This
    // is the key being left behind without the book.
    const { forgetVault, saveBookOwner, saveVaultKey } = await import('../lib/store')
    await forgetVault()
    await saveBookOwner(null)
    await saveVaultKey(use(a).sync.getState().key!)
    const other = await reload(theirs, a)
    await use(other).sync.getState().hydrate(other.client, 'user-2')
    expect(use(other).sync.getState().state).toBe('locked')
    expect(use(other).sync.getState().status).not.toBe('error')
  })

  it('forgetting the device keeps the contacts and loses only the key', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    await use(a).sync.getState().forgetDevice()
    expect(use(a).sync.getState().state).toBe('locked')
    expect(use(a).sync.getState().remembered).toBe(false)
    expect(names(a)).toEqual(['Ada'])
    // The online copy is untouched — "forget this device" is not "delete".
    expect(server.row).not.toBeNull()

    const reloaded = await reload(server, a)
    await use(reloaded).sync.getState().hydrate(reloaded.client, USER)
    expect(use(reloaded).sync.getState().state).toBe('locked')
  })
})

/**
 * Add somebody on a device the way the form does: stamped NOW, after whatever
 * this device last synced. `contact()` stamps 1, which reads as ancient.
 */
async function addNow(device: Device, name: string) {
  const book = use(device).book.getState()
  await book.init()
  const fresh = { ...contact(name), createdAt: Date.now() + 1, updatedAt: Date.now() + 1 }
  await use(device).book.getState().importBook([...book.contacts, fresh], book.tags, 'replace', null)
}

describe('edits made while signed out (owner report, 2026-09-29)', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })

  // The report: add a contact signed out, sign in, the contact is gone. A
  // sign-out BlackBook never saw leaves the remembered key on the disk, so the
  // sign-in is a hydrate with that key, not an unlock with a passphrase.
  it('a remembered device BEHIND the server merges the contact in by itself, and pushes it', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    await seed(b, ['Ada', 'Grace'])
    await use(b).sync.getState().push(b.client)
    const onlineRev = server.row!.rev

    // A, signed out: adds somebody. Then signs back in (a reload + hydrate).
    await addNow(a, 'Linus')
    const back = await reload(server, a)
    await use(back).sync.getState().hydrate(back.client, USER)

    // Neither Linus (this device) nor Grace (the other one) is lost.
    expect(use(back).sync.getState().pending).toBeNull()
    expect(names(back)).toEqual(['Ada', 'Grace', 'Linus'])
    expect(server.row!.rev).toBe(onlineRev + 1)
  })

  it('a remembered device IN STEP with the server carries the new contact up, unasked', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    await addNow(a, 'Linus')
    const back = await reload(server, a)
    await use(back).sync.getState().hydrate(back.client, USER)
    expect(use(back).sync.getState().pending).toBeNull()
    expect(names(back)).toEqual(['Ada', 'Linus'])

    await use(back).sync.getState().push(back.client)
    const c = await boot(server)
    await use(c).sync.getState().unlock(c.client, USER, PASS, true)
    expect(names(c)).toEqual(['Ada', 'Linus'])
  })

  it('behind the server with nothing new here still adopts without a question', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    await seed(b, ['Ada', 'Grace'])
    await use(b).sync.getState().push(b.client)

    const back = await reload(server, a)
    await use(back).sync.getState().hydrate(back.client, USER)
    expect(use(back).sync.getState().pending).toBeNull()
    expect(names(back)).toEqual(['Ada', 'Grace'])
  })

  it('after a merged unlock a reload is in step: no second merge, nothing pushed again', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    const b = await boot(server)
    await seed(b, ['Barbara'])
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)
    const mergedRev = server.row!.rev

    const again = await reload(server, b)
    await use(again).sync.getState().hydrate(again.client, USER)
    expect(use(again).sync.getState().pending).toBeNull()
    expect(names(again)).toEqual(['Ada', 'Barbara'])
    expect(server.row!.rev).toBe(mergedRev)
  })
})

describe('changing the passphrase', () => {
  let server: FakeServer
  const NEW = 'a much better passphrase'

  beforeEach(() => {
    server = newServer()
  })

  it('re-encrypts under a new salt, and only the new passphrase opens it', async () => {
    const a = await boot(server)
    await seed(a, ['Ada', 'Grace'])
    await use(a).sync.getState().enable(a.client, USER, PASS, false)
    const oldSalt = server.row!.kdf_salt

    expect(await use(a).sync.getState().changePassphrase(a.client, PASS, NEW)).toBe(true)
    expect(server.row!.kdf_salt).not.toBe(oldSalt)
    expect(server.row!.rev).toBe(2)
    expect(use(a).sync.getState().salt).toBe(server.row!.kdf_salt)

    // A's in-memory key is the new one, so ordinary syncing carries on.
    await seed(a, ['Ada', 'Grace', 'Alan'])
    await use(a).sync.getState().push(a.client)
    expect(use(a).sync.getState().status).toBe('saved')

    const old = await boot(server)
    await use(old).sync.getState().unlock(old.client, USER, PASS, false)
    expect(use(old).sync.getState().state).not.toBe('on')
    expect(use(old).sync.getState().message).toMatch(/does not open this book/i)

    const fresh = await boot(server)
    await use(fresh).sync.getState().unlock(fresh.client, USER, NEW, false)
    expect(use(fresh).sync.getState().state).toBe('on')
    expect(names(fresh)).toEqual(['Ada', 'Alan', 'Grace'])
  })

  it('refuses the wrong CURRENT passphrase, even on a remembered device', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    const before = { ...server.row! }

    expect(await use(a).sync.getState().changePassphrase(a.client, 'not it at all', NEW)).toBe(false)
    expect(use(a).sync.getState().status).toBe('error')
    expect(use(a).sync.getState().message).toMatch(/not your current passphrase/i)
    expect(server.row).toEqual(before)
  })

  it('a remembered device comes back unlocked after a reload with the NEW key', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    await use(a).sync.getState().changePassphrase(a.client, PASS, NEW)

    const again = await reload(server, a)
    await use(again).sync.getState().hydrate(again.client, USER)
    expect(use(again).sync.getState().state).toBe('on')
  })

  it('will not re-encrypt over a newer online copy', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    await seed(a, ['Ada', 'Alan'])
    await use(a).sync.getState().push(a.client)

    expect(await use(b).sync.getState().changePassphrase(b.client, PASS, NEW)).toBe(false)
    expect(use(b).sync.getState().status).toBe('conflict')
    expect(server.row!.rev).toBe(2)
  })

  it('the OTHER device is locked and told, and cannot force the old passphrase back', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    await use(a).sync.getState().changePassphrase(a.client, PASS, NEW)
    const salt = server.row!.kdf_salt

    // B edits and saves with its stale key. A plain conflict here would offer
    // "keep this device, overwrite online" — which would restore the OLD
    // passphrase. It must lock instead.
    await seed(b, ['Ada', 'Barbara'])
    await use(b).sync.getState().push(b.client)
    expect(use(b).sync.getState().state).toBe('locked')
    expect(use(b).sync.getState().message).toMatch(/changed on another device/i)

    await use(b).sync.getState().push(b.client, true)
    expect(server.row!.kdf_salt).toBe(salt)
    expect(server.row!.rev).toBe(2)

    // B's contacts survived, and the new passphrase gets them merged up.
    expect(names(b)).toEqual(['Ada', 'Barbara'])
    await use(b).sync.getState().unlock(b.client, USER, NEW, true)
    await use(b).sync.getState().mergePending(b.client)
    await use(a).sync.getState().pull(a.client)
    expect(names(a)).toEqual(['Ada', 'Barbara'])
  })

  it('a remembered other device, reloaded, drops its dead key and says why', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    await use(a).sync.getState().changePassphrase(a.client, PASS, NEW)

    const b2 = await reload(server, b)
    await use(b2).sync.getState().hydrate(b2.client, USER)
    expect(use(b2).sync.getState().state).toBe('locked')
    expect(use(b2).sync.getState().message).toMatch(/changed on another device/i)

    // And the dead key is gone from disk, so the next opening does not retry it.
    const b3 = await reload(server, b)
    await use(b3).sync.getState().hydrate(b3.client, USER)
    expect(use(b3).sync.getState().state).toBe('locked')
    expect(use(b3).sync.getState().message).toBeNull()
  })

  it('pulling with a stale key locks rather than erroring', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    await use(a).sync.getState().changePassphrase(a.client, PASS, NEW)
    await use(b).sync.getState().pull(b.client)
    expect(use(b).sync.getState().state).toBe('locked')
    expect(names(b)).toEqual(['Ada'])
  })
})

describe('turning it off', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })

  it('disable deletes the online copy and keeps the local book', async () => {
    const a = await boot(server)
    await seed(a, ['Ada', 'Grace'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    await use(a).sync.getState().disable(a.client)
    expect(use(a).sync.getState().state).toBe('off')
    expect(server.row).toBeNull()
    expect(names(a)).toEqual(['Ada', 'Grace'])
  })

  it('another device that was syncing finds the vault gone and goes off, not broken', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    const b = await boot(server)
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)

    await use(a).sync.getState().disable(a.client)
    await use(b).sync.getState().pull(b.client)

    expect(use(b).sync.getState().state).toBe('off')
    // Its contacts survive — deleting the online copy is not deleting the book.
    expect(names(b)).toEqual(['Ada'])
  })

  it('a server that cannot be reached is an error, not a data change', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    await seed(a, ['Ada', 'Grace'])
    server.failNext = 'network unreachable'
    await use(a).sync.getState().push(a.client)

    expect(use(a).sync.getState().status).toBe('error')
    expect(use(a).sync.getState().rev).toBe(1)
    expect(names(a)).toEqual(['Ada', 'Grace'])
  })

  it('a save cut off by the network is counted for a retry, in plain words, and clears once one lands', async () => {
    const { offlineMessage } = await import('./syncStore')
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)
    await seed(a, ['Ada', 'Grace'])

    // What WebKit says when the app goes to the background mid-save.
    server.failNext = 'TypeError: Load failed'
    await use(a).sync.getState().push(a.client)
    server.failNext = 'TypeError: Load failed'
    await use(a).sync.getState().push(a.client)
    expect(use(a).sync.getState().offline).toBe(2)
    expect(use(a).sync.getState().message).toBe(offlineMessage())

    await use(a).sync.getState().push(a.client)
    expect(use(a).sync.getState().offline).toBe(0)
    expect(use(a).sync.getState().status).toBe('saved')
    expect(server.row!.rev).toBe(2)
  })
})

// A property of the dependency, not of our code — but the whole file rests on
// it, so it is asserted rather than assumed. The remembered key is created
// non-extractable on purpose: it can decrypt the vault and can never be read
// back out, not by us and not by anything else with access to the database.
describe('fake-indexeddb round-trips a non-extractable CryptoKey', () => {
  it('stores and returns a key that still decrypts, and still refuses export', async () => {
    globalThis.indexedDB = new IDBFactory()
    vi.resetModules()
    const { saveVaultKey, loadVaultKey } = await import('../lib/store')
    const { deriveKey, encryptJson, decryptJson, newSalt } = await import('../lib/vault')

    const key = await deriveKey(PASS, newSalt(), 1_000)
    await saveVaultKey(key)
    const back = await loadVaultKey()
    expect(back).not.toBeNull()

    const cipher = await encryptJson({ hello: 'world' }, key)
    expect(await decryptJson<{ hello: string }>(cipher, back!)).toEqual({ hello: 'world' })
    await expect(crypto.subtle.exportKey('raw', back!)).rejects.toThrow()
  })
})

// The passphrase became optional (James, 2026-10-26): signing in starts the
// online copy by itself, its key kept with the account, and every device that
// signs in opens it with nothing to type. Adding a passphrase puts back the
// end-to-end vault the tests above cover.
describe('without a passphrase', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })

  it('signing in starts the online copy, and a second device opens it just by signing in', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().hydrate(a.client, USER)

    expect(use(a).sync.getState().state).toBe('on')
    expect(use(a).sync.getState().hasPassphrase).toBe(false)
    expect(server.row?.account_key).toBeTruthy()
    expect(server.row?.kdf_iterations).toBe(0)

    const b = await boot(server)
    await seed(b, ['Grace'])
    await use(b).sync.getState().hydrate(b.client, USER)
    expect(use(b).sync.getState().state).toBe('on')
    // B's own entry merged in and pushed, not lost.
    expect(names(b)).toEqual(['Ada', 'Grace'])
    expect(server.row?.account_key).toBeTruthy()
  })

  it('every save keeps the key with the row', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().hydrate(a.client, USER)
    const key = server.row?.account_key
    await seed(a, ['Ada', 'Grace'])
    await use(a).sync.getState().push(a.client)
    expect(server.row?.rev).toBe(2)
    expect(server.row?.account_key).toBe(key)

    const reloaded = await reload(server, a)
    await use(reloaded).sync.getState().hydrate(reloaded.client, USER)
    expect(use(reloaded).sync.getState().state).toBe('on')
    expect(names(reloaded)).toEqual(['Ada', 'Grace'])
  })

  it('adding a passphrase takes the key off the server and locks the other devices', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().hydrate(a.client, USER)
    const b = await boot(server)
    await use(b).sync.getState().hydrate(b.client, USER)
    expect(use(b).sync.getState().state).toBe('on')

    expect(await use(a).sync.getState().changePassphrase(a.client, null, PASS, true)).toBe(true)
    expect(server.row?.account_key).toBeNull()
    expect(use(a).sync.getState().hasPassphrase).toBe(true)

    // A reload of A still opens: it chose to remember the new key.
    const reloadedA = await reload(server, a)
    await use(reloadedA).sync.getState().hydrate(reloadedA.client, USER)
    expect(use(reloadedA).sync.getState().state).toBe('on')

    const reloadedB = await reload(server, b)
    await use(reloadedB).sync.getState().hydrate(reloadedB.client, USER)
    expect(use(reloadedB).sync.getState().state).toBe('locked')
  })

  it('removing the passphrase needs the current one, then opens the other devices again', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    expect(await use(a).sync.getState().changePassphrase(a.client, 'not it at all', null)).toBe(false)
    expect(server.row?.account_key ?? null).toBeNull()

    expect(await use(a).sync.getState().changePassphrase(a.client, PASS, null)).toBe(true)
    expect(server.row?.account_key).toBeTruthy()

    // B still holds the old passphrase's key: its next save finds the new
    // salt and reopens with the account's key instead of locking.
    const now = Date.now()
    await use(b).book.getState().importBook([contact('Ada'), { ...contact('Grace'), createdAt: now, updatedAt: now }], [], 'replace', null)
    await use(b).sync.getState().push(b.client)
    expect(use(b).sync.getState().state).toBe('on')
    expect(use(b).sync.getState().hasPassphrase).toBe(false)
    expect(names(b)).toEqual(['Ada', 'Grace'])
  })

  it('turned off on purpose, signing in again does not start it', async () => {
    const a = await boot(server)
    await seed(a, ['Ada'])
    await use(a).sync.getState().hydrate(a.client, USER)
    await use(a).sync.getState().disable(a.client)
    expect(server.row).toBeNull()

    const reloaded = await reload(server, a)
    await use(reloaded).sync.getState().hydrate(reloaded.client, USER)
    expect(use(reloaded).sync.getState().state).toBe('off')
    expect(server.row).toBeNull()
  })
})

describe('the tabs travel with the book (2026-10-30)', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })


  it('tabs hidden and moved on the phone show the same on the website', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    use(a)
    // The phone: Lists on, Notes hidden, Notes' slot moved to the front.
    const phone = a.settings
    phone.getState().set({ emailLists: true, notes: false, tabOrder: ['todos', 'lists', 'contacts', 'notes'] })
    await use(a).sync.getState().push(a.client)

    use(b)
    const web = b.settings
    await use(b).sync.getState().pull(b.client)
    expect(web.getState().tabOrder).toEqual(['todos', 'lists', 'contacts', 'places', 'notes', 'routines'])
    expect(web.getState().emailLists).toBe(true)
    expect(web.getState().notes).toBe(false)
    expect(web.getState().tunedAt).toBe(phone.getState().tunedAt)
  })

  it('an older layout online does not undo a newer one here', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    use(a)
    const phone = a.settings
    phone.getState().set({ todos: false, tunedAt: 1_000 })
    await use(a).sync.getState().push(a.client)

    use(b)
    const web = b.settings
    web.getState().set({ todos: true, tabOrder: ['notes', 'contacts', 'lists', 'todos'], tunedAt: 2_000 })
    await use(b).sync.getState().pull(b.client)
    expect(web.getState().todos).toBe(true)
    expect(web.getState().tabOrder[0]).toBe('notes')
  })

  it('a device that never touched its tabs says nothing about them', async () => {
    const { a } = await twoUnlockedDevices(server)
    use(a)
    expect(a.settings.getState().tunedAt).toBe(0)
  })
})

describe('everything in Tune this app travels with the book (2026-10-30)', () => {
  let server: FakeServer

  beforeEach(() => {
    server = newServer()
  })


  it('the phone\'s settings show the same on the website', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    use(a)
    const phone = a.settings
    phone.getState().set({
      shownFields: ['phone', 'email'],
      notifyDetails: true,
      fillLocation: true,
      noteActions: ['share', null, 'copy', null],
      contactActions: ['email', 'call', null, null],
      look: { scheme: 'dark', language: 'fr', opensOn: 'notes' },
    })
    await use(a).sync.getState().push(a.client)

    use(b)
    const web = b.settings
    await use(b).sync.getState().pull(b.client)
    const got = web.getState()
    expect(got.shownFields).toEqual(['email', 'phone'])
    expect(got.notifyDetails).toBe(true)
    expect(got.fillLocation).toBe(true)
    expect(got.noteActions).toEqual(phone.getState().noteActions)
    expect(got.contactActions).toEqual(phone.getState().contactActions)
    expect(got.look).toEqual({ scheme: 'dark', language: 'fr', opensOn: 'notes' })
    expect(got.tunedAt).toBe(phone.getState().tunedAt)
  })

  it('older settings online do not undo newer ones here', async () => {
    const { a, b } = await twoUnlockedDevices(server)
    use(a)
    ;a.settings.getState().set({ fillLocation: true, tunedAt: 1_000 })
    await use(a).sync.getState().push(a.client)

    use(b)
    const web = b.settings
    web.getState().set({ fillLocation: false, shownFields: ['birthday'], tunedAt: 2_000 })
    await use(b).sync.getState().pull(b.client)
    expect(web.getState().fillLocation).toBe(false)
    expect(web.getState().shownFields).toEqual(['birthday'])
  })
})

describe('routines travel with the book (2026-12-15)', () => {
  it('a routine added on one device is on the other, and a tick comes back', async () => {
    const server = newServer()
    const a = await boot(server)
    const ra = (await import('./routineStore')).useRoutineStore
    await seed(a, ['Ada'])
    use(a)
    await ra.getState().init()
    await ra.getState().add('Go for a run', 'week')
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    const b = await boot(server)
    const rb = (await import('./routineStore')).useRoutineStore
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)
    expect(rb.getState().routines.map((r) => r.title)).toEqual(['Go for a run'])

    use(b)
    await rb.getState().setDone([rb.getState().routines[0].id], true)
    await use(b).sync.getState().push(b.client)
    await use(a).sync.getState().pull(a.client)
    expect(ra.getState().routines[0].doneAt).toBeDefined()
  })
})

describe('families travel with the book (2026-12-28)', () => {
  it('a family made on one device is on the other, and somebody added comes back', async () => {
    const server = newServer()
    const a = await boot(server)
    const fa = (await import('./familyStore')).useFamilyStore
    await seed(a, ['Ada'])
    use(a)
    await fa.getState().init()
    const id = await fa.getState().create('The Lovelaces', ['p1'])
    await use(a).sync.getState().enable(a.client, USER, PASS, true)

    const b = await boot(server)
    const fb = (await import('./familyStore')).useFamilyStore
    await use(b).sync.getState().unlock(b.client, USER, PASS, true)
    expect(fb.getState().families.map((f) => f.name)).toEqual(['The Lovelaces'])

    use(b)
    await fb.getState().setContact(id, 'p2', true)
    await use(b).sync.getState().push(b.client)
    await use(a).sync.getState().pull(a.client)
    expect(fa.getState().families[0].contactIds).toEqual(['p1', 'p2'])
  })
})
