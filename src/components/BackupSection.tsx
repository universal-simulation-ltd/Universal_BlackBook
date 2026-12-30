import { useEffect, useState } from 'react'
import { PickChip } from './SuiteChips'
import { Capacitor } from '@capacitor/core'
import { TRANSFER_ACCEPT, TRANSFER_MAX_BYTES, transferErrorText, useFileDrop, useLanguage, type TransferErrorReason } from '@unisim/sdk'
import { saveBlob } from '@unisim/media/save'
import { mergeBackup, openBackup, packBackup, tabsAfterAdding, type BackupData } from '../lib/backup'
import { photosForBackup, photosWeight, preparePhotos, sizeInFile } from '../lib/photoBackup'
import { liveOwners } from '../lib/photos'
import { liveNow, loadLists, usePhotoStore } from '../stores/photoStore'
import { useBookStore } from '../stores/bookStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useTodoStore } from '../stores/todoStore'
import { usePlaceStore } from '../stores/placeStore'
import { useRoutineStore } from '../stores/routineStore'
import { useDinnerStore } from '../stores/dinnerStore'
import { useFamilyStore } from '../stores/familyStore'
import { useNoteStore } from '../stores/noteStore'
import { btnDanger, btnGhost, btnPrimary, checkboxCls, label, fieldInput, fieldWrap } from './ui'
import { autoFocusOK } from '../native/kit'
import { useT, type Translator } from '../i18n'

/**
 * Save a backup / Open a backup — the whole book as one file (lib/backup.ts).
 *
 * Added 2026-10-20 beside the online vault (Online backup, CloudPanel): the way
 * to keep a second copy, or move a book to another device, without an account.
 * Signed in with sync on, whatever a backup brings in is pushed like any other
 * edit. It sits
 * above the CSV section because it is the complete copy; the CSV is the way
 * out to other address books and leaves the to-dos behind.
 *
 * Opening is two questions at most: the password (only when the file has
 * one), then "Add to what's here" or "Replace everything" (which confirms).
 *
 * `part`: Save lives in Backup & export, Open in Import ▸ Restore a BlackBook
 * backup (ImportPanel) since 2026-10-26.
 */
type Step =
  | { kind: 'idle' }
  | { kind: 'password'; file: File; wrong: boolean }
  | { kind: 'choose'; data: BackupData; exportedAt: string | null }
  | { kind: 'confirm-replace'; data: BackupData; exportedAt: string | null }

/** "2 contacts, 1 to-do, 0 notes and 3 tags", in the language on screen. */
function bookCounts(t: Translator, n: { contacts: number; todos: number; notes?: number; tags?: number; photos?: number }): string {
  const parts = [t.plural('c.contacts', n.contacts), t.plural('c.todos', n.todos)]
  if (n.notes !== undefined) parts.push(t.plural('c.notes', n.notes))
  if (n.tags !== undefined) parts.push(t.plural('c.tags', n.tags))
  if (n.photos) parts.push(t.plural('c.photos', n.photos))
  return new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(parts)
}

export function BackupSection({ part, onDone }: { part: 'save' | 'open'; onDone: () => void }) {
  const t = useT()
  const contacts = useBookStore((s) => s.contacts)
  const tags = useBookStore((s) => s.tags)
  const restoreBook = useBookStore((s) => s.restoreBook)
  const todos = useTodoStore((s) => s.todos)
  const pages = useNoteStore((s) => s.notes)
  const { language } = useLanguage()

  // Encrypted by default (James, 2026-12-09): Plain is the choice you make,
  // not the thing you get.
  const [plain, setPlain] = useState(false)
  const protect = !plain
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)

  // Photos are in the file only when ticked (James, 2026-12-28: "as option").
  const [withPhotos, setWithPhotos] = useState(false)
  const [photos, setPhotos] = useState({ count: 0, bytes: 0 })
  const photoVersion = usePhotoStore((s) => s.version)
  useEffect(() => {
    let on = true
    void loadLists()
      .then(() => photosWeight(liveNow()))
      .then((w) => on && setPhotos(w))
      .catch(() => {
        /* no IndexedDB here: no photos */
      })
    return () => {
      on = false
    }
  }, [photoVersion])
  const megabytes = (bytes: number) =>
    new Intl.NumberFormat(t.locale, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(Math.max(0.1, bytes / 1024 / 1024))
  const includePhotos = withPhotos && photos.count > 0
  const photosSize = sizeInFile(photos.bytes, protect)
  // A file over the cap saves but never opens again, so it is not saved.
  const tooBig = includePhotos && photosSize > TRANSFER_MAX_BYTES
  const tooBigText = t('bk.photos_too_big', { max: megabytes(TRANSFER_MAX_BYTES) })

  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [filePassword, setFilePassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mismatch = protect && repeat.length > 0 && password !== repeat
  const canSave = !saving && !tooBig && (!protect || (password.length > 0 && password === repeat))

  const save = async () => {
    if (!canSave) return
    setSaving(true)
    setSaved(null)
    setError(null)
    try {
      await Promise.all([useTodoStore.getState().init(), useNoteStore.getState().init(), usePlaceStore.getState().init(), useRoutineStore.getState().init(), useDinnerStore.getState().init(), useFamilyStore.getState().init()])
      const settings = useSettingsStore.getState()
      const packed = await packBackup(
        {
          contacts: useBookStore.getState().contacts,
          tags: useBookStore.getState().tags,
          todos: useTodoStore.getState().todos,
          pages: useNoteStore.getState().notes,
          templates: useNoteStore.getState().templates,
          places: usePlaceStore.getState().places,
          routines: useRoutineStore.getState().routines,
          dinners: useDinnerStore.getState().dinners,
          families: useFamilyStore.getState().families,
          ...(includePhotos ? { photos: await photosForBackup(liveNow()) } : {}),
          settings: { emailLists: settings.emailLists, todos: settings.todos, notes: settings.notes, places: settings.places, routines: settings.routines, shownFields: settings.shownFields, tabOrder: settings.tabOrder },
          view: useBookStore.getState().defaultView,
        },
        {
          password: protect ? password : undefined,
          version: __APP_VERSION__,
          platform: Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web',
        },
      )
      if (includePhotos && packed.blob.size > TRANSFER_MAX_BYTES) {
        setError(tooBigText)
        return
      }
      saveBlob(packed.blob, packed.fileName)
      setSaved(protect ? t('bk.saved_protected', { file: packed.fileName }) : t('bk.saved', { file: packed.fileName }))
      setPassword('')
      setRepeat('')
    } catch {
      setError(t('bk.save_failed'))
    } finally {
      setSaving(false)
    }
  }

  const fail = (reason: TransferErrorReason) => setError(transferErrorText(reason, language))

  const open = async (file: File, pw?: string) => {
    setBusy(true)
    setError(null)
    setSaved(null)
    try {
      const result = await openBackup(file, pw)
      if (result.ok) {
        setFilePassword('')
        setStep({ kind: 'choose', data: result.data, exportedAt: result.exportedAt })
      } else if (result.reason === 'needs-password' || result.reason === 'wrong-password') {
        setStep({ kind: 'password', file, wrong: result.reason === 'wrong-password' })
        if (result.reason === 'wrong-password') fail(result.reason)
      } else {
        setStep({ kind: 'idle' })
        fail(result.reason)
      }
    } catch {
      setStep({ kind: 'idle' })
      fail('damaged')
    } finally {
      setBusy(false)
    }
  }

  const drop = useFileDrop({
    onFiles: (files) => void open(files[0]),
    accept: TRANSFER_ACCEPT,
    multiple: false,
    clickToBrowse: false,
    pageWide: true,
    disabled: part !== 'open' || busy || step.kind === 'choose' || step.kind === 'confirm-replace',
  })

  const apply = async (data: BackupData, mode: 'merge' | 'replace') => {
    setBusy(true)
    try {
      await Promise.all([useTodoStore.getState().init(), useNoteStore.getState().init(), usePlaceStore.getState().init(), useRoutineStore.getState().init(), useDinnerStore.getState().init(), useFamilyStore.getState().init()])
      const settings = useSettingsStore.getState()
      if (mode === 'replace') {
        // Decoded before anything is written, kept once every list is in place.
        const plan = data.photos
          ? await preparePhotos(data.photos, liveOwners({ todos: data.todos, places: data.places, notes: data.pages, contacts: data.contacts, families: data.families ?? useFamilyStore.getState().families }), 'replace')
          : null
        await useTodoStore.getState().replace(data.todos)
        await useNoteStore.getState().replace(data.pages)
        // An older file has no templates (null) and leaves this device's alone.
        if (data.templates) await useNoteStore.getState().replaceTemplates(data.templates)
        await usePlaceStore.getState().replace(data.places)
        // An older file has no routines (null) and leaves this device's alone.
        if (data.routines) await useRoutineStore.getState().replace(data.routines)
        if (data.dinners) await useDinnerStore.getState().replace(data.dinners)
        if (data.families) await useFamilyStore.getState().replace(data.families)
        if (data.settings) settings.set({ ...data.settings, places: data.settings.places !== false, routines: data.settings.routines !== false })
        await restoreBook(
          { contacts: data.contacts, tags: data.tags, view: data.view },
          t('bk.opened', { text: bookCounts(t, { contacts: data.contacts.length, todos: data.todos.length, notes: data.pages.length, photos: data.photos?.length }) }),
        )
        if (plan) await usePhotoStore.getState().fromBackup(plan)
      } else {
        const here = {
          contacts: useBookStore.getState().contacts,
          tags: useBookStore.getState().tags,
          todos: useTodoStore.getState().todos,
          pages: useNoteStore.getState().notes,
          templates: useNoteStore.getState().templates,
          places: usePlaceStore.getState().places,
          routines: useRoutineStore.getState().routines,
          dinners: useDinnerStore.getState().dinners,
          families: useFamilyStore.getState().families,
        }
        const merged = mergeBackup(here, data)
        const plan = data.photos?.length ? await preparePhotos(data.photos, liveOwners({ ...merged, notes: merged.pages }), 'merge') : null
        await usePlaceStore.getState().replace(merged.places)
        await useRoutineStore.getState().replace(merged.routines)
        await useDinnerStore.getState().replace(merged.dinners)
        await useFamilyStore.getState().replace(merged.families)
        await useTodoStore.getState().replace(merged.todos)
        await useNoteStore.getState().replace(merged.pages)
        await useNoteStore.getState().replaceTemplates(merged.templates)
        // Tabs the file brings something for come on, but only on a device
        // whose tabs were never tuned; adding never hides one (lib/backup.ts).
        const tabs = tabsAfterAdding(settings, data)
        if (tabs) settings.set(tabs)
        const newPhotos = plan?.add.length ?? 0
        const bits = merged.added > 0 ? [t('bk.added', { count: merged.added })] : newPhotos ? [] : [t('bk.nothing_new')]
        if (merged.updated > 0) bits.push(t('bk.updated', { count: merged.updated }))
        if (newPhotos) bits.push(t('bk.photos_added', { photos: t.plural('c.photos', newPhotos) }))
        await restoreBook({ contacts: merged.contacts, tags: merged.tags }, t('bk.opened', { text: bits.join(', ') }))
        if (plan) await usePhotoStore.getState().fromBackup(plan)
      }
      setStep({ kind: 'idle' })
      onDone()
    } catch {
      setError(t('bk.open_failed'))
    } finally {
      setBusy(false)
    }
  }

  const fileSummary = (data: BackupData, exportedAt: string | null) => {
    const when = exportedAt ? new Date(exportedAt) : null
    const counts = bookCounts(t, { contacts: data.contacts.length, todos: data.todos.length, notes: data.pages.length, tags: data.tags.length, photos: data.photos?.length })
    return when && !Number.isNaN(when.getTime())
      ? t('bk.holds_dated', { date: when.toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' }), counts })
      : t('bk.holds', { counts })
  }

  return (
    <section
      {...drop.dropzoneProps}
      aria-label={t('bk.title')}
      className={`space-y-3 rounded-xl ${drop.over ? 'outline outline-2 outline-offset-4 outline-orange-400' : ''}`}
    >
      {part === 'open' && <p className="text-sm text-slate-400">{t('bk.body')}</p>}

      {/* ── Save ─────────────────────────────────────────────────────── */}
      {part === 'save' && (
      <div className="space-y-2">
        {/* Encrypted or Plain, both the whole book (James, 2026-12-09: "you just
            want to know the contents (totals) and then a choice"). Encrypted
            is picked to start with; the totals are BookTotals, above. */}
        <div className="u-chips" data-u-density="regular" role="radiogroup" aria-label={t('bk.save')}>
          {([false, true] as const).map((p) => (
            <PickChip
              key={String(p)}
              selected={plain === p}
              onClick={() => {
                setPlain(p)
                setPassword('')
                setRepeat('')
              }}
            >
              {p ? t('bk.plain') : t('bk.encrypted')}
            </PickChip>
          ))}
        </div>
        {protect && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="backup-password">{t('bk.password')}</label>
              <span className={fieldWrap}>
                <input
                  id="backup-password"
                  type="password"
                  autoComplete="new-password"
                  className={fieldInput}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </span>
            </div>
            <div>
              <label className={label} htmlFor="backup-password-repeat">{t('bk.repeat')}</label>
              <span className={fieldWrap}>
                <input
                  id="backup-password-repeat"
                  type="password"
                  autoComplete="new-password"
                  className={fieldInput}
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void save()
                  }}
                />
              </span>
            </div>
            {mismatch && <p className="text-xs text-rose-300 sm:col-span-2">{t('bk.mismatch')}</p>}
          </div>
        )}
        {photos.count > 0 && (
          <label className="flex items-start gap-2 text-sm text-slate-300">
            <input type="checkbox" className={`${checkboxCls} mt-0.5`} checked={withPhotos} onChange={(e) => setWithPhotos(e.target.checked)} />
            <span>
              {t('bk.photos')}
              <span className="block text-xs text-slate-500">{t('bk.photos_note', { photos: t.plural('c.photos', photos.count), size: megabytes(photosSize) })}</span>
            </span>
          </label>
        )}
        {tooBig && <p className="text-xs text-rose-300">{tooBigText}</p>}
        <button type="button" className={btnPrimary} onClick={() => void save()} disabled={!canSave}>
          {saving ? t('bk.saving') : t('bk.save')}
        </button>
        {saved && (
          <p className="text-sm text-emerald-300" role="status">
            {saved}
          </p>
        )}
        {error && (
          <p className="text-sm text-rose-300" role="alert">
            {error}
          </p>
        )}
      </div>
      )}

      {/* ── Open ─────────────────────────────────────────────────────── */}
      {part === 'open' && (
      <div className="space-y-2">
        <input {...drop.inputProps} className="hidden" data-testid="backup-file-input" />
        {step.kind === 'idle' && (
          <>
            <button type="button" className={btnGhost} onClick={drop.open} disabled={busy}>
              {busy ? t('bk.opening') : t('bk.open_a')}
            </button>
            <p className="text-xs text-slate-500">
              {Capacitor.isNativePlatform() ? t('bk.choose_native') : t('bk.choose_web')}
            </p>
          </>
        )}

        {step.kind === 'password' && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (filePassword) void open(step.file, filePassword)
            }}
          >
            <label className={label} htmlFor="backup-open-password">
              {t('bk.has_password')}
            </label>
            <span className={fieldWrap}>
              <input
                id="backup-open-password"
                type="password"
                autoComplete="current-password"
                className={fieldInput}
                value={filePassword}
                autoFocus={autoFocusOK()}
                onChange={(e) => setFilePassword(e.target.value)}
              />
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={btnPrimary} disabled={busy || !filePassword}>
                {busy ? t('bk.opening') : t('bk.open')}
              </button>
              <button
                type="button"
                className={btnGhost}
                disabled={busy}
                onClick={() => {
                  setStep({ kind: 'idle' })
                  setFilePassword('')
                  setError(null)
                }}
              >
                {t('c.cancel')}
              </button>
            </div>
          </form>
        )}

        {step.kind === 'choose' && (
          <div className="space-y-2">
            <p className="text-sm text-slate-300">{fileSummary(step.data, step.exportedAt)}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} disabled={busy} onClick={() => void apply(step.data, 'merge')}>
                {t('bk.merge')}
              </button>
              <button
                type="button"
                className={btnGhost}
                disabled={busy}
                onClick={() => setStep({ kind: 'confirm-replace', data: step.data, exportedAt: step.exportedAt })}
              >
                {t('bk.replace')}
              </button>
              <button type="button" className={btnGhost} disabled={busy} onClick={() => setStep({ kind: 'idle' })}>
                {t('c.cancel')}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {t('bk.merge_note')}
            </p>
          </div>
        )}

        {step.kind === 'confirm-replace' && (
          <div className="space-y-2 rounded-xl border border-rose-900/60 bg-rose-950/30 px-3 py-2.5">
            <p className="text-sm text-rose-200">
              {t('bk.replace_warning', { counts: bookCounts(t, { contacts: contacts.length, todos: todos.length, notes: pages.length, tags: tags.length, photos: step.data.photos ? photos.count : 0 }) })}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnDanger} disabled={busy} onClick={() => void apply(step.data, 'replace')}>
                {t('bk.replace')}
              </button>
              <button
                type="button"
                className={btnGhost}
                disabled={busy}
                onClick={() => setStep({ kind: 'choose', data: step.data, exportedAt: step.exportedAt })}
              >
                {t('back')}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-rose-300" role="alert">
            {error}
          </p>
        )}
      </div>
      )}
    </section>
  )
}
